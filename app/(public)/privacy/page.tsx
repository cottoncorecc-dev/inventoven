import type { Metadata } from "next";
import { FiDatabase, FiKey, FiLock, FiShield } from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPublicMetadata, getSiteUrl } from "@/lib/website/seo";

export const revalidate = 3600;

export const metadata: Metadata = buildPublicMetadata({
  title: "Privacy Policy",
  description:
    "Learn how INVENTOVEN and Devntom Solutions protect customer account data, multi-tenant wholesale workspaces, billing receipts, and Google OAuth authentication.",
  path: "/privacy",
});

export default function PrivacyPage() {
  const siteUrl = getSiteUrl();
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: "Privacy Policy",
        item: `${siteUrl}/privacy`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <JsonLd data={breadcrumbJsonLd} />
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10 space-y-6 shadow-xs">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            <FiLock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Data Protection</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F294A]">
            Privacy Policy
          </h1>
          <p className="mt-1.5 text-xs text-slate-500">
            INVENTOVEN SaaS Platform · Devntom Solutions
          </p>
        </div>

        <section className="border-t border-slate-100 pt-6 space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <FiDatabase className="h-4 w-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>1. Information We Collect</span>
          </h2>
          <p>
            We collect account registration details (name, business name,
            email address, phone number), workspace records, and billing
            verification submissions solely to provide and secure your
            INVENTOVEN subscription.
          </p>
        </section>

        <section className="border-t border-slate-100 pt-6 space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <FiShield className="h-4 w-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>2. Multi-Tenant Data Isolation</span>
          </h2>
          <p>
            Every business workspace is isolated by tenant identifier in our
            database and protected by server-side authorization checks. Uploaded
            manual bank transfer receipts are stored in private non-public
            storage accessible only to authorized billing administrators.
          </p>
        </section>

        <section className="border-t border-slate-100 pt-6 space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <FiKey className="h-4 w-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>3. Google Authentication</span>
          </h2>
          <p>
            When you sign in with Google, we verify your email identity via
            OAuth 2.0 to create or access your INVENTOVEN customer account
            without exposing credentials to third parties.
          </p>
        </section>
      </div>
    </div>
  );
}
