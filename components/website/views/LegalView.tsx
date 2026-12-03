"use client";

import React from "react";
import Link from "next/link";
import {
  FiCheckCircle,
  FiCreditCard,
  FiDatabase,
  FiFileText,
  FiKey,
  FiLock,
  FiShield,
} from "react-icons/fi";
import { JsonLd } from "@/components/seo/JsonLd";
import { useWebsiteData } from "@/components/website/WebsiteDataContext";

export function TermsView() {
  const { siteUrl } = useWebsiteData();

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
    <div className="bg-white text-[#111827] overflow-x-clip">
      <JsonLd data={breadcrumbJsonLd} />

      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-white pt-12 pb-10 lg:pt-16 lg:pb-12">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-[380px] w-[380px] rounded-full bg-[#EFF6FF]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-4xl px-6 lg:px-8">
          <p className="animate-home-reveal inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8]">
            <FiFileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>/Legal Agreement</span>
          </p>
          <h1 className="animate-home-reveal mt-2.5 font-display text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px] font-medium tracking-[-0.03em] text-[#111827]">
            Terms &amp; Conditions
          </h1>
          <p className="animate-home-reveal mt-3 text-sm text-[#525C66]">
            INVENTOVEN SaaS Platform · Operated by Devntom Solutions
          </p>
        </div>
      </section>

      <section className="bg-[#F8FAFC] py-14 lg:py-16">
        <div className="mx-auto max-w-4xl px-6 lg:px-8">
          <div className="rounded-[24px] border border-[#E2E8F0] bg-white p-7 sm:p-10 space-y-6">
            <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-2 text-sm text-[#334155] leading-relaxed">
              <h2 className="flex items-center gap-2.5 font-display text-base font-medium text-[#111827]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E1216] text-white shrink-0">
                  <FiCheckCircle className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>1. Business Workspaces &amp; Free Trial</span>
              </h2>
              <p className="pt-1">
                Eligible new customer registrations receive a 7-day free trial
                without manual approval. Trial eligibility is limited per business
                and verified contact identity. Upon trial expiry without an active
                paid subscription, operational access is restricted while business
                records remain preserved.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-2 text-sm text-[#334155] leading-relaxed">
              <h2 className="flex items-center gap-2.5 font-display text-base font-medium text-[#111827]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shrink-0">
                  <FiCreditCard className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>2. Subscriptions &amp; Payment Verification</span>
              </h2>
              <p className="pt-1">
                Paid plans are billed according to the selected Monthly, Yearly, or
                Lifetime plan. Online payment gateway transactions are activated only after
                server-side verification. Manual bank transfers remain pending
                until reviewed and approved by an authorized Devntom Solutions
                administrator.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-2 text-sm text-[#334155] leading-relaxed">
              <h2 className="flex items-center gap-2.5 font-display text-base font-medium text-[#111827]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E1216] text-white shrink-0">
                  <FiShield className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>3. Acceptable Use &amp; Tenant Security</span>
              </h2>
              <p className="pt-1">
                Business owners are responsible for managing user roles within their
                workspace. Unauthorized attempts to access other tenant workspaces or
                the SaaS Super Admin Portal are strictly prohibited.
              </p>
            </section>

            <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center gap-3">
              <Link
                href="/privacy"
                prefetch={true}
                className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-white px-5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F8FAFC] transition-colors"
              >
                Read Privacy Policy
              </Link>
              <Link
                href="/contact"
                prefetch={true}
                className="inline-flex items-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-5 py-2 text-xs font-medium text-white transition-colors"
              >
                Questions? Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function PrivacyView() {
  const { siteUrl } = useWebsiteData();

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
    <div className="bg-white text-[#111827] overflow-x-clip">
      <JsonLd data={breadcrumbJsonLd} />

      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-white pt-12 pb-10 lg:pt-16 lg:pb-12">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-[380px] w-[380px] rounded-full bg-[#EFF6FF]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-4xl px-6 lg:px-8">
          <p className="animate-home-reveal inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8]">
            <FiLock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>/Data Protection</span>
          </p>
          <h1 className="animate-home-reveal mt-2.5 font-display text-[34px] leading-[40px] sm:text-[44px] sm:leading-[50px] font-medium tracking-[-0.03em] text-[#111827]">
            Privacy Policy
          </h1>
          <p className="animate-home-reveal mt-3 text-sm text-[#525C66]">
            INVENTOVEN SaaS Platform · Devntom Solutions
          </p>
        </div>
      </section>

      <section className="bg-[#F8FAFC] py-14 lg:py-16">
        <div className="mx-auto max-w-4xl px-6 lg:px-8">
          <div className="rounded-[24px] border border-[#E2E8F0] bg-white p-7 sm:p-10 space-y-6">
            <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-2 text-sm text-[#334155] leading-relaxed">
              <h2 className="flex items-center gap-2.5 font-display text-base font-medium text-[#111827]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E1216] text-white shrink-0">
                  <FiDatabase className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>1. Information We Collect</span>
              </h2>
              <p className="pt-1">
                We collect account registration details (name, business name,
                email address, phone number), workspace records, and billing
                verification submissions solely to provide and secure your
                INVENTOVEN subscription.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-2 text-sm text-[#334155] leading-relaxed">
              <h2 className="flex items-center gap-2.5 font-display text-base font-medium text-[#111827]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] text-white shrink-0">
                  <FiShield className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>2. Multi-Tenant Data Isolation</span>
              </h2>
              <p className="pt-1">
                Every business workspace is isolated by tenant identifier in our
                database and protected by server-side authorization checks. Uploaded
                manual bank transfer receipts are stored in private non-public
                storage accessible only to authorized billing administrators.
              </p>
            </section>

            <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-2 text-sm text-[#334155] leading-relaxed">
              <h2 className="flex items-center gap-2.5 font-display text-base font-medium text-[#111827]">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E1216] text-white shrink-0">
                  <FiKey className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>3. Google Authentication</span>
              </h2>
              <p className="pt-1">
                When you sign in with Google, we verify your email identity via
                OAuth 2.0 to create or access your INVENTOVEN customer account
                without exposing credentials to third parties.
              </p>
            </section>

            <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center gap-3">
              <Link
                href="/terms"
                prefetch={true}
                className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-white px-5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F8FAFC] transition-colors"
              >
                Read Terms &amp; Conditions
              </Link>
              <Link
                href="/contact"
                prefetch={true}
                className="inline-flex items-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-5 py-2 text-xs font-medium text-white transition-colors"
              >
                Questions? Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
