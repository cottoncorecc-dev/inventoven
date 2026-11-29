import type { PortalPageSpec } from "@/types";
import { SAAS_ADMIN_NAV } from "./saas-admin-nav";

const TABLE_COLUMNS_BY_SECTION: Record<string, string[]> = {
  dashboard: ["Metric Period", "Category", "Count / Amount", "Status", "Last Updated"],
  customers: ["Customer Name", "Business", "Email", "Status", "Joined Date"],
  subscriptions: ["Business", "Plan", "Status", "Trial / Period End", "Updated"],
  plans: ["Plan Code", "Plan Name", "Billing Type", "Base Price (PKR)", "Status"],
  payments: ["Reference", "Business", "Provider", "Payment Amount", "Status"],
  trials: ["Business", "Owner Email", "Trial Start", "Trial Expiry", "Status"],
  website: ["Page / Section", "Heading", "Status", "Last Modified", "Action"],
  currencies: ["Code", "Currency Name", "Symbol", "Rate (from PKR)", "Status"],
  notifications: ["Template / Event", "Trigger", "Channel", "Status", "Last Sent"],
  reports: ["Period", "Segment", "Total Volume", "Conversion / Share", "Notes"],
  admins: ["Administrator", "Email", "Role", "Status", "Last Login"],
  settings: ["Setting Key", "Configuration Scope", "Value Preview", "Status", "Updated"],
};

const FORM_PAGES = new Set([
  "plans/new",
  "admins/new",
  "trials/settings",
  "currencies/default",
  "currencies/exchange-rates",
  "settings/company",
  "settings/payment-gateways",
  "settings/bank-details",
  "settings/email",
  "settings/security",
  "settings/system",
  "website",
  "website/home",
  "website/features",
  "website/about",
  "website/contact",
  "website/pricing",
  "website/faqs",
]);

function buildPageRegistry(): Record<string, PortalPageSpec> {
  const registry: Record<string, PortalPageSpec> = {};

  for (const group of SAAS_ADMIN_NAV) {
    for (const item of group.items) {
      if (item.href === "/saas-admin/dashboard" || item.href === "/saas-admin") continue;
      const slug = item.href.replace(/^\/saas-admin\//, "");
      const isForm = FORM_PAGES.has(slug);
      const isReport = group.id === "reports" || group.id === "dashboard";
      const kind: PortalPageSpec["kind"] = isForm
        ? slug.startsWith("settings/") || slug.endsWith("settings")
          ? "settings"
          : "form"
        : isReport
        ? "report"
        : "table";

      registry[slug] = {
        slug,
        section: group.label,
        title: item.label,
        description: `${group.label} — ${item.label} management within the INVENTOVEN SaaS Super Admin Portal.`,
        breadcrumbs: [
          { label: "SaaS Admin", href: "/saas-admin/dashboard" },
          { label: group.label },
          { label: item.label },
        ],
        kind,
        phase1Status: "foundation_ready",
        columns: TABLE_COLUMNS_BY_SECTION[group.id] ?? ["Item", "Details", "Status", "Updated"],
        summaryCards: [
          { label: "Module Scope", value: group.label, hint: "SaaS Platform Control" },
          { label: "Active View", value: item.label, hint: "Live Operational Control" },
          { label: "Access Control", value: "SaaS Admin Only", hint: "Strict role isolation" },
        ],
      };
    }
  }

  return registry;
}

export const SAAS_ADMIN_PAGE_REGISTRY = buildPageRegistry();
