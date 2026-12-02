import type { Metadata } from "next";
import { FiCheckCircle, FiCreditCard, FiFileText, FiShield } from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPublicMetadata, getSiteUrl } from "@/lib/website/seo";

export const revalidate = 3600;

export const metadata: Metadata = buildPublicMetadata({
  title: "Terms & Conditions",
  description:
    "Read the INVENTOVEN SaaS Terms & Conditions covering 7-day free trials, subscriptions, payment verification, and multi-tenant security by Devntom Solutions.",
  path: "/terms",
});

export default function TermsPage() {
  const siteUrl = getSiteUrl();
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: "Terms & Conditions",
        item: `${siteUrl}/terms`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbJsonLd} />
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10 space-y-6 shadow-xs">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <FiFileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Legal Agreement</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F294A]">
            Terms &amp; Conditions
          </h1>
          <p className="mt-1.5 text-xs text-slate-500">
            INVENTOVEN SaaS Platform · Operated by Devntom Solutions
          </p>
        </div>

        <section className="border-t border-slate-100 pt-6 space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <FiCheckCircle className="h-4 w-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>1. Business Workspaces &amp; Free Trial</span>
          </h2>
          <p>
            Eligible new customer registrations receive a 7-day free trial
            without manual approval. Trial eligibility is limited per business
            and verified contact identity. Upon trial expiry without an active
            paid subscription, operational access is restricted while business
            records remain preserved.
          </p>
        </section>

        <section className="border-t border-slate-100 pt-6 space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <FiCreditCard className="h-4 w-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>2. Subscriptions &amp; Payment Verification</span>
          </h2>
          <p>
            Paid plans are billed according to the selected Monthly, Yearly, or
            Lifetime plan. Online payment gateway transactions are activated only after
            server-side verification. Manual bank transfers remain pending
            until reviewed and approved by an authorized Devntom Solutions
            administrator.
          </p>
        </section>

        <section className="border-t border-slate-100 pt-6 space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <FiShield className="h-4 w-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>3. Acceptable Use &amp; Tenant Security</span>
          </h2>
          <p>
            Business owners are responsible for managing user roles within their
            workspace. Unauthorized attempts to access other tenant workspaces or
            the SaaS Super Admin Portal are strictly prohibited.
          </p>
        </section>
      </div>
    </div>
  );
}
