import type { Metadata } from "next";
import { PricingClient } from "@/components/website/PricingClient";
import { DEFAULT_CURRENCIES, DEFAULT_PLANS } from "@/config/constants";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import {
  DEFAULT_FAQS,
  DEFAULT_PRICING_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";
import { Currency } from "@/models/Currency";
import { Plan } from "@/models/Plan";
import type { CurrencyConfig, PlanConfig } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing & Plans",
  description:
    "View INVENTOVEN Starter Lifetime, Professional Lifetime, Enterprise Lifetime, and Monthly Subscription plans in PKR, USD, GBP, SAR, and AED.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage() {
  let plans: PlanConfig[] = DEFAULT_PLANS;
  let currencies: CurrencyConfig[] = DEFAULT_CURRENCIES;

  const [pricingContent, faqs] = await Promise.all([
    getWebsiteSectionContent(
      WEBSITE_CONTENT_KEYS.pricing,
      DEFAULT_PRICING_CONTENT
    ),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.faqs, DEFAULT_FAQS),
  ]);

  if (isDatabaseConfigured()) {
    try {
      await connectDB();
      await ensureBaseCatalogSeeded();
      const [dbPlans, dbCurrencies] = await Promise.all([
        Plan.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
        Currency.find({ isActive: true }).sort({ isDefault: -1, code: 1 }).lean(),
      ]);

      if (dbPlans.length > 0) {
        plans = dbPlans.map((p) => ({
          code: p.code,
          name: p.name,
          billingType: p.billingType,
          baseCurrency: p.baseCurrency,
          basePrice: p.basePrice,
          description: p.description,
          features: p.features,
          limits: p.limits,
          sortOrder: p.sortOrder,
          isActive: p.isActive,
        }));
      }
      if (dbCurrencies.length > 0) {
        currencies = dbCurrencies.map((c) => ({
          code: c.code,
          name: c.name,
          symbol: c.symbol,
          exchangeRateFromPKR: c.exchangeRateFromPKR,
          isDefault: c.isDefault,
          isActive: c.isActive,
          supportedProviders: c.supportedProviders,
        }));
      }
    } catch {
      // Fallback to default config cleanly
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          {pricingContent.eyebrow}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#0F294A] sm:text-4xl">
          {pricingContent.title}
        </h1>
        <p className="mt-3 text-base text-slate-600 leading-relaxed">
          {pricingContent.subtitle}
        </p>
      </div>

      <PricingClient plans={plans} currencies={currencies} faqs={faqs} />
    </div>
  );
}
