import type { Metadata } from "next";
import { FiTag } from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { PricingClient } from "@/components/website/PricingClient";
import {
  getCachedPublicCurrencies,
  getCachedPublicPlans,
} from "@/lib/website/catalog-cache";
import {
  DEFAULT_FAQS,
  DEFAULT_PRICING_CONTENT,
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
  title: "Pricing & Plans — 7-Day Free Trial",
  description:
    "Compare INVENTOVEN Monthly, Yearly, Lifetime Standard, and Lifetime Premium wholesale SaaS plans in PKR, USD, EUR, GBP, AED, and SAR. Start free for 7 days.",
  path: "/pricing",
  keywords: [
    "INVENTOVEN pricing",
    "wholesale ERP pricing",
    "7-day free trial wholesale software",
    "lifetime wholesale inventory software",
  ],
});

export default async function PricingPage() {
  const [pricingContent, faqs, plans, currencies] = await Promise.all([
    getWebsiteSectionContent(
      WEBSITE_CONTENT_KEYS.pricing,
      DEFAULT_PRICING_CONTENT
    ),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.faqs, DEFAULT_FAQS),
    getCachedPublicPlans(),
    getCachedPublicCurrencies(),
  ]);
  const siteUrl = getSiteUrl();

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
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <JsonLd data={pricingJsonLd} />
      <div className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          <FiTag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{pricingContent.eyebrow}</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl text-balance">
          {pricingContent.title}
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          {pricingContent.subtitle}
        </p>
      </div>

      <PricingClient plans={plans} currencies={currencies} faqs={faqs} />
    </div>
  );
}
