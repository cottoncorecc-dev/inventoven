import type { CurrencyCode, CurrencyConfig, PlanConfig } from "@/types";

export const TRIAL_DURATION_DAYS = 7;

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
    supportedProviders: ["stripe", "manual_bank_transfer"],
  },
  {
    code: "GBP",
    name: "British Pound",
    symbol: "£",
    exchangeRateFromPKR: 0.0028,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe", "manual_bank_transfer"],
  },
  {
    code: "SAR",
    name: "Saudi Riyal",
    symbol: "SAR",
    exchangeRateFromPKR: 0.0135,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe", "manual_bank_transfer"],
  },
  {
    code: "AED",
    name: "UAE Dirham",
    symbol: "AED",
    exchangeRateFromPKR: 0.0132,
    isDefault: false,
    isActive: true,
    supportedProviders: ["stripe", "manual_bank_transfer"],
  },
];

export const DEFAULT_PLANS: PlanConfig[] = [
  {
    code: "lifetime_40000",
    name: "Starter Lifetime",
    billingType: "lifetime",
    baseCurrency: "PKR",
    basePrice: 40000,
    description:
      "Ideal for small wholesale businesses starting digital inventory management.",
    features: [
      "Product management",
      "Categories, brands and units",
      "Inventory and stock overview",
      "Purchase and supplier management",
      "Sales and customer management",
      "Sales invoices",
      "Basic POS",
      "Batch inventory and FIFO",
      "Customer and supplier ledgers",
      "Basic reports",
      "1 business",
      "2 users",
      "Up to 500 products",
      "1 branch",
    ],
    limits: {
      businesses: "1 business",
      users: "2 users",
      products: "Up to 500 products",
      branches: "1 branch",
      dataIsolation: "Dedicated tenant scope",
      maxUsers: 2,
      maxProducts: 500,
      maxBranches: 1,
    },
    sortOrder: 1,
    isActive: true,
  },
  {
    code: "lifetime_70000",
    name: "Professional Lifetime",
    billingType: "lifetime",
    baseCurrency: "PKR",
    basePrice: 70000,
    description:
      "Ideal for growing wholesale businesses with sales teams.",
    features: [
      "Everything in Starter",
      "Unlimited products",
      "Up to 5 users",
      "Up to 2 branches",
      "Advanced POS",
      "Salesman management and performance",
      "Order verification with digital signatures",
      "Sales returns and approval workflow",
      "Advanced customer credit management",
      "Batch-wise profit reports",
      "Product-wise profit reports",
      "Expense management",
      "CSV import and export",
      "Advanced inventory management",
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
    code: "lifetime_120000",
    name: "Enterprise Lifetime",
    billingType: "lifetime",
    baseCurrency: "PKR",
    basePrice: 120000,
    description:
      "Ideal for established wholesale businesses with larger teams and operations.",
    features: [
      "Everything in Professional",
      "Unlimited products",
      "Unlimited users",
      "Up to 5 branches",
      "Advanced financial management",
      "Complete reports and analytics",
      "Advanced role and permission management",
      "Detailed activity and transaction logs",
      "Advanced stock and batch controls",
      "Advanced business settings",
      "Backup and restore",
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
    sortOrder: 3,
    isActive: true,
  },
  {
    code: "monthly_5000",
    name: "Monthly Subscription",
    billingType: "monthly",
    baseCurrency: "PKR",
    basePrice: 5000,
    description:
      "Ideal for businesses that prefer monthly payments instead of a lifetime purchase.",
    features: [
      "Complete INVENTOVEN system",
      "All available business modules",
      "Unlimited products",
      "Up to 5 users",
      "Up to 2 branches",
      "Inventory and batch management",
      "Purchases and sales",
      "POS and salesman management",
      "Order verification",
      "Returns and financial management",
      "Reports and analytics",
      "Backup and restore",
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
    sortOrder: 4,
    isActive: true,
  },
];

export const PROVIDER_SETTLEMENT_CURRENCIES: Record<
  "stripe" | "gopayfast" | "manual_bank_transfer",
  { label: string; settlementCurrency: CurrencyCode; notes: string }
> = {
  stripe: {
    label: "Stripe",
    settlementCurrency: "USD",
    notes: "Stripe settles online card payments in USD when selected.",
  },
  gopayfast: {
    label: "GoPayFast",
    settlementCurrency: "PKR",
    notes: "GoPayFast processes local online payments in PKR.",
  },
  manual_bank_transfer: {
    label: "Manual Bank Transfer",
    settlementCurrency: "PKR",
    notes: "Manual bank transfer settles in PKR and requires SaaS Admin approval.",
  },
};

export const DEFAULT_BANK_DETAILS = {
  bankName: "Configured via SaaS Admin Settings",
  accountTitle: "Devntom Solutions",
  accountNumber: "Configure in SaaS Admin -> Settings -> Bank Details",
  iban: "Configure in SaaS Admin -> Settings -> Bank Details",
  instructions:
    "Transfer the exact settlement amount shown at checkout, upload your payment receipt screenshot, and enter the bank transaction reference for SaaS Admin verification.",
};

export function convertFromPKR(
  amountPKR: number,
  targetCurrency: CurrencyCode,
  currencies: CurrencyConfig[] = DEFAULT_CURRENCIES
): number {
  const currency = currencies.find((c) => c.code === targetCurrency);
  if (!currency || currency.code === "PKR") return amountPKR;
  const converted = amountPKR * currency.exchangeRateFromPKR;
  return Math.round(converted * 100) / 100;
}

export function formatMoney(
  amount: number,
  currencyCode: CurrencyCode,
  currencies: CurrencyConfig[] = DEFAULT_CURRENCIES
): string {
  const currency = currencies.find((c) => c.code === currencyCode);
  const symbol = currency?.symbol ?? currencyCode;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: currencyCode === "PKR" ? 0 : 2,
    maximumFractionDigits: currencyCode === "PKR" ? 0 : 2,
  }).format(amount);
  return `${symbol} ${formatted}`;
}
