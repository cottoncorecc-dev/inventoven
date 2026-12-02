import type {
  BankAndWalletDetails,
  CurrencyCode,
  CurrencyConfig,
  PlanConfig,
} from "@/types";

export const TRIAL_DURATION_DAYS = 7;

export const SUPPORTED_CURRENCY_CODES: CurrencyCode[] = [
  "PKR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SAR",
];

export const DEFAULT_CURRENCY: CurrencyCode = "PKR";

export const DEFAULT_CURRENCIES: CurrencyConfig[] = [
  {
    code: "PKR",
    name: "Pakistani Rupee",
    symbol: "PKR",
    exchangeRateFromPKR: 1,
    isDefault: true,
    isActive: true,
    supportedProviders: ["gopayfast", "manual_bank_transfer"],
  },
  {
    code: "USD",
    name: "US Dollar",
    symbol: "$",
    exchangeRateFromPKR: 0.0036,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe"],
  },
  {
    code: "EUR",
    name: "Euro",
    symbol: "€",
    exchangeRateFromPKR: 0.0033,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe"],
  },
  {
    code: "GBP",
    name: "British Pound",
    symbol: "£",
    exchangeRateFromPKR: 0.0028,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe"],
  },
  {
    code: "AED",
    name: "UAE Dirham",
    symbol: "AED",
    exchangeRateFromPKR: 0.0132,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe"],
  },
  {
    code: "SAR",
    name: "Saudi Riyal",
    symbol: "SAR",
    exchangeRateFromPKR: 0.0135,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe"],
  },
];

export const DEFAULT_PLANS: PlanConfig[] = [
  {
    code: "monthly_5000",
    name: "Monthly Plan",
    billingType: "monthly",
    baseCurrency: "PKR",
    basePrice: 5000,
    discountPercent: 0,
    discountLabel: "",
    description:
      "Complete wholesale business management system billed monthly with flexible recurring access.",
    features: [
      "Complete business management system",
      "All standard and advanced modules",
      "Up to 5 users",
      "Up to 2 branches",
      "Unlimited products",
      "Standard support",
    ],
    limits: {
      businesses: "1 business",
      users: "Up to 5 users",
      products: "Unlimited products",
      branches: "Up to 2 branches",
      dataIsolation: "Dedicated tenant scope",
      maxUsers: 5,
      maxProducts: null,
      maxBranches: 2,
    },
    sortOrder: 1,
    isActive: true,
  },
  {
    code: "yearly_54000",
    name: "Yearly Plan",
    billingType: "yearly",
    baseCurrency: "PKR",
    basePrice: 54000,
    discountPercent: 10,
    discountLabel: "Save PKR 6,000 annually",
    description:
      "Everything in Monthly with annual billing convenience and PKR 6,000 yearly savings.",
    features: [
      "Everything in Monthly",
      "Up to 5 users",
      "Up to 2 branches",
      "Unlimited products",
      "Standard support",
      "Save PKR 6,000 annually",
    ],
    limits: {
      businesses: "1 business",
      users: "Up to 5 users",
      products: "Unlimited products",
      branches: "Up to 2 branches",
      dataIsolation: "Dedicated tenant scope",
      maxUsers: 5,
      maxProducts: null,
      maxBranches: 2,
    },
    sortOrder: 2,
    isActive: true,
  },
  {
    code: "lifetime_standard",
    name: "Lifetime Standard",
    billingType: "lifetime",
    baseCurrency: "PKR",
    basePrice: 70000,
    discountPercent: 0,
    discountLabel: "",
    description:
      "Core wholesale inventory, purchasing, sales, POS, returns, and order verification on a one-time license.",
    features: [
      "Core inventory and business management",
      "Sales and purchase management",
      "POS",
      "Customer and supplier management",
      "Sales returns",
      "Order verification",
      "Standard reports",
      "Basic finance and activity logs",
      "Up to 3 users",
      "1 branch",
      "Unlimited products",
      "Standard support",
    ],
    limits: {
      businesses: "1 business",
      users: "Up to 3 users",
      products: "Unlimited products",
      branches: "1 branch",
      dataIsolation: "Dedicated tenant scope",
      maxUsers: 3,
      maxProducts: null,
      maxBranches: 1,
    },
    sortOrder: 3,
    isActive: true,
  },
  {
    code: "lifetime_premium",
    name: "Lifetime Premium",
    billingType: "lifetime",
    baseCurrency: "PKR",
    basePrice: 120000,
    discountPercent: 0,
    discountLabel: "",
    description:
      "Full enterprise INVENTOVEN suite with advanced finance, complete analytics, backups, and unlimited users.",
    features: [
      "Everything in Lifetime Standard",
      "Advanced inventory management",
      "Advanced financial management",
      "Complete reports and analytics",
      "Advanced permissions",
      "Complete activity and transaction logs",
      "Backup and restore",
      "Up to 5 branches",
      "Unlimited users",
      "Unlimited products",
      "Priority support",
    ],
    limits: {
      businesses: "1 business",
      users: "Unlimited users",
      products: "Unlimited products",
      branches: "Up to 5 branches",
      dataIsolation: "Dedicated tenant scope",
      maxUsers: null,
      maxProducts: null,
      maxBranches: 5,
    },
    sortOrder: 4,
    isActive: true,
  },
];

