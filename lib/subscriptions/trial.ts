import crypto from "crypto";
import mongoose from "mongoose";
import { TRIAL_DURATION_DAYS } from "@/config/constants";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { ensureDefaultBusinessCatalog } from "@/lib/services/rbac";
import { ActivityLog } from "@/models/ActivityLog";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Notification } from "@/models/Notification";
import { Plan } from "@/models/Plan";
import { Subscription, type ISubscription } from "@/models/Subscription";
import { SystemSetting } from "@/models/SystemSetting";
import type { CurrencyCode, SubscriptionStatus } from "@/types";

export interface TrialStatusSummary {
  status: SubscriptionStatus;
  hasActiveAccess: boolean;
  isTrial: boolean;
  isExpired: boolean;
  isLifetime: boolean;
  planCode: string | null;
  planName: string | null;
  billingType: "monthly" | "yearly" | "lifetime" | null;
  daysRemaining: number;
  hoursRemaining: number;
  trialStartAt: string | null;
  trialEndAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  provider: string | null;
}

export function computeTrialStatus(
  sub: Pick<
    ISubscription,
    | "status"
    | "planCode"
    | "billingType"
    | "provider"
    | "trialStartAt"
    | "trialEndAt"
    | "currentPeriodStart"
    | "currentPeriodEnd"
    | "cancelAtPeriodEnd"
  > | null,
  planName?: string | null
): TrialStatusSummary {
  if (!sub) {
    return {
      status: "Expired",
      hasActiveAccess: false,
      isTrial: false,
      isExpired: true,
      isLifetime: false,
      planCode: null,
      planName: null,
      billingType: null,
      daysRemaining: 0,
      hoursRemaining: 0,
      trialStartAt: null,
      trialEndAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      provider: null,
    };
  }

  const now = Date.now();
  const trialStartAt = sub.trialStartAt ? new Date(sub.trialStartAt).toISOString() : null;
  const trialEndMs = sub.trialEndAt ? new Date(sub.trialEndAt).getTime() : 0;
  const trialEndAt = sub.trialEndAt ? new Date(sub.trialEndAt).toISOString() : null;
  const currentPeriodStart = sub.currentPeriodStart
    ? new Date(sub.currentPeriodStart).toISOString()
    : null;
  const currentPeriodEnd = sub.currentPeriodEnd
    ? new Date(sub.currentPeriodEnd).toISOString()
    : null;

  const baseInfo = {
    planCode: sub.planCode ?? null,
    planName: planName ?? null,
    billingType: sub.billingType ?? null,
    currentPeriodStart,
    currentPeriodEnd,
    cancelAtPeriodEnd: Boolean(sub.cancelAtPeriodEnd),
    provider: sub.provider ?? null,
  };

  if (sub.status === "Lifetime") {
    return {
      ...baseInfo,
      status: "Lifetime",
      hasActiveAccess: true,
      isTrial: false,
      isExpired: false,
      isLifetime: true,
      daysRemaining: 0,
      hoursRemaining: 0,
      trialStartAt,
      trialEndAt,
    };
  }

  if (sub.status === "Active" || (sub.status === "Cancelled" && sub.currentPeriodEnd)) {
    const periodEndMs = sub.currentPeriodEnd
      ? new Date(sub.currentPeriodEnd).getTime()
      : now + 86400000;
    const isPastPeriod = periodEndMs < now;
    const effectiveStatus: SubscriptionStatus = isPastPeriod
      ? "Expired"
      : sub.status === "Cancelled"
      ? "Cancelled"
      : "Active";

    return {
      ...baseInfo,
      status: effectiveStatus,
      hasActiveAccess: !isPastPeriod,
      isTrial: false,
      isExpired: isPastPeriod,
      isLifetime: false,
      daysRemaining: Math.max(0, Math.ceil((periodEndMs - now) / 86400000)),
      hoursRemaining: Math.max(0, Math.ceil((periodEndMs - now) / 3600000)),
      trialStartAt,
      trialEndAt,
    };
  }

  if (sub.status === "Trial") {
    const remainingMs = trialEndMs - now;
    const expired = remainingMs <= 0;
    return {
      ...baseInfo,
      status: expired ? "Expired" : "Trial",
      hasActiveAccess: !expired,
      isTrial: !expired,
      isExpired: expired,
      isLifetime: false,
      daysRemaining: expired ? 0 : Math.ceil(remainingMs / 86400000),
      hoursRemaining: expired ? 0 : Math.ceil(remainingMs / 3600000),
      trialStartAt,
      trialEndAt,
    };
  }

  return {
    ...baseInfo,
    status: sub.status,
    hasActiveAccess: false,
    isTrial: false,
    isExpired: sub.status === "Expired",
    isLifetime: false,
    daysRemaining: 0,
    hoursRemaining: 0,
    trialStartAt,
    trialEndAt,
  };
}

