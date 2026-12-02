import type { BusinessRole, PortalPageSpec } from "@/types";
import { BUSINESS_NAV } from "./business-nav";

export interface BusinessPageSpec extends PortalPageSpec {
  allowedRoles: BusinessRole[];
}

const TABLE_COLUMNS_BY_SECTION: Record<string, string[]> = {
  inventory: ["SKU / Batch", "Product Name", "Category", "Available Qty", "Status"],
  purchases: ["PO / Reference", "Supplier", "Batch Lot", "Total Amount", "Status"],
  sales: ["Order #", "Customer / Shop", "Salesman", "Order Total", "Status"],
  salesmen: ["Salesman", "Order / Route", "Orders Count", "Total Value", "Status"],
  customers: ["Shop / Customer", "Contact", "City / Area", "Balance", "Status"],
  verification: ["Order #", "Shop", "Requested By", "Invoice Status", "Verification"],
  returns: ["Return #", "Original Invoice", "Customer", "Return Value", "Approval"],
  accounts: ["Entry ID", "Account / Party", "Type", "Amount", "Date"],
  reports: ["Period", "Dimension", "Volume", "Value", "Margin / Variance"],
  users: ["Full Name", "Email", "Business Role", "Status", "Last Active"],
  activity: ["Timestamp", "User", "Action", "Module", "Reference"],
  settings: ["Configuration", "Scope", "Current State", "Updated By", "Action"],
};

const FORM_PAGES = new Set([
  "purchases/new",
  "sales/create",
  "salesmen/pos",
  "customers/new",
  "returns/new",
  "users/new",
  "settings/profile",
  "settings/invoice",
  "settings/terms",
  "settings/backup",
  "settings/subscription",
  "settings/account",
]);

function buildBusinessRegistry(): Record<string, BusinessPageSpec> {
  const registry: Record<string, BusinessPageSpec> = {};

  for (const group of BUSINESS_NAV) {
    for (const item of group.items) {
      if (item.href === "/app/dashboard" || item.href === "/app") continue;
      const slug = item.href.replace(/^\/app\//, "");
      const isForm = FORM_PAGES.has(slug);
      const kind: PortalPageSpec["kind"] = slug.startsWith("settings/")
        ? "settings"
        : isForm
        ? "form"
        : group.id === "reports"
        ? "report"
        : "table";

      const allowedRoles =
        item.allowedBusinessRoles ?? group.allowedBusinessRoles ?? ["owner", "manager"];

      const phase1Status: PortalPageSpec["phase1Status"] = "foundation_ready";

      registry[slug] = {
        slug,
        section: group.label,
        title: item.label,
        description: `${group.label} — ${item.label} workspace inside your isolated INVENTOVEN business portal.`,
        breadcrumbs: [
          { label: "Workspace", href: "/app/dashboard" },
          { label: group.label },
          { label: item.label },
        ],
        kind,
        phase1Status,
        allowedRoles,
        columns: TABLE_COLUMNS_BY_SECTION[group.id] ?? ["Item", "Details", "Status", "Updated"],
        summaryCards: [
          { label: "Module", value: group.label, hint: "Tenant-Isolated Workspace" },
          { label: "Current View", value: item.label, hint: "Active Business Module" },
          { label: "Permitted Roles", value: allowedRoles.join(", "), hint: "Server-enforced RBAC" },
        ],
      };
    }
  }

  return registry;
}

export const BUSINESS_PAGE_REGISTRY = buildBusinessRegistry();
