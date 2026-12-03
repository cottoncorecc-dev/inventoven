"use client";

import React from "react";
import Link from "next/link";
import {
  FiArrowRight,
  FiAward,
  FiCheckCircle,
  FiInfo,
  FiMessageSquare,
  FiShield,
  FiTarget,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { useWebsiteData } from "@/components/website/WebsiteDataContext";
import { COMPANY_NAME, SITE_NAME } from "@/lib/website/seo";

const TENANT_ROLES = [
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
];

export function AboutView() {
  const { about: content, siteUrl } = useWebsiteData();

  const aboutJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: `About ${SITE_NAME} & ${COMPANY_NAME}`,
      url: `${siteUrl}/about`,
      description: content.intro,
      mainEntity: { "@id": `${siteUrl}/#organization` },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        {
          "@type": "ListItem",
          position: 2,
          name: "About Us",
          item: `${siteUrl}/about`,
        },
      ],
    },
  ];

  return (
    <div className="bg-white text-[#111827] overflow-x-clip">
      <JsonLd data={aboutJsonLd} />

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
                <FiInfo className="h-3.5 w-3.5" aria-hidden="true" />
                <span>/{content.eyebrow}</span>
              </p>

              <h1 className="animate-home-reveal font-display text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px] lg:text-[50px] lg:leading-[56px] font-medium tracking-[-0.03em] text-[#111827] text-balance">
                <span className="inline-flex items-center align-middle mr-2.5 mb-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-2 shadow-xs">
                  <img
                    src="/icons/brand-icon.png"
                    alt="Devntom Solutions INVENTOVEN icon"
                    width={26}
                    height={26}
                    className="h-6 w-6 object-contain"
                  />
                </span>
                <span>{content.title}</span>
              </h1>

              <p className="animate-home-reveal text-base leading-[26px] text-[#525C66] max-w-2xl text-pretty">
                {content.intro}
              </p>

              <div className="animate-home-reveal flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/register?intent=trial"
                  className="inline-flex items-center justify-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
                >
                  Start 7-Day Free Trial
                </Link>
                <Link
                  href="/contact"
                  prefetch={true}
                  className="inline-flex items-center justify-center rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] hover:border-[#1D4ED8] px-6 py-3 text-sm font-medium text-[#111827] transition-colors duration-150 whitespace-nowrap"
                >
                  Talk to Our Team
                </Link>
              </div>
            </div>

            {/* Right Curved Arc & Callouts matching Homepage */}
            <div className="animate-home-reveal hidden lg:block lg:col-span-5 relative h-[240px]">
              <svg
                viewBox="0 0 460 240"
                fill="none"
                className="w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M 35 0 Q 170 135 435 205"
                  stroke="#94A3B8"
                  strokeOpacity="0.55"
                  strokeWidth="1.35"
                />
                <circle cx="145" cy="95" r="3.5" fill="#1D4ED8" />
                <circle cx="242" cy="148" r="3.5" fill="#0E1216" />
                <circle cx="348" cy="184" r="3.5" fill="#1D4ED8" />
              </svg>

              <div className="absolute left-6 top-10 w-[215px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_14px_34px_-12px_rgba(14,18,22,0.12)]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8]">
                  <FiShield className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] leading-[18px] font-medium text-[#111827]">
                  Engineered by Devntom Solutions for trade reliability
                </p>
              </div>

              <span className="absolute right-20 top-3 text-xs font-medium text-[#111827]">
                /Tenant Isolated
              </span>
              <span className="absolute right-6 top-20 text-xs font-medium text-[#1D4ED8]">
                /Batch Accuracy
              </span>
              <span className="absolute right-2 top-36 text-xs font-medium text-[#111827]">
                /Direct Support
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. METRICS STRIP + CENTER ANCHOR */}
      <section className="bg-white pb-12">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 py-6 border-y border-[#E2E8F0]">
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827]">
                100%
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Dedicated
                <br />
                Tenant Scope
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#1D4ED8]">
                FIFO
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                First-In, First-Out
                <br />
                Cost Engine
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                4
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Structured
                <br />
                Staff Roles
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827]">
                PKT
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Mon–Sat Direct
                <br />
                Team Support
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

      {/* 3. PURPOSE & COMPANY CONTRAST SPLIT */}
      <section className="bg-[#F8FAFC] py-16 lg:py-20 border-y border-[#E2E8F0]">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
            <div className="h-full rounded-[24px] border border-[#E2E8F0] bg-white p-7 sm:p-9 transition-colors duration-150 hover:border-[#1D4ED8]/40">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8] shrink-0">
                  <FiTarget className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-[#111827]">
                  {content.purposeTitle}
                </h2>
              </div>
              <p className="mt-4 text-sm sm:text-base text-[#525C66] leading-relaxed">
                {content.purposeBody}
              </p>
            </div>

            <div className="h-full rounded-[24px] border border-[#262E38] bg-[#141920] p-7 sm:p-9 text-white transition-colors duration-150 hover:border-[#2563EB]/60">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white shrink-0">
                  <FiAward className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-white">
                  {content.companyTitle}
                </h2>
              </div>
              <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
                {content.companyBody}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. DARK ARCHITECTURAL SECTION (Matching Homepage Section 5) */}
      <section className="py-16 lg:py-20 bg-[#0B0E11] text-white">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium text-[#60A5FA]">
              /Software Built Around Trade Reality
            </p>
            <h2 className="font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-white text-balance">
              Designed for Godowns, Branches, and Field Sales Routes
            </h2>
            <p className="text-sm sm:text-base leading-[25px] text-slate-300 text-pretty">
              Devntom Solutions built INVENTOVEN directly around wholesale distributor operations: multi-batch pricing, landed freight, customer credit limits, signed order verification, and evening cash reconciliation.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/features"
                prefetch={true}
                className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-5 py-2.5 text-xs font-medium text-white transition-colors"
              >
                <span>Explore All Modules</span>
                <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/pricing"
                prefetch={true}
                className="inline-flex items-center rounded-full border border-[#2C3540] bg-[#141920] hover:border-[#3B82F6] px-5 py-2.5 text-xs font-medium text-slate-200 transition-colors"
              >
                Compare Plans
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[24px] border border-[#262E38] bg-[#141920] p-6 sm:p-7 space-y-3">
              {TENANT_ROLES.map((row) => (
                <div
                  key={row.role}
                  className="rounded-xl border border-[#262E38] bg-[#0B0E11] px-4 py-3.5 flex items-start justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{row.role}</p>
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
        </div>
      </section>

      {/* 5. BENEFITS SECTION */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="rounded-[24px] border border-[#E2E8F0] bg-[#F8FAFC] p-7 sm:p-10">
            <p className="text-xs font-medium text-[#1D4ED8]">
              /Why Distributors Choose Us
            </p>
            <h2 className="mt-1.5 font-display text-[26px] leading-[32px] sm:text-[32px] sm:leading-[38px] font-medium tracking-[-0.03em] text-[#111827]">
              Benefits for Wholesale Businesses
            </h2>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                "Dedicated isolated business workspace per registered company",
                "Automatic 7-day free trial with preserved data after expiry",
                "Granular role-based access for Business Owners, Managers, and Salesmen",
                "Support for Stripe, GoPayFast, and verified Bank Transfer billing",
              ].map((benefit) => (
                <div
                  key={benefit}
                  className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5"
                >
                  <FiCheckCircle
                    className="h-5 w-5 shrink-0 text-[#1D4ED8] mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-sm text-[#334155] leading-relaxed">
                    {benefit}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E8F0] flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
              >
                <span>Start Free Trial</span>
                <FiArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                prefetch={true}
                className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-6 py-3 text-sm font-medium text-[#111827] hover:bg-[#F8FAFC] hover:border-slate-300 transition-colors duration-150 whitespace-nowrap"
              >
                <FiMessageSquare
                  className="h-4 w-4 text-[#525C66]"
                  aria-hidden="true"
                />
                <span>Contact Us</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. MATTE DARK WATERMARK CTA BAND */}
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
              Built for Real Wholesale Operations
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300 text-pretty">
              Explore all platform modules or start a 7-day trial workspace for your distribution team.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/register?intent=trial"
              className="inline-flex items-center justify-center rounded-full bg-white hover:bg-[#EFF6FF] px-6 py-3 text-sm font-medium text-[#0B0E11] transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
            >
              Start Your Free Trial
            </Link>
            <Link
              href="/features"
              prefetch={true}
              className="inline-flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
            >
              Explore Features
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