function buildTrialFingerprint(email: string, phone?: string): string {
  const normalizedPhone = (phone ?? "").replace(/\D/g, "");
  const raw = `${email.trim().toLowerCase()}|${normalizedPhone}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "business"}-${suffix}`;
}

export async function provisionBusinessWorkspaceWithTrial(input: {
  userId: mongoose.Types.ObjectId;
  email: string;
  businessName: string;
  businessType?: string;
  phone?: string;
  country?: string;
  defaultCurrency?: CurrencyCode;
  address?: string;
  selectedPlanCode?: string;
  skipTrialActivation?: boolean;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedPhone = input.phone?.trim();
  const fingerprint = buildTrialFingerprint(normalizedEmail, normalizedPhone);

  const trialSettingDoc = await SystemSetting.findOne({
    key: "trial_settings",
  }).lean();
  const configuredTrialDays =
    typeof (trialSettingDoc?.value as { trialDurationDays?: number } | undefined)
      ?.trialDurationDays === "number" &&
    (trialSettingDoc?.value as { trialDurationDays: number }).trialDurationDays > 0
      ? (trialSettingDoc?.value as { trialDurationDays: number }).trialDurationDays
      : TRIAL_DURATION_DAYS;

  const autoActivate =
    (trialSettingDoc?.value as { autoActivateOnRegistration?: boolean } | undefined)
      ?.autoActivateOnRegistration ?? true;

  const preventRepeat =
    (trialSettingDoc?.value as { preventRepeatTrials?: boolean } | undefined)
      ?.preventRepeatTrials ?? true;

  const priorTrialBusiness = preventRepeat
    ? await Business.findOne({
        $or: [
          { email: normalizedEmail, trialUsed: true },
          ...(normalizedPhone
            ? [{ phone: normalizedPhone, trialUsed: true }]
            : []),
          { trialFingerprint: fingerprint, trialUsed: true },
        ],
      }).lean()
    : null;

  const eligibleForFreeTrial =
    !input.skipTrialActivation && autoActivate && !priorTrialBusiness;

  const targetPlan = input.selectedPlanCode
    ? await Plan.findOne({ code: input.selectedPlanCode, isActive: true }).lean()
    : await Plan.findOne({ code: "monthly_5000", isActive: true }).lean();

  const business = await Business.create({
    name: input.businessName.trim(),
    slug: makeSlug(input.businessName),
    businessType: input.businessType?.trim() || "Wholesale Distribution",
    ownerId: input.userId,
    email: normalizedEmail,
    phone: normalizedPhone,
    country: input.country?.trim() || "Pakistan",
    address: input.address?.trim() || undefined,
    defaultCurrency: input.defaultCurrency || "PKR",
    status: "active",
    trialUsed: eligibleForFreeTrial || Boolean(priorTrialBusiness),
    trialFingerprint: fingerprint,
  });

  await BusinessMembership.create({
    businessId: business._id,
    userId: input.userId,
    role: "owner",
    permissions: ["*"],
    status: "active",
  });

  const now = new Date();
  const trialEndAt = new Date(
    now.getTime() + configuredTrialDays * 24 * 60 * 60 * 1000
  );

  const subscription = await Subscription.create({
    businessId: business._id,
    planId: targetPlan?._id,
    planCode: targetPlan?.code,
    billingType: targetPlan?.billingType,
    status: eligibleForFreeTrial ? "Trial" : "Pending Payment",
    trialStartAt: eligibleForFreeTrial ? now : undefined,
    trialEndAt: eligibleForFreeTrial ? trialEndAt : undefined,
    autoRenew: false,
  });

  await Notification.create({
    businessId: business._id,
    targetRole: "owner",
    type: "system",
    title: eligibleForFreeTrial
      ? `Your ${configuredTrialDays}-day free trial is active`
      : "Workspace Created — Plan Required",
    message: eligibleForFreeTrial
      ? `Welcome to INVENTOVEN. Plan: ${targetPlan?.name || "INVENTOVEN Workspace"}. Trial active until ${trialEndAt.toDateString()}.`
      : "Your workspace is ready. Complete plan checkout to activate full access.",
    linkHref: eligibleForFreeTrial ? "/app/settings/subscription" : "/checkout",
  }).catch(() => {});

  await ActivityLog.create({
    scope: "business",
    businessId: business._id,
    actorUserId: input.userId,
    actorEmail: normalizedEmail,
    action: eligibleForFreeTrial
      ? "workspace.trial_activated"
      : "workspace.created_pending_payment",
    resourceType: "Subscription",
    resourceId: String(subscription._id),
    details: {
      planCode: targetPlan?.code ?? null,
      trialDurationDays: configuredTrialDays,
      eligibleForFreeTrial,
      trialEndAt: eligibleForFreeTrial ? trialEndAt.toISOString() : null,
    },
  });

  await ensureDefaultBusinessCatalog(business._id);

  // Record welcome & trial activation emails cleanly
  await sendTransactionalEmail({
    to: normalizedEmail,
    eventType: "welcome",
    subject: "Welcome to INVENTOVEN by Devntom Solutions",
    heading: `Welcome to INVENTOVEN, ${business.name}`,
    bodyLines: [
      "Your multi-tenant wholesale workspace has been created.",
      "You can now configure products, batches, suppliers, POS, customers, and team roles.",
    ],
    businessId: business._id,
    userId: input.userId,
    businessName: business.name,
    planName: targetPlan?.name || "Monthly Plan",
    actionLabel: "Open Workspace",
    actionUrl: "/app/dashboard",
  });

  if (eligibleForFreeTrial) {
    await sendTransactionalEmail({
      to: normalizedEmail,
      eventType: "trial_activated",
      subject: `Your ${configuredTrialDays}-day INVENTOVEN free trial is active`,
      heading: `${configuredTrialDays}-Day Free Trial Activated`,
      bodyLines: [
        `Your free trial for ${targetPlan?.name || "INVENTOVEN"} is active immediately.`,
        `Trial period: ${now.toDateString()} to ${trialEndAt.toDateString()}.`,
        "You can upgrade directly at any time without losing workspace data.",
      ],
      businessId: business._id,
      userId: input.userId,
      businessName: business.name,
      planName: targetPlan?.name || "Monthly Plan",
      amountLabel: "PKR 0 (7-Day Free Trial)",
      actionLabel: "Manage Subscription",
      actionUrl: "/app/settings/subscription",
    });
  }

  return { business, subscription, eligibleForFreeTrial, selectedPlan: targetPlan };
}

export async function evaluateTrialReminderForBusiness(
  businessId: mongoose.Types.ObjectId | string
): Promise<void> {
  const sub = await Subscription.findOne({ businessId });
  if (!sub || sub.status !== "Trial" || !sub.trialEndAt) return;

  const now = Date.now();
  const remainingMs = new Date(sub.trialEndAt).getTime() - now;
  const daysLeft = Math.ceil(remainingMs / 86400000);

  const biz = await Business.findById(businessId).lean();
  if (!biz) return;

  if (remainingMs <= 0) {
    const expiredUpdate = await Subscription.findOneAndUpdate(
      { _id: sub._id, status: "Trial" },
      { $set: { status: "Expired", "reminderFlags.expiredSent": true } },
      { new: false }
    ).lean();

    if (expiredUpdate && !expiredUpdate.reminderFlags?.expiredSent) {
      await Notification.create({
        businessId: biz._id,
        targetRole: "owner",
        type: "system",
        title: "7-Day Free Trial Expired",
        message:
          "Your free trial has ended. All your business data is preserved — choose a plan to restore full access.",
        linkHref: "/app/settings/subscription",
      }).catch(() => {});

      await sendTransactionalEmail({
        to: biz.email,
        eventType: "trial_expired",
        subject: "Your INVENTOVEN 7-day free trial has expired",
        heading: "Free Trial Expired — Workspace Data Preserved",
        bodyLines: [
          "Your 7-day free trial has ended and operational modules are temporarily restricted.",
          "All your products, customers, batches, and invoices remain safely stored.",
          "Choose a plan in billing to restore immediate access.",
        ],
        businessId: biz._id,
        businessName: biz.name,
        planName: sub.planCode || "Trial Plan",
        actionLabel: "Restore Access Now",
        actionUrl: "/checkout",
      });
    }
    return;
  }

  if (daysLeft <= 1 && !sub.reminderFlags?.oneDaySent) {
    await Subscription.updateOne(
      { _id: sub._id, "reminderFlags.oneDaySent": { $ne: true } },
      { $set: { "reminderFlags.oneDaySent": true } }
    );
    await Notification.create({
      businessId: biz._id,
      targetRole: "owner",
      type: "system",
      title: "Trial Ending Tomorrow",
      message:
        "1 day remaining in your INVENTOVEN free trial. Upgrade now to avoid service interruption.",
      linkHref: "/checkout",
    }).catch(() => {});
    await sendTransactionalEmail({
      to: biz.email,
      eventType: "trial_1day",
      subject: "INVENTOVEN Trial Ending Tomorrow",
      heading: "1 Day Remaining in Your Free Trial",
      bodyLines: [
        "Your 7-day free trial ends tomorrow.",
        "Complete checkout now to continue uninterrupted operations.",
      ],
      businessId: biz._id,
      businessName: biz.name,
      planName: sub.planCode || "Trial Plan",
      actionLabel: "Upgrade Plan",
      actionUrl: "/checkout",
    });
  } else if (daysLeft <= 3 && !sub.reminderFlags?.threeDaySent) {
    await Subscription.updateOne(
      { _id: sub._id, "reminderFlags.threeDaySent": { $ne: true } },
      { $set: { "reminderFlags.threeDaySent": true } }
    );
    await Notification.create({
      businessId: biz._id,
      targetRole: "owner",
      type: "system",
      title: "3 Days Remaining in Free Trial",
      message: `You have ${daysLeft} days left in your free trial. Explore plans whenever you're ready to upgrade.`,
      linkHref: "/checkout",
    }).catch(() => {});
    await sendTransactionalEmail({
      to: biz.email,
      eventType: "trial_3days",
      subject: "3 Days Left in Your INVENTOVEN Free Trial",
      heading: "Your Free Trial Ends in 3 Days",
      bodyLines: [
        `Your INVENTOVEN free trial expires in ${daysLeft} day(s).`,
        "Choose Monthly, Yearly, or Lifetime licensing at any time to keep full workspace access.",
      ],
      businessId: biz._id,
      businessName: biz.name,
      planName: sub.planCode || "Trial Plan",
      actionLabel: "View Plans",
      actionUrl: "/pricing",
    });
  }
}
