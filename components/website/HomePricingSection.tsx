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
import {
  formatMoney,
  getPlanDisplayPrice,
} from "@/config/constants";
import type { WebsiteFaqItem } from "@/lib/website/content";
import type { PlanConfig } from "@/types";

export function HomePricingSection({ plans }: { plans: PlanConfig[] }) {
  const { currency, currencies } = useWebsiteCurrency();
  const [recurringCycle, setRecurringCycle] = useState<"monthly" | "yearly">("yearly");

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

  const renderCard = (plan: PlanConfig, isUnifiedRecurring = false) => {
    const convertedPrice = getPlanDisplayPrice(plan, currency, currencies);
    const formattedPrice = formatMoney(convertedPrice, currency, currencies);
    const isLifetime = plan.billingType === "lifetime";
    const suffix =
      plan.billingType === "monthly"
        ? "/month"
        : plan.billingType === "yearly"
        ? "/year"
        : " one-time";

    return (
      <div
        key={isUnifiedRecurring ? "home-unified-recurring" : plan.code}
        className={`flex flex-col justify-between rounded-xl border p-6 transition-colors duration-150 ${
          isLifetime
            ? "border-[#0F294A]/25 bg-[#F4F6F9]/80 hover:border-[#0F294A]/45 hover:bg-white"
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
                  ? "One-time lifetime"
                  : `${plan.billingType} billing`}
              </span>
            </span>

            {isUnifiedRecurring && yearlyPlan?.discountLabel ? (
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                {yearlyPlan.discountLabel}
              </span>
            ) : !isUnifiedRecurring && plan.discountLabel ? (
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                {plan.discountLabel}
              </span>
            ) : isLifetime ? (
              <span className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                No Renewal
              </span>
            ) : null}
          </div>

          <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
            {isUnifiedRecurring ? "Business Subscription" : plan.name}
          </h3>

          {isUnifiedRecurring && hasBothRecurring ? (
            <div
              role="group"
              aria-label="Toggle monthly or yearly billing"
              className="mt-3 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs"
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

          <p className="mt-4 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
            {formattedPrice}
            <span className="text-xs font-normal text-slate-500">{suffix}</span>
          </p>

          <p className="mt-1.5 text-[11px] font-medium text-slate-500">
            {isLifetime
              ? "7-day free trial or pay once with no recurring billing."
              : `7-day free trial (0 today), then ${formattedPrice}${suffix}.`}
          </p>

          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            {plan.description}
          </p>

          <ul className="mt-4 space-y-2 border-t border-slate-200 pt-4">
            {plan.features.slice(0, 4).map((feat) => (
              <li
                key={feat}
                className="flex items-start gap-2 text-xs text-slate-700"
              >
                <FiCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 space-y-2">
          <Link
            href={`/register?plan=${encodeURIComponent(
              plan.code
            )}&intent=trial&currency=${currency}`}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-semibold text-white hover:bg-[#1E3A5F] transition-colors duration-150"
          >
            <span>Start 7-Day Free Trial</span>
            <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={`/checkout?plan=${encodeURIComponent(
              plan.code
            )}&currency=${currency}`}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition-colors duration-150"
          >
            <FiCreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buy Now</span>
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
      {activeRecurringPlan ? renderCard(activeRecurringPlan, true) : null}
      {lifetimePlans.map((plan) => renderCard(plan, false))}
      {otherPlans.map((plan) => renderCard(plan, false))}
    </div>
  );
}

export function HomeFaqAccordion({ faqs }: { faqs: WebsiteFaqItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-6">
      {faqs.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="py-4">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 hover:text-[#1D4ED8]"
            >
              <span>{item.q}</span>
              <FiChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                  isOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {isOpen ? (
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                {item.a}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
