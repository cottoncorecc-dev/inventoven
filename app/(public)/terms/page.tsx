import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms and Conditions for using INVENTOVEN by Devntom Solutions.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10 space-y-6">
        <h1 className="font-display text-3xl font-bold text-[#0F294A]">
          Terms &amp; Conditions
        </h1>
        <p className="text-xs text-slate-500">
          INVENTOVEN SaaS Platform · Operated by Devntom Solutions
        </p>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-base font-bold text-slate-900">
            1. Business Workspaces &amp; Free Trial
          </h2>
          <p>
            Eligible new customer registrations receive a 7-day free trial
            without manual approval. Trial eligibility is limited per business
            and verified contact identity. Upon trial expiry without an active
            paid subscription, operational access is restricted while business
            records remain preserved.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-base font-bold text-slate-900">
            2. Subscriptions &amp; Payment Verification
          </h2>
          <p>
            Paid plans are billed according to the selected Monthly or Lifetime
            plan. Online payment gateway transactions are activated only after
            server-side verification. Manual bank transfers remain pending
            until reviewed and approved by an authorized Devntom Solutions
            administrator.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-base font-bold text-slate-900">
            3. Acceptable Use &amp; Tenant Security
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