export const PROVIDER_SETTLEMENT_CURRENCIES: Record<
  "stripe" | "gopayfast" | "manual_bank_transfer",
  {
    label: string;
    supportedCurrencies: CurrencyCode[];
    defaultSettlementCurrency: CurrencyCode;
    notes: string;
  }
> = {
  stripe: {
    label: "Stripe",
    supportedCurrencies: ["USD", "EUR", "GBP", "AED", "SAR"],
    defaultSettlementCurrency: "USD",
    notes:
      "Stripe processes international card & recurring subscriptions directly in USD, EUR, GBP, AED, or SAR.",
  },
  gopayfast: {
    label: "GoPayFast",
    supportedCurrencies: ["PKR"],
    defaultSettlementCurrency: "PKR",
    notes: "GoPayFast processes local online payments exclusively in PKR.",
  },
  manual_bank_transfer: {
    label: "Manual Bank / Wallet Payment",
    supportedCurrencies: ["PKR"],
    defaultSettlementCurrency: "PKR",
    notes:
      "Manual Bank or Mobile Wallet transfers settle in PKR and are activated after SaaS Admin verification.",
  },
};

export const DEFAULT_BANK_DETAILS: BankAndWalletDetails = {
  bankName: "Configured via SaaS Admin Settings",
  accountTitle: "Devntom Solutions",
  accountNumber: "Configure in SaaS Admin -> Settings -> Bank & Wallet Details",
  iban: "Configure in SaaS Admin -> Settings -> Bank & Wallet Details",
  instructions:
    "Transfer the exact payable amount shown at checkout, upload your payment receipt screenshot, and enter your transaction reference, sender name, and payment date for SaaS Admin verification.",
  walletProvider: "JazzCash / EasyPaisa (Configured in SaaS Admin)",
  walletAccountTitle: "Devntom Solutions",
  walletNumber: "Configure in SaaS Admin -> Settings -> Bank & Wallet Details",
  walletInstructions:
    "Send the exact PKR amount to the verified mobile wallet account and attach the transfer screenshot with your TID.",
};

export function convertFromPKR(
  amountPKR: number,
  targetCurrency: CurrencyCode,
  currencies: CurrencyConfig[] = DEFAULT_CURRENCIES
): number {
  const currency = currencies.find((c) => c.code === targetCurrency);
  if (!currency || currency.code === "PKR") return Math.round(amountPKR * 100) / 100;
  const converted = amountPKR * currency.exchangeRateFromPKR;
  return Math.round(converted * 100) / 100;
}

export function getEffectivePlanPricePKR(plan: Pick<PlanConfig, "basePrice" | "discountPercent">): number {
  const pct = typeof plan.discountPercent === "number" && plan.discountPercent > 0 && plan.discountPercent < 100
    ? plan.discountPercent
    : 0;
  if (pct <= 0) return plan.basePrice;
  return Math.round(plan.basePrice * (1 - pct / 100));
}

export function getPlanDisplayPrice(
  plan: Pick<PlanConfig, "basePrice" | "discountPercent" | "currencyOverrides">,
  targetCurrency: CurrencyCode,
  currencies: CurrencyConfig[] = DEFAULT_CURRENCIES
): number {
  const overrideVal = plan.currencyOverrides?.[targetCurrency];
  if (typeof overrideVal === "number" && overrideVal > 0) {
    return Math.round(overrideVal * 100) / 100;
  }
  const effectivePKR = getEffectivePlanPricePKR(plan);
  return convertFromPKR(effectivePKR, targetCurrency, currencies);
}

export function formatMoney(
  amount: number,
  currencyCode: CurrencyCode,
  currencies: CurrencyConfig[] = DEFAULT_CURRENCIES
): string {
  const currency = currencies.find((c) => c.code === currencyCode);
  const symbol = currency?.symbol ?? currencyCode;
  const isZeroDecimal = currencyCode === "PKR" && Number.isInteger(amount);
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: isZeroDecimal ? 0 : 2,
    maximumFractionDigits: isZeroDecimal ? 0 : 2,
  }).format(amount);
  return `${symbol} ${formatted}`;
}
