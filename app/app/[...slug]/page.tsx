import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FiLock, FiShield } from "react-icons/fi";
import ProductsWorkspace from "@/components/business/modules/ProductsWorkspace";
import CatalogWorkspace from "@/components/business/modules/CatalogWorkspace";
import InventoryWorkspace from "@/components/business/modules/InventoryWorkspace";
import PurchasesWorkspace from "@/components/business/modules/PurchasesWorkspace";
import SalesWorkspace from "@/components/business/modules/SalesWorkspace";
import SalesmenPosWorkspace from "@/components/business/modules/SalesmenPosWorkspace";
import CustomersWorkspace from "@/components/business/modules/CustomersWorkspace";
import VerificationWorkspace from "@/components/business/modules/VerificationWorkspace";
import ReturnsWorkspace from "@/components/business/modules/ReturnsWorkspace";
import AccountsWorkspace from "@/components/business/modules/AccountsWorkspace";
import ReportsWorkspace, {
  type ReportType,
} from "@/components/business/modules/ReportsWorkspace";
import UsersActivityWorkspace from "@/components/business/modules/UsersActivityWorkspace";
import SettingsWorkspace from "@/components/business/modules/SettingsWorkspace";
import SubscriptionBillingWorkspace from "@/components/business/modules/SubscriptionBillingWorkspace";
import { BUSINESS_PAGE_REGISTRY } from "@/config/business-pages";
import { requireCustomerContext } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongodb";
import { canAccessBusinessSlug } from "@/lib/permissions/business-rbac";
import { Business } from "@/models/Business";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const key = slug.join("/");
  const spec = BUSINESS_PAGE_REGISTRY[key];
  return {
    title: spec ? `${spec.title} | INVENTOVEN` : "Workspace | INVENTOVEN",
  };
}

