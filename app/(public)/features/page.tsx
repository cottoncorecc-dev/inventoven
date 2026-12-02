import type { Metadata } from "next";
import Link from "next/link";
import {
  FiArrowRight,
  FiBarChart2,
  FiCheck,
  FiCheckSquare,
  FiDollarSign,
  FiLayers,
  FiPackage,
  FiRotateCcw,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiTag,
  FiUsers,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  DEFAULT_FEATURES_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";
import { buildPublicMetadata, getSiteUrl } from "@/lib/website/seo";

export const revalidate = 60;

export const metadata: Metadata = buildPublicMetadata({
  title: "Wholesale Inventory, POS & ERP Features",
  description:
    "Explore INVENTOVEN modules: FIFO batch inventory, purchases, sales & POS, customer ledgers, digital order verification, returns, finance, and security.",
  path: "/features",
  keywords: [
    "FIFO batch inventory tracking",
    "wholesale POS software",
    "digital order verification",
    "customer aging receivables",
  ],
});

const FEATURE_SECTIONS = [
  {
    id: "inventory",
    icon: FiPackage,
    title: "Inventory Management",
    subtitle:
      "Track products, batch lots, FIFO allocations, and stock adjustments accurately.",
    items: [
      "Product management",
      "Categories and brands",
      "Units and conversions",
      "SKU, barcode and product codes",
      "Opening stock",
      "Stock adjustments",
      "Batch inventory",
      "FIFO management",
      "Damaged and expired stock",
      "Low-stock alerts",
      "CSV import and export",
    ],
  },
  {
    id: "purchases",
    icon: FiShoppingBag,
    title: "Purchase Management",
    subtitle:
      "Control supplier procurement, receiving schedules, freight costs, and payables.",
    items: [
      "Supplier management",
      "Purchase recording",
      "Purchase orders",
      "Partial and full receiving",
      "Freight and additional costs",
      "Landed product cost",
      "Supplier payments",
      "Supplier ledger",
    ],
  },
  {
    id: "sales-pos",
    icon: FiShoppingCart,
    title: "Sales and POS",
    subtitle:
      "Accelerate wholesale order fulfillment, counter billing, and salesman route collections.",
    items: [
      "Sales order creation",
      "POS checkout",
      "Barcode and SKU search",
      "Cash and credit sales",
      "Customer discounts",
      "Sales invoices",
      "Salesman performance",
      "Cash handovers",
    ],
  },
  {
    id: "customers",
    icon: FiUsers,
    title: "Customer Management",
    subtitle:
      "Maintain full clarity over retail shops, credit limits, and outstanding balances.",
    items: [
      "Customer directory",
      "Customer transaction history",
      "Customer ledger",
      "Outstanding balances",
      "Aging receivables",
      "Customer payment allocation",
    ],
  },
  {
    id: "verification",
    icon: FiCheckSquare,
    title: "Order Verification",
    subtitle:
      "Confirm orders with buyers digitally before dispatch using signed invoice links.",
    items: [
      "Shareable order verification links",
      "Customer review of order details",
      "Previous balance visibility",
      "Digital signatures",
      "Order approval and rejection",
      "Signed invoice records",
    ],
  },
  {
    id: "returns",
    icon: FiRotateCcw,
    title: "Returns Management",
    subtitle:
      "Handle invoice-linked returns with clean stock restoration and financial reversals.",
    items: [
      "Invoice-linked returns",
      "Return approval",
      "Resalable stock restoration",
      "Damaged stock handling",
      "Financial reversal",
    ],
  },
  {
    id: "finance",
    icon: FiDollarSign,
    title: "Accounts and Finance",
    subtitle:
      "Keep receivables, payables, operating expenses, and cash transactions reconciled.",
    items: [
      "Financial overview",
      "Profit and loss",
      "Expenses",
      "Receivables",
      "Payables",
      "Payment register",
      "Financial transactions",
    ],
  },
  {
    id: "reports",
    icon: FiBarChart2,
    title: "Reports and Analytics",
    subtitle:
      "Make data-backed wholesale decisions across every operational dimension.",
    items: [
      "Sales reports",
      "Purchase reports",
      "Inventory valuation reports",
      "Batch-wise profit reports",
      "Product-wise profit reports",
      "Customer and supplier reports",
      "Salesman performance reports",
      "Returns and expense reports",
    ],
  },
  {
    id: "security",
    icon: FiShield,
    title: "Team and Security",
    subtitle:
      "Protect company records with strict tenant isolation, role controls, and backups.",
    items: [
      "Multiple users",
      "Roles and permissions",
      "Business data isolation",
      "Activity logs",
      "Transaction logs",
      "Backup and restore",
    ],
  },
];

export default async function FeaturesPage() {
  const content = await getWebsiteSectionContent(
    WEBSITE_CONTENT_KEYS.features,
    DEFAULT_FEATURES_CONTENT
  );
  const siteUrl = getSiteUrl();

  const featuresJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "INVENTOVEN Wholesale Business Modules",
      description: content.subtitle,
      numberOfItems: FEATURE_SECTIONS.length,
      itemListElement: FEATURE_SECTIONS.map((section, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: section.title,
        description: section.subtitle,
        url: `${siteUrl}/features#${section.id}`,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        {
          "@type": "ListItem",
          position: 2,
          name: "Features",
          item: `${siteUrl}/features`,
        },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <JsonLd data={featuresJsonLd} />
      <div className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          <FiLayers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{content.eyebrow}</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl text-balance">
          {content.title}
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          {content.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {FEATURE_SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <section
              id={section.id}
              key={section.id}
              className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between scroll-mt-24 transition-colors duration-150 hover:border-slate-300"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white shrink-0">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {section.title}
                  </h2>
                </div>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  {section.subtitle}
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
                  {section.items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700"
                    >
                      <FiCheck className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-[#0F294A] p-8 sm:p-10 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
            Try Every INVENTOVEN Module Free for 7 Days
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Create your isolated business workspace or compare plans to activate directly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/register?intent=trial"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#0F294A] hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <span>Start 7-Day Free Trial</span>
            <FiArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-400 px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap"
          >
            <FiTag className="h-4 w-4" aria-hidden="true" />
            <span>View Pricing</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
