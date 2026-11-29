import { NextRequest, NextResponse } from "next/server";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { verifyStripeWebhookSignature } from "@/lib/payments/providers";
import { ActivityLog } from "@/models/ActivityLog";
import { Notification } from "@/models/Notification";
import { Payment } from "@/models/Payment";
import { Plan } from "@/models/Plan";
import { Subscription } from "@/models/Subscription";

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
          metadata?: { paymentId?: string };
          last_payment_error?: { message?: string };
        };
      };
    };

    const paymentId = event.data?.object?.metadata?.paymentId;
    if (!paymentId) {
      return NextResponse.json({ received: true });
    }

    await connectDB();
    const payment = await Payment.findById(paymentId);
    if (!payment || payment.provider !== "stripe") {
      return NextResponse.json({ received: true });
    }

    if (event.type === "checkout.session.completed") {
      // Idempotency guard: do not re-activate already paid payments
      if (payment.paymentStatus === "paid") {
        return NextResponse.json({ received: true, idempotent: true });
      }

      payment.paymentStatus = "paid";
      payment.providerTransactionId = event.data?.object?.id;
      await payment.save();

      const plan = await Plan.findOne({ code: payment.planCode }).lean();
      const sub = await Subscription.findById(payment.subscriptionId);
      if (sub) {
        const now = new Date();
        sub.planId = plan?._id ?? sub.planId;
        sub.planCode = payment.planCode;
        sub.status = plan?.billingType === "lifetime" ? "Lifetime" : "Active";
        sub.currentPeriodStart = now;
        sub.currentPeriodEnd =
          plan?.billingType !== "lifetime"
            ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
            : undefined;
        await sub.save();
      }

      await Notification.create({
        businessId: payment.businessId,
        targetRole: "owner",
        type: "system",
        title: "Stripe Payment Verified",
        message: `Your payment for ${payment.planName} (${payment.paymentCurrency} ${payment.paymentAmount.toLocaleString()}) is complete and your subscription is active.`,
        linkHref: "/app/settings",
      }).catch(() => {});

      await ActivityLog.create({
        scope: "saas_admin",
        businessId: payment.businessId,
        actorEmail: "stripe-webhook",
        action: "payment.stripe_verified",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: { eventId: event.id },
      });
    } else if (
      event.type === "checkout.session.expired" ||
      event.type === "payment_intent.payment_failed"
    ) {
      if (payment.paymentStatus === "paid" || payment.paymentStatus === "failed") {
        return NextResponse.json({ received: true, idempotent: true });
      }

      const reason =
        event.data?.object?.last_payment_error?.message ||
        (event.type === "checkout.session.expired"
          ? "Stripe checkout session expired."
          : "Stripe payment failed.");

      payment.paymentStatus = "failed";
      payment.reviewNotes = reason.slice(0, 500);
      await payment.save();

      await Notification.create({
        businessId: payment.businessId,
        targetRole: "owner",
        type: "system",
        title: "Stripe Payment Failed",
        message: `Payment attempt for ${payment.planName} did not complete: ${reason}`,
        linkHref: "/pricing",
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
