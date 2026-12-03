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
} from "react-icons/fi";
import { useWebsiteCurrency } from "@/components/website/CurrencyContext";
import { formatMoney, getPlanDisplayPrice } from "@/config/constants";
import type { WebsiteFaqItem } from "@/lib/website/content";
import type { PlanConfig } from "@/types";

export function HomePricingSection({ plans }: { plans: PlanConfig[] }) {
  const { currency, currencies } = useWebsiteCurrency();
  const [recurringCycle, setRecurringCycle] = useState<"monthly" | "yearly">(
    "yearly"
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
      getPlanDisplayPrice(monthlyPlan, currency, currencies) * 12;
    const yearlyVal = getPlanDisplayPrice(yearlyPlan, currency, currencies);
    const saved = Math.max(0, annualAtMonthly - yearlyVal);
    return saved > 0
      ? `Save ${formatMoney(saved, currency, currencies)}/yr`
      : undefined;
  }, [monthlyPlan, yearlyPlan, currency, currencies]);

  const renderPlanCard = (plan: PlanConfig, isUnifiedRecurring = false) => {
    const convertedPrice = getPlanDisplayPrice(plan, currency, currencies);
    const formattedPrice = formatMoney(convertedPrice, currency, currencies);
    const isHighlighted = isUnifiedRecurring || plan.code.includes("premium");
    const isLifetime = plan.billingType === "lifetime";
    const suffix =
      plan.billingType === "monthly"
        ? "/month"
        : plan.billingType === "yearly"
        ? "/year"
        : " one-time";

    return (
      <article
        key={isUnifiedRecurring ? "unified-recurring-plan" : plan.code}
        className={`group rounded-[22px] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-0.5 ${
          isHighlighted
            ? "border-2 border-[#2563EB] bg-[#141920]"
            : "border border-[#262E38] bg-[#141920] hover:border-[#3B82F6]/60"
        }`}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#93C5FD]">
                {isLifetime ? (
                  <FiAward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <FiClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isLifetime
                    ? "One-Time License"
                    : plan.billingType === "yearly"
                    ? "Annual Billing"
                    : "Monthly Billing"}
                </span>
              </p>
              <h3 className="mt-1.5 font-display text-xl font-medium tracking-[-0.02em] text-white">
                {isUnifiedRecurring ? "Business Subscription" : plan.name}
              </h3>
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
                No Renewal
              </span>
            ) : null}
          </div>

          {isUnifiedRecurring && hasBothRecurring ? (
            <div
              role="group"
              aria-label="Select billing cycle"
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
          ) : null}

          <div>
            <p className="font-display text-3xl font-medium tracking-[-0.02em] text-white tabular-nums">
              {formattedPrice}
              <span className="text-sm font-normal text-slate-400 ml-1">
                {suffix}
              </span>
            </p>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              {isLifetime
                ? "7-day free trial included, or pay once for permanent access."
                : `7-day free trial (0 due today). First charge of ${formattedPrice}${suffix} starts after Day 7.`}
            </p>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {plan.description}
          </p>

          <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#262E38] bg-[#0B0E11] p-3 text-xs">
            <div>
              <dt className="text-slate-400">Users</dt>
              <dd className="font-medium text-white">{plan.limits.users}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Branches</dt>
              <dd className="font-medium text-white">
                {plan.limits.branches || "1 branch"}
              </dd>
            </div>
          </dl>

          <ul className="flex flex-col gap-2 border-t border-[#262E38] pt-4 text-sm text-slate-200">
            {plan.features.slice(0, 4).map((feat) => (
              <li key={feat} className="flex items-start gap-2.5">
                <FiCheck
                  className="h-4 w-4 shrink-0 text-[#60A5FA] mt-0.5"
                  aria-hidden="true"
                />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        <footer className="flex flex-col gap-2.5 pt-4 border-t border-[#262E38]">
          <Link
            href={`/register?plan=${encodeURIComponent(
              plan.code
            )}&intent=trial&currency=${currency}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
          >
            <span>Start 7-Day Free Trial</span>
            <FiArrowRight
              className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          <Link
            href={`/checkout?plan=${encodeURIComponent(
              plan.code
            )}&currency=${currency}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#2F3844] bg-[#0E1216] hover:bg-[#1E252F] hover:border-[#3B82F6]/60 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
          >
            <FiCreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Buy Now</span>
          </Link>
        </footer>
      </article>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-300">
          Switch between Monthly and Yearly billing or choose a one-time Lifetime license.
        </p>
        <span className="rounded-full border border-[#262E38] bg-[#141920] px-3.5 py-1 text-xs font-medium text-[#DBEAFE] tabular-nums">
          Currency: {currency}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {activeRecurringPlan ? renderPlanCard(activeRecurringPlan, true) : null}
        {lifetimePlans.map((plan) => renderPlanCard(plan, false))}
        {otherPlans.map((plan) => renderPlanCard(plan, false))}
      </div>

      <p className="text-center text-xs text-slate-400">
        7-day full-feature trial on every plan · Isolated business workspace · Pay with Stripe, GoPayFast, or Bank Transfer
      </p>
    </div>
  );
}

export function HomeFaqAccordion({ faqs }: { faqs: WebsiteFaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="flex flex-col gap-3">
      {faqs.map((item, idx) => {
        const isOpen = openIdx === idx;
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
              onClick={() => setOpenIdx(isOpen ? null : idx)}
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
    </div>
  );
}
