export type SystemRole = "customer" | "saas_admin";

export type BusinessRole = "owner" | "manager" | "salesman";

export type SubscriptionStatus =
  | "Trial"
  | "Pending Payment"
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
  | "refunded";

export type CurrencyCode = "PKR" | "USD" | "GBP" | "SAR" | "AED";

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
  billingType: "monthly" | "lifetime";
  baseCurrency: CurrencyCode;
  basePrice: number;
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

