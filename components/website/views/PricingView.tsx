"use client";

import React from "react";
import Link from "next/link";
import { FiArrowRight, FiCheckCircle, FiLayers, FiTag } from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { PricingClient } from "@/components/website/PricingClient";
import { useWebsiteData } from "@/components/website/WebsiteDataContext";
import { COMPANY_NAME, SITE_NAME } from "@/lib/website/seo";

export function PricingView() {
  const { pricing: pricingContent, faqs, plans, currencies, siteUrl } =
    useWebsiteData();

  const pricingJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web Browser",
      url: `${siteUrl}/pricing`,
      publisher: {
        "@type": "Organization",
        name: COMPANY_NAME,
        url: siteUrl,
      },
      offers: plans.map((plan) => ({
        "@type": "Offer",
        name: plan.name,
        description: `${plan.description} Includes 7-day free trial.`,
        price: plan.basePrice,
        priceCurrency: plan.baseCurrency || "PKR",
        availability: "https://schema.org/InStock",
        url: `${siteUrl}/checkout?plan=${encodeURIComponent(plan.code)}&intent=buy`,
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
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        {
          "@type": "ListItem",
          position: 2,
          name: "Pricing",
          item: `${siteUrl}/pricing`,
        },
      ],
    },
  ];

  return (
    <div className="bg-white text-[#111827] overflow-x-clip">
      <JsonLd data={pricingJsonLd} />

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
                <FiTag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>/{pricingContent.eyebrow}</span>
              </p>

              <h1 className="animate-home-reveal font-display text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px] lg:text-[50px] lg:leading-[56px] font-medium tracking-[-0.03em] text-[#111827] text-balance">
                <span className="inline-flex items-center align-middle mr-2.5 mb-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-2 shadow-xs">
                  <img
                    src="/icons/brand-icon.png"
                    alt="INVENTOVEN pricing plans icon"
                    width={26}
                    height={26}
                    className="h-6 w-6 object-contain"
                  />
                </span>
                <span>{pricingContent.title}</span>
              </h1>

              <p className="animate-home-reveal text-base leading-[26px] text-[#525C66] max-w-2xl text-pretty">
                {pricingContent.subtitle}
              </p>

              <div className="animate-home-reveal flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/register?intent=trial"
                  className="inline-flex items-center justify-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap"
                >
                  Start 7-Day Free Trial
                </Link>
                <Link
                  href="/features"
                  prefetch={true}
                  className="inline-flex items-center justify-center rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] hover:border-[#1D4ED8] px-6 py-3 text-sm font-medium text-[#111827] transition-colors duration-150 whitespace-nowrap"
                >
                  Explore All Modules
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
                  <FiCheckCircle className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] leading-[18px] font-medium text-[#111827]">
                  PKR 0 charged during your 7-day evaluation
                </p>
              </div>

              <span className="absolute right-20 top-3 text-xs font-medium text-[#111827]">
                /Monthly &amp; Yearly
              </span>
              <span className="absolute right-6 top-20 text-xs font-medium text-[#1D4ED8]">
                /Lifetime License
              </span>
              <span className="absolute right-2 top-36 text-xs font-medium text-[#111827]">
                /Multi-Currency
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
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                7-Day
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                No-Card
                <br />
                Free Trial
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#1D4ED8] tabular-nums">
                {currencies.length}+
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Supported
                <br />
                Currencies
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                3
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Verified Payment
                <br />
                Gateways
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl sm:text-[36px] font-medium tracking-[-0.03em] text-[#111827] tabular-nums">
                100%
              </span>
              <span className="text-xs leading-[16px] text-[#525C66]">
                Workspace Data
                <br />
                Preserved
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

      {/* 3. STANDOUT DARK PRICING + MATRIX + FAQs */}
      <PricingClient plans={plans} currencies={currencies} faqs={faqs} />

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
              Launch Your Wholesale Workspace in Minutes
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-300 text-pretty">
              Test every feature with your real products, batches, and retail shops for 7 days before deciding.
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
              href="/features"
              prefetch={true}
              className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap"
            >
              <FiLayers className="h-4 w-4" aria-hidden="true" />
              <span>Explore Features</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
