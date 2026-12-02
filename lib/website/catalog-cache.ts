import { unstable_cache } from "next/cache";
import {
  DEFAULT_BANK_DETAILS,
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
} from "@/config/constants";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { Currency } from "@/models/Currency";
import { Plan } from "@/models/Plan";
import { SystemSetting } from "@/models/SystemSetting";
import type {
  BankAndWalletDetails,
  CurrencyConfig,
  PlanConfig,
} from "@/types";

export const PUBLIC_CATALOG_TAG = "public-catalog";

const fetchPlansCached = unstable_cache(
  async (): Promise<PlanConfig[]> => {
    if (!isDatabaseConfigured()) return DEFAULT_PLANS;
    try {
      await connectDB();
      let dbPlans = await Plan.find({ isActive: true })
        .sort({ sortOrder: 1 })
        .lean();
      if (dbPlans.length === 0) {
        await ensureBaseCatalogSeeded();
        dbPlans = await Plan.find({ isActive: true })
          .sort({ sortOrder: 1 })
          .lean();
      }
      if (dbPlans.length === 0) return DEFAULT_PLANS;

      return dbPlans.map((p) => ({
        code: p.code,
        name: p.name,
        billingType: p.billingType,
        baseCurrency: p.baseCurrency,
        basePrice: p.basePrice,
        discountPercent: p.discountPercent ?? 0,
        discountLabel: p.discountLabel ?? "",
        currencyOverrides:
          p.currencyOverrides instanceof Map
            ? Object.fromEntries(p.currencyOverrides)
            : ((p.currencyOverrides as unknown as
                | Record<string, number>
                | undefined) ?? undefined),
        description: p.description,
        features: Array.isArray(p.features) ? p.features : [],
        limits: {
          businesses: p.limits?.businesses ?? "1 business",
          users: p.limits?.users ?? "Up to 5 users",
          products: p.limits?.products ?? "Unlimited products",
          branches: p.limits?.branches ?? "1 branch",
          dataIsolation: p.limits?.dataIsolation ?? "Dedicated tenant scope",
          maxUsers: p.limits?.maxUsers ?? null,
          maxProducts: p.limits?.maxProducts ?? null,
          maxBranches: p.limits?.maxBranches ?? null,
        },
        sortOrder: p.sortOrder,
        isActive: p.isActive,
      }));
    } catch {
      return DEFAULT_PLANS;
    }
  },
  ["inventoven-public-plans-v1"],
  { revalidate: 60, tags: [PUBLIC_CATALOG_TAG] }
);

const fetchCurrenciesCached = unstable_cache(
  async (): Promise<CurrencyConfig[]> => {
    if (!isDatabaseConfigured()) return DEFAULT_CURRENCIES;
    try {
      await connectDB();
      let dbCurrencies = await Currency.find({ isActive: true })
        .sort({ isDefault: -1, code: 1 })
        .lean();
      if (dbCurrencies.length === 0) {
        await ensureBaseCatalogSeeded();
        dbCurrencies = await Currency.find({ isActive: true })
          .sort({ isDefault: -1, code: 1 })
          .lean();
      }
      if (dbCurrencies.length === 0) return DEFAULT_CURRENCIES;

      return dbCurrencies.map((c) => ({
        code: c.code,
        name: c.name,
        symbol: c.symbol,
        exchangeRateFromPKR: c.exchangeRateFromPKR,
        isDefault: c.isDefault,
        isActive: c.isActive,
        supportedProviders: Array.isArray(c.supportedProviders)
          ? c.supportedProviders
          : [],
      }));
    } catch {
      return DEFAULT_CURRENCIES;
    }
  },
  ["inventoven-public-currencies-v1"],
  { revalidate: 60, tags: [PUBLIC_CATALOG_TAG] }
);

const fetchBankDetailsCached = unstable_cache(
  async (): Promise<BankAndWalletDetails> => {
    if (!isDatabaseConfigured()) return DEFAULT_BANK_DETAILS;
    try {
      await connectDB();
      const doc = await SystemSetting.findOne({ key: "bank_details" }).lean();
      if (!doc || !doc.value) return DEFAULT_BANK_DETAILS;
      return {
        ...DEFAULT_BANK_DETAILS,
        ...(doc.value as Partial<BankAndWalletDetails>),
      };
    } catch {
      return DEFAULT_BANK_DETAILS;
    }
  },
  ["inventoven-public-bank-details-v1"],
  { revalidate: 60, tags: [PUBLIC_CATALOG_TAG] }
);

export async function getCachedPublicPlans(): Promise<PlanConfig[]> {
  return fetchPlansCached();
}

export async function getCachedPublicCurrencies(): Promise<CurrencyConfig[]> {
  return fetchCurrenciesCached();
}

export async function getCachedBankDetails(): Promise<BankAndWalletDetails> {
  return fetchBankDetailsCached();
}
