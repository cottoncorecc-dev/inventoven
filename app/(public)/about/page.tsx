import type { Metadata } from "next";
import Link from "next/link";
import {
  FiArrowRight,
  FiAward,
  FiCheckCircle,
  FiInfo,
  FiMessageSquare,
  FiTarget,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  DEFAULT_ABOUT_CONTENT,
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
  title: "About Devntom Solutions",
  description:
    "Discover how Devntom Solutions engineered INVENTOVEN to give wholesale distributors centralized inventory, batch costing, sales, and ledger control.",
  path: "/about",
});

export default async function AboutPage() {
  const content = await getWebsiteSectionContent(
    WEBSITE_CONTENT_KEYS.about,
    DEFAULT_ABOUT_CONTENT
  );
  const siteUrl = getSiteUrl();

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
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <JsonLd data={aboutJsonLd} />
      <section className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          <FiInfo className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{content.eyebrow}</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl text-balance">
          {content.title}
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          {content.intro}
        </p>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#1D4ED8]">
              <FiTarget className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-bold text-[#0F294A]">
              {content.purposeTitle}
            </h2>
          </div>
          <p className="mt-4 text-sm text-slate-600 leading-relaxed">
            {content.purposeBody}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#1D4ED8]">
              <FiAward className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-bold text-[#0F294A]">
              {content.companyTitle}
            </h2>
          </div>
          <p className="mt-4 text-sm text-slate-600 leading-relaxed">
            {content.companyBody}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-[#0F294A]">
          Benefits for Wholesale Businesses
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            "Dedicated isolated business workspace per registered company",
            "Automatic 7-day free trial with preserved data after expiry",
            "Granular role-based access for Business Owners, Managers, and Salesmen",
            "Support for Stripe, GoPayFast, and verified Bank Transfer billing",
          ].map((benefit) => (
            <div key={benefit} className="flex items-start gap-3">
              <FiCheckCircle className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-slate-700 leading-relaxed">{benefit}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap gap-3">
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors duration-150"
          >
            <span>Start Free Trial</span>
            <FiArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 transition-colors duration-150"
          >
            <FiMessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>Contact Us</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
