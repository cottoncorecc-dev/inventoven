import type { Metadata } from "next";
import Link from "next/link";
import {
  FiActivity,
  FiArrowRight,
  FiBarChart2,
  FiCheckCircle,
  FiCheckSquare,
  FiDollarSign,
  FiEye,
  FiHelpCircle,
  FiLayers,
  FiLock,
  FiMonitor,
  FiPackage,
  FiRotateCcw,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiTag,
  FiTrendingUp,
  FiTruck,
  FiUsers,
  FiZap,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  HomeFaqAccordion,
  HomePricingSection,
} from "@/components/website/HomePricingSection";
import { getCachedPublicPlans } from "@/lib/website/catalog-cache";
import {
  DEFAULT_FAQS,
  DEFAULT_HOME_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";
import {
  COMPANY_NAME,
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  SITE_NAME,
  buildPublicMetadata,
  getSiteUrl,
} from "@/lib/website/seo";

export const revalidate = 60;

export const metadata: Metadata = buildPublicMetadata({
  title: DEFAULT_SEO_TITLE,
  description: DEFAULT_SEO_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
});

const VALUE_INDICATORS = [
  {
    icon: FiPackage,
    title: "Inventory control",
    desc: "Monitor multi-batch stock quantities, FIFO valuation, damaged stock, and reorder levels accurately.",
  },
  {
    icon: FiZap,
    title: "Faster sales operations",
    desc: "Create wholesale orders, run counter & field salesman POS, and generate invoices in seconds.",
  },
  {
    icon: FiDollarSign,
    title: "Accurate financial tracking",
    desc: "Reconcile customer receivables, supplier payables, business expenses, and net profitability cleanly.",
  },
  {
    icon: FiEye,
    title: "Business-wide visibility",
    desc: "Track live operations across branches, batches, salesmen, and pending approvals from one overview.",
  },
  {
    icon: FiUsers,
    title: "Multi-user management",
    desc: "Assign Business Owners, Managers, Cashiers, and Salesmen with granular permission boundaries.",
  },
  {
    icon: FiTrendingUp,
    title: "Better stock management",
    desc: "Eliminate manual spreadsheets with batch cost history, stock adjustments, and low-stock alerts.",
  },
];

const PLATFORM_MODULES = [
  {
    icon: FiBarChart2,
    title: "Dashboard and Analytics",
    desc: "Centralized KPIs for revenue, stock health, pending verifications, and operational cash flow.",
    href: "/features#reports",
  },
  {
    icon: FiPackage,
    title: "Products and Inventory",
    desc: "Complete SKU, barcode, brand, category, unit conversions, and real-time stock overview.",
    href: "/features#inventory",
  },
  {
    icon: FiLayers,
    title: "Batch and FIFO Management",
    desc: "Cost-accurate batch receiving, expiry tracking, FIFO allocation, and batch profitability.",
    href: "/features#inventory",
  },
  {
    icon: FiShoppingBag,
    title: "Purchases and Suppliers",
    desc: "Purchase orders, partial/full receiving, landed freight costs, and supplier payable ledgers.",
    href: "/features#purchases",
  },
  {
    icon: FiShoppingCart,
    title: "Sales and Orders",
    desc: "Wholesale order lifecycle from draft to confirmation, dispatch, completion, and invoicing.",
    href: "/features#sales-pos",
  },
  {
    icon: FiMonitor,
    title: "POS",
    desc: "Fast barcode/SKU checkout supporting both immediate cash receipts and shop credit terms.",
    href: "/features#sales-pos",
  },
  {
    icon: FiUsers,
    title: "Customers and Shops",
    desc: "Shop directory, credit exposure monitoring, aging receivables, and customer payment allocation.",
    href: "/features#customers",
  },
  {
    icon: FiTruck,
    title: "Salesmen Management",
    desc: "Field route coverage, salesman order tracking, commission & sales performance, and cash handovers.",
    href: "/features#sales-pos",
  },
  {
    icon: FiCheckSquare,
    title: "Order Verification",
    desc: "Shareable customer verification links with previous balance disclosure and digital signatures.",
    href: "/features#verification",
  },
  {
    icon: FiActivity,
    title: "Sales Returns",
    desc: "Invoice-linked returns with manager approval workflow and resalable or damaged stock routing.",
    href: "/features#returns",
  },
  {
    icon: FiDollarSign,
    title: "Accounts and Finance",
    desc: "Receivables, payables, expense logs, payment registers, and financial transaction ledgers.",
    href: "/features#finance",
  },
  {
    icon: FiRotateCcw,
    title: "Reports and Analytics",
    desc: "Batch-wise profit, product-wise profit, sales, purchases, returns, and expense reporting.",
    href: "/features#reports",
  },
  {
    icon: FiShield,
    title: "Users and Permissions",
    desc: "Role-based access enforcement, activity logs, transaction audit trails, and backup recovery.",
    href: "/features#security",
  },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Register your business",
    desc: "Create your account and isolated workspace in minutes — start your 7-day free trial with no card required or subscribe immediately.",
  },
  {
    num: "02",
    title: "Add products and inventory",
    desc: "Set up categories, brands, units, SKUs, barcodes, and opening stock or import catalogs via CSV.",
  },
  {
    num: "03",
    title: "Record purchases",
    desc: "Create supplier purchase orders, receive stock into costed FIFO batches, and include freight expenses.",
  },
  {
    num: "04",
    title: "Manage sales and orders",
    desc: "Process wholesale dispatches, POS sales, salesman orders, and shareable digital order verification.",
  },
  {
    num: "05",
    title: "Track customers and payments",
    desc: "Monitor shop ledgers, aging credit balances, supplier payables, cash handovers, and returns.",
  },
  {
    num: "06",
    title: "Monitor business performance",
    desc: "Review batch profitability, product margins, expense summaries, and complete activity audit logs.",
  },
];

