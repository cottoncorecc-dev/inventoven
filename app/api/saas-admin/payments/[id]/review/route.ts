import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { ActivityLog } from "@/models/ActivityLog";
import { Business } from "@/models/Business";
import { Notification } from "@/models/Notification";
import { Payment } from "@/models/Payment";
import { Plan } from "@/models/Plan";
import { Subscription } from "@/models/Subscription";

const reviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "SaaS Admin access required." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid payment ID." }, { status: 400 });
    }
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review payload." },
        { status: 400 }
      );
    }

    const payment = await Payment.findById(id);
    if (!payment) {
      return NextResponse.json({ error: "Payment record not found." }, { status: 404 });
    }

    if (payment.paymentStatus !== "pending_approval") {
      return NextResponse.json(
        { error: "Only pending approval manual payments can be reviewed." },
        { status: 409 }
      );
    }

    payment.paymentStatus = parsed.data.decision;
    payment.reviewedBy = auth.admin._id;
    payment.reviewedAt = new Date();
    payment.reviewNotes = parsed.data.notes || undefined;
    await payment.save();

    const biz = await Business.findById(payment.businessId).lean();
    const plan = await Plan.findOne({ code: payment.planCode }).lean();
    const billingType = plan?.billingType ?? payment.billingType ?? "monthly";

    if (parsed.data.decision === "approved" && payment.subscriptionId) {
      const subscription = await Subscription.findById(payment.subscriptionId);
      if (subscription) {
        const now = new Date();
        subscription.planId = plan?._id ?? subscription.planId;
        subscription.planCode = payment.planCode;
        subscription.billingType = billingType;
        subscription.provider = "manual_bank_transfer";
        subscription.status = billingType === "lifetime" ? "Lifetime" : "Active";
        subscription.cancelAtPeriodEnd = false;
        subscription.autoRenew = false;
        subscription.currentPeriodStart = now;
        if (billingType === "lifetime") {
          subscription.currentPeriodEnd = undefined;
        } else {
          const days = billingType === "yearly" ? 365 : 30;
          subscription.currentPeriodEnd = new Date(
            now.getTime() + days * 24 * 60 * 60 * 1000
          );
        }
        await subscription.save();
      }
    } else if (parsed.data.decision === "rejected" && payment.subscriptionId) {
      const subscription = await Subscription.findById(payment.subscriptionId);
      if (subscription && subscription.status === "Pending Approval") {
        subscription.status = biz?.trialUsed ? "Expired" : "Pending Payment";
        await subscription.save();
      }
    }

    await Notification.create({
      businessId: payment.businessId,
      targetRole: "owner",
      type: "system",
      title:
        parsed.data.decision === "approved"
          ? "Subscription Payment Approved"
          : "Manual Payment Rejected",
      message:
        parsed.data.decision === "approved"
          ? `Your payment for ${payment.planName} (${payment.paymentCurrency} ${payment.paymentAmount.toLocaleString()}) was approved and your subscription is now active.`
          : `Your manual payment for ${payment.planName} was rejected.${
              parsed.data.notes ? ` Reason: ${parsed.data.notes}` : ""
            }`,
      linkHref: "/app/settings/subscription",
    }).catch(() => {});

    if (biz) {
      await sendTransactionalEmail({
        to: biz.email,
        eventType:
          parsed.data.decision === "approved" ? "manual_approved" : "manual_rejected",
        subject:
          parsed.data.decision === "approved"
            ? `Manual Payment Approved — ${payment.planName}`
            : `Action Required: Manual Payment Rejected — ${payment.planName}`,
        heading:
          parsed.data.decision === "approved"
            ? "Payment Approved & Subscription Activated"
            : "Manual Payment Proof Rejected",
        bodyLines:
          parsed.data.decision === "approved"
            ? [
                `Your manual payment proof (${payment.manualReference || "Bank Transfer"}) has been verified and approved.`,
                billingType === "lifetime"
                  ? "Your Lifetime License is now active."
                  : `Your ${billingType} subscription is now active.`,
              ]
            : [
                `Your manual payment submission (${payment.manualReference || ""}) could not be verified.`,
                parsed.data.notes
                  ? `Reviewer note: ${parsed.data.notes}`
                  : "Please review your transfer details and submit a clear receipt on checkout.",
              ],
        businessId: biz._id,
        userId: payment.userId,
        businessName: biz.name,
        planName: payment.planName,
        amountLabel: `${payment.paymentCurrency} ${payment.paymentAmount.toLocaleString()}`,
        actionLabel:
          parsed.data.decision === "approved" ? "Open Workspace" : "Submit New Payment",
        actionUrl:
          parsed.data.decision === "approved" ? "/app/dashboard" : "/checkout",
      });
    }

    await ActivityLog.create({
      scope: "saas_admin",
      businessId: payment.businessId,
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: `payment.manual_${parsed.data.decision}`,
      resourceType: "Payment",
      resourceId: String(payment._id),
      details: { notes: parsed.data.notes ?? "", billingType },
    });

    return NextResponse.json({
      message: `Manual payment ${parsed.data.decision}.`,
      paymentStatus: payment.paymentStatus,
    });
  } catch (err) {
    console.error("Manual payment review error:", err);
    return NextResponse.json(
      { error: "Unable to process payment review." },
      { status: 500 }
    );
  }
}
