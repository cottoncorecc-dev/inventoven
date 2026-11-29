import crypto from "crypto";
import mongoose from "mongoose";
import { TRIAL_DURATION_DAYS } from "@/config/constants";
import { ActivityLog } from "@/models/ActivityLog";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Notification } from "@/models/Notification";
import { Subscription, type ISubscription } from "@/models/Subscription";
import { SystemSetting } from "@/models/SystemSetting";
import type { SubscriptionStatus } from "@/types";

export interface TrialStatusSummary {
  status: SubscriptionStatus;
  hasActiveAccess: boolean;
  isTrial: boolean;
  isExpired: boolean;
  isLifetime: boolean;
  daysRemaining: number;
  hoursRemaining: number;
  trialStartAt: string | null;
  trialEndAt: string | null;
}

export function computeTrialStatus(
  sub: Pick<
    ISubscription,
    "status" | "trialStartAt" | "trialEndAt" | "currentPeriodEnd"
  > | null
): TrialStatusSummary {
  if (!sub) {
    return {
      status: "Expired",
      hasActiveAccess: false,
      isTrial: false,
      isExpired: true,
      isLifetime: false,
      daysRemaining: 0,
      hoursRemaining: 0,
      trialStartAt: null,
      trialEndAt: null,
    };
  }

  const now = Date.now();
  const trialStartAt = sub.trialStartAt ? new Date(sub.trialStartAt).toISOString() : null;
  const trialEndMs = sub.trialEndAt ? new Date(sub.trialEndAt).getTime() : 0;
  const trialEndAt = sub.trialEndAt ? new Date(sub.trialEndAt).toISOString() : null;

  if (sub.status === "Lifetime") {
    return {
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

  if (sub.status === "Active") {
    const periodEndMs = sub.currentPeriodEnd
      ? new Date(sub.currentPeriodEnd).getTime()
      : now + 86400000;
    const isPastPeriod = periodEndMs < now;
    return {
      status: isPastPeriod ? "Expired" : "Active",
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
  phone?: string;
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

  const eligibleForFreeTrial = autoActivate && !priorTrialBusiness;

  const business = await Business.create({
    name: input.businessName.trim(),
    slug: makeSlug(input.businessName),
    ownerId: input.userId,
    email: normalizedEmail,
    phone: normalizedPhone,
    defaultCurrency: "PKR",
    status: "active",
    trialUsed: true,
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
      ? `${configuredTrialDays}-Day Free Trial Activated`
      : "Workspace Created — Plan Required",
    message: eligibleForFreeTrial
      ? `Welcome to INVENTOVEN. Your ${configuredTrialDays}-day free trial is active until ${trialEndAt.toDateString()}.`
      : "Your workspace is ready. Prior trial history was detected; choose a subscription plan to unlock full access.",
    linkHref: "/pricing",
  }).catch(() => {});

  await ActivityLog.create({
    scope: "business",
    businessId: business._id,
    actorUserId: input.userId,
    actorEmail: normalizedEmail,
    action: eligibleForFreeTrial
      ? "workspace.trial_activated"
      : "workspace.created_trial_ineligible",
    resourceType: "Subscription",
    resourceId: String(subscription._id),
    details: {
      trialDurationDays: configuredTrialDays,
      eligibleForFreeTrial,
      trialEndAt: eligibleForFreeTrial ? trialEndAt.toISOString() : null,
    },
  });

  return { business, subscription, eligibleForFreeTrial };
}
