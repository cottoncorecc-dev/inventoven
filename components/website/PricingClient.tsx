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
import { HomeReveal } from "@/components/website/HomeReveal";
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
    const isHighlighted = isUnifiedRecurring || plan.code.includes("premium");
    const cycleSuffix =
      plan.billingType === "monthly"
        ? " / month"
        : plan.billingType === "yearly"
        ? " / year"
        : " one-time";

    return (
      <article
        key={isUnifiedRecurring ? "unified-recurring-plan" : plan.code}
        className={`group flex flex-col justify-between rounded-[24px] p-6 sm:p-7 transition-all duration-200 hover:-translate-y-0.5 ${
          isHighlighted
            ? "border-2 border-[#2563EB] bg-[#141920]"
            : "border border-[#262E38] bg-[#141920] hover:border-[#3B82F6]/60"
        }`}
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#93C5FD]">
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

              <h2 className="mt-1.5 font-display text-xl font-medium tracking-[-0.02em] text-white">
                {isUnifiedRecurring ? "Business Subscription" : plan.name}
              </h2>
            </div>

            {isUnifiedRecurring && yearlySavingsLabel ? (
              <span className="rounded-full bg-[#1D4ED8] px-3 py-1 text-[11px] font-medium text-white shrink-0 whitespace-nowrap">
                {yearlySavingsLabel}
              </span>
            ) : !isUnifiedRecurring && plan.discountLabel ? (
              <span className="rounded-full bg-[#1D4ED8] px-3 py-1 text-[11px] font-medium text-white shrink-0 whitespace-nowrap">
                {plan.discountLabel}
              </span>
            ) : isLifetime ? (
              <span className="rounded-full border border-[#2C3540] bg-[#1C222B] px-3 py-1 text-[11px] font-medium text-slate-200 shrink-0 whitespace-nowrap">
                No Renewal Fee
              </span>
            ) : null}
          </div>

          {isUnifiedRecurring && hasBothRecurring ? (
            <div className="mt-4">
              <div
                role="group"
                aria-label="Select subscription billing period"
                className="grid grid-cols-2 gap-1 rounded-full border border-[#262E38] bg-[#0B0E11] p-1 text-xs"
              >
                <button
                  type="button"
                  aria-pressed={recurringCycle === "monthly"}
                  onClick={() => setRecurringCycle("monthly")}
                  className={`rounded-full py-1.5 font-medium transition-colors duration-150 ${
                    recurringCycle === "monthly"
                      ? "bg-[#2563EB] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  aria-pressed={recurringCycle === "yearly"}
                  onClick={() => setRecurringCycle("yearly")}
                  className={`rounded-full py-1.5 font-medium transition-colors duration-150 ${
                    recurringCycle === "yearly"
                      ? "bg-[#2563EB] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Yearly
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-5">
            <p className="font-display text-3xl font-medium tracking-[-0.02em] text-white tabular-nums">
              {formattedDisplay}
              <span className="text-sm font-normal text-slate-400">
                {cycleSuffix}
              </span>
            </p>
            {activeCurrency !== "PKR" ? (
              <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                Base: {formattedPKR}
                {cycleSuffix}
              </p>
            ) : null}
          </div>

          <div className="mt-4 rounded-xl border border-[#262E38] bg-[#0B0E11] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
            {isLifetime ? (
              <span>
                <strong className="text-white">7-day free trial</strong> available, or pay once via Buy Now with{" "}
                <strong className="text-white">no recurring charges</strong>.
              </span>
            ) : (
              <span>
                <strong className="text-white">7-day free trial:</strong> 0 charged today. Billed{" "}
                <strong className="text-white">{formattedDisplay}{cycleSuffix}</strong> after Day 7 unless cancelled, or purchase immediately.
              </span>
            )}
          </div>

          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            {plan.description}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#262E38] bg-[#0B0E11] p-3.5 text-xs">
            <div>
              <dt className="text-slate-400">Users</dt>
              <dd className="font-medium text-white mt-0.5">
                {plan.limits.users}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Branches</dt>
              <dd className="font-medium text-white mt-0.5">
                {plan.limits.branches || "1 branch"}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Products</dt>
              <dd className="font-medium text-white mt-0.5">
                {plan.limits.products || "Unlimited products"}
              </dd>
            </div>
          </dl>

          <ul className="mt-5 space-y-2.5 border-t border-[#262E38] pt-5">
            {plan.features.map((feat) => (
              <li
                key={feat}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200"
              >
                <FiCheck
                  className="h-4 w-4 shrink-0 text-[#60A5FA] mt-0.5"
                  aria-hidden="true"
                />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 space-y-2.5 pt-4 border-t border-[#262E38]">
          <Link
            href={`/register?plan=${encodeURIComponent(
              plan.code
            )}&intent=trial&currency=${activeCurrency}`}
            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-5 text-center text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
          >
            <span>Start 7-Day Free Trial</span>
            <FiArrowRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <Link
            href={`/checkout?plan=${encodeURIComponent(
              plan.code
            )}&currency=${activeCurrency}`}
            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[#2F3844] bg-[#0E1216] hover:bg-[#1E252F] hover:border-[#3B82F6]/60 px-5 text-center text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
          >
            <FiCreditCard className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
            <span>Buy Now</span>
          </Link>
        </div>
      </article>
    );
  };

  return (
    <div>
      {/* Dark Matte Pricing Showcase */}
      <section className="bg-[#0B0E11] text-white py-14 lg:py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-8 space-y-10">
          {/* Currency Selector Bar */}
          <HomeReveal className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-[20px] border border-[#262E38] bg-[#141920] p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <FiGlobe className="h-5 w-5 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-white">
                  Pricing Display Currency ({activeCurrency})
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Supported payment methods for {activeCurrency}:{" "}
                  <strong className="text-slate-200">
                    {providerLabels.length > 0
                      ? providerLabels.join(" & ")
                      : "Stripe"}
                  </strong>
                  . Every plan includes a 7-day free trial or instant Buy Now activation.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1 bg-[#0B0E11] border border-[#262E38] p-1 rounded-full shrink-0">
              {currencies.map((c) => {
                const active = activeCurrency === c.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCurrency(c.code)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-[#2563EB] text-white"
                        : "text-slate-300 hover:bg-[#1C222B] hover:text-white"
                    }`}
                  >
                    {c.code}
                  </button>
                );
              })}
            </div>
          </HomeReveal>

          {/* Plan Cards Grid */}
          <HomeReveal delayMs={60} className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-stretch">
            {activeRecurringPlan ? renderPlanCard(activeRecurringPlan, true) : null}
            {lifetimePlans.map((plan) => renderPlanCard(plan, false))}
            {otherPlans.map((plan) => renderPlanCard(plan, false))}
          </HomeReveal>

          {/* Purchase Options Notice */}
          <HomeReveal
            delayMs={90}
            className="rounded-[20px] border border-[#262E38] bg-[#141920] p-6 flex items-start gap-3.5"
          >
            <FiShield className="h-5 w-5 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs sm:text-sm text-slate-300 space-y-1">
              <p className="font-medium text-white">
                Two Independent Self-Service Options on Every Plan
              </p>
              <p className="leading-relaxed">
                <strong className="text-white">Start 7-Day Free Trial:</strong> Activate your selected plan immediately for 7 days with zero payment required today (first billing occurs only after Day 7 if you choose to continue).{" "}
                <strong className="text-white">Buy Now:</strong> Skip the wait and activate immediately via{" "}
                {activeCurrency === "PKR"
                  ? "GoPayFast or Manual Bank / Mobile Wallet Payment"
                  : "Stripe"}
                .
              </p>
            </div>
          </HomeReveal>
        </div>
      </section>

      {/* Light Comparison Matrix */}
      <section className="bg-white py-16 lg:py-20 border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <HomeReveal className="rounded-[24px] border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-6 py-6 bg-[#F8FAFC]">
              <p className="text-xs font-medium text-[#1D4ED8]">/Full Matrix</p>
              <h2 className="mt-1 flex items-center gap-2 font-display text-xl sm:text-2xl font-medium tracking-[-0.02em] text-[#111827]">
                <FiLayers className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
                <span>Plan Comparison Matrix</span>
              </h2>
              <p className="mt-1.5 text-sm text-[#525C66]">
                Compare all billing options, limits, and pricing dynamically across PKR, USD, EUR, GBP, AED, and SAR.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white text-xs font-medium text-[#475569] border-b border-[#E2E8F0]">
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
                <tbody className="divide-y divide-[#E2E8F0]">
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
                      <tr
                        key={plan.code}
                        className="hover:bg-[#F8FAFC] transition-colors"
                      >
                        <td className="px-6 py-4 font-medium text-[#111827] whitespace-nowrap">
                          {plan.name}
                        </td>
                        <td className="px-6 py-4 text-[#525C66] capitalize whitespace-nowrap">
                          {plan.billingType}
                        </td>
                        <td className="px-6 py-4 font-mono text-[#111827] tabular-nums whitespace-nowrap">
                          {formatMoney(plan.basePrice, "PKR", currencies)}
                          {suffix}
                        </td>
                        <td className="px-6 py-4 font-mono text-[#1D4ED8] font-medium tabular-nums whitespace-nowrap">
                          {formatMoney(displayVal, activeCurrency, currencies)}
                          {suffix}
                        </td>
                        <td className="px-6 py-4 text-[#525C66] whitespace-nowrap">
                          {plan.limits.users}
                        </td>
                        <td className="px-6 py-4 text-[#525C66] whitespace-nowrap">
                          {plan.limits.branches || "1 branch"}
                        </td>
                        <td className="px-6 py-4 text-[#525C66] whitespace-nowrap">
                          {plan.limits.products || "Unlimited products"}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <Link
                            href={`/checkout?plan=${encodeURIComponent(plan.code)}&currency=${activeCurrency}`}
                            className="inline-flex items-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-medium text-white transition-colors"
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
          </HomeReveal>
        </div>
      </section>

      {/* Light FAQs */}
      {faqs.length > 0 ? (
        <section className="bg-[#F8FAFC] py-16 lg:py-20">
          <div className="mx-auto max-w-4xl px-6 lg:px-8">
            <HomeReveal className="text-center mb-8">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8]">
                <FiHelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>/Billing Answers</span>
              </p>
              <h2 className="mt-1.5 font-display text-[28px] leading-[34px] sm:text-[34px] sm:leading-[40px] font-medium tracking-[-0.03em] text-[#111827]">
                Pricing &amp; Billing Questions
              </h2>
            </HomeReveal>

            <HomeReveal className="flex flex-col gap-3">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className={`bg-white rounded-2xl overflow-hidden transition-colors duration-150 ${
                      isOpen
                        ? "border border-[#1D4ED8]"
                        : "border border-[#E2E8F0] hover:border-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-[#F8FAFC] transition-colors duration-150"
                    >
                      <span className="font-display text-base font-medium text-[#111827]">
                        {item.q}
                      </span>
                      <FiChevronDown
                        className={`h-4 w-4 shrink-0 text-[#525C66] transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-[#1D4ED8]" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="px-6 pb-5 pt-3 border-t border-[#F1F5F9]">
                          <p className="text-sm sm:text-base text-[#525C66] leading-relaxed">
                            {item.a}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </HomeReveal>
          </div>
        </section>
      ) : null}
    </div>
  );
}
