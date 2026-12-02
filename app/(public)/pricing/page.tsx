import type { Metadata } from "next";
import { FiTag } from "react-icons/fi";
import { PricingClient } from "@/components/website/PricingClient";
import {
  getCachedPublicCurrencies,
  getCachedPublicPlans,
} from "@/lib/website/catalog-cache";
import {
  DEFAULT_FAQS,
  DEFAULT_PRICING_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Pricing & Plans",
  description:
    "Compare INVENTOVEN Monthly Plan, Yearly Plan, Lifetime Standard, and Lifetime Premium in PKR, USD, EUR, GBP, AED, and SAR.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage() {
  const [pricingContent, faqs, plans, currencies] = await Promise.all([
    getWebsiteSectionContent(
      WEBSITE_CONTENT_KEYS.pricing,
      DEFAULT_PRICING_CONTENT
    ),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.faqs, DEFAULT_FAQS),
    getCachedPublicPlans(),
    getCachedPublicCurrencies(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <div className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          <FiTag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{pricingContent.eyebrow}</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl text-balance">
          {pricingContent.title}
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          {pricingContent.subtitle}
        </p>
      </div>

      <PricingClient plans={plans} currencies={currencies} faqs={faqs} />
    </div>
  );
}
