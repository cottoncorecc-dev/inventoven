import { NextRequest, NextResponse } from "next/server";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { verifyGoPayFastWebhookSignature } from "@/lib/payments/providers";
import { ActivityLog } from "@/models/ActivityLog";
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
      failureReason?: string;
    };

    if (!payload.paymentId) {
      return NextResponse.json({ received: true });
    }

    await connectDB();
    const payment = await Payment.findById(payload.paymentId);
    if (!payment || payment.provider !== "gopayfast") {
      return NextResponse.json({ received: true });
    }

    const status = (payload.status || "").toUpperCase();

    if (status === "SUCCESS") {
      if (payment.paymentStatus === "paid") {
        return NextResponse.json({ received: true, idempotent: true });
      }

      payment.paymentStatus = "paid";
      payment.providerTransactionId = payload.transactionId;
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
        title: "GoPayFast Payment Verified",
        message: `Your payment for ${payment.planName} (${payment.paymentCurrency} ${payment.paymentAmount.toLocaleString()}) succeeded and your subscription is active.`,
        linkHref: "/app/settings",
      }).catch(() => {});

      await ActivityLog.create({
        scope: "saas_admin",
        businessId: payment.businessId,
        actorEmail: "gopayfast-webhook",
        action: "payment.gopayfast_verified",
        resourceType: "Payment",
        resourceId: String(payment._id),
        details: { transactionId: payload.transactionId },
      });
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
      payment.paymentStatus = "failed";
      payment.reviewNotes = reason.slice(0, 500);
      await payment.save();

      await Notification.create({
        businessId: payment.businessId,
        targetRole: "owner",
        type: "system",
        title: "GoPayFast Payment Failed",
        message: `Your GoPayFast payment for ${payment.planName} failed: ${reason}`,
        linkHref: "/pricing",
      }).catch(() => {});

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
