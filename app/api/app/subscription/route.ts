import { NextRequest, NextResponse } from "next/server";
import { requireApiCustomer } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { ActivityLog } from "@/models/ActivityLog";
import { Currency } from "@/models/Currency";
import { Notification } from "@/models/Notification";
import { Payment } from "@/models/Payment";
import { Plan } from "@/models/Plan";
import { Subscription } from "@/models/Subscription";

export async function GET(req: NextRequest) {
  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  await ensureBaseCatalogSeeded();

  const [sub, plans, currencies, payments] = await Promise.all([
    Subscription.findOne({ businessId: ctx.business._id }).lean(),
    Plan.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
    Currency.find({ isActive: true }).sort({ isDefault: -1, code: 1 }).lean(),
    Payment.find({ businessId: ctx.business._id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);

  const currentPlan = sub?.planCode
    ? plans.find((p) => p.code === sub.planCode) ?? null
    : null;

  return NextResponse.json({
    business: {
      id: String(ctx.business._id),
      name: ctx.business.name,
      email: ctx.business.email,
      defaultCurrency: ctx.business.defaultCurrency,
      country: ctx.business.country,
    },
    role: ctx.membership.role,
    subscriptionStatus: ctx.subscriptionStatus,
    subscription: sub
      ? {
          id: String(sub._id),
          status: sub.status,
          planCode: sub.planCode,
          billingType: sub.billingType,
          provider: sub.provider,
          trialStartAt: sub.trialStartAt,
          trialEndAt: sub.trialEndAt,
          currentPeriodStart: sub.currentPeriodStart,
          currentPeriodEnd: sub.currentPeriodEnd,
          cancelAtPeriodEnd: Boolean(sub.cancelAtPeriodEnd),
          cancelledAt: sub.cancelledAt,
          autoRenew: sub.autoRenew,
        }
      : null,
    currentPlan,
    plans,
    currencies,
    payments: payments.map((p) => ({
      id: String(p._id),
      planCode: p.planCode,
      planName: p.planName,
      billingType: p.billingType,
      provider: p.provider,
      manualChannel: p.manualChannel,
      displayCurrency: p.displayCurrency,
      displayAmount: p.displayAmount,
      paymentCurrency: p.paymentCurrency,
      paymentAmount: p.paymentAmount,
      paymentStatus: p.paymentStatus,
      reference: p.manualReference || p.providerTransactionId || String(p._id).slice(-8),
      senderName: p.senderName,
      receiptFilePath: p.receiptFilePath,
      reviewNotes: p.reviewNotes,
      createdAt: p.createdAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (ctx.membership.role !== "owner") {
    return NextResponse.json(
      { error: "Only the workspace owner can cancel subscription billing." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as { action?: string };
    if (body.action !== "cancel") {
      return NextResponse.json({ error: "Unsupported subscription action." }, { status: 400 });
    }

    const sub = await Subscription.findOne({ businessId: ctx.business._id });
    if (!sub) {
      return NextResponse.json({ error: "Subscription record not found." }, { status: 404 });
    }

    if (sub.status === "Lifetime") {
      return NextResponse.json(
        { error: "Lifetime licenses do not renew and cannot be cancelled." },
        { status: 400 }
      );
    }

    if (sub.status !== "Active" && sub.status !== "Trial") {
      return NextResponse.json(
        { error: "Only active recurring subscriptions or trials can be cancelled." },
        { status: 409 }
      );
    }

    // Cancel Stripe subscription at period end if linked
    if (
      sub.provider === "stripe" &&
      sub.stripeSubscriptionId &&
      process.env.STRIPE_SECRET_KEY?.trim()
    ) {
      const form = new URLSearchParams();
      form.set("cancel_at_period_end", "true");
      await fetch(
        `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(
          sub.stripeSubscriptionId
        )}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY.trim()}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        }
      ).catch(() => {});
    }

    sub.cancelAtPeriodEnd = true;
    sub.autoRenew = false;
    sub.cancelledAt = new Date();
    sub.status = "Cancelled";
    await sub.save();

    await Notification.create({
      businessId: ctx.business._id,
      targetRole: "owner",
      type: "system",
      title: "Subscription Cancellation Scheduled",
      message: sub.currentPeriodEnd
        ? `Auto-renewal stopped. Workspace access remains active until ${new Date(
            sub.currentPeriodEnd
          ).toDateString()}.`
        : "Your subscription cancellation has been recorded.",
      linkHref: "/app/settings/subscription",
    }).catch(() => {});

    await ActivityLog.create({
      scope: "business",
      businessId: ctx.business._id,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "subscription.cancelled",
      resourceType: "Subscription",
      resourceId: String(sub._id),
      details: {
        planCode: sub.planCode,
        currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
      },
    });

    await sendTransactionalEmail({
      to: ctx.business.email,
      eventType: "subscription_cancelled",
      subject: "INVENTOVEN Subscription Cancellation Confirmed",
      heading: "Subscription Cancellation Confirmed",
      bodyLines: [
        "Your recurring subscription auto-renewal has been cancelled.",
        sub.currentPeriodEnd
          ? `Your access will remain active through the end of your current billing period (${new Date(
              sub.currentPeriodEnd
            ).toDateString()}).`
          : "All your business records remain safely preserved.",
      ],
      businessId: ctx.business._id,
      userId: ctx.user._id,
      businessName: ctx.business.name,
      planName: sub.planCode || "Subscription Plan",
      actionLabel: "Manage Billing",
      actionUrl: "/app/settings/subscription",
    });

    return NextResponse.json({
      message: sub.currentPeriodEnd
        ? `Subscription cancelled. Access continues until ${new Date(
            sub.currentPeriodEnd
          ).toDateString()}.`
        : "Subscription cancelled successfully.",
    });
  } catch (err) {
    console.error("Subscription action error:", err);
    return NextResponse.json(
      { error: "Unable to update subscription right now." },
      { status: 500 }
    );
  }
}
