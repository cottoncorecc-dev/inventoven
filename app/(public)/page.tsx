import type { Metadata } from "next";
import Link from "next/link";
import {
  FiActivity,
  FiArrowRight,
  FiAward,
  FiBarChart2,
  FiCheck,
  FiCheckCircle,
  FiCheckSquare,
  FiCreditCard,
  FiDollarSign,
  FiFileText,
  FiLayers,
  FiMonitor,
  FiPackage,
  FiRotateCcw,
  FiShare2,
  FiShield,
  FiShoppingBag,
  FiTag,
  FiTrendingUp,
  FiTruck,
  FiUsers,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  HomeFaqAccordion,
  HomePricingSection,
} from "@/components/website/HomePricingSection";
import { HomeReveal } from "@/components/website/HomeReveal";
import { getCachedPublicPlans } from "@/lib/website/catalog-cache";
import {
  DEFAULT_FAQS,
  DEFAULT_HOME_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";
import {
  COMPANY_NAME,
  SITE_NAME,
  buildPublicMetadata,
  getSiteUrl,
} from "@/lib/website/seo";

export const revalidate = 60;

export const metadata: Metadata = buildPublicMetadata({
  title: "INVENTOVEN — Wholesale Inventory, POS & ERP SaaS",
  description:
    "Run wholesale inventory, FIFO batch costing, supplier purchases, sales, POS, shop ledgers, and accounting in one platform. Start a 7-day free trial.",
  path: "/",
  absoluteTitle: true,
  keywords: [
    "wholesale inventory management software",
    "wholesale ERP SaaS",
    "FIFO batch costing software",
    "wholesale POS and billing",
    "customer credit ledger software",
    "order verification system",
    "Devntom Solutions INVENTOVEN",
  ],
});

const CLARITY_BENEFITS = [
  {
    icon: FiShare2,
    title: "Every department reads the same numbers",
    desc: "Supplier purchases, warehouse batches, counter billing, and shop ledgers update one shared database immediately.",
  },
  {
    icon: FiCheckSquare,
    title: "Exact carton and unit stock at a glance",
    desc: "Know how many units sit in each lot, which SKUs need reordering, and what stock returned damaged.",
  },
  {
    icon: FiFileText,
    title: "Landed freight costs baked into every batch",
    desc: "Record partial deliveries and transport charges on supplier POs so your true unit cost is never understated.",
  },
  {
    icon: FiUsers,
    title: "Shop credit limits and supplier balances",
    desc: "Track open receivables per retail shop, catch overdue invoices early, and settle supplier payables cleanly.",
  },
  {
    icon: FiDollarSign,
    title: "Daily margin and salesman cash reconciliation",
    desc: "Check realized FIFO profit, daily expenses, and field salesman cash handovers without manual spreadsheets.",
  },
  {
    icon: FiBarChart2,
    title: "Clean reports ready for decisions",
    desc: "Inspect product-level profit, batch valuation, returns, and customer aging anytime with instant CSV exports.",
  },
];

const ARCHITECTURE_PILLARS = [
  {
    title: "Your whole team in one company account",
    desc: "Add warehouse leads, counter cashiers, accountants, and field salesmen without sharing logins.",
  },
  {
    title: "Module-level permission boundaries",
    desc: "Owners keep full financial visibility while managers and field staff see only their assigned workflows.",
  },
  {
    title: "Strictly isolated tenant storage",
    desc: "Every business operates in its own isolated workspace so stock, prices, and customer records stay private.",
  },
  {
    title: "Full action history on every record",
    desc: "Every stock edit, return approval, and payment entry logs who recorded it and when.",
  },
];

const MODULE_GROUPS = [
  {
    groupTitle: "Inventory & Purchasing",
    groupDesc: "Control incoming supplier deliveries, landed costs, and warehouse stock.",
    items: [
      {
        icon: FiPackage,
        title: "Inventory Management",
        desc: "SKUs, barcodes, categories, unit conversions, and audited stock adjustments.",
        href: "/features#inventory",
      },
      {
        icon: FiLayers,
        title: "Batch & FIFO Costing",
        desc: "Lot receiving, expiry tracking, and automatic First-In, First-Out deduction.",
        href: "/features#inventory",
      },
      {
        icon: FiTruck,
        title: "Purchase Management",
        desc: "Supplier directory, POs, partial receiving, and landed freight costing.",
        href: "/features#purchases",
      },
      {
        icon: FiRotateCcw,
        title: "Sales Returns",
        desc: "Invoice-linked return approvals routed into resalable or damaged stock.",
        href: "/features#returns",
      },
    ],
  },
  {
    groupTitle: "Sales, POS & Field Force",
    groupDesc: "Bill walk-in shops at the counter and track route orders on the road.",
    items: [
      {
        icon: FiShoppingBag,
        title: "Wholesale Sales & Orders",
        desc: "Draft-to-dispatch invoicing, shop pricing tiers, and printable bills.",
        href: "/features#sales-pos",
      },
      {
        icon: FiMonitor,
        title: "POS Counter Billing",
        desc: "Fast barcode lookup for cash receipts, split payments, and shop credit.",
        href: "/features#sales-pos",
      },
      {
        icon: FiAward,
        title: "Salesman Tracking",
        desc: "Route coverage, salesman order history, discount logs, and cash handovers.",
        href: "/features#sales-pos",
      },
      {
        icon: FiCheckCircle,
        title: "Digital Order Verification",
        desc: "Share verification links with shop owners for balance review and e-signature.",
        href: "/features#verification",
      },
    ],
  },
  {
    groupTitle: "Ledgers, Profit & Security",
    groupDesc: "Keep receivables, cash flow, margins, and user security tightly governed.",
    items: [
      {
        icon: FiUsers,
        title: "Customers & Shops",
        desc: "Retail shop profiles, credit exposure limits, and aging balance ledgers.",
        href: "/features#customers",
      },
      {
        icon: FiCreditCard,
        title: "Accounts & Finance",
        desc: "Operating expenses, payment registers, receivables, payables, and P&L.",
        href: "/features#finance",
      },
      {
        icon: FiBarChart2,
        title: "Profit & Stock Reports",
        desc: "Batch-wise profitability, product margins, stock valuation, and exports.",
        href: "/features#reports",
      },
      {
        icon: FiShield,
        title: "Users & Security",
        desc: "Role permissions, workspace audit trails, and dependable backup controls.",
        href: "/features#security",
      },
    ],
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: "01",
    title: "Create your workspace",
    desc: "Sign up in minutes with a 7-day free trial or activate your plan right away.",
  },
  {
    num: "02",
    title: "Set up products & shops",
    desc: "Add SKUs, units, opening FIFO stock, suppliers, and retail shop credit accounts.",
  },
  {
    num: "03",
    title: "Run purchases & billing",
    desc: "Receive supplier lots, bill counter POS sales, and verify field orders.",
  },
  {
    num: "04",
    title: "Reconcile profit & dues",
    desc: "Collect shop payments, verify salesman cash handovers, and check daily margins.",
  },
];

export default async function HomePage() {
  const [content, faqs, plans] = await Promise.all([
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.home, DEFAULT_HOME_CONTENT),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.faqs, DEFAULT_FAQS),
    getCachedPublicPlans(),
  ]);

  const siteUrl = getSiteUrl();
  const featureList = MODULE_GROUPS.flatMap((g) => g.items.map((i) => i.title));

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
      featureList,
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
    <div className="bg-white text-[#0F172A]">
      <JsonLd data={homeJsonLd} />

      {/* 1. LIGHT — Clean Split Hero & Flat Workspace Snapshot */}
      <section className="bg-white pt-10 pb-16 lg:pt-16 lg:pb-24 border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 flex flex-col items-start gap-5">
            <p className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#1E3A8A]">
              {content.eyebrow || "INVENTOVEN by Devntom Solutions"}
            </p>

            <h1 className="font-display text-[32px] leading-[40px] tracking-[-0.5px] lg:text-[44px] lg:leading-[52px] lg:tracking-[-0.75px] font-semibold text-[#0F172A] text-balance">
              {content.heroTitle}
            </h1>

            <p className="text-base sm:text-lg leading-[28px] text-[#475569] text-pretty max-w-xl">
              {content.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/register?intent=trial"
                className="group inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-3 text-sm font-medium text-white transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
              >
                <span>
                  {content.ctaPrimaryLabel || "Start 7-Day Free Trial"}
                </span>
                <FiArrowRight
                  className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] hover:border-slate-300 px-5 py-3 text-sm font-medium text-[#0F172A] transition-colors duration-150 whitespace-nowrap"
              >
                <FiTag
                  className="h-4 w-4 text-[#1D4ED8] shrink-0"
                  aria-hidden="true"
                />
                <span>{content.ctaSecondaryLabel || "View Pricing"}</span>
              </Link>
              <Link
                href="/features"
                className="group inline-flex items-center justify-center gap-1.5 px-2 py-3 text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] transition-colors duration-150 whitespace-nowrap"
              >
                <span>Explore Features</span>
                <FiArrowRight
                  className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <FiCheck
                  className="h-3.5 w-3.5 text-[#15803D]"
                  aria-hidden="true"
                />
                <span>7-day free trial</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiCheck
                  className="h-3.5 w-3.5 text-[#15803D]"
                  aria-hidden="true"
                />
                <span>No credit card required</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiCheck
                  className="h-3.5 w-3.5 text-[#15803D]"
                  aria-hidden="true"
                />
                <span>Self-service workspace setup</span>
              </span>
            </div>
          </div>

          {/* Flat Compact Workspace Snapshot */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[#CBD5E1] bg-white shadow-sm overflow-hidden">
              <div className="bg-[#0F172A] text-white px-5 py-3 flex items-center justify-between gap-3 border-b border-[#1E293B]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/icons/brand-icon.png"
                    alt="INVENTOVEN wholesale inventory and POS software icon"
                    width={22}
                    height={22}
                    className="h-5.5 w-5.5 rounded object-contain shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-medium truncate">
                    Al-Noor Wholesale Traders · Main Warehouse
                  </span>
                </div>
                <span className="rounded bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-medium text-white shrink-0">
                  FIFO Active
                </span>
              </div>

              <div className="p-4 sm:p-5 bg-[#F8FAFC] flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="bg-white border border-[#E2E8F0] rounded-lg p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#475569]">
                        Monthly Sales
                      </span>
                      <FiTrendingUp
                        className="h-4 w-4 text-[#1D4ED8]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-1 font-display text-xl font-semibold text-[#0F172A] tabular-nums">
                      PKR 4,820,500
                    </p>
                    <p className="text-[11px] text-[#15803D] mt-0.5">
                      142 verified shop invoices
                    </p>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-lg p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#475569]">
                        Realized Margin (FIFO)
                      </span>
                      <FiActivity
                        className="h-4 w-4 text-[#15803D]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-1 font-display text-xl font-semibold text-[#0F172A] tabular-nums">
                      PKR 1,148,200
                    </p>
                    <p className="text-[11px] text-[#475569] mt-0.5">
                      23.8% gross margin · 18 shop credit accounts
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[#E2E8F0] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      Recent Wholesale Activity
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      Live Sync
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <tbody className="divide-y divide-[#E2E8F0] text-xs sm:text-sm">
                        <tr className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="px-4 py-2.5 font-mono text-xs font-medium text-[#0F172A]">
                            INV-9042
                          </td>
                          <td className="px-4 py-2.5 text-[#0F172A]">
                            Bismillah Mart
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-medium text-[#14532D] whitespace-nowrap">
                              Signed &amp; Verified
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                            PKR 142,800
                          </td>
                        </tr>
                        <tr className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="px-4 py-2.5 font-mono text-xs font-medium text-[#0F172A]">
                            PO-3118
                          </td>
                          <td className="px-4 py-2.5 text-[#0F172A]">
                            Pak Foods Supply
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1E3A8A] whitespace-nowrap">
                              Batch Received
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                            PKR 310,000
                          </td>
                        </tr>
                        <tr className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="px-4 py-2.5 font-mono text-xs font-medium text-[#0F172A]">
                            INV-9041
                          </td>
                          <td className="px-4 py-2.5 text-[#0F172A]">
                            Khyber Cash &amp; Carry
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-medium text-[#78350F] whitespace-nowrap">
                              Credit Due
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                            PKR 86,400
                          </td>
                        </tr>
                        <tr className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="px-4 py-2.5 font-mono text-xs font-medium text-[#0F172A]">
                            RET-0412
                          </td>
                          <td className="px-4 py-2.5 text-[#0F172A]">
                            City General Store
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569] whitespace-nowrap">
                              Restocked
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                            PKR 12,500
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LIGHT — Editorial Problem & Clarity Section */}
      <section className="py-16 lg:py-24 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Why Distributors Switch
            </p>
            <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-[#0F172A] text-balance">
              Stop Running Your Warehouse on Spreadsheets
            </h2>
            <p className="text-base leading-[26px] text-[#475569] text-pretty">
              When godown stock lives in notebooks, supplier freight sits in separate sheets, and shop dues are chased manually, quiet errors shrink your profit. INVENTOVEN ties purchasing, FIFO stock, counter billing, and ledgers together.
            </p>
          </div>

          <HomeReveal className="lg:col-span-7 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {CLARITY_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="py-5 px-3 -mx-3 rounded-lg flex items-start gap-4 transition-colors duration-150 hover:bg-white"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] shrink-0 mt-0.5">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#0F172A]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-[22px] text-[#475569]">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </HomeReveal>
        </div>
      </section>

      {/* 3. DARK — Multi-Tenant Team Control */}
      <section className="py-16 lg:py-24 bg-[#0F172A] text-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <HomeReveal className="lg:col-span-6 flex flex-col gap-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Multi-Tenant Wholesale Control
            </p>
            <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-white text-balance">
              Built for Owners, Managers, Cashiers, and Field Salesmen
            </h2>
            <p className="text-base leading-[26px] text-slate-300 text-pretty">
              Whether you operate one central warehouse or several delivery routes, INVENTOVEN keeps user access well-defined and isolates every company workspace.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {ARCHITECTURE_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-[#334155] bg-[#1E293B] p-4 transition-colors duration-150 hover:border-[#475569]"
                >
                  <h3 className="text-sm font-semibold text-white">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {pillar.desc}
                  </p>
                </div>
              ))}
            </div>
          </HomeReveal>

          <HomeReveal delayMs={80} className="lg:col-span-6">
            <div className="rounded-xl border border-[#334155] bg-[#1E293B] p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3 border-b border-[#334155] pb-5">
                <div>
                  <p className="text-xs font-medium text-[#93C5FD]">
                    Workspace Access
                  </p>
                  <h3 className="mt-1 font-display text-xl font-semibold text-white">
                    Role &amp; Permission Boundaries
                  </h3>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shrink-0">
                  <FiShield className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {[
                  {
                    role: "Business Owner",
                    scope: "Branches, P&L ledgers, billing, backups & user roles",
                    badge: "Full Access",
                  },
                  {
                    role: "Branch Manager",
                    scope: "Purchases, FIFO batch receiving, returns & stock control",
                    badge: "Operations",
                  },
                  {
                    role: "Counter Cashier",
                    scope: "POS barcode billing, cash receipts & shop credit entries",
                    badge: "POS Desk",
                  },
                  {
                    role: "Field Salesman",
                    scope: "Route orders, verification links & cash handovers",
                    badge: "Field Sales",
                  },
                ].map((row) => (
                  <div
                    key={row.role}
                    className="rounded-lg border border-[#334155] bg-[#0F172A] px-4 py-3.5 flex items-start justify-between gap-4 transition-colors duration-150 hover:border-[#475569]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {row.role}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                        {row.scope}
                      </p>
                    </div>
                    <span className="rounded bg-[#1D4ED8] px-2.5 py-0.5 text-[11px] font-medium text-white whitespace-nowrap shrink-0">
                      {row.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </HomeReveal>
        </div>
      </section>

      {/* 4. LIGHT — Twelve Connected Capabilities (3-Column Structured Directory) */}
      <section className="py-16 lg:py-24 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                Complete Platform
              </p>
              <h2 className="mt-2 font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-[#0F172A] text-balance">
                Twelve Core Modules, Connected From Day One
              </h2>
              <p className="mt-2 text-base leading-[26px] text-[#475569] text-pretty">
                Every purchase builds costed batches; every sale deducts FIFO stock, updates shop credit, and posts profit automatically.
              </p>
            </div>
            <Link
              href="/features"
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
            >
              <span>See full feature guide</span>
              <FiArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          <HomeReveal className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {MODULE_GROUPS.map((group) => (
              <div
                key={group.groupTitle}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 flex flex-col gap-5"
              >
                <div className="border-b border-[#E2E8F0] pb-4">
                  <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                    {group.groupTitle}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                    {group.groupDesc}
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  {group.items.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <Link
                        key={mod.title}
                        href={mod.href}
                        className="group rounded-lg border border-[#E2E8F0] bg-white p-4 flex items-start gap-3.5 transition-all duration-150 hover:border-[#1D4ED8]"
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] shrink-0 transition-colors duration-150 group-hover:bg-[#1D4ED8] group-hover:text-white">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                              {mod.title}
                            </p>
                            <FiArrowRight
                              className="h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#1D4ED8]"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                            {mod.desc}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </HomeReveal>
        </div>
      </section>

      {/* 5. LIGHT — FIFO Costing & Ledger Accuracy */}
      <section className="py-16 lg:py-24 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Financial Precision
            </p>
            <h2 className="mt-2 font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-[#0F172A] text-balance">
              Real-Time FIFO Costing &amp; Shop Credit Ledgers
            </h2>
            <p className="mt-2 text-base leading-[26px] text-[#475569] text-pretty">
              See which batch sells next, what landed cost each unit carries, and how much credit remains open per shop.
            </p>
          </div>

          <HomeReveal className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden transition-colors duration-150 hover:border-slate-300">
              <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between">
                <span className="font-display text-base font-semibold text-[#0F172A]">
                  Stock Batches &amp; FIFO Allocation
                </span>
                <span className="font-mono text-xs font-medium text-[#1D4ED8]">
                  SKU-OIL-5L
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <tr>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-medium text-[#475569]"
                      >
                        Batch Lot
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-medium text-[#475569]"
                      >
                        Landed Cost
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-medium text-[#475569]"
                      >
                        On Hand
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-xs font-medium text-[#475569]"
                      >
                        Queue
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    <tr>
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-[#0F172A]">
                        BCH-2026-038
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] tabular-nums">
                        PKR 2,420 / unit
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] tabular-nums">
                        40 units
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-xs font-medium text-[#1E3A8A]">
                          Allocating 1st
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-[#0F172A]">
                        BCH-2026-041
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] tabular-nums">
                        PKR 2,490 / unit
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] tabular-nums">
                        120 units
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569]">
                          Queued 2nd
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-[#0F172A]">
                        BCH-2026-045
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] tabular-nums">
                        PKR 2,510 / unit
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] tabular-nums">
                        200 units
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569]">
                          Queued 3rd
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col justify-between transition-colors duration-150 hover:border-slate-300">
              <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between">
                <span className="font-display text-base font-semibold text-[#0F172A]">
                  Profitability &amp; Customer Balances
                </span>
                <span className="text-xs font-medium text-[#15803D]">
                  Live Ledger Sync
                </span>
              </div>
              <div className="p-6 flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="border border-[#E2E8F0] rounded-lg p-3.5 bg-[#F8FAFC]">
                    <p className="text-xs font-medium text-[#475569]">
                      Net Revenue
                    </p>
                    <p className="font-display text-lg font-semibold text-[#0F172A] tabular-nums mt-1">
                      PKR 4.82M
                    </p>
                  </div>
                  <div className="border border-[#E2E8F0] rounded-lg p-3.5 bg-[#F8FAFC]">
                    <p className="text-xs font-medium text-[#475569]">
                      FIFO COGS
                    </p>
                    <p className="font-display text-lg font-semibold text-[#0F172A] tabular-nums mt-1">
                      PKR 3.67M
                    </p>
                  </div>
                  <div className="border border-[#BBF7D0] rounded-lg p-3.5 bg-[#DCFCE7]">
                    <p className="text-xs font-medium text-[#14532D]">
                      Net Profit
                    </p>
                    <p className="font-display text-lg font-semibold text-[#14532D] tabular-nums mt-1">
                      PKR 1.15M
                    </p>
                  </div>
                </div>
                <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-sm text-[#0F172A]">
                      Bismillah Mart — Open Ledger
                    </span>
                    <span className="text-sm font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      PKR 142,800
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-sm text-[#0F172A]">
                      Khyber Cash &amp; Carry — Aging Balance
                    </span>
                    <span className="text-sm font-semibold text-[#B45309] tabular-nums whitespace-nowrap">
                      PKR 86,400
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </HomeReveal>
        </div>
      </section>

      {/* 6. DARK — Visually Distinct Pricing Showcase */}
      <section className="py-16 lg:py-24 bg-[#0F172A] text-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Pricing &amp; Plans
            </p>
            <h2 className="mt-2 font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-white text-balance">
              Simple, Transparent Pricing for Wholesale Teams
            </h2>
            <p className="mt-3 text-base leading-[26px] text-slate-300 text-pretty">
              Start any plan free for 7 days with no card required, or activate right away via Stripe, GoPayFast, or Bank Transfer.
            </p>
          </div>

          <HomeReveal>
            <HomePricingSection plans={plans} />
          </HomeReveal>

          <div className="mt-8 text-center">
            <Link
              href="/pricing"
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#93C5FD] hover:text-white transition-colors"
            >
              <span>Compare full plan limits &amp; currencies</span>
              <FiArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. LIGHT — Getting Started Steps */}
      <section className="py-16 lg:py-24 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Getting Started
            </p>
            <h2 className="mt-2 font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-[#0F172A]">
              Up and Running in Four Practical Steps
            </h2>
            <p className="mt-2 text-base leading-[26px] text-[#475569]">
              Self-service onboarding from account creation to daily wholesale billing.
            </p>
          </div>

          <HomeReveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <div
                key={step.num}
                className="border-t-2 border-[#E2E8F0] pt-5 transition-colors duration-150 hover:border-[#1D4ED8]"
              >
                <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                  STEP {step.num}
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-[#0F172A]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-[22px] text-[#475569]">
                  {step.desc}
                </p>
              </div>
            ))}
          </HomeReveal>
        </div>
      </section>

      {/* 8. LIGHT — Frequently Asked Questions */}
      <section className="py-16 lg:py-24 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-4xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Common Questions
            </p>
            <h2 className="mt-2 font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-[#0F172A]">
              Straight Answers Before You Start
            </h2>
            <p className="mt-2 text-base leading-[26px] text-[#475569]">
              Key details about the 7-day trial, lifetime licenses, payments, and team access.
            </p>
          </div>

          <HomeReveal>
            <HomeFaqAccordion faqs={faqs} />
          </HomeReveal>

          <div className="mt-8 text-center">
            <Link
              href="/contact"
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] transition-colors"
            >
              <span>Still have questions about setup or billing? Contact our team</span>
              <FiArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* 9. DARK — Clean Final Conversion CTA */}
      <section className="py-16 lg:py-24 bg-[#0F172A] text-white">
        <div className="max-w-3xl mx-auto px-6 lg:px-8 text-center flex flex-col items-center gap-5">
          <HomeReveal className="flex flex-col items-center gap-5">
            <h2 className="font-display text-[28px] leading-[36px] lg:text-[36px] lg:leading-[44px] font-semibold tracking-[-0.5px] text-white text-balance">
              {content.ctaBannerTitle ||
                "Start Managing Your Wholesale Business Smarter."}
            </h2>
            <p className="text-base sm:text-lg leading-[28px] text-slate-300 text-pretty max-w-2xl">
              {content.ctaBannerSubtitle ||
                "Open your isolated workspace in minutes with a 7-day free trial or direct plan activation."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <Link
                href="/register?intent=trial"
                className="group inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-slate-100 px-6 py-3 text-sm font-semibold text-[#0F172A] transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
              >
                <span>
                  {content.ctaPrimaryLabel || "Start 7-Day Free Trial"}
                </span>
                <FiArrowRight
                  className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#334155] bg-[#1E293B] hover:bg-[#334155] px-6 py-3 text-sm font-semibold text-white transition-colors duration-150 whitespace-nowrap"
              >
                <FiTag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{content.ctaSecondaryLabel || "View Pricing"}</span>
              </Link>
            </div>
          </HomeReveal>
        </div>
      </section>
    </div>
  );
}