const WHY_CHOOSE = [
  {
    title: "Centralized business management",
    desc: "Operate procurement, warehousing, sales, and accounting together without exporting between apps.",
  },
  {
    title: "Tenant-isolated workspaces",
    desc: "Every business runs inside an isolated tenant boundary so company data stays strictly separated.",
  },
  {
    title: "Role-based permissions",
    desc: "Control exactly what Owners, Managers, Cashiers, and Salesmen can view or modify.",
  },
  {
    title: "Inventory batch tracking",
    desc: "Know the exact supplier cost, lot code, and available units inside every batch.",
  },
  {
    title: "FIFO stock allocation",
    desc: "Allocate outgoing stock automatically using First-In, First-Out batch rules for accurate COGS.",
  },
  {
    title: "Financial records",
    desc: "Maintain verified customer and supplier ledgers alongside business expenses and P&L visibility.",
  },
  {
    title: "Reports and analytics",
    desc: "Export and filter batch profit, product profit, salesman output, and inventory valuation reports.",
  },
  {
    title: "Secure access",
    desc: "Protected server-side authorization, encrypted sessions, and comprehensive transaction audit logs.",
  },
];

export default async function HomePage() {
  const [content, faqs, plans] = await Promise.all([
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.home, DEFAULT_HOME_CONTENT),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.faqs, DEFAULT_FAQS),
    getCachedPublicPlans(),
  ]);

  const siteUrl = getSiteUrl();
  const homeJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web Browser",
      url: siteUrl,
      image: `${siteUrl}/og-image.png`,
      description: content.heroSubtitle,
      publisher: {
        "@type": "Organization",
        name: COMPANY_NAME,
        url: siteUrl,
      },
      featureList: PLATFORM_MODULES.map((m) => m.title),
      offers: plans.map((plan) => ({
        "@type": "Offer",
        name: plan.name,
        description: `${plan.description} Includes 7-day free trial.`,
        price: plan.basePrice,
        priceCurrency: plan.baseCurrency || "PKR",
        availability: "https://schema.org/InStock",
        url: `${siteUrl}/pricing`,
      })),
    },
    ...(faqs.length > 0
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((faq) => ({
              "@type": "Question",
              name: faq.q,
              acceptedAnswer: {
                "@type": "Answer",
                text: faq.a,
              },
            })),
          },
        ]
      : []),
  ];

  return (
    <div>
      <JsonLd data={homeJsonLd} />
      {/* Section 1: Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                {content.eyebrow}
              </p>
              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#0F294A] sm:text-5xl leading-[1.12] text-balance">
                {content.heroTitle}
              </h1>
              <p className="mt-6 max-w-2xl text-base text-slate-600 leading-relaxed">
                {content.heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/register?intent=trial"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors duration-150 whitespace-nowrap"
                >
                  <span>Start 7-Day Free Trial</span>
                  <FiArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition-colors duration-150 whitespace-nowrap"
                >
                  <FiTag className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                  <span>View Pricing</span>
                </Link>
                <Link
                  href="/features"
                  className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors duration-150 whitespace-nowrap"
                >
                  <span>Explore Features</span>
                  <FiArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                7-day free trial included on every plan · No card required to start trial · Self-service activation
              </p>
            </div>

            {/* Clean INVENTOVEN Workspace UI Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-xl border border-slate-200 bg-[#F4F6F9] p-4 sm:p-6">
                <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F294A] px-4 py-3 text-white">
                    <span className="inline-flex items-center gap-2 font-display text-xs font-semibold tracking-wide">
                      <FiBarChart2 className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
                      <span>INVENTOVEN · Wholesale Control Panel</span>
                    </span>
                    <span className="text-[11px] text-slate-300 font-mono">
                      FIFO · Multi-Branch
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                          <FiLayers className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                          <span>Inventory Batches</span>
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-[#0F294A]">
                          FIFO Lot Valuation
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                          <FiShoppingCart className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                          <span>Sales &amp; POS</span>
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-[#0F294A]">
                          Orders + Signed Verify
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                          <FiDollarSign className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                          <span>Ledgers &amp; P&amp;L</span>
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-[#0F294A]">
                          Receivables &amp; Payables
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 font-semibold text-slate-600">
                        <span>Operational Workflow</span>
                        <span>Workspace Status</span>
                      </div>
                      {[
                        {
                          mod: "Batch Receiving & Landed Cost",
                          status: "Supplier PO & FIFO Ready",
                        },
                        {
                          mod: "POS & Field Salesman Orders",
                          status: "Digital Verification Enabled",
                        },
                        {
                          mod: "Customer Credit & Shop Ledgers",
                          status: "Aging & Payments Synced",
                        },
                        {
                          mod: "Batch & Product Profit Analytics",
                          status: "CSV Export & Audit Logs",
                        },
                      ].map((row) => (
                        <div
                          key={row.mod}
                          className="flex items-center justify-between gap-4 px-4 py-2.5"
                        >
                          <span className="font-medium text-slate-800">{row.mod}</span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                            <FiCheckCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{row.status}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Trust and Value Indicators */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            Operational Value
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl text-balance">
            Purpose-Built for Serious Wholesale Distribution
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            Every workflow inside INVENTOVEN keeps stock counts, batch costs, credit balances, and team permissions aligned.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {VALUE_INDICATORS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-white p-6 transition-colors duration-150 hover:border-slate-300"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: Main Features (All 13 Modules) */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                Complete Platform
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
                All Wholesale Modules Inside INVENTOVEN
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                13 integrated business modules engineered for distributors, suppliers, and sales teams.
              </p>
            </div>
            <Link
              href="/features"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors whitespace-nowrap"
            >
              <span>Explore full module guide</span>
              <FiArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PLATFORM_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.title}
                  href={mod.href}
                  className="group rounded-xl border border-slate-200 bg-[#F4F6F9]/70 p-6 hover:border-[#1D4ED8]/60 hover:bg-white transition-all duration-150"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white shrink-0">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="font-display text-sm font-semibold text-slate-900 group-hover:text-[#1D4ED8] transition-colors">
                      {mod.title}
                    </h3>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {mod.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 4: How INVENTOVEN Works (6 Steps) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            Workflow
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
            How INVENTOVEN Works
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Launch self-service from account registration through daily wholesale operations.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {WORKFLOW_STEPS.map((s) => (
            <div
              key={s.num}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-center gap-2">
                <FiCheckCircle className="h-4 w-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                <span className="font-mono text-sm font-semibold text-[#1D4ED8]">
                  {s.num}.
                </span>
              </div>
              <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
                {s.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {s.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5: Why Choose INVENTOVEN? */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Architecture &amp; Control
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
              Why Choose INVENTOVEN?
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE.map((w) => (
              <div
                key={w.title}
                className="rounded-xl border border-slate-200 bg-[#F4F6F9]/70 p-6"
              >
                <div className="flex items-center gap-2 text-[#0F294A]">
                  <FiLock className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                  <h3 className="font-display text-sm font-semibold">{w.title}</h3>
                </div>
                <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {w.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 6: Pricing Preview */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
                Transparent Pricing &amp; Plans
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Choose a 7-day free trial or purchase directly on Monthly, Yearly, Lifetime Standard, or Lifetime Premium plans.
              </p>
            </div>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors whitespace-nowrap"
            >
              <span>Compare all plans &amp; features</span>
              <FiArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <HomePricingSection plans={plans} />
        </div>
      </section>

      {/* Section 7: Frequently Asked Questions */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <FiHelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>FAQ</span>
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F294A] sm:text-3xl">
            Frequently Asked Questions
          </h2>
        </div>
        <HomeFaqAccordion faqs={faqs} />
      </section>

      {/* Section 8: Final CTA */}
      <section className="bg-[#0F294A] text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl text-balance">
              {content.ctaBannerTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              {content.ctaBannerSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Link
              href="/register?intent=trial"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-[#0F294A] hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <span>Start Your Free Trial</span>
              <FiArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-400 px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap"
            >
              <FiTag className="h-4 w-4" aria-hidden="true" />
              <span>Explore Plans</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
