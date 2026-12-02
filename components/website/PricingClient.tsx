"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  FiArrowRight,
  FiAward,
  FiCheck,
  FiChevronDown,
  FiClock,
  FiCreditCard,
  FiGlobe,
  FiHelpCircle,
  FiLayers,
  FiShield,
} from "react-icons/fi";
import { useWebsiteCurrency } from "@/components/website/CurrencyContext";
import {
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
  PROVIDER_SETTLEMENT_CURRENCIES,
  formatMoney,
  getPlanDisplayPrice,
} from "@/config/constants";
import type { WebsiteFaqItem } from "@/lib/website/content";
import type { CurrencyCode, CurrencyConfig, PlanConfig } from "@/types";

export function PricingClient({
  plans = DEFAULT_PLANS,
  currencies = DEFAULT_CURRENCIES,
  faqs = [],
}: {
  plans?: PlanConfig[];
  currencies?: CurrencyConfig[];
  faqs?: WebsiteFaqItem[];
}) {
  const { currency: headerCurrency, setCurrency } = useWebsiteCurrency();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [recurringCycle, setRecurringCycle] = useState<"monthly" | "yearly">("yearly");

  const activeCurrency: CurrencyCode = currencies.some(
    (c) => c.code === headerCurrency
  )
    ? headerCurrency
    : "PKR";

  const selectedCurrencyMeta = currencies.find((c) => c.code === activeCurrency);
  const allowedProviders = selectedCurrencyMeta?.supportedProviders ?? [];
  const providerLabels = allowedProviders.map(
    (p) => PROVIDER_SETTLEMENT_CURRENCIES[p]?.label || p
  );

  const { monthlyPlan, yearlyPlan, lifetimePlans, otherPlans } = useMemo(() => {
    const monthly = plans.find((p) => p.billingType === "monthly");
    const yearly = plans.find((p) => p.billingType === "yearly");
    const lifetime = plans.filter((p) => p.billingType === "lifetime");
    const others = plans.filter(
      (p) =>
        p.billingType !== "monthly" &&
        p.billingType !== "yearly" &&
        p.billingType !== "lifetime"
    );
    return {
      monthlyPlan: monthly,
      yearlyPlan: yearly,
      lifetimePlans: lifetime,
      otherPlans: others,
    };
  }, [plans]);

  const activeRecurringPlan =
    recurringCycle === "yearly"
      ? yearlyPlan ?? monthlyPlan
      : monthlyPlan ?? yearlyPlan;

  const hasBothRecurring = Boolean(monthlyPlan && yearlyPlan);

  const yearlySavingsLabel = useMemo(() => {
    if (!monthlyPlan || !yearlyPlan) return yearlyPlan?.discountLabel;
    if (yearlyPlan.discountLabel) return yearlyPlan.discountLabel;
    const annualAtMonthly =
      getPlanDisplayPrice(monthlyPlan, activeCurrency, currencies) * 12;
    const yearlyVal = getPlanDisplayPrice(yearlyPlan, activeCurrency, currencies);
    const saved = Math.max(0, annualAtMonthly - yearlyVal);
    return saved > 0
      ? `Save ${formatMoney(saved, activeCurrency, currencies)} / yr`
      : undefined;
  }, [monthlyPlan, yearlyPlan, activeCurrency, currencies]);

  const renderPlanCard = (plan: PlanConfig, isUnifiedRecurring = false) => {
    const displayPrice = getPlanDisplayPrice(plan, activeCurrency, currencies);
    const formattedDisplay = formatMoney(displayPrice, activeCurrency, currencies);
    const baseEffectivePKR = getPlanDisplayPrice(plan, "PKR", currencies);
    const formattedPKR = formatMoney(baseEffectivePKR, "PKR", currencies);
    const isLifetime = plan.billingType === "lifetime";
    const cycleSuffix =
      plan.billingType === "monthly"
        ? " / month"
        : plan.billingType === "yearly"
        ? " / year"
        : " one-time";

    return (
      <div
        key={isUnifiedRecurring ? "unified-recurring-plan" : plan.code}
        className={`flex flex-col justify-between rounded-xl border p-6 transition-colors duration-150 ${
          isLifetime
            ? "border-[#0F294A]/25 bg-slate-50/70 hover:border-[#0F294A]/45"
            : "border-[#1D4ED8]/30 bg-white hover:border-[#1D4ED8]/60 shadow-xs"
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${
                isLifetime ? "text-[#0F294A]" : "text-[#1D4ED8]"
              }`}
            >
              {isLifetime ? (
                <FiAward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <FiClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isLifetime
                  ? "One-Time Lifetime License"
                  : plan.billingType === "yearly"
                  ? "Annual Subscription"
                  : "Monthly Subscription"}
              </span>
            </span>

            {isUnifiedRecurring && yearlySavingsLabel ? (
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                {yearlySavingsLabel}
              </span>
            ) : !isUnifiedRecurring && plan.discountLabel ? (
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                {plan.discountLabel}
              </span>
            ) : isLifetime ? (
              <span className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                No Renewal Fee
              </span>
            ) : null}
          </div>

          <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
            {isUnifiedRecurring ? "Business Subscription" : plan.name}
          </h2>

          {/* Unified Monthly / Yearly Segmented Billing Toggle inside Card */}
          {isUnifiedRecurring && hasBothRecurring ? (
            <div className="mt-3">
              <div
                role="group"
                aria-label="Select subscription billing period"
                className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs"
              >
                <button
                  type="button"
                  aria-pressed={recurringCycle === "monthly"}
                  onClick={() => setRecurringCycle("monthly")}
                  className={`rounded-md py-1.5 font-semibold transition-colors ${
                    recurringCycle === "monthly"
                      ? "bg-[#0F294A] text-white shadow-xs"
                      : "text-slate-700 hover:bg-white hover:text-slate-900"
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
                      ? "bg-[#0F294A] text-white shadow-xs"
                      : "text-slate-700 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  Yearly
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <p className="font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
              {formattedDisplay}
              <span className="text-xs font-normal text-slate-500">
                {cycleSuffix}
              </span>
            </p>
            {activeCurrency !== "PKR" ? (
              <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                Base: {formattedPKR}
                {cycleSuffix}
              </p>
            ) : null}
          </div>

          {/* Clear Trial & Charge Disclosure */}
          <div
            className={`mt-3 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
              isLifetime
                ? "border-slate-200 bg-white text-slate-700"
                : "border-blue-100 bg-blue-50/70 text-slate-700"
            }`}
          >
            {isLifetime ? (
              <span>
                <strong>7-day free trial</strong> available, or pay once via Buy Now with{" "}
                <strong>no recurring charges</strong>.
              </span>
            ) : (
              <span>
                <strong>7-day free trial:</strong> 0 charged today. Billed{" "}
                <strong>{formattedDisplay}{cycleSuffix}</strong> after Day 7 unless cancelled, or purchase immediately.
              </span>
            )}
          </div>

          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            {plan.description}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-[#F4F6F9]/80 p-3.5 text-xs">
            <div>
              <dt className="text-slate-500">Users</dt>
              <dd className="font-semibold text-slate-900">
                {plan.limits.users}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Branches</dt>
              <dd className="font-semibold text-slate-900">
                {plan.limits.branches || "1 branch"}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-500">Products</dt>
              <dd className="font-semibold text-slate-900">
                {plan.limits.products || "Unlimited products"}
              </dd>
            </div>
          </dl>

          <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-5">
            {plan.features.map((feat) => (
              <li
                key={feat}
                className="flex items-start gap-2 text-xs text-slate-700"
              >
                <FiCheck className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 space-y-2.5 pt-4 border-t border-slate-100">
          <Link
            href={`/register?plan=${encodeURIComponent(
              plan.code
            )}&intent=trial&currency=${activeCurrency}`}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-center text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors duration-150 whitespace-nowrap"
          >
            <span>Start 7-Day Free Trial</span>
            <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={`/checkout?plan=${encodeURIComponent(
              plan.code
            )}&currency=${activeCurrency}`}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-center text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition-colors duration-150 whitespace-nowrap"
          >
            <FiCreditCard className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Buy Now</span>
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-12">
      {/* Currency Selector Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <FiGlobe className="h-5 w-5 text-[#0F294A] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Pricing Display Currency ({activeCurrency})
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supported payment methods for {activeCurrency}:{" "}
              <strong className="text-slate-700">
                {providerLabels.length > 0
                  ? providerLabels.join(" & ")
                  : "Stripe"}
              </strong>
              . Every plan includes a 7-day free trial or instant Buy Now activation.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg shrink-0">
          {currencies.map((c) => {
            const active = activeCurrency === c.code;
            return (
              <button
                key={c.code}
                type="button"
                aria-pressed={active}
                onClick={() => setCurrency(c.code)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#0F294A] text-white"
                    : "text-slate-700 hover:bg-white hover:text-slate-900"
                }`}
              >
                {c.code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Recurring Plan + Visually Distinct Lifetime Plans */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {activeRecurringPlan ? renderPlanCard(activeRecurringPlan, true) : null}
        {lifetimePlans.map((plan) => renderPlanCard(plan, false))}
        {otherPlans.map((plan) => renderPlanCard(plan, false))}
      </div>

      {/* Purchase Options Notice */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-6 flex items-start gap-3">
        <FiShield className="h-5 w-5 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs sm:text-sm text-slate-700 space-y-1">
          <p className="font-semibold text-[#0F294A]">
            Two Independent Self-Service Options on Every Plan
          </p>
          <p className="leading-relaxed">
            <strong>Start 7-Day Free Trial:</strong> Activate your selected plan immediately for 7 days with zero payment required today (first billing occurs only after Day 7 if you choose to continue).{" "}
            <strong>Buy Now:</strong> Skip the wait and activate immediately via{" "}
            {activeCurrency === "PKR"
              ? "GoPayFast or Manual Bank / Mobile Wallet Payment"
              : "Stripe"}
            .
          </p>
        </div>
      </div>

      {/* Plan Comparison Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900">
            <FiLayers className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>Plan Comparison Matrix</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Compare all billing options, limits, and pricing dynamically across PKR, USD, EUR, GBP, AED, and SAR.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Plan</th>
                <th className="px-6 py-3.5">Billing</th>
                <th className="px-6 py-3.5">Base Price (PKR)</th>
                <th className="px-6 py-3.5">Display Price ({activeCurrency})</th>
                <th className="px-6 py-3.5">Users</th>
                <th className="px-6 py-3.5">Branches</th>
                <th className="px-6 py-3.5">Products</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {plans.map((plan) => {
                const suffix =
                  plan.billingType === "monthly"
                    ? "/month"
                    : plan.billingType === "yearly"
                    ? "/year"
                    : " one-time";
                const displayVal = getPlanDisplayPrice(
                  plan,
                  activeCurrency,
                  currencies
                );
                return (
                  <tr key={plan.code} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-900 whitespace-nowrap">
                      {plan.name}
                    </td>
                    <td className="px-6 py-4 text-slate-600 capitalize whitespace-nowrap">
                      {plan.billingType}
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                      {formatMoney(plan.basePrice, "PKR", currencies)}
                      {suffix}
                    </td>
                    <td className="px-6 py-4 font-mono text-[#0F294A] font-semibold tabular-nums whitespace-nowrap">
                      {formatMoney(displayVal, activeCurrency, currencies)}
                      {suffix}
                    </td>
                    <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                      {plan.limits.users}
                    </td>
                    <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                      {plan.limits.branches || "1 branch"}
                    </td>
                    <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                      {plan.limits.products || "Unlimited products"}
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <Link
                        href={`/checkout?plan=${encodeURIComponent(plan.code)}&currency=${activeCurrency}`}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Select
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQs */}
      {faqs.length > 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900">
            <FiHelpCircle className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Pricing &amp; Billing Questions</span>
          </h2>
          <div className="mt-6 divide-y divide-slate-200">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 hover:text-[#1D4ED8] transition-colors"
                  >
                    <span>{item.q}</span>
                    <FiChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? (
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
