import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ActivityLog } from "@/models/ActivityLog";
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

    if (parsed.data.decision === "approved" && payment.subscriptionId) {
      const plan = await Plan.findOne({ code: payment.planCode }).lean();
      const subscription = await Subscription.findById(payment.subscriptionId);
      if (subscription) {
        const now = new Date();
        subscription.planId = plan?._id ?? subscription.planId;
        subscription.planCode = payment.planCode;
        subscription.status =
          plan?.billingType === "lifetime" ? "Lifetime" : "Active";
        subscription.currentPeriodStart = now;
        if (plan?.billingType !== "lifetime") {
          subscription.currentPeriodEnd = new Date(
            now.getTime() + 30 * 24 * 60 * 60 * 1000
          );
        } else {
          subscription.currentPeriodEnd = undefined;
        }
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
      linkHref: "/app/settings",
    }).catch(() => {});

    await ActivityLog.create({
      scope: "saas_admin",
      businessId: payment.businessId,
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: `payment.manual_${parsed.data.decision}`,
      resourceType: "Payment",
      resourceId: String(payment._id),
      details: { notes: parsed.data.notes ?? "" },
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
