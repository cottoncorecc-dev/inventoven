import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { verifyGoPayFastWebhookSignature } from "@/lib/payments/providers";
import { ActivityLog } from "@/models/ActivityLog";
import { Business } from "@/models/Business";
import { Notification } from "@/models/Notification";
import { Payment } from "@/models/Payment";
import { Plan } from "@/models/Plan";
import { Subscription } from "@/models/Subscription";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-gopayfast-signature");

  if (!verifyGoPayFastWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid or unconfigured GoPayFast webhook signature." },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database unconfigured." }, { status: 503 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      paymentId?: string;
      transactionId?: string;
      status?: string;
      amount?: number;
      currency?: string;
      failureReason?: string;
    };

    if (!payload.paymentId || !mongoose.Types.ObjectId.isValid(payload.paymentId)) {
      return NextResponse.json({ received: true });
    }

    await connectDB();
    const payment = await Payment.findById(payload.paymentId);
    if (!payment || payment.provider !== "gopayfast") {
      return NextResponse.json({ received: true });
    }

    const status = (payload.status || "").toUpperCase();
    const biz = await Business.findById(payment.businessId).lean();

    if (status === "SUCCESS") {
      if (payment.paymentStatus === "paid") {
        return NextResponse.json({ received: true, idempotent: true });
      }

      if (
        typeof payload.amount === "number" &&
        Math.abs(payload.amount - payment.paymentAmount) > 0.01
      ) {
        payment.paymentStatus = "failed";
        payment.reviewNotes = `GoPayFast amount mismatch (${payload.amount} vs ${payment.paymentAmount}).`;
        await payment.save();
        return NextResponse.json({ error: "Payment amount mismatch." }, { status: 400 });
      }

      payment.paymentStatus = "paid";
      payment.providerTransactionId = payload.transactionId;
      await payment.save();

      const plan = await Plan.findOne({ code: payment.planCode }).lean();
      const billingType = plan?.billingType ?? payment.billingType ?? "monthly";
      const sub = await Subscription.findById(payment.subscriptionId);

      if (sub) {
        const now = new Date();
        sub.planId = plan?._id ?? sub.planId;
        sub.planCode = payment.planCode;
        sub.billingType = billingType;
        sub.provider = "gopayfast";
        sub.status = billingType === "lifetime" ? "Lifetime" : "Active";
        sub.cancelAtPeriodEnd = false;
        sub.autoRenew = false;
        sub.currentPeriodStart = now;
        if (billingType === "lifetime") {
          sub.currentPeriodEnd = undefined;
        } else {
          const days = billingType === "yearly" ? 365 : 30;
          sub.currentPeriodEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        }
        await sub.save();
      }

      await Notification.create({
        businessId: payment.businessId,
        targetRole: "owner",
        type: "system",
        title: "GoPayFast Payment Verified",
        message: `Your payment for ${payment.planName} (${payment.paymentCurrency} ${payment.paymentAmount.toLocaleString()}) succeeded and your subscription is active.`,
        linkHref: "/app/settings/subscription",
      }).catch(() => {});

      await ActivityLog.create({
        scope: "saas_admin",
        businessId: payment.businessId,
        actorEmail: "gopayfast-webhook",
        action: "payment.gopayfast_verified",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: { transactionId: payload.transactionId, billingType },
      });

      if (biz) {
        await sendTransactionalEmail({
          to: biz.email,
          eventType: "payment_success",
          subject: `GoPayFast Payment Confirmed — ${payment.planName}`,
          heading: "Payment Confirmed & Plan Activated",
          bodyLines: [
            `Your GoPayFast payment for ${payment.planName} has been verified.`,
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
    } else if (
      status === "FAILED" ||
      status === "CANCELLED" ||
      status === "EXPIRED"
    ) {
      if (payment.paymentStatus === "paid" || payment.paymentStatus === "failed") {
        return NextResponse.json({ received: true, idempotent: true });
      }

      const reason =
        payload.failureReason || `GoPayFast transaction ${status.toLowerCase()}.`;
      payment.paymentStatus = status === "CANCELLED" ? "cancelled" : "failed";
      payment.reviewNotes = reason.slice(0, 500);
      await payment.save();

      await Notification.create({
        businessId: payment.businessId,
        targetRole: "owner",
        type: "system",
        title: "GoPayFast Payment Failed",
        message: `Your GoPayFast payment for ${payment.planName} did not complete: ${reason}`,
        linkHref: "/checkout",
      }).catch(() => {});

      if (biz) {
        await sendTransactionalEmail({
          to: biz.email,
          eventType: "payment_failed",
          subject: "INVENTOVEN GoPayFast Payment Not Completed",
          heading: "Payment Not Completed",
          bodyLines: [
            `Your GoPayFast attempt for ${payment.planName} returned status ${status}: ${reason}`,
            "You can retry checkout or submit a manual transfer at any time.",
          ],
          businessId: biz._id,
          userId: payment.userId,
          businessName: biz.name,
          planName: payment.planName,
          actionLabel: "Return to Checkout",
          actionUrl: `/checkout?plan=${encodeURIComponent(payment.planCode)}`,
        });
      }

      await ActivityLog.create({
        scope: "saas_admin",
        businessId: payment.businessId,
        actorEmail: "gopayfast-webhook",
        action: "payment.gopayfast_failed",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: { status, reason },
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("GoPayFast webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 400 });
  }
}
