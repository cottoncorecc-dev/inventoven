import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { verifyStripeWebhookSignature } from "@/lib/payments/providers";
import { ActivityLog } from "@/models/ActivityLog";
import { Business } from "@/models/Business";
import { Notification } from "@/models/Notification";
import { Payment } from "@/models/Payment";
import { Plan } from "@/models/Plan";
import { Subscription } from "@/models/Subscription";

function computeNextPeriodEnd(
  from: Date,
  billingType?: "monthly" | "yearly" | "lifetime"
): Date | undefined {
  if (billingType === "lifetime") return undefined;
  const days = billingType === "yearly" ? 365 : 30;
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!verifyStripeWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid or unconfigured Stripe webhook signature." },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database unconfigured." }, { status: 503 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      id?: string;
      type?: string;
      data?: {
        object?: {
          id?: string;
          payment_status?: string;
          amount_total?: number;
          currency?: string;
          customer?: string;
          subscription?: string;
          payment_intent?: string;
          metadata?: { paymentId?: string; businessId?: string; planCode?: string };
          last_payment_error?: { message?: string };
        };
      };
    };

    await connectDB();
    const obj = event.data?.object;
    const paymentId = obj?.metadata?.paymentId;

    // Handle recurring subscription renewal / cancellation / failure webhooks
    if (event.type === "invoice.paid" && obj?.subscription) {
      const sub = await Subscription.findOne({
        stripeSubscriptionId: obj.subscription,
      });
      if (sub) {
        const now = new Date();
        const plan = sub.planCode
          ? await Plan.findOne({ code: sub.planCode }).lean()
          : null;
        sub.status = "Active";
        sub.cancelAtPeriodEnd = false;
        sub.autoRenew = true;
        sub.currentPeriodStart = now;
        sub.currentPeriodEnd = computeNextPeriodEnd(
          now,
          plan?.billingType ?? sub.billingType ?? "monthly"
        );
        await sub.save();

        const biz = await Business.findById(sub.businessId).lean();
        if (biz) {
          await sendTransactionalEmail({
            to: biz.email,
            eventType: "subscription_renewed",
            subject: "INVENTOVEN Subscription Renewed",
            heading: "Subscription Renewed Successfully",
            bodyLines: [
              "Your recurring INVENTOVEN subscription renewal payment succeeded.",
              sub.currentPeriodEnd
                ? `Next billing period end: ${sub.currentPeriodEnd.toDateString()}.`
                : "Your workspace remains active.",
            ],
            businessId: biz._id,
            businessName: biz.name,
            planName: plan?.name || sub.planCode || "Subscription",
            actionLabel: "Open Billing",
            actionUrl: "/app/settings/subscription",
          });
        }
      }
      return NextResponse.json({ received: true });
    }

    if (event.type === "invoice.payment_failed" && obj?.subscription) {
      const sub = await Subscription.findOne({
        stripeSubscriptionId: obj.subscription,
      });
      if (sub) {
        sub.status = "Payment Failed";
        await sub.save();
        const biz = await Business.findById(sub.businessId).lean();
        if (biz) {
          await Notification.create({
            businessId: biz._id,
            targetRole: "owner",
            type: "system",
            title: "Subscription Renewal Failed",
            message:
              "Your recurring payment failed. Please update your payment method in billing to prevent interruption.",
            linkHref: "/app/settings/subscription",
          }).catch(() => {});

          await sendTransactionalEmail({
            to: biz.email,
            eventType: "renewal_failed",
            subject: "Action Required: INVENTOVEN Subscription Renewal Failed",
            heading: "Subscription Renewal Failed",
            bodyLines: [
              "We were unable to process your recurring INVENTOVEN subscription renewal.",
              "All your business data remains preserved. Please complete payment in Billing to keep uninterrupted access.",
            ],
            businessId: biz._id,
            businessName: biz.name,
            planName: sub.planCode || "Subscription",
            actionLabel: "Update Payment",
            actionUrl: "/checkout",
          });
        }
      }
      return NextResponse.json({ received: true });
    }

    if (event.type === "customer.subscription.deleted" && obj?.id) {
      const sub = await Subscription.findOne({
        stripeSubscriptionId: obj.id,
      });
      if (sub) {
        sub.status = "Cancelled";
        sub.autoRenew = false;
        sub.cancelAtPeriodEnd = false;
        sub.cancelledAt = new Date();
        await sub.save();

        const biz = await Business.findById(sub.businessId).lean();
        if (biz) {
          await sendTransactionalEmail({
            to: biz.email,
            eventType: "subscription_cancelled",
            subject: "INVENTOVEN Subscription Ended",
            heading: "Subscription Ended",
            bodyLines: [
              "Your recurring subscription has ended. Your business data stays preserved if you decide to reactivate later.",
            ],
            businessId: biz._id,
            businessName: biz.name,
            planName: sub.planCode || "Subscription",
            actionLabel: "Reactivate Plan",
            actionUrl: "/pricing",
          });
        }
      }
      return NextResponse.json({ received: true });
    }

    if (!paymentId || !mongoose.Types.ObjectId.isValid(paymentId)) {
      return NextResponse.json({ received: true });
    }

    const payment = await Payment.findById(paymentId);
    if (!payment || payment.provider !== "stripe") {
      return NextResponse.json({ received: true });
    }

    if (event.type === "checkout.session.completed") {
      if (payment.paymentStatus === "paid") {
        return NextResponse.json({ received: true, idempotent: true });
      }

      if (
        typeof obj?.amount_total === "number" &&
        payment.paymentAmountMinor > 0 &&
        obj.amount_total !== payment.paymentAmountMinor
      ) {
        payment.paymentStatus = "failed";
        payment.reviewNotes = `Amount mismatch (${obj.amount_total} vs expected ${payment.paymentAmountMinor}).`;
        await payment.save();
        return NextResponse.json({ error: "Payment amount mismatch." }, { status: 400 });
      }

      payment.paymentStatus = "paid";
      payment.providerTransactionId = obj?.payment_intent || obj?.id;
      await payment.save();

      const plan = await Plan.findOne({ code: payment.planCode }).lean();
      const billingType = plan?.billingType ?? payment.billingType ?? "monthly";
      const sub = await Subscription.findById(payment.subscriptionId);
      const biz = await Business.findById(payment.businessId).lean();

      if (sub) {
        const now = new Date();
        sub.planId = plan?._id ?? sub.planId;
        sub.planCode = payment.planCode;
        sub.billingType = billingType;
        sub.provider = "stripe";
        if (obj?.customer) sub.stripeCustomerId = obj.customer;
        if (obj?.subscription) sub.stripeSubscriptionId = obj.subscription;
        sub.status = billingType === "lifetime" ? "Lifetime" : "Active";
        sub.autoRenew = billingType !== "lifetime";
        sub.cancelAtPeriodEnd = false;
        sub.currentPeriodStart = now;
        sub.currentPeriodEnd = computeNextPeriodEnd(now, billingType);
        await sub.save();
      }

      await Notification.create({
        businessId: payment.businessId,
        targetRole: "owner",
        type: "system",
        title: "Stripe Payment Verified",
        message: `Your payment for ${payment.planName} (${payment.paymentCurrency} ${payment.paymentAmount.toLocaleString()}) is complete and your subscription is active.`,
        linkHref: "/app/settings/subscription",
      }).catch(() => {});

      await ActivityLog.create({
        scope: "saas_admin",
        businessId: payment.businessId,
        actorEmail: "stripe-webhook",
        action: "payment.stripe_verified",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: { eventId: event.id, billingType },
      });

      if (biz) {
        await sendTransactionalEmail({
          to: biz.email,
          eventType: "payment_success",
          subject: `Payment Confirmed — ${payment.planName}`,
          heading: "Payment Confirmed & Plan Activated",
          bodyLines: [
            `Your Stripe payment for ${payment.planName} has been verified.`,
            billingType === "lifetime"
              ? "Your Lifetime License is now active with no recurring subscription fees."
              : `Your ${billingType} subscription is now active.`,
          ],
          businessId: biz._id,
          userId: payment.userId,
          businessName: biz.name,
          planName: payment.planName,
          amountLabel: `${payment.paymentCurrency} ${payment.paymentAmount.toLocaleString()}`,
          actionLabel: "Open INVENTOVEN",
          actionUrl: "/app/dashboard",
        });
      }
    } else if (event.type === "charge.refunded") {
      payment.paymentStatus = "refunded";
      await payment.save();
    } else if (
      event.type === "checkout.session.expired" ||
      event.type === "payment_intent.payment_failed"
    ) {
      if (payment.paymentStatus === "paid" || payment.paymentStatus === "failed") {
        return NextResponse.json({ received: true, idempotent: true });
      }

      const reason =
        obj?.last_payment_error?.message ||
        (event.type === "checkout.session.expired"
          ? "Stripe checkout session expired."
          : "Stripe payment failed.");

      payment.paymentStatus =
        event.type === "checkout.session.expired" ? "cancelled" : "failed";
      payment.reviewNotes = reason.slice(0, 500);
      await payment.save();

      const biz = await Business.findById(payment.businessId).lean();
      if (biz) {
        await sendTransactionalEmail({
          to: biz.email,
          eventType: "payment_failed",
          subject: "INVENTOVEN Payment Failed",
          heading: "Payment Did Not Complete",
          bodyLines: [
            `Your checkout attempt for ${payment.planName} could not be completed: ${reason}`,
            "You can retry checkout at any time from Billing.",
          ],
          businessId: biz._id,
          userId: payment.userId,
          businessName: biz.name,
          planName: payment.planName,
          actionLabel: "Retry Checkout",
          actionUrl: `/checkout?plan=${encodeURIComponent(payment.planCode)}`,
        });
      }

      await Notification.create({
        businessId: payment.businessId,
        targetRole: "owner",
        type: "system",
        title: "Stripe Payment Failed",
        message: `Payment attempt for ${payment.planName} did not complete: ${reason}`,
        linkHref: "/checkout",
      }).catch(() => {});

      await ActivityLog.create({
        scope: "saas_admin",
        businessId: payment.businessId,
        actorEmail: "stripe-webhook",
        action: "payment.stripe_failed",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: { eventType: event.type, reason },
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 400 });
  }
}
