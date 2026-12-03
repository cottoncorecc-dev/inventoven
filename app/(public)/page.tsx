import type { Metadata } from "next";
import Link from "next/link";
import {
  FiArrowRight,
  FiBarChart2,
  FiCheckCircle,
  FiChevronDown,
  FiChevronRight,
  FiFileText,
  FiLayers,
  FiMapPin,
  FiPackage,
  FiPlus,
  FiSearch,
  FiShield,
  FiShoppingBag,
  FiStar,
  FiUsers,
  FiZap,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  HomeFaqAccordion,
  HomePricingSection,
} from "@/components/website/HomePricingSection";
import { HomeReveal, HomeTextReveal } from "@/components/website/HomeReveal";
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

const HERO_REPORTING_ROWS = [
  {
    rep: "Tariq Mahmood",
    sales: "PKR 1,420K",
    cogs: "PKR 1,085K",
    margin: "+23.6%",
    status: "Verified",
    statusTone: "bg-[#DCFCE7] text-[#14532D]",
    bars: [55, 78, 92, 68, 84],
  },
  {
    rep: "Bilal Ahmed",
    sales: "PKR 1,180K",
    cogs: "PKR 905K",
    margin: "+23.3%",
    status: "Synced",
    statusTone: "bg-[#EFF6FF] text-[#1E3A8A]",
    bars: [48, 66, 74, 80, 62],
  },
  {
    rep: "Usman Khan",
    sales: "PKR 1,290K",
    cogs: "PKR 990K",
    margin: "+23.2%",
    status: "Verified",
    statusTone: "bg-[#DCFCE7] text-[#14532D]",
    bars: [64, 72, 88, 70, 90],
  },
  {
    rep: "Sadia Malik",
    sales: "PKR 930K",
    cogs: "PKR 712K",
    margin: "+23.4%",
    status: "Due",
    statusTone: "bg-[#FEF3C7] text-[#78350F]",
    bars: [40, 58, 62, 74, 55],
  },
];

const PRODUCT_CARDS = [
  {
    title: "Inventory & FIFO Batches",
    desc: "Manage SKUs, unit conversions, expiry visibility, and automatic First-In, First-Out lot costing.",
    bullets: [
      "Lot-by-lot purchase receiving",
      "Real-time carton & unit balances",
      "Low-stock reorder alerts",
    ],
    href: "/features#inventory",
    featured: false,
  },
  {
    title: "Counter POS & Sales",
    desc: "Run high-speed counter billing and wholesale dispatch orders with cash, card, or credit terms.",
    bullets: [
      "Instant barcode & SKU search",
      "Printable wholesale invoices",
      "Salesman discount & handover logs",
    ],
    href: "/features#sales-pos",
    featured: true,
  },
  {
    title: "Purchases & Suppliers",
    desc: "Handle supplier directories, purchase orders, partial deliveries, and landed freight expenses.",
    bullets: [
      "Supplier payable ledgers",
      "Freight allocated to batch cost",
      "Partial PO receiving support",
    ],
    href: "/features#purchases",
    featured: false,
  },
  {
    title: "Shop Credit & Verification",
    desc: "Monitor retail shop credit exposure and send verification links for digital customer sign-off.",
    bullets: [
      "Shop balance & aging tracking",
      "Shareable order approval links",
      "Digital customer signature logs",
    ],
    href: "/features#verification",
    featured: false,
  },
  {
    title: "Finance, Returns & Reports",
    desc: "Route sales returns cleanly into resalable or damaged stock and review daily net profit reports.",
    bullets: [
      "Invoice-linked return approvals",
      "Expenses & net P&L statements",
      "Batch profitability & CSV exports",
    ],
    href: "/features#finance",
    featured: false,
  },
];

const ARCHITECTURE_PILLARS = [
  {
    title: "Multiple users under one company",
    desc: "Bring warehouse managers, counter cashiers, accountants, and field salesmen into one workspace.",
  },
  {
    title: "Role-based permissions",
    desc: "Owners manage everything while branch staff and salesmen see only their assigned modules.",
  },
  {
    title: "Strictly isolated workspaces",
    desc: "Every business runs inside its own tenant boundary so stock, prices, and ledgers stay private.",
  },
  {
    title: "Complete audit trail",
    desc: "Every batch edit, return approval, and cash collection logs who made it and when.",
  },
];

const SMART_CONTROL_ITEMS = [
  {
    icon: FiLayers,
    title: "Real-Time FIFO Deduction",
    desc: "Every invoice allocates and deducts the oldest active purchase lot automatically.",
    active: true,
  },
  {
    icon: FiCheckCircle,
    title: "Digital Order Verification",
    desc: "Send order verification links so retail shop owners review balances and sign digitally.",
    active: false,
  },
  {
    icon: FiBarChart2,
    title: "Salesman Route & Margin Insights",
    desc: "Monitor field collections, discounts, and realized profit across every sales rep.",
    active: false,
  },
  {
    icon: FiUsers,
    title: "Shop Credit & Ledger Control",
    desc: "Track open receivables, aging dues, and credit limits across all retail customers.",
    active: false,
  },
];

