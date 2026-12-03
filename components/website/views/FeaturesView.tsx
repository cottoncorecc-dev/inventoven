"use client";

import React, { useState } from "react";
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
  FiZap,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { useWebsiteData } from "@/components/website/WebsiteDataContext";

const FEATURE_SECTIONS = [
  {
    id: "inventory",
    group: "stock",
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
    group: "stock",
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
    group: "sales",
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
    group: "sales",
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
    group: "sales",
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
    group: "stock",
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
    group: "finance",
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
    group: "finance",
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
    group: "finance",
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

const CATEGORY_TABS = [
  { id: "all", label: "All Modules" },
  { id: "stock", label: "Inventory & Purchasing" },
  { id: "sales", label: "Sales, POS & Credit" },
  { id: "finance", label: "Finance & Security" },
] as const;

export function FeaturesView() {
  const { features: content, siteUrl } = useWebsiteData();
  const [groupFilter, setGroupFilter] = useState<"all" | "stock" | "sales" | "finance">("all");

  const visibleSections =
    groupFilter === "all"
      ? FEATURE_SECTIONS
      : FEATURE_SECTIONS.filter((s) => s.group === groupFilter);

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
    <div className="bg-white text-[#111827] overflow-x-clip">
      <JsonLd data={featuresJsonLd} />

      {/* 1. HERO matching Homepage Visual System */}
      <section className="relative overflow-hidden bg-white pt-10 pb-12 lg:pt-14 lg:pb-14">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-[460px] w-[460px] rounded-full bg-[#EFF6FF]"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-7 flex flex-col items-start gap-5">
              <p className="animate-home-reveal inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-[#1D4ED8] tracking-[-0.01em]">
                <FiLayers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>/{content.eyebrow}</span>
              </p>

              <h1 className="animate-home-reveal font-display text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px] lg:text-[50px] lg:leading-[56px] font-medium tracking-[-0.03em] text-[#111827] text-balance">
                <span className="inline-flex items-center align-middle mr-2.5 mb-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-2 shadow-xs">
                  <img
                    src="/icons/brand-icon.png"
                    alt="INVENTOVEN wholesale platform icon"
                    width={26}
                    height={26}
                    className="h-6 w-6 object-contain"
                  />
                </span>
                <span>{content.title}</span>
              </h1>

              <p className="animate-home-reveal text-base leading-[26px] text-[#525C66] max-w-2xl text-pretty">
                {content.subtitle}
              </p>

              <div className="animate-home-reveal flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/register?intent=trial"
                  className="inline-flex items-center justify-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
                >
                  Start 7-Day Free Trial
                </Link>
                <Link
                  href="/pricing"
                  prefetch={true}
                  className="inline-flex items-center justify-center rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] hover:border-[#1D4ED8] px-6 py-3 text-sm font-medium text-[#111827] transition-colors duration-150 whitespace-nowrap"
                >
                  View Pricing
                </Link>
              </div>
            </div>

            {/* Right Curved Arc & Callouts matching Homepage */}
            <div className="animate-home-reveal hidden lg:block lg:col-span-5 relative h-[250px]">
              <svg
                viewBox="0 0 460 250"
                fill="none"
                className="w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M 35 0 Q 170 140 435 215"
                  stroke="#94A3B8"
                  strokeOpacity="0.55"
                  strokeWidth="1.35"
                />
                <circle cx="145" cy="98" r="3.5" fill="#1D4ED8" />
                <circle cx="242" cy="152" r="3.5" fill="#0E1216" />
                <circle cx="348" cy="190" r="3.5" fill="#1D4ED8" />
              </svg>

              <div className="absolute left-6 top-12 w-[215px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_14px_34px_-12px_rgba(14,18,22,0.12)]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8]">
                  <FiZap className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] leading-[18px] font-medium text-[#111827]">
                  Every warehouse &amp; ledger module connected
                </p>
              </div>

              <span className="absolute right-20 top-3 text-xs font-medium text-[#111827]">
                /FIFO Costing
              </span>
              <span className="absolute right-6 top-20 text-xs font-medium text-[#1D4ED8]">
                /Order Verification
              </span>
              <span className="absolute right-2 top-36 text-xs font-medium text-[#111827]">
                /Net P&amp;L Sync
              </span>
            </div>
          </div>

          {/* Quick Section Anchors */}
          <div className="mt-8 flex flex-wrap items-center gap-2">
            {FEATURE_SECTIONS.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                onClick={() => setGroupFilter("all")}
                className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-medium text-[#334155] hover:border-[#1D4ED8] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors duration-150 whitespace-nowrap"
              >
                {section.title}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 2. METRICS STRIP + CENTER CIRCLE ANCHOR */}
      <section className="bg-white pt-2 pb-12">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-6 border-y border-[#E2E8F0]">
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                9
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Unified Core
                <br />
                Modules
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#1D4ED8]">
                FIFO
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Batch &amp; Lot
                <br />
                Allocation
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                4
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Role Access
                <br />
                Boundaries
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                100%
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Tenant Data
                <br />
                Isolation
              </span>
            </div>
          </div>
          <div className="flex justify-center -mt-3">
            <span
              className="h-6 w-6 rounded-full border border-[#CBD5E1] bg-white shadow-xs"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* 3. BENTO WORKFLOW HIGHLIGHTS (Matches Homepage Control Panel) */}
      <section className="bg-white pb-14 lg:pb-16">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            <div className="rounded-[24px] bg-[#F3F5F7] border border-[#E5E7EB] p-7 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#1D4ED8]">/Stock Precision</p>
                <h2 className="mt-1.5 font-display text-xl font-medium tracking-[-0.02em] text-[#111827]">
                  Landed Freight &amp; Lot Costing
                </h2>
                <p className="mt-2 text-sm text-[#525C66] leading-relaxed">
                  Allocate transport, labor, and import charges straight into purchase batches before invoicing starts.
                </p>
              </div>
              <a
                href="#purchases"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#111827]"
              >
                <span>See Purchase Module</span>
                <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="rounded-[24px] bg-[#141920] p-7 text-white flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full bg-[#1D4ED8] px-3 py-1 text-[11px] font-medium text-white">
                  Zero-Gap Audit
                </span>
                <span className="font-mono text-xs text-slate-300">POS + Route</span>
              </div>
              <div>
                <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-white">
                  Counter POS &amp; Field Collections
                </h2>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Reconcile daily walk-in sales, credit invoices, returns, and salesman cash handovers without spreadsheets.
                </p>
              </div>
            </div>

            <div className="rounded-[24px] bg-[#0F294A] p-7 text-white flex flex-col justify-between gap-5">
              <div>
                <p className="text-xs font-medium text-[#93C5FD]">/Digital Sign-Off</p>
                <h2 className="mt-1.5 font-display text-xl font-medium tracking-[-0.02em] text-white">
                  Customer Order Verification
                </h2>
                <p className="mt-2 text-sm text-[#DBEAFE] leading-relaxed">
                  Shopkeepers review line items and previous balances from mobile links and sign digitally before delivery.
                </p>
              </div>
              <a
                href="#verification"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:underline"
              >
                <span>Inspect Verification Flow</span>
                <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FILTERABLE MODULES GRID */}
      <section className="bg-[#F8FAFC] py-16 lg:py-20 border-y border-[#E2E8F0]">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-[#1D4ED8]">/Complete Suite</p>
              <h2 className="mt-1 font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-[#111827]">
                All Wholesale ERP Capabilities
              </h2>
            </div>

            <div
              role="group"
              aria-label="Filter modules by category"
              className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#E2E8F0] bg-white p-1"
            >
              {CATEGORY_TABS.map((tab) => {
                const active = groupFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGroupFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap ${
                      active
                        ? "bg-[#0E1216] text-white"
                        : "text-[#525C66] hover:text-[#111827]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleSections.map((section, idx) => {
              const Icon = section.icon;
              const isBlueAccent =
                section.id === "sales-pos" || section.id === "verification";
              const indexLabel = String(idx + 1).padStart(2, "0");

              return (
                <section
                  key={section.id}
                  id={section.id}
                  className={`h-full rounded-[24px] border p-7 flex flex-col justify-between scroll-mt-24 transition-all duration-200 hover:-translate-y-0.5 ${
                    isBlueAccent
                      ? "border-[#1D4ED8]/35 bg-white hover:border-[#1D4ED8] shadow-[0_16px_38px_-20px_rgba(29,78,216,0.16)]"
                      : "border-[#E2E8F0] bg-white hover:border-[#0E1216]/30"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shrink-0 ${
                            isBlueAccent ? "bg-[#1D4ED8]" : "bg-[#0E1216]"
                          }`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-[#111827]">
                          {section.title}
                        </h3>
                      </div>
                      <span className="font-mono text-xs font-medium text-[#1D4ED8]">
                        /{indexLabel}
                      </span>
                    </div>

                    <p className="mt-3.5 text-sm text-[#525C66] leading-[22px]">
                      {section.subtitle}
                    </p>

                    <ul className="mt-5 space-y-2.5 border-t border-[#E2E8F0] pt-4">
                      {section.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-xs sm:text-sm text-[#334155]"
                        >
                          <FiCheck
                            className="h-4 w-4 shrink-0 text-[#1D4ED8] mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. MATTE DARK WATERMARK CTA BAND */}
      <section className="relative overflow-hidden bg-[#0B0E11] text-white py-16 lg:py-24">
        <div
          className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-[72px] sm:text-[130px] lg:text-[190px] font-bold tracking-[-0.04em] text-white/[0.045] leading-none whitespace-nowrap"
          aria-hidden="true"
        >
          INVENTOVEN
        </div>

        <div className="relative mx-auto max-w-6xl px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-white text-balance">
              Try Every INVENTOVEN Module Free for 7 Days
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-300 text-pretty">
              Create your isolated business workspace or compare plans to activate directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/register?intent=trial"
              className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-[#EFF6FF] px-6 py-3 text-sm font-medium text-[#0B0E11] transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
            >
              <span>Start 7-Day Free Trial</span>
              <FiArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/pricing"
              prefetch={true}
              className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
            >
              <FiTag className="h-4 w-4" aria-hidden="true" />
              <span>View Pricing</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
