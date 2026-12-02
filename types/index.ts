export type SystemRole = "customer" | "saas_admin";

export type BusinessRole = "owner" | "manager" | "salesman";

export type SubscriptionStatus =
  | "Trial"
  | "Pending Payment"
  | "Pending Approval"
  | "Payment Failed"
  | "Active"
  | "Expired"
  | "Cancelled"
  | "Suspended"
  | "Lifetime";

export type PaymentProvider = "stripe" | "gopayfast" | "manual_bank_transfer";

export type PaymentStatus =
  | "pending"
  | "pending_approval"
  | "approved"
  | "paid"
  | "rejected"
  | "failed"
  | "cancelled"
  | "refunded";

export type CurrencyCode = "PKR" | "USD" | "EUR" | "GBP" | "AED" | "SAR";

export type BillingType = "monthly" | "yearly" | "lifetime";

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  systemRole: SystemRole;
  activeBusinessId?: string;
  businessRole?: BusinessRole;
  adminRoleSlug?: string;
  rememberMe?: boolean;
  iat?: number;
  exp?: number;
}

export interface CurrencyConfig {
  code: CurrencyCode;
  name: string;
  symbol: string;
  exchangeRateFromPKR: number;
  isDefault: boolean;
  isActive: boolean;
  supportedProviders: PaymentProvider[];
}

export interface PlanConfig {
  code: string;
  name: string;
  billingType: BillingType;
  baseCurrency: CurrencyCode;
  basePrice: number;
  discountPercent?: number;
  discountLabel?: string;
  currencyOverrides?: Record<string, number>;
  description: string;
  features: string[];
  limits: {
    businesses: string;
    users: string;
    products?: string;
    branches?: string;
    dataIsolation: string;
    maxUsers?: number | null;
    maxProducts?: number | null;
    maxBranches?: number | null;
  };
  sortOrder: number;
  isActive: boolean;
}

export interface BankAndWalletDetails {
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  iban: string;
  instructions: string;
  walletProvider: string;
  walletAccountTitle: string;
  walletNumber: string;
  walletInstructions: string;
}

export interface SidebarNavItem {
  label: string;
  href: string;
  allowedBusinessRoles?: BusinessRole[];
}

export interface SidebarNavGroup {
  id: string;
  label: string;
  iconKey: string;
  items: SidebarNavItem[];
  allowedBusinessRoles?: BusinessRole[];
}

export interface PortalPageSpec {
  slug: string;
  section: string;
  title: string;
  description: string;
  breadcrumbs: { label: string; href?: string }[];
  kind: "table" | "form" | "overview" | "settings" | "report";
  phase1Status: "foundation_ready" | "deferred_phase_2";
  columns?: string[];
  sampleNote?: string;
  summaryCards?: { label: string; value: string; hint: string }[];
  formFields?: {
    name: string;
    label: string;
    type: "text" | "email" | "number" | "select" | "textarea";
    placeholder?: string;
    options?: string[];
  }[];
}

export type BusinessPermission =
  | "inventory.read"
  | "inventory.write"
  | "batches.override"
  | "purchases.read"
  | "purchases.write"
  | "sales.read"
  | "sales.create"
  | "sales.confirm"
  | "sales.dispatch"
  | "pos.use"
  | "customers.read"
  | "customers.write"
  | "returns.create"
  | "returns.approve"
  | "accounts.read"
  | "accounts.write"
  | "reports.read"
  | "users.manage"
  | "settings.manage";
