"use client";

import React from "react";
import Link from "next/link";
import {
  FiArrowRight,
  FiClock,
  FiMail,
  FiMapPin,
  FiMessageSquare,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { ContactForm } from "@/components/website/ContactForm";
import { useWebsiteData } from "@/components/website/WebsiteDataContext";
import { COMPANY_NAME, SITE_NAME } from "@/lib/website/seo";

const ONBOARDING_STEPS = [
  {
    num: "01",
    title: "Share Your Business Size",
    desc: "Tell us how many branches, staff roles, and active SKUs your wholesale business operates.",
  },
  {
    num: "02",
    title: "Choose Trial or Plan",
    desc: "Start immediately on a 7-day free trial or activate Monthly, Yearly, or Lifetime access.",
  },
  {
    num: "03",
    title: "Import Stock & Shops",
    desc: "Upload initial products via CSV, enter opening FIFO lots, and organize retail shop credit accounts.",
  },
  {
    num: "04",
    title: "Go Live Across Teams",
    desc: "Invite warehouse managers, counter cashiers, and field salesmen with scoped role permissions.",
  },
];

export function ContactView() {
  const { contact: content, siteUrl } = useWebsiteData();

  const contactJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ContactPage",
      name: `Contact ${SITE_NAME} — ${COMPANY_NAME}`,
      url: `${siteUrl}/contact`,
      description: content.subtitle,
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
          name: "Contact Us",
          item: `${siteUrl}/contact`,
        },
      ],
    },
  ];

  return (
    <div className="bg-white text-[#111827] overflow-x-clip">
      <JsonLd data={contactJsonLd} />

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
                <FiMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>/{content.eyebrow}</span>
              </p>

              <h1 className="animate-home-reveal font-display text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px] lg:text-[50px] lg:leading-[56px] font-medium tracking-[-0.03em] text-[#111827] text-balance">
                <span className="inline-flex items-center align-middle mr-2.5 mb-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-2 shadow-xs">
                  <img
                    src="/icons/brand-icon.png"
                    alt="Contact INVENTOVEN support icon"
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
            </div>

            {/* Right Curved Arc & Callouts matching Homepage */}
            <div className="animate-home-reveal hidden lg:block lg:col-span-5 relative h-[220px]">
              <svg
                viewBox="0 0 460 220"
                fill="none"
                className="w-full h-full overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M 35 0 Q 170 125 435 190"
                  stroke="#94A3B8"
                  strokeOpacity="0.55"
                  strokeWidth="1.35"
                />
                <circle cx="145" cy="90" r="3.5" fill="#1D4ED8" />
                <circle cx="242" cy="140" r="3.5" fill="#0E1216" />
                <circle cx="348" cy="172" r="3.5" fill="#1D4ED8" />
              </svg>

              <div className="absolute left-6 top-8 w-[215px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_14px_34px_-12px_rgba(14,18,22,0.12)]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8]">
                  <FiClock className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] leading-[18px] font-medium text-[#111827]">
                  Direct Sales &amp; Technical Onboarding Assistance
                </p>
              </div>

              <span className="absolute right-20 top-2 text-xs font-medium text-[#111827]">
                /Sales Inquiries
              </span>
              <span className="absolute right-6 top-16 text-xs font-medium text-[#1D4ED8]">
                /Payment Review
              </span>
              <span className="absolute right-2 top-32 text-xs font-medium text-[#111827]">
                /Workspace Setup
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FORM + CHARCOAL INFO PANEL */}
      <section className="bg-[#F8FAFC] py-16 lg:py-20 border-y border-[#E2E8F0]">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 items-start">
            <div className="lg:col-span-2">
              <ContactForm />
            </div>

            <aside className="rounded-[24px] border border-[#262E38] bg-[#141920] p-7 text-white space-y-6">
              <div>
                <p className="text-xs font-medium text-[#60A5FA]">
                  /Direct Channels
                </p>
                <h2 className="mt-1 font-display text-xl font-medium tracking-[-0.02em] text-white">
                  Contact Information
                </h2>
              </div>

              <div className="space-y-5 text-sm text-slate-300">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1C222B] text-[#60A5FA] shrink-0">
                    <FiMail className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-medium text-white">Support Email</p>
                    <p className="mt-0.5 text-slate-300">{content.supportEmail}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1C222B] text-[#60A5FA] shrink-0">
                    <FiMail className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-medium text-white">Sales Email</p>
                    <p className="mt-0.5 text-slate-300">
                      {content.salesEmail || "sales@devntomsolutions.com"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1C222B] text-[#60A5FA] shrink-0">
                    <FiClock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-medium text-white">Support Hours</p>
                    <p className="mt-0.5 text-slate-300">{content.supportHours}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1C222B] text-[#60A5FA] shrink-0">
                    <FiMapPin className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-medium text-white">Company</p>
                    <p className="mt-0.5 text-slate-300">{content.companyLabel}</p>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#262E38] pt-5">
                <p className="text-xs text-slate-400">
                  Want to explore immediately? Start a full-feature 7-day trial workspace.
                </p>
                <Link
                  href="/register?intent=trial"
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-5 py-2.5 text-xs font-medium text-white transition-colors"
                >
                  <span>Start 7-Day Free Trial</span>
                  <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 3. ONBOARDING STEPS (Matches Homepage Section 10) */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium text-[#1D4ED8]">/Onboarding</p>
              <h2 className="mt-1 font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-medium tracking-[-0.03em] text-[#111827]">
                What Happens After You Reach Out
              </h2>
            </div>
            <p className="text-sm text-[#525C66] max-w-md">
              Fast, guided workspace onboarding for wholesale distributors and branch operations.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {ONBOARDING_STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 transition-all duration-200 hover:bg-white hover:border-[#1D4ED8]"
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
          </div>
        </div>
      </section>

      {/* 4. MATTE DARK WATERMARK CTA BAND */}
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
              Ready to Centralize Your Wholesale Trade?
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300 text-pretty">
              Start your free 7-day trial right away or review plan currencies before subscribing.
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
              href="/pricing"
              prefetch={true}
              className="inline-flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
            >
              View Pricing
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
