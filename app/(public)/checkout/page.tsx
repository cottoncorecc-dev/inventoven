import type { Metadata } from "next";
import { CheckoutClient } from "@/components/website/CheckoutClient";
import {
  DEFAULT_BANK_DETAILS,
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
} from "@/config/constants";
import { getServerSession } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { Currency } from "@/models/Currency";
import { Plan } from "@/models/Plan";
import { SystemSetting } from "@/models/SystemSetting";
import type { CurrencyCode, CurrencyConfig, PlanConfig } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Choose a payment method and complete INVENTOVEN subscription checkout.",
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; currency?: string }>;
}) {
  const params = await searchParams;
  const session = await getServerSession();
  const isAuthenticated = Boolean(session && session.systemRole === "customer");

  let plans: PlanConfig[] = DEFAULT_PLANS;
  let currencies: CurrencyConfig[] = DEFAULT_CURRENCIES;
  let bankDetails = DEFAULT_BANK_DETAILS;

  if (isDatabaseConfigured()) {
    try {
      await connectDB();
      await ensureBaseCatalogSeeded();
      const [dbPlans, dbCurrencies, bankSetting] = await Promise.all([
        Plan.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
        Currency.find({ isActive: true }).sort({ isDefault: -1, code: 1 }).lean(),
        SystemSetting.findOne({ key: "bank_details" }).lean(),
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
      if (bankSetting?.value) {
        bankDetails = { ...DEFAULT_BANK_DETAILS, ...(bankSetting.value as Record<string, string>) };
      }
    } catch {
      // Fallback safely
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          Subscription Checkout
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#0F294A]">
          Complete Your INVENTOVEN Plan
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Review your display currency and actual settlement currency before submitting payment.
        </p>
      </div>

      <CheckoutClient
        initialPlanCode={params.plan}
        initialCurrency={params.currency as CurrencyCode | undefined}
        isAuthenticated={isAuthenticated}
        plans={plans}
        currencies={currencies}
        bankDetails={bankDetails}
      />
    </div>
  );
}