function renderWorkspace(
  key: string,
  currency: string,
  businessRole: string
): React.ReactNode {
  switch (key) {
    // Products & Inventory
    case "inventory/products":
      return <ProductsWorkspace currency={currency} />;
    case "inventory/categories":
      return <CatalogWorkspace mode="categories" />;
    case "inventory/brands":
      return <CatalogWorkspace mode="brands" />;
    case "inventory/units":
      return <CatalogWorkspace mode="units" />;
    case "inventory/stock-overview":
      return <InventoryWorkspace mode="stock-overview" currency={currency} />;
    case "inventory/batches":
      return <InventoryWorkspace mode="batches" currency={currency} />;
    case "inventory/adjustments":
      return <InventoryWorkspace mode="adjustments" currency={currency} />;
    case "inventory/damaged":
      return <InventoryWorkspace mode="damaged" currency={currency} />;
    case "inventory/low-stock":
      return <InventoryWorkspace mode="low-stock" currency={currency} />;

    // Purchases
    case "purchases/suppliers":
      return <PurchasesWorkspace mode="suppliers" currency={currency} />;
    case "purchases/new":
      return <PurchasesWorkspace mode="new" currency={currency} />;
    case "purchases/orders":
      return <PurchasesWorkspace mode="orders" currency={currency} />;
    case "purchases/history":
      return <PurchasesWorkspace mode="history" currency={currency} />;
    case "purchases/batches":
      return <InventoryWorkspace mode="purchase-batches" currency={currency} />;
    case "purchases/payments":
      return <PurchasesWorkspace mode="payments" currency={currency} />;
    case "purchases/ledger":
      return <PurchasesWorkspace mode="ledger" currency={currency} />;

    // Sales & Orders
    case "sales/orders":
      return <SalesWorkspace mode="orders" currency={currency} />;
    case "sales/create":
      return <SalesWorkspace mode="create" currency={currency} />;
    case "sales/pending":
      return <SalesWorkspace mode="pending" currency={currency} />;
    case "sales/confirmed":
      return <SalesWorkspace mode="confirmed" currency={currency} />;
    case "sales/dispatched":
      return <SalesWorkspace mode="dispatched" currency={currency} />;
    case "sales/completed":
      return <SalesWorkspace mode="completed" currency={currency} />;
    case "sales/cancelled":
      return <SalesWorkspace mode="cancelled" currency={currency} />;
    case "sales/invoices":
      return <SalesWorkspace mode="invoices" currency={currency} />;

    // Salesmen & POS
    case "salesmen":
      return (
        <SalesmenPosWorkspace
          mode="salesmen"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "salesmen/pos":
      return (
        <SalesmenPosWorkspace
          mode="pos"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "salesmen/orders":
      return (
        <SalesmenPosWorkspace
          mode="orders"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "salesmen/performance":
      return (
        <SalesmenPosWorkspace
          mode="performance"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "salesmen/payments":
      return (
        <SalesmenPosWorkspace
          mode="payments"
          currency={currency}
          userRole={businessRole}
        />
      );

    // Customers & Shops
    case "customers":
      return <CustomersWorkspace mode="list" currency={currency} />;
    case "customers/new":
      return <CustomersWorkspace mode="new" currency={currency} />;
    case "customers/details":
      return <CustomersWorkspace mode="details" currency={currency} />;
    case "customers/ledger":
      return <CustomersWorkspace mode="ledger" currency={currency} />;
    case "customers/outstanding":
      return <CustomersWorkspace mode="outstanding" currency={currency} />;
    case "customers/payments":
      return <CustomersWorkspace mode="payments" currency={currency} />;

    // Order Verification
    case "verification/requests":
      return <VerificationWorkspace mode="requests" currency={currency} />;
    case "verification/pending":
      return <VerificationWorkspace mode="pending" currency={currency} />;
    case "verification/approved":
      return <VerificationWorkspace mode="approved" currency={currency} />;
    case "verification/rejected":
      return <VerificationWorkspace mode="rejected" currency={currency} />;
    case "verification/signed-invoices":
      return <VerificationWorkspace mode="signed-invoices" currency={currency} />;
    case "verification/history":
      return <VerificationWorkspace mode="history" currency={currency} />;

    // Sales Returns
    case "returns":
      return (
        <ReturnsWorkspace
          mode="all"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "returns/new":
      return (
        <ReturnsWorkspace
          mode="new"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "returns/pending":
      return (
        <ReturnsWorkspace
          mode="pending"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "returns/approved":
      return (
        <ReturnsWorkspace
          mode="approved"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "returns/rejected":
      return (
        <ReturnsWorkspace
          mode="rejected"
          currency={currency}
          userRole={businessRole}
        />
      );
    case "returns/history":
      return (
        <ReturnsWorkspace
          mode="history"
          currency={currency}
          userRole={businessRole}
        />
      );

    // Accounts & Finance
    case "accounts":
      return <AccountsWorkspace mode="overview" currency={currency} />;
    case "accounts/receivables":
      return <AccountsWorkspace mode="receivables" currency={currency} />;
    case "accounts/payables":
      return <AccountsWorkspace mode="payables" currency={currency} />;
    case "accounts/payments":
      return <AccountsWorkspace mode="payments" currency={currency} />;
    case "accounts/expenses":
      return <AccountsWorkspace mode="expenses" currency={currency} />;
    case "accounts/transactions":
      return <AccountsWorkspace mode="transactions" currency={currency} />;

    // Reports & Analytics
    case "reports/sales":
    case "reports/purchases":
    case "reports/batch-profit":
    case "reports/product-profit":
    case "reports/stock-valuation":
    case "reports/returns":
    case "reports/customers":
    case "reports/suppliers":
    case "reports/salesmen":
    case "reports/expenses": {
      const reportType = key.replace("reports/", "") as ReportType;
      return <ReportsWorkspace reportType={reportType} currency={currency} />;
    }

    // Users & Activity Logs
    case "users":
      return <UsersActivityWorkspace mode="users" />;
    case "users/new":
      return <UsersActivityWorkspace mode="users-new" />;
    case "users/roles":
      return <UsersActivityWorkspace mode="users-roles" />;
    case "activity-logs/users":
      return <UsersActivityWorkspace mode="logs-users" />;
    case "activity-logs/transactions":
      return <UsersActivityWorkspace mode="logs-transactions" />;

    // Settings
    case "settings/profile":
      return <SettingsWorkspace mode="profile" />;
    case "settings/invoice":
      return <SettingsWorkspace mode="invoice" />;
    case "settings/terms":
      return <SettingsWorkspace mode="terms" />;
    case "settings/backup":
      return <SettingsWorkspace mode="backup" />;
    case "settings/subscription":
      return <SubscriptionBillingWorkspace />;
    case "settings/account":
      return <SettingsWorkspace mode="account" />;

    default:
      return null;
  }
}

export default async function BusinessSubPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const key = slug.join("/");
  const spec = BUSINESS_PAGE_REGISTRY[key];
  if (!spec) {
    notFound();
  }

  const ctx = await requireCustomerContext();

  // Backend RBAC check: never rely only on hiding sidebar items
  if (!canAccessBusinessSlug(ctx.businessRole, key)) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-red-200 bg-white p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-700">
            <FiShield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Access Restricted
            </h1>
            <p className="text-xs text-slate-500">
              Role: {ctx.businessRole} · Module: {spec.title}
            </p>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Your assigned business role does not have permission to access{" "}
          <strong>{spec.title}</strong>. Contact your Business Owner if you
          need updated workspace permissions.
        </p>
        <Link
          href="/app/dashboard"
          className="inline-block rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F]"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  if (
    !ctx.subscriptionStatus.hasActiveAccess &&
    key !== "settings/account" &&
    key !== "settings/subscription"
  ) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-white p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-700">
            <FiLock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Subscription Required to Access {spec.title}
            </h1>
            <p className="text-xs text-slate-500">{ctx.businessName}</p>
          </div>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Your 7-day free trial or paid subscription has expired. All business
          workspace records remain safely preserved. Upgrade your plan to
          restore operational access.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/app/settings/subscription"
            className="rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F]"
          >
            Manage Subscription &amp; Pay
          </Link>
          <Link
            href="/pricing"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            View Plans
          </Link>
        </div>
      </div>
    );
  }

  await connectDB();
  const business = await Business.findById(ctx.businessId)
    .select("defaultCurrency")
    .lean();
  const currency = business?.defaultCurrency || "PKR";

  const workspace = renderWorkspace(key, currency, ctx.businessRole);
  if (!workspace) {
    notFound();
  }

  return workspace;
}
