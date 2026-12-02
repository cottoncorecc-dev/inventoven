"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FiAlertTriangle,
  FiArrowUpRight,
  FiAward,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiFileText,
  FiShield,
} from "react-icons/fi";
import {
  ErrorStateCard,
  ModuleHeader,
  QuickLinkBar,
} from "@/components/business/modules/ui-helpers";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort, formatDateTime } from "@/lib/utils/format";

interface SubscriptionApiResponse {
  business: {
    id: string;
    name: string;
    email: string;
    defaultCurrency: string;
    country: string;
  };
  role: string;
  subscriptionStatus: {
    status: string;
    planCode: string | null;
    planName: string | null;
    billingType: string | null;
    isTrial: boolean;
    isExpired: boolean;
    isLifetime: boolean;
    hasActiveAccess: boolean;
    trialStartAt: string | null;
    trialEndAt: string | null;
    currentPeriodEnd: string | null;
    daysRemaining: number;
    hoursRemaining: number;
    cancelAtPeriodEnd: boolean;
  };
  subscription: {
    id: string;
    status: string;
    planCode: string | null;
    billingType: string | null;
    provider: string;
    trialStartAt: string | null;
    trialEndAt: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    cancelledAt: string | null;
    autoRenew: boolean;
  } | null;
  currentPlan: {
    code: string;
    name: string;
    billingType: "monthly" | "yearly" | "lifetime";
    basePrice: number;
    description: string;
    features: string[];
  } | null;
  plans: {
    code: string;
    name: string;
    billingType: "monthly" | "yearly" | "lifetime";
    basePrice: number;
    discountPercent?: number;
    discountLabel?: string;
    description: string;
    limits?: {
      users?: string;
      branches?: string;
      products?: string;
    };
  }[];
  currencies: {
    code: string;
    symbol: string;
    exchangeRateFromPKR: number;
  }[];
  payments: {
    id: string;
    planCode: string;
    planName: string;
    billingType: string;
    provider: string;
    manualChannel?: string;
    displayCurrency: string;
    displayAmount: number;
    paymentCurrency: string;
    paymentAmount: number;
    paymentStatus: string;
    reference: string;
    senderName?: string;
    receiptFilePath?: string;
    reviewNotes?: string;
    createdAt: string;
  }[];
}

const LINKS = [
  { label: "Business Profile", href: "/app/settings/profile" },
  { label: "Invoice & Policies", href: "/app/settings/invoice" },
  { label: "Terms & Conditions", href: "/app/settings/terms" },
  { label: "Backup & Recovery", href: "/app/settings/backup" },
  { label: "Subscription & Billing", href: "/app/settings/subscription" },
  { label: "Account Settings", href: "/app/settings/account" },
];

const PROVIDER_LABELS: Record<string, string> = {
  stripe: "Stripe",
  gopayfast: "GoPayFast",
  manual_bank_transfer: "Manual Bank / Wallet",
  trial: "7-Day Free Trial",
};

const PAYMENT_STATUS_STYLE: Record<string, string> = {
  paid: "bg-green-100 text-green-800 border-green-200",
  approved: "bg-green-100 text-green-800 border-green-200",
  pending_approval: "bg-amber-100 text-amber-800 border-amber-200",
  pending: "bg-blue-100 text-blue-800 border-blue-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  failed: "bg-red-100 text-red-800 border-red-200",
  cancelled: "bg-slate-100 text-slate-700 border-slate-200",
  refunded: "bg-slate-100 text-slate-700 border-slate-200",
};

