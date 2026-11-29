import type { Metadata } from "next";
import Link from "next/link";
import { FiCheckCircle } from "react-icons/fi";
import {
  DEFAULT_ABOUT_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about INVENTOVEN, its purpose for wholesale businesses, and Devntom Solutions.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const content = await getWebsiteSectionContent(
    WEBSITE_CONTENT_KEYS.about,
    DEFAULT_ABOUT_CONTENT
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <section className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          {content.eyebrow}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#0F294A] sm:text-4xl">
          {content.title}
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          {content.intro}
        </p>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {content.purposeTitle}
          </h2>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            {content.purposeBody}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            {content.companyTitle}
          </h2>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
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
              <FiCheckCircle className="h-5 w-5 shrink-0 text-green-700 mt-0.5" />
              <p className="text-sm text-slate-700">{benefit}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap gap-3">
          <Link
            href="/register"
            className="rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F]"
          >
            Start Free Trial
          </Link>
          <Link
            href="/contact"
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Contact Us
          </Link>
        </div>
      </section>
    </div>
  );
}