const TESTIMONIALS = [
  {
    initials: "TH",
    name: "Tariq Hussain",
    role: "Managing Partner, Al-Rehman FMCG",
    quote:
      "INVENTOVEN replaced three spreadsheets in our godown. Landed freight now hits batch cost automatically, so our daily margin numbers are finally exact.",
    badgeTone: "bg-[#0E1216]",
    tilt: "lg:-rotate-2",
    highlight: false,
  },
  {
    initials: "ZA",
    name: "Zainab Ali",
    role: "Operations Lead, Crescent Pharma Supply",
    quote:
      "FIFO expiry alerts and batch tracking gave our branch team total clarity. Counter POS billing and shop credit updates happen in seconds.",
    badgeTone: "bg-[#1D4ED8]",
    tilt: "lg:rotate-1",
    highlight: true,
  },
  {
    initials: "MR",
    name: "Mubashir Raza",
    role: "Owner, Raza Wholesale Traders",
    quote:
      "Customer order verification links stopped billing disputes with retail shops. Every delivery has a timestamped digital signature and updated balance.",
    badgeTone: "bg-[#181E26]",
    tilt: "lg:-rotate-1",
    highlight: false,
  },
  {
    initials: "SK",
    name: "Saad Khalid",
    role: "Sales Supervisor, Metro Distribution",
    quote:
      "Closing evening cash handovers with five field salesmen used to take two hours. Now we reconcile routes, returns, and shop dues in ten minutes.",
    badgeTone: "bg-[#0F294A]",
    tilt: "lg:rotate-2",
    highlight: false,
  },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Open Your Workspace",
    desc: "Sign up in minutes with a 7-day free trial or activate a plan immediately.",
  },
  {
    num: "02",
    title: "Load Stock & Shops",
    desc: "Add products, units, opening FIFO batches, suppliers, and retail shop accounts.",
  },
  {
    num: "03",
    title: "Run POS & Field Orders",
    desc: "Receive supplier lots, bill counter sales, and send verification links to shops.",
  },
  {
    num: "04",
    title: "Track Margins & Dues",
    desc: "Collect customer payments, settle salesman handovers, and check live profit.",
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
      featureList: [
        "Inventory & FIFO Batch Costing",
        "Counter POS & Wholesale Sales",
        "Supplier Purchase Orders & Freight Landed Cost",
        "Digital Shop Order Verification",
        "Shop Credit Ledgers & Salesman Handovers",
        "Sales Returns & P&L Reporting",
      ],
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
    <div className="bg-white text-[#111827]">
      <JsonLd data={homeJsonLd} />

      {/* 1. LIGHT HERO — Touch of Charcoal/Black + Brand Blue + Hero Reveal */}
      <section className="relative overflow-hidden bg-white pt-10 pb-14 lg:pt-14 lg:pb-16">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-[500px] w-[500px] rounded-full bg-[#EFF6FF]"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start mb-10 lg:mb-12">
            <div className="lg:col-span-7 flex flex-col items-start gap-5">
              <p
                style={{ animationDelay: "0ms" }}
                className="animate-home-reveal text-xs sm:text-[13px] font-medium text-[#1D4ED8] tracking-[-0.01em]"
              >
                /{content.eyebrow || "INVENTOVEN by Devntom Solutions"}
              </p>

              <h1
                style={{ animationDelay: "70ms" }}
                className="animate-home-reveal font-display text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px] lg:text-[54px] lg:leading-[60px] font-medium tracking-[-0.03em] text-[#111827] text-balance"
              >
                <span className="inline-flex items-center align-middle mr-2.5 mb-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-2 shadow-xs">
                  <img
                    src="/icons/brand-icon.png"
                    alt="INVENTOVEN wholesale inventory and POS software icon"
                    width={28}
                    height={28}
                    className="h-6 w-6 sm:h-7 sm:w-7 object-contain"
                  />
                </span>
                <span>{content.heroTitle}</span>
              </h1>

              <p
                style={{ animationDelay: "140ms" }}
                className="animate-home-reveal text-base leading-[26px] text-[#525C66] max-w-xl text-pretty"
              >
                {content.heroSubtitle}
              </p>

              <div
                style={{ animationDelay: "210ms" }}
                className="animate-home-reveal flex flex-wrap items-center gap-3 pt-1"
              >
                <Link
                  href="/register?intent=trial"
                  className="inline-flex items-center justify-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
                >
                  {content.ctaPrimaryLabel || "Start 7-Day Free Trial"}
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] hover:border-[#1D4ED8] px-6 py-3 text-sm font-medium text-[#111827] transition-colors duration-150 whitespace-nowrap"
                >
                  {content.ctaSecondaryLabel || "View Pricing"}
                </Link>
              </div>
            </div>

            {/* Right Curved Arc & Callouts */}
            <div
              style={{ animationDelay: "160ms" }}
              className="animate-home-reveal hidden lg:block lg:col-span-5 relative h-[280px]"
            >
              <svg
                viewBox="0 0 460 280"
                fill="none"
                className="w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M 40 -10 Q 170 155 440 240"
                  stroke="#94A3B8"
                  strokeOpacity="0.55"
                  strokeWidth="1.35"
                />
                <circle cx="148" cy="108" r="3.5" fill="#1D4ED8" />
                <circle cx="242" cy="166" r="3.5" fill="#0E1216" />
                <circle cx="350" cy="212" r="3.5" fill="#1D4ED8" />
              </svg>

              <div className="absolute left-6 top-16 w-[205px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_14px_34px_-12px_rgba(14,18,22,0.12)]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8]">
                  <FiZap className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] leading-[18px] font-medium text-[#111827]">
                  Fast insights, built for every branch
                </p>
              </div>

              <span className="absolute right-24 top-4 text-xs font-medium text-[#111827]">
                /Real-time FIFO
              </span>
              <span className="absolute right-8 top-24 text-xs font-medium text-[#1D4ED8]">
                /Accurate margins
              </span>
              <span className="absolute right-2 top-44 text-xs font-medium text-[#111827]">
                /Faster billing
              </span>
            </div>
          </div>

          {/* Product Window + Side Callout */}
          <div
            style={{ animationDelay: "260ms" }}
            className="animate-home-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-9 rounded-[24px] border border-[#CBD5E1] bg-[#F4F6F8] p-2 sm:p-3 shadow-[0_24px_60px_-24px_rgba(14,18,22,0.16)]">
              <div className="rounded-[18px] border border-[#E2E8F0] bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 bg-white">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <img
                        src="/icons/brand-icon.png"
                        alt="INVENTOVEN workspace"
                        width={20}
                        height={20}
                        className="h-5 w-5 rounded object-contain"
                      />
                      <span className="text-xs font-semibold text-[#111827]">
                        INVENTOVEN
                      </span>
                    </div>
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-medium text-[#1D4ED8]">
                      <FiShoppingBag className="h-3 w-3" aria-hidden="true" />
                      <span>Sales &amp; POS</span>
                    </span>
                    <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] text-[#525C66]">
                      <span>Al-Noor Traders</span>
                      <FiChevronDown className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="hidden sm:flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[11px] text-[#64748B] w-48">
                    <FiSearch className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Search SKUs, shops...</span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0E1216] text-white font-medium text-[10px]">
                      AT
                    </span>
                    <span className="hidden md:inline font-medium text-[#111827]">
                      Main Warehouse
                    </span>
                  </div>
                </div>

                <div className="px-4 py-2.5 border-b border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-[#EFF6FF] px-3 py-1 font-medium text-[#1D4ED8]">
                      Overview
                    </span>
                    <span className="rounded-full px-3 py-1 text-[#64748B]">
                      FIFO Batches
                    </span>
                    <span className="rounded-full px-3 py-1 text-[#64748B]">
                      Shop Orders
                    </span>
                    <span className="hidden sm:inline rounded-full px-3 py-1 text-[#64748B]">
                      Ledgers
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0E1216] px-3 py-1 text-[11px] font-medium text-white">
                    <FiPlus className="h-3 w-3" aria-hidden="true" />
                    <span>New Invoice</span>
                  </span>
                </div>

                <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 bg-[#F8FAFC]">
                  <div className="md:col-span-8 flex flex-col gap-3">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-[#F1F5F9] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#111827]">
                          Sales &amp; FIFO Margin Reporting
                        </span>
                        <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10px] font-medium text-[#1D4ED8]">
                          FIFO Synced
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead className="border-b border-[#F1F5F9] text-[10px] uppercase tracking-wider text-[#64748B]">
                            <tr>
                              <th className="px-3 py-2 font-medium">Team</th>
                              <th className="px-3 py-2 font-medium">Sales</th>
                              <th className="px-3 py-2 font-medium">FIFO Cost</th>
                              <th className="px-3 py-2 font-medium">Margin</th>
                              <th className="px-3 py-2 font-medium">Status</th>
                              <th className="px-3 py-2 font-medium text-right">
                                Trend
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9] text-[11px]">
                            {HERO_REPORTING_ROWS.map((row) => (
                              <tr key={row.rep} className="hover:bg-[#F8FAFC]">
                                <td className="px-3 py-2 font-medium text-[#111827] whitespace-nowrap">
                                  {row.rep}
                                </td>
                                <td className="px-3 py-2 text-[#111827] tabular-nums whitespace-nowrap">
                                  {row.sales}
                                </td>
                                <td className="px-3 py-2 text-[#525C66] tabular-nums whitespace-nowrap">
                                  {row.cogs}
                                </td>
                                <td className="px-3 py-2 font-medium text-[#15803D] tabular-nums whitespace-nowrap">
                                  {row.margin}
                                </td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${row.statusTone}`}
                                  >
                                    {row.status}
                                  </span>
                                </td>
                                <td className="px-3 py-2">
                                  <div className="flex items-end justify-end gap-0.5 h-4">
                                    {row.bars.map((h, i) => (
                                      <span
                                        key={i}
                                        style={{
                                          height: `${Math.round((h / 100) * 14)}px`,
                                        }}
                                        className={`w-1 rounded-xs ${
                                          i >= 3 ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#111827]">
                          New Purchase Batch
                        </span>
                        <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-medium text-[#1D4ED8]">
                          PO-3118
                        </span>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-[#111827]">
                          Pending Verification
                        </span>
                        <span className="rounded bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-medium text-[#14532D]">
                          INV-9042
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-4 rounded-xl border border-[#E2E8F0] bg-white p-3.5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2 mb-2.5">
                        <span className="text-xs font-semibold text-[#111827]">
                          Reorder Watchlist
                        </span>
                        <span className="text-[10px] text-[#64748B]">
                          FIFO Queue
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/60 p-2.5">
                          <p className="text-[11px] font-semibold text-[#111827]">
                            Cooking Oil 5L Carton
                          </p>
                          <p className="text-[10px] text-[#525C66] font-mono">
                            BCH-038 · Stock: 6
                          </p>
                          <div className="mt-2 flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-[#111827] tabular-nums">
                              PKR 2,420
                            </span>
                            <span className="rounded bg-white border border-[#DBEAFE] px-2 py-0.5 text-[10px] font-medium text-[#1D4ED8]">
                              Qty 50
                            </span>
                          </div>
                        </div>

                        <div className="rounded-lg border border-[#E2E8F0] bg-white p-2.5">
                          <p className="text-[11px] font-semibold text-[#111827]">
                            Basmati Rice 25kg Bag
                          </p>
                          <p className="text-[10px] text-[#525C66] font-mono">
                            BCH-041 · Stock: 2
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-[#F1F5F9] pt-2 flex items-center justify-between text-[10px] text-[#525C66]">
                      <span>Active SKUs</span>
                      <span className="font-semibold text-[#111827] tabular-nums">
                        1,284
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 flex flex-col items-start gap-4 lg:pl-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 shadow-xs">
                <div className="flex -space-x-1.5">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0E1216] text-[10px] font-medium text-white ring-2 ring-white">
                    OW
                  </span>
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1D4ED8] text-[10px] font-medium text-white ring-2 ring-white">
                    BM
                  </span>
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#334155] text-[10px] font-medium text-white ring-2 ring-white">
                    FS
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#111827]">
                  +4 Roles synced
                </span>
              </div>

              <p className="font-display text-2xl sm:text-[28px] leading-[34px] font-medium tracking-[-0.025em] text-[#111827]">
                We make wholesale simple
              </p>

              <div className="w-full max-w-[180px] h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                <div className="h-full w-1/3 rounded-full bg-[#1D4ED8]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CAPABILITY METRICS STRIP + CENTER ANCHOR */}
      <section className="bg-white pt-6 pb-12">
        <HomeReveal className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-6 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                12+
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Connected
                <br />
                ERP Modules
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.03em] text-[#1D4ED8]">
                FIFO
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Automated
                <br />
                Batch Costing
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                6+
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Checkout
                <br />
                Currencies
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[38px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                7-Day
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Full-Access
                <br />
                Free Trial
              </span>
            </div>
          </div>
          <div className="flex justify-center -mt-3">
            <span
              className="h-6 w-6 rounded-full border border-[#CBD5E1] bg-white shadow-xs"
              aria-hidden="true"
            />
          </div>
        </HomeReveal>
      </section>

      {/* 3. BENTO FEATURES PANEL (Charcoal + Blue Balance + Text & Scroll Reveal) */}
      <section className="py-12 lg:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <HomeTextReveal>
              <h2 className="font-display text-[28px] leading-[34px] sm:text-[38px] sm:leading-[44px] font-medium tracking-[-0.03em] text-[#111827] text-balance">
                Smarter Distribution Control Panel
              </h2>
            </HomeTextReveal>
            <HomeTextReveal delayMs={80}>
              <p className="mt-3 text-sm sm:text-base leading-[24px] text-[#525C66] text-pretty">
                Get full visibility across godown stock, FIFO batch margins, and retail shop balances inside one unified platform.
              </p>
            </HomeTextReveal>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            {/* Column 1 */}
            <HomeReveal delayMs={0} className="flex flex-col gap-5">
              <div className="rounded-[24px] bg-[#F3F5F7] p-7 border border-[#E5E7EB] transition-transform duration-200 hover:-translate-y-0.5">
                <p className="font-display text-3xl font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                  7 Days
                </p>
                <p className="mt-2 text-sm text-[#525C66] leading-relaxed">
                  Full-access trial to load products, test FIFO batches, and bill with your team before paying.
                </p>
              </div>

              <div className="flex-1 rounded-[24px] bg-[#141920] p-7 text-white flex flex-col items-center justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5">
                <div className="w-full rounded-full bg-white px-4 py-2 text-center text-xs font-medium text-[#111827]">
                  FIFO Batch Traceability
                </div>
                <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-4 border-[#2563EB]">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#1C232D] border border-[#3B82F6]/40">
                    <span className="font-display text-lg font-medium text-white tabular-nums">
                      100%
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-300 text-center">
                  Isolated workspace &amp; automatic lot deduction
                </p>
              </div>
            </HomeReveal>

            {/* Column 2 */}
            <HomeReveal
              delayMs={90}
              className="rounded-[24px] bg-[#F3F5F7] border border-[#E5E7EB] p-7 flex flex-col justify-between gap-8 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[#111827]">
                  Real-Time Margin &amp; Stock Analytics
                </h3>
                <p className="mt-2.5 text-sm leading-[22px] text-[#525C66]">
                  Track supplier purchases, FIFO cost of goods sold, operating expenses, and net profit in live dashboards built for wholesale decisions.
                </p>
                <Link
                  href="/features#reports"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#111827] transition-colors"
                >
                  <span>Learn More</span>
                  <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div
                className="flex items-end justify-between gap-2 pt-6 h-40"
                aria-hidden="true"
              >
                {[36, 54, 44, 72, 60, 88, 96, 76, 64].map((height, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${height}%` }}
                    className={`flex-1 rounded-t-lg ${
                      idx === 5 || idx === 6 ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                    }`}
                  />
                ))}
              </div>
            </HomeReveal>

            {/* Column 3 */}
            <HomeReveal delayMs={180} className="flex flex-col gap-5">
              <div className="rounded-[24px] bg-[#F3F5F7] border border-[#E5E7EB] p-7 transition-transform duration-200 hover:-translate-y-0.5">
                <div className="inline-flex h-7 w-12 items-center justify-end rounded-full bg-[#1D4ED8] p-1 mb-4">
                  <span className="h-5 w-5 rounded-full bg-white shadow-xs" />
                </div>
                <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[#111827]">
                  Reorder &amp; Credit Alerts
                </h3>
                <p className="mt-2 text-sm leading-[22px] text-[#525C66]">
                  Spot low-stock SKUs, aging shop balances, and overdue receivables before they slow down dispatch.
                </p>
                <Link
                  href="/features#inventory"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#111827] transition-colors"
                >
                  <span>Learn More</span>
                  <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="flex-1 rounded-[24px] bg-[#0F294A] p-7 text-white flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
                <div>
                  <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-white">
                    Digital Order Verification
                  </h3>
                  <p className="mt-2 text-sm leading-[22px] text-[#DBEAFE]">
                    Share invoice verification links with shop owners so they review balances and sign digitally from any phone.
                  </p>
                </div>
                <Link
                  href="/features#verification"
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:underline"
                >
                  <span>Learn More</span>
                  <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </HomeReveal>
          </div>

          <HomeReveal delayMs={120} className="mt-10 text-center">
            <Link
              href="/features"
              className="inline-flex items-center justify-center rounded-full border border-[#CBD5E1] bg-white hover:bg-[#0E1216] hover:text-white hover:border-[#0E1216] px-6 py-2.5 text-xs font-medium text-[#111827] transition-colors duration-150"
            >
              Explore More
            </Link>
          </HomeReveal>
        </div>
      </section>

      {/* 4. LIGHT — Explore Our Modules (3+2 Staggered Grid) */}
      <section className="py-14 lg:py-20 bg-[#F8FAFC] border-y border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <HomeTextReveal>
              <h2 className="font-display text-[28px] leading-[34px] sm:text-[38px] sm:leading-[44px] font-medium tracking-[-0.03em] text-[#111827]">
                Explore Our Modules
              </h2>
            </HomeTextReveal>
            <HomeTextReveal delayMs={80}>
              <p className="mt-3 text-sm sm:text-base leading-[24px] text-[#525C66]">
                Twelve connected wholesale tools built to keep stock, purchasing, POS, shop ledgers, and accounting aligned.
              </p>
            </HomeTextReveal>
          </div>

          <HomeReveal className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {PRODUCT_CARDS.slice(0, 3).map((card) => (
                <div
                  key={card.title}
                  className={`rounded-[24px] p-7 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-0.5 ${
                    card.featured
                      ? "bg-white border-2 border-[#1D4ED8] shadow-[0_20px_50px_-20px_rgba(29,78,216,0.14)]"
                      : "bg-white border border-[#E2E8F0] hover:border-[#0E1216]/30"
                  }`}
                >
                  <div>
                    <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-[#111827]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-[22px] text-[#525C66]">
                      {card.desc}
                    </p>
                    <ul className="mt-5 space-y-2 border-t border-[#F1F5F9] pt-4 text-xs text-[#374151]">
                      {card.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href={card.href}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] hover:text-[#1D4ED8] transition-colors"
                  >
                    <span>Learn More</span>
                    <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              {PRODUCT_CARDS.slice(3).map((card) => (
                <div
                  key={card.title}
                  className="rounded-[24px] bg-white border border-[#E2E8F0] p-7 flex flex-col justify-between gap-6 transition-all duration-200 hover:border-[#0E1216]/30 hover:-translate-y-0.5"
                >
                  <div>
                    <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-[#111827]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-[22px] text-[#525C66]">
                      {card.desc}
                    </p>
                    <ul className="mt-5 space-y-2 border-t border-[#F1F5F9] pt-4 text-xs text-[#374151]">
                      {card.bullets.map((b) => (
                        <li key={b} className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href={card.href}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] hover:text-[#1D4ED8] transition-colors"
                  >
                    <span>Learn More</span>
                    <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </HomeReveal>
        </div>
      </section>

      {/* 5. DARK CHARCOAL/BLACK — Multi-Tenant Team Control with Blue Accents */}
      <section className="py-16 lg:py-24 bg-[#0B0E11] text-white">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 flex flex-col gap-5">
            <HomeTextReveal>
              <p className="text-xs font-medium text-[#60A5FA]">
                /Multi-Tenant Wholesale Control
              </p>
              <h2 className="mt-2 font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-white text-balance">
                Built for Owners, Managers, Cashiers, and Field Salesmen
              </h2>
            </HomeTextReveal>
            <HomeTextReveal delayMs={80}>
              <p className="text-sm sm:text-base leading-[25px] text-slate-300 text-pretty">
                Whether you operate one central godown or several regional routes, INVENTOVEN keeps user access well-defined and isolates every company workspace.
              </p>
            </HomeTextReveal>

            <HomeReveal delayMs={120} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {ARCHITECTURE_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-[#262E38] bg-[#141920] p-4 transition-colors duration-150 hover:border-[#2563EB]/70"
                >
                  <h3 className="text-sm font-medium text-white">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {pillar.desc}
                  </p>
                </div>
              ))}
            </HomeReveal>
          </div>

          <HomeReveal direction="right" delayMs={100} className="lg:col-span-6">
            <div className="rounded-[24px] border border-[#262E38] bg-[#141920] p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3 border-b border-[#262E38] pb-5">
                <div>
                  <p className="text-xs font-medium text-[#60A5FA]">
                    Workspace Access
                  </p>
                  <h3 className="mt-1 font-display text-xl font-medium text-white">
                    Role &amp; Permission Boundaries
                  </h3>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white shrink-0">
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
                    className="rounded-xl border border-[#262E38] bg-[#0B0E11] px-4 py-3.5 flex items-start justify-between gap-4 transition-colors duration-150 hover:border-[#2563EB]/70"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">
                        {row.role}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                        {row.scope}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#1D4ED8] px-2.5 py-0.5 text-[11px] font-medium text-white whitespace-nowrap shrink-0">
                      {row.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </HomeReveal>
        </div>
      </section>

      {/* 6. LIGHT — Smart Order Control */}
      <section className="py-14 lg:py-20 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 flex flex-col items-start gap-6">
            <div>
              <HomeTextReveal>
                <h2 className="font-display text-[28px] leading-[34px] sm:text-[38px] sm:leading-[44px] font-medium tracking-[-0.03em] text-[#111827]">
                  Smart Order Control
                </h2>
              </HomeTextReveal>
              <HomeTextReveal delayMs={80}>
                <p className="mt-2.5 text-sm sm:text-base leading-[24px] text-[#525C66]">
                  Manage wholesale orders, verify shop deliveries, monitor salesman collections, and keep stock costing accurate in one workflow.
                </p>
              </HomeTextReveal>
            </div>

            <HomeReveal className="w-full space-y-3">
              {SMART_CONTROL_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className={`rounded-2xl p-4 flex items-start gap-3.5 transition-colors duration-150 ${
                      item.active
                        ? "bg-white border border-[#1D4ED8]/40 shadow-xs"
                        : "bg-transparent border border-transparent hover:bg-[#F8FAFC] hover:border-[#E2E8F0]"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                        item.active
                          ? "bg-[#EFF6FF] text-[#1D4ED8]"
                          : "bg-[#F3F5F7] text-[#374151]"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-[#111827]">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#525C66]">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </HomeReveal>

            <Link
              href="/register?intent=trial"
              className="inline-flex items-center justify-center rounded-full border border-[#CBD5E1] bg-white hover:bg-[#0E1216] hover:text-white hover:border-[#0E1216] px-6 py-2.5 text-xs font-medium text-[#111827] transition-colors duration-150"
            >
              Get Started Now
            </Link>
          </div>

          <HomeReveal direction="scale" delayMs={100} className="lg:col-span-6">
            <div className="rounded-[28px] bg-[#EFF6FF] border border-[#DBEAFE] p-6 sm:p-8">
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#F1F5F9]">
                  <span className="text-sm font-semibold text-[#111827]">
                    Wholesale Invoice #INV-9042
                  </span>
                  <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-medium text-[#14532D]">
                    Verified
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center gap-3">
                    <FiUsers
                      className="h-4 w-4 text-[#1D4ED8] shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[10px] text-[#64748B]">Customer</p>
                      <p className="text-xs font-medium text-[#111827]">
                        Bismillah Mart
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 flex items-center gap-3">
                    <FiMapPin
                      className="h-4 w-4 text-[#1D4ED8] shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[10px] text-[#64748B]">Route &amp; Shop</p>
                      <p className="text-xs font-medium text-[#111827]">
                        Gulberg Supply Route A · Shop #14
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FiPackage
                          className="h-4 w-4 text-[#1D4ED8]"
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold text-[#111827]">
                          Cooking Oil 5L Carton (BCH-038)
                        </span>
                      </div>
                      <FiFileText
                        className="h-3.5 w-3.5 text-[#94A3B8]"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 border-t border-[#F1F5F9] pt-3 text-xs">
                      <div>
                        <p className="text-[10px] text-[#64748B]">FIFO Cost</p>
                        <p className="font-semibold text-[#111827] tabular-nums">
                          PKR 2,420
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#64748B]">Margin</p>
                        <p className="font-semibold text-[#15803D] tabular-nums">
                          +23.8%
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-[#64748B]">Quantity</p>
                        <p className="font-semibold text-[#111827] tabular-nums">
                          50
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="font-display text-lg font-medium text-[#111827]">
                  Smarter Tools, Stronger Margins
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#525C66]">
                  Connect warehouse batches, shop verification, and daily cash reconciliation so your business moves faster with clear numbers every day.
                </p>
              </div>
            </div>
          </HomeReveal>
        </div>
      </section>

      {/* 7. LIGHT — FIFO Batch Queue & Shop Credit Ledgers */}
      <section className="py-14 lg:py-20 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <HomeTextReveal>
              <p className="text-xs font-medium text-[#1D4ED8]">
                /Financial Precision
              </p>
              <h2 className="mt-1.5 font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-[#111827] text-balance">
                Real-Time FIFO Costing &amp; Shop Credit Ledgers
              </h2>
            </HomeTextReveal>
            <HomeTextReveal delayMs={80}>
              <p className="mt-2 text-sm sm:text-base leading-[24px] text-[#525C66] text-pretty">
                Know which batch sells next, what landed cost each unit carries, and how much balance remains open across your retail shops.
              </p>
            </HomeTextReveal>
          </div>

          <HomeReveal className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white border border-[#E2E8F0] rounded-[20px] overflow-hidden transition-colors duration-150 hover:border-[#1D4ED8]/40">
              <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between">
                <span className="font-display text-base font-medium text-[#111827]">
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
                      <th className="px-4 py-2.5 text-xs font-medium text-[#475569]">
                        Batch Lot
                      </th>
                      <th className="px-4 py-2.5 text-xs font-medium text-[#475569]">
                        Landed Cost
                      </th>
                      <th className="px-4 py-2.5 text-xs font-medium text-[#475569]">
                        On Hand
                      </th>
                      <th className="px-4 py-2.5 text-xs font-medium text-[#475569]">
                        Queue
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    <tr>
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-[#111827]">
                        BCH-2026-038
                      </td>
                      <td className="px-4 py-3 text-[#111827] tabular-nums">
                        PKR 2,420 / unit
                      </td>
                      <td className="px-4 py-3 text-[#111827] tabular-nums">
                        40 units
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-medium text-[#1D4ED8]">
                          Allocating 1st
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-[#111827]">
                        BCH-2026-041
                      </td>
                      <td className="px-4 py-3 text-[#111827] tabular-nums">
                        PKR 2,490 / unit
                      </td>
                      <td className="px-4 py-3 text-[#111827] tabular-nums">
                        120 units
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-medium text-[#475569]">
                          Queued 2nd
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-mono text-[13px] font-medium text-[#111827]">
                        BCH-2026-045
                      </td>
                      <td className="px-4 py-3 text-[#111827] tabular-nums">
                        PKR 2,510 / unit
                      </td>
                      <td className="px-4 py-3 text-[#111827] tabular-nums">
                        200 units
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-medium text-[#475569]">
                          Queued 3rd
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-[#E2E8F0] rounded-[20px] overflow-hidden flex flex-col justify-between transition-colors duration-150 hover:border-[#1D4ED8]/40">
              <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between">
                <span className="font-display text-base font-medium text-[#111827]">
                  Profitability &amp; Customer Balances
                </span>
                <span className="text-xs font-medium text-[#15803D]">
                  Live Ledger Sync
                </span>
              </div>
              <div className="p-6 flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="border border-[#E2E8F0] rounded-xl p-3.5 bg-[#F8FAFC]">
                    <p className="text-xs font-medium text-[#475569]">
                      Net Revenue
                    </p>
                    <p className="font-display text-lg font-medium text-[#111827] tabular-nums mt-1">
                      PKR 4.82M
                    </p>
                  </div>
                  <div className="border border-[#E2E8F0] rounded-xl p-3.5 bg-[#F8FAFC]">
                    <p className="text-xs font-medium text-[#475569]">
                      FIFO COGS
                    </p>
                    <p className="font-display text-lg font-medium text-[#111827] tabular-nums mt-1">
                      PKR 3.67M
                    </p>
                  </div>
                  <div className="border border-[#BBF7D0] rounded-xl p-3.5 bg-[#DCFCE7]">
                    <p className="text-xs font-medium text-[#14532D]">
                      Net Profit
                    </p>
                    <p className="font-display text-lg font-medium text-[#14532D] tabular-nums mt-1">
                      PKR 1.15M
                    </p>
                  </div>
                </div>
                <div className="border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-sm text-[#111827]">
                      Bismillah Mart — Open Ledger
                    </span>
                    <span className="text-sm font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                      PKR 142,800
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-sm text-[#111827]">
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

      {/* 8. DARK STANDOUT PRICING SECTION (Matte Black/Charcoal + Blue Highlights) */}
      <section className="py-16 lg:py-24 bg-[#0B0E11] text-white">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <HomeTextReveal>
              <p className="text-xs font-medium text-[#60A5FA]">
                /Pricing &amp; Plans
              </p>
              <h2 className="mt-2 font-display text-[28px] leading-[34px] sm:text-[38px] sm:leading-[44px] font-medium tracking-[-0.03em] text-white text-balance">
                Simple, Transparent Pricing
              </h2>
            </HomeTextReveal>
            <HomeTextReveal delayMs={80}>
              <p className="mt-3 text-sm sm:text-base leading-[24px] text-slate-300 text-pretty">
                Start any plan free for 7 days with no card required, or buy immediately via Stripe, GoPayFast, or Bank Transfer.
              </p>
            </HomeTextReveal>
          </div>

          <HomeReveal>
            <HomePricingSection plans={plans} />
          </HomeReveal>

          <div className="mt-8 text-center">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#93C5FD] hover:text-white transition-colors"
            >
              <span>Compare full plan limits &amp; currencies</span>
              <FiArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 9. LIGHT — TESTIMONIALS SECTION */}
      <section className="py-16 lg:py-24 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-12">
            <HomeTextReveal>
              <h2 className="font-display text-[28px] leading-[34px] sm:text-[38px] sm:leading-[44px] font-medium tracking-[-0.03em] text-[#111827]">
                What Wholesale Teams Say
              </h2>
            </HomeTextReveal>
            <HomeTextReveal delayMs={80}>
              <p className="mt-2.5 text-sm sm:text-base text-[#525C66]">
                Distributors rely on INVENTOVEN to keep FIFO stock, counter billing, and shop ledgers clean every day.
              </p>
            </HomeTextReveal>
          </div>

          <HomeReveal className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center pb-10 mb-10 border-b border-[#E2E8F0]">
            <div>
              <p className="font-display text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#111827]">
                Built for Trade
              </p>
              <p className="mt-1.5 text-xs sm:text-sm text-[#525C66] max-w-xs">
                Trusted workflows across FMCG distribution, pharma supply, and regional wholesale houses.
              </p>
            </div>

            <div className="md:text-right flex flex-col md:items-end gap-2">
              <div className="inline-flex items-center gap-2.5">
                <div className="flex -space-x-2">
                  {TESTIMONIALS.map((t) => (
                    <span
                      key={t.name}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${t.badgeTone} text-[11px] font-medium text-white ring-2 ring-white`}
                    >
                      {t.initials}
                    </span>
                  ))}
                </div>
                <span className="text-xs font-semibold text-[#111827]">
                  Verified Wholesale Workflows
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#525C66] max-w-md">
                Owners, branch managers, cashiers, and field salesmen all work from one reliable set of figures.
              </p>
            </div>
          </HomeReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
            {TESTIMONIALS.map((item, idx) => (
              <HomeReveal key={item.name} delayMs={idx * 70}>
                <article
                  className={`h-full rounded-[24px] border p-6 flex flex-col justify-between gap-6 transition-all duration-200 ${
                    item.tilt
                  } hover:rotate-0 hover:-translate-y-1 ${
                    item.highlight
                      ? "border-[#1D4ED8]/40 bg-[#EFF6FF] shadow-[0_20px_44px_-18px_rgba(29,78,216,0.2)]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white hover:border-[#0E1216]/30 shadow-xs"
                  }`}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${item.badgeTone} text-xs font-semibold text-white`}
                      >
                        {item.initials}
                      </span>
                      <div
                        className="flex items-center gap-0.5 text-[#F59E0B]"
                        aria-label="5 out of 5 stars"
                      >
                        {[0, 1, 2, 3, 4].map((star) => (
                          <FiStar
                            key={star}
                            className="h-3.5 w-3.5 fill-current"
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>

                    <p className="text-sm leading-[22px] text-[#111827]">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>

                  <div className="border-t border-[#E2E8F0] pt-4">
                    <p className="text-sm font-semibold text-[#111827]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#525C66] mt-0.5">{item.role}</p>
                  </div>
                </article>
              </HomeReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 10. LIGHT — Onboarding Steps + Frequently Asked Questions */}
      <section className="py-16 lg:py-20 bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 space-y-16">
          <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <HomeTextReveal>
                <p className="text-xs font-medium text-[#1D4ED8]">
                  /Onboarding
                </p>
                <h2 className="mt-1 font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-[#111827]">
                  Up and Running in Four Steps
                </h2>
              </HomeTextReveal>
              <HomeTextReveal delayMs={80}>
                <p className="text-sm text-[#525C66] max-w-md">
                  Self-service setup built for wholesale owners, warehouse managers, and field sales teams.
                </p>
              </HomeTextReveal>
            </div>

            <HomeReveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-6 transition-all duration-200 hover:border-[#1D4ED8] hover:-translate-y-0.5"
                >
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                    /{step.num}
                  </span>
                  <h3 className="mt-2 font-display text-base font-semibold text-[#111827]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-[22px] text-[#525C66]">
                    {step.desc}
                  </p>
                </div>
              ))}
            </HomeReveal>
          </div>

          <div className="max-w-4xl mx-auto pt-4">
            <div className="text-center mb-8">
              <HomeTextReveal>
                <h2 className="font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-[#111827]">
                  Frequently Asked Questions
                </h2>
              </HomeTextReveal>
              <HomeTextReveal delayMs={80}>
                <p className="mt-2 text-sm sm:text-base text-[#525C66]">
                  Clear answers about our 7-day trial, lifetime licenses, payments, and team access.
                </p>
              </HomeTextReveal>
            </div>

            <HomeReveal>
              <HomeFaqAccordion faqs={faqs} />
            </HomeReveal>

            <div className="mt-6 text-center">
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:text-[#111827] transition-colors"
              >
                <span>Need onboarding help? Contact our team</span>
                <FiChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 11. DARK WATERMARK CTA BAND (Matte Black + Blue Secondary Pill + Subtle Giant INVENTOVEN Text) */}
      <section className="relative overflow-hidden bg-[#0B0E11] text-white py-16 lg:py-24">
        <div
          className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-[72px] sm:text-[130px] lg:text-[190px] font-bold tracking-[-0.04em] text-white/[0.045] leading-none whitespace-nowrap"
          aria-hidden="true"
        >
          INVENTOVEN
        </div>

        <HomeReveal className="relative max-w-6xl mx-auto px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-[28px] leading-[34px] sm:text-[38px] sm:leading-[44px] font-medium tracking-[-0.03em] text-white text-balance">
              {content.ctaBannerTitle || "Get Started Today"}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300 text-pretty">
              {content.ctaBannerSubtitle ||
                "Open your isolated wholesale workspace in minutes with a 7-day free trial."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/register?intent=trial"
              className="inline-flex items-center justify-center rounded-full bg-white hover:bg-[#EFF6FF] px-6 py-3 text-sm font-medium text-[#0B0E11] transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
            >
              {content.ctaPrimaryLabel || "Start Your Free Trial"}
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
            >
              {content.ctaSecondaryLabel || "View Pricing"}
            </Link>
          </div>
        </HomeReveal>
      </section>
    </div>
  );
}
