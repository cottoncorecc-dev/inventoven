"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FiCheck, FiChevronDown, FiGlobe } from "react-icons/fi";
import {
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
  convertFromPKR,
  formatMoney,
} from "@/config/constants";
import type { WebsiteFaqItem } from "@/lib/website/content";
import type { CurrencyCode, CurrencyConfig, PlanConfig } from "@/types";

const FALLBACK_FAQS: WebsiteFaqItem[] = [
  {
    q: "How does the 7-day free trial work?",
    a: "Eligible new business registrations automatically receive a 7-day free trial upon account creation without requiring manual approval. All your workspace configuration is preserved if the trial expires.",
  },
  {
    q: "Which currencies are supported for display and checkout?",
    a: "You can preview plan prices in PKR, USD, GBP, SAR, and AED. During checkout, INVENTOVEN clearly displays both your selected display currency and the actual payment settlement currency used by Stripe, GoPayFast, or Manual Bank Transfer.",
  },
  {
    q: "How are Manual Bank Transfer payments verified?",
    a: "When submitting a manual bank transfer, you upload your payment receipt screenshot and enter your transaction reference. Authorized Devntom Solutions administrators review and approve the payment before activating the subscription.",
  },
  {
    q: "Are plan prices and details configurable?",
    a: "Yes. Plan names, descriptions, limits, and currency pricing rules can be managed through the INVENTOVEN SaaS Super Admin Portal.",
  },
];

export function PricingClient({
  plans = DEFAULT_PLANS,
  currencies = DEFAULT_CURRENCIES,
  faqs = FALLBACK_FAQS,
}: {
  plans?: PlanConfig[];
  currencies?: CurrencyConfig[];
  faqs?: WebsiteFaqItem[];
}) {
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("PKR");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="space-y-16">
      {/* Currency Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <FiGlobe className="h-5 w-5 text-[#0F294A] shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Display Currency
            </p>
            <p className="text-xs text-slate-500">
              Default currency is PKR. Checkout displays exact settlement currency per payment provider.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          {currencies.map((c) => {
            const active = selectedCurrency === c.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => setSelectedCurrency(c.code)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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

      {/* Plan Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const convertedAmount = convertFromPKR(
            plan.basePrice,
            selectedCurrency,
            currencies
          );
          const formattedDisplay = formatMoney(
            convertedAmount,
            selectedCurrency,
            currencies
          );
          const formattedPKR = formatMoney(plan.basePrice, "PKR", currencies);

          return (
            <div
              key={plan.code}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  {plan.billingType === "monthly"
                    ? "Recurring subscription"
                    : "One-time payment"}
                </p>
                <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
                  {plan.name}
                </h2>
                <div className="mt-4">
                  <p className="font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                    {formattedDisplay}
                    {plan.billingType === "monthly" ? (
                      <span className="text-sm font-normal text-slate-500">
                        {" "}/ month
                      </span>
                    ) : null}
                  </p>
                  {selectedCurrency !== "PKR" ? (
                    <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                      Base: {formattedPKR}
                      {plan.billingType === "monthly" ? " / month" : " one-time"}
                    </p>
                  ) : null}
                </div>

                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  {plan.description}
                </p>

                <dl className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-[#F4F6F9] p-3 text-xs">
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
                      <FiCheck className="h-4 w-4 shrink-0 text-green-700 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 space-y-2.5 pt-4 border-t border-slate-100">
                <Link
                  href={`/checkout?plan=${encodeURIComponent(plan.code)}&currency=${selectedCurrency}`}
                  className="block w-full rounded-lg bg-[#0F294A] px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap"
                >
                  Choose Plan
                </Link>
                <Link
                  href="/register"
                  className="block w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-center text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Start Free Trial
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Plan Comparison */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Plan Comparison
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            All plan parameters and currency rates remain configurable through the SaaS Super Admin Portal.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3.5">Plan</th>
                <th className="px-6 py-3.5">Billing</th>
                <th className="px-6 py-3.5">Base Price (PKR)</th>
                <th className="px-6 py-3.5">Display Price ({selectedCurrency})</th>
                <th className="px-6 py-3.5">Users</th>
                <th className="px-6 py-3.5">Products</th>
                <th className="px-6 py-3.5">Branches</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {plans.map((plan) => (
                <tr key={plan.code} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4 font-semibold text-slate-900 whitespace-nowrap">
                    {plan.name}
                  </td>
                  <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                    {plan.billingType === "monthly" ? "Monthly" : "One-time"}
                  </td>
                  <td className="px-6 py-4 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                    {formatMoney(plan.basePrice, "PKR", currencies)}
                    {plan.billingType === "monthly" ? "/month" : ""}
                  </td>
                  <td className="px-6 py-4 font-mono text-[#0F294A] font-medium tabular-nums whitespace-nowrap">
                    {formatMoney(
                      convertFromPKR(plan.basePrice, selectedCurrency, currencies),
                      selectedCurrency,
                      currencies
                    )}
                    {plan.billingType === "monthly" ? "/month" : ""}
                  </td>
                  <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                    {plan.limits.users}
                  </td>
                  <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                    {plan.limits.products || "Unlimited products"}
                  </td>
                  <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                    {plan.limits.branches || "1 branch"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQs */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-slate-900">
          Frequently Asked Questions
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
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 hover:text-[#1D4ED8]"
                >
                  <span>{item.q}</span>
                  <FiChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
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
      </section>
    </div>
  );
}