export default function SubscriptionBillingWorkspace() {
  const { addToast } = useToast();
  const [data, setData] = useState<SubscriptionApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [recurringCycle, setRecurringCycle] = useState<"monthly" | "yearly">("yearly");

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/app/subscription", { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as SubscriptionApiResponse);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  async function handleConfirmCancel() {
    setCancelling(true);
    try {
      const res = await fetch("/api/app/subscription", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ action: "cancel" }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({
          type: "error",
          title: "Cancellation Failed",
          message: json.error || "Unable to cancel subscription.",
        });
      } else {
        addToast({
          type: "success",
          title: "Subscription Updated",
          message: json.message,
        });
        setCancelModalOpen(false);
        await loadBilling();
      }
    } finally {
      setCancelling(false);
    }
  }

  const { monthlyPlan, yearlyPlan, lifetimePlans, otherPlans } = useMemo(() => {
    const list = data?.plans ?? [];
    return {
      monthlyPlan: list.find((p) => p.billingType === "monthly"),
      yearlyPlan: list.find((p) => p.billingType === "yearly"),
      lifetimePlans: list.filter((p) => p.billingType === "lifetime"),
      otherPlans: list.filter(
        (p) =>
          p.billingType !== "monthly" &&
          p.billingType !== "yearly" &&
          p.billingType !== "lifetime"
      ),
    };
  }, [data?.plans]);

  if (loading) {
    return (
      <div className="space-y-6">
        <ModuleHeader
          breadcrumbs={[
            { label: "Workspace", href: "/app/dashboard" },
            { label: "Settings" },
            { label: "Subscription & Billing" },
          ]}
          title="Subscription & Billing"
          subtitle="Manage your INVENTOVEN plan, trial timeline, upgrades, and payment receipts."
        />
        <QuickLinkBar links={LINKS} activeHref="/app/settings/subscription" />
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 animate-pulse">
          <div className="h-5 w-48 rounded bg-slate-200" />
          <div className="h-4 w-72 rounded bg-slate-200" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-lg bg-slate-100" />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-pulse">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-56 rounded-xl border border-slate-200 bg-white p-5" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <ModuleHeader
          breadcrumbs={[
            { label: "Workspace", href: "/app/dashboard" },
            { label: "Settings" },
            { label: "Subscription & Billing" },
          ]}
          title="Subscription & Billing"
          subtitle="Manage your INVENTOVEN plan, trial timeline, upgrades, and payment receipts."
        />
        <QuickLinkBar links={LINKS} activeHref="/app/settings/subscription" />
        <ErrorStateCard
          message="Unable to load workspace subscription billing information right now."
          onRetry={() => void loadBilling()}
        />
      </div>
    );
  }

  const { business, role, subscriptionStatus, subscription, currencies, payments } = data;
  const bizCurrency =
    currencies.find((c) => c.code === business.defaultCurrency) ??
    currencies.find((c) => c.code === "PKR") ?? {
      code: "PKR",
      symbol: "PKR",
      exchangeRateFromPKR: 1,
    };

  const canCancel =
    role === "owner" &&
    !subscriptionStatus.isLifetime &&
    (subscriptionStatus.status === "Active" || subscriptionStatus.status === "Trial");

  const formatPlanPrice = (basePrice: number) => {
    const val =
      bizCurrency.code === "PKR"
        ? basePrice
        : Math.round(basePrice * bizCurrency.exchangeRateFromPKR * 100) / 100;
    return `${bizCurrency.symbol} ${val.toLocaleString()}`;
  };

  const activeRecurringPlan =
    recurringCycle === "yearly"
      ? yearlyPlan ?? monthlyPlan
      : monthlyPlan ?? yearlyPlan;
  const hasBothRecurring = Boolean(monthlyPlan && yearlyPlan);

  const renderPlanOptionCard = (
    p: SubscriptionApiResponse["plans"][number],
    isUnifiedRecurring = false
  ) => {
    const isCurrent = subscriptionStatus.planCode === p.code;
    const isLifetime = p.billingType === "lifetime";
    const suffix =
      p.billingType === "monthly"
        ? "/month"
        : p.billingType === "yearly"
        ? "/year"
        : " one-time";

    return (
      <div
        key={isUnifiedRecurring ? "sub-unified-recurring" : p.code}
        className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
          isCurrent
            ? "border-[#1D4ED8] bg-blue-50/40"
            : isLifetime
            ? "border-[#0F294A]/25 bg-slate-50/60"
            : "border-slate-200 bg-white"
        }`}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
              {isLifetime ? (
                <FiAward className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isLifetime ? "One-Time Lifetime" : `${p.billingType} billing`}</span>
            </span>
            {isUnifiedRecurring && yearlyPlan?.discountLabel ? (
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                {yearlyPlan.discountLabel}
              </span>
            ) : !isUnifiedRecurring && p.discountLabel ? (
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                {p.discountLabel}
              </span>
            ) : null}
          </div>

          <h4 className="font-display text-base font-bold text-[#0F294A]">
            {isUnifiedRecurring ? "Business Subscription" : p.name}
          </h4>

          {isUnifiedRecurring && hasBothRecurring ? (
            <div
              role="group"
              aria-label="Toggle monthly or yearly billing"
              className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs"
            >
              <button
                type="button"
                aria-pressed={recurringCycle === "monthly"}
                onClick={() => setRecurringCycle("monthly")}
                className={`rounded-md py-1.5 font-semibold transition-colors ${
                  recurringCycle === "monthly"
                    ? "bg-[#0F294A] text-white"
                    : "text-slate-700 hover:bg-white"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={recurringCycle === "yearly"}
                onClick={() => setRecurringCycle("yearly")}
                className={`rounded-md py-1.5 font-semibold transition-colors ${
                  recurringCycle === "yearly"
                    ? "bg-[#0F294A] text-white"
                    : "text-slate-700 hover:bg-white"
                }`}
              >
                Yearly
              </button>
            </div>
          ) : null}

          <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
            {formatPlanPrice(p.basePrice)}
            <span className="text-xs font-normal text-slate-500">{suffix}</span>
          </p>
          <p className="text-xs text-slate-600">{p.description}</p>
          <ul className="space-y-1 pt-1 text-[11px] text-slate-600">
            <li>• {p.limits?.users || "Flexible users"}</li>
            <li>• {p.limits?.branches || "Branch workspace"}</li>
            <li>• {p.limits?.products || "Unlimited products"}</li>
          </ul>
        </div>

        <Link
          href={`/checkout?plan=${encodeURIComponent(p.code)}&currency=${encodeURIComponent(
            bizCurrency.code
          )}`}
          className={`inline-flex h-10 w-full items-center justify-center rounded-lg px-3 text-center text-xs font-semibold transition-colors ${
            isCurrent
              ? "border border-[#1D4ED8] bg-white text-[#1D4ED8] hover:bg-blue-50"
              : "bg-[#0F294A] text-white hover:bg-[#1E3A5F]"
          }`}
        >
          {isCurrent && !subscriptionStatus.isTrial
            ? "Current Plan (Renew / Extend)"
            : "Upgrade / Switch Plan"}
        </Link>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Settings" },
          { label: "Subscription & Billing" },
        ]}
        title="Subscription & Billing"
        subtitle="Manage your INVENTOVEN plan, free trial timeline, upgrades, cancellation, and verified payment history."
        actions={
          <Link
            href={`/checkout?currency=${encodeURIComponent(bizCurrency.code)}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-semibold text-white hover:bg-[#1E3A5F] whitespace-nowrap"
          >
            <FiCreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upgrade or Buy Plan</span>
          </Link>
        }
      />
      <QuickLinkBar links={LINKS} activeHref="/app/settings/subscription" />

      {/* Current Subscription Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Current Plan
              </span>
              <span
                className={`rounded-md border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  subscriptionStatus.isLifetime
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : subscriptionStatus.isExpired || subscriptionStatus.status === "Payment Failed"
                    ? "border-red-200 bg-red-50 text-red-800"
                    : subscriptionStatus.isTrial
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-blue-200 bg-blue-50 text-blue-800"
                }`}
              >
                {subscriptionStatus.status}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F294A]">
              {subscriptionStatus.planName ||
                (subscriptionStatus.isTrial ? "7-Day Free Trial" : "Pending Plan Selection")}
            </h2>
            {subscriptionStatus.isTrial ? (
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
                <FiClock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Your 7-day free trial is active. {subscriptionStatus.daysRemaining} day(s) /{" "}
                  {subscriptionStatus.hoursRemaining} hr(s) remaining.
                </span>
              </p>
            ) : subscriptionStatus.isLifetime ? (
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                <FiShield className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Lifetime License – No recurring subscription payment.</span>
              </p>
            ) : subscriptionStatus.status === "Cancelled" ? (
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                <FiAlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  Auto-renewal has been cancelled.{" "}
                  {subscriptionStatus.currentPeriodEnd
                    ? `Access remains active until ${formatDateTime(subscriptionStatus.currentPeriodEnd)}.`
                    : "Your business data remains safely preserved."}
                </span>
              </p>
            ) : subscriptionStatus.isExpired ? (
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-red-700">
                <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Trial or billing period has expired. Purchase or renew a plan below to restore full
                  workspace access.
                </span>
              </p>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                <FiCheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Your INVENTOVEN subscription is active and in good standing.</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={`/checkout?plan=${encodeURIComponent(
                subscriptionStatus.planCode || "monthly_5000"
              )}&currency=${encodeURIComponent(bizCurrency.code)}`}
              className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-blue-800"
            >
              {subscriptionStatus.isLifetime
                ? "Switch / Upgrade Plan"
                : subscriptionStatus.isExpired
                ? "Restore Access Now"
                : "Upgrade / Renew Plan"}
            </Link>
            {canCancel ? (
              <button
                type="button"
                onClick={() => setCancelModalOpen(true)}
                className="inline-flex h-9 items-center rounded-lg border border-red-300 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Cancel Subscription
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-slate-500 font-medium">Billing Type</p>
            <p className="mt-1 font-semibold text-slate-900 capitalize">
              {subscriptionStatus.billingType || "Trial"}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-slate-500 font-medium">Payment Provider</p>
            <p className="mt-1 font-semibold text-slate-900">
              {PROVIDER_LABELS[subscription?.provider || "trial"] || subscription?.provider}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-slate-500 font-medium">
              {subscriptionStatus.trialStartAt ? "Trial Window" : "Current Period Start"}
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              {subscriptionStatus.trialStartAt
                ? `${formatDateShort(subscriptionStatus.trialStartAt)} → ${formatDateShort(
                    subscriptionStatus.trialEndAt
                  )}`
                : formatDateShort(subscription?.currentPeriodStart)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-slate-500 font-medium">
              {subscriptionStatus.isLifetime ? "License Renewal" : "Period End / Next Billing"}
            </p>
            <p className="mt-1 font-semibold text-slate-900">
              {subscriptionStatus.isLifetime
                ? "Never (Lifetime)"
                : subscriptionStatus.currentPeriodEnd
                ? formatDateShort(subscriptionStatus.currentPeriodEnd)
                : subscriptionStatus.trialEndAt
                ? formatDateShort(subscriptionStatus.trialEndAt)
                : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Plan Upgrade / Switch Grid */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#0F294A]">
              Available INVENTOVEN Plans ({bizCurrency.code})
            </h3>
            <p className="text-xs text-slate-600">
              Toggle Monthly or Yearly recurring billing, or choose a one-time Lifetime license with no recurring renewals.
            </p>
          </div>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0"
          >
            <span>Compare Full Plan Matrix</span>
            <FiArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {activeRecurringPlan ? renderPlanOptionCard(activeRecurringPlan, true) : null}
          {lifetimePlans.map((p) => renderPlanOptionCard(p, false))}
          {otherPlans.map((p) => renderPlanOptionCard(p, false))}
        </div>
      </div>

      {/* Billing & Payment History Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <FiFileText className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#0F294A]">
              Billing &amp; Payment History
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-500">{payments.length} transaction(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/90 uppercase text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                    {p.reference}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{p.planName}</p>
                    <p className="text-[11px] text-slate-500 capitalize">{p.billingType}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">
                      {p.provider === "manual_bank_transfer"
                        ? p.manualChannel === "wallet"
                          ? "Mobile Wallet"
                          : "Bank Transfer"
                        : PROVIDER_LABELS[p.provider] || p.provider}
                    </p>
                    {p.senderName ? (
                      <p className="text-[11px] text-slate-500">Sender: {p.senderName}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                    {p.paymentCurrency} {p.paymentAmount.toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        PAYMENT_STATUS_STYLE[p.paymentStatus] ||
                        "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {p.paymentStatus.replace("_", " ")}
                    </span>
                    {p.reviewNotes ? (
                      <p className="mt-1 text-[11px] text-red-700 max-w-xs">{p.reviewNotes}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-slate-500 tabular-nums">{formatDateShort(p.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/payment-verification?paymentId=${encodeURIComponent(p.id)}`}
                      className="font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
                    >
                      View Status
                    </Link>
                  </td>
                </tr>
              ))}
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No payments submitted yet. Start with your 7-day free trial or purchase a plan
                    above.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={cancelModalOpen}
        title="Cancel Recurring Subscription"
        description="Are you sure you want to stop recurring auto-renewal? Your workspace data will remain safely preserved, and paid access continues until the end of your current billing cycle."
        confirmLabel="Yes, Cancel Subscription"
        cancelLabel="Keep Active Plan"
        variant="danger"
        loading={cancelling}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelModalOpen(false)}
      />
    </div>
  );
}
