import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy Policy for INVENTOVEN by Devntom Solutions.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10 space-y-6">
        <h1 className="font-display text-3xl font-bold text-[#0F294A]">
          Privacy Policy
        </h1>
        <p className="text-xs text-slate-500">
          INVENTOVEN SaaS Platform · Devntom Solutions
        </p>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-base font-bold text-slate-900">
            1. Information We Collect
          </h2>
          <p>
            We collect account registration details (name, business name,
            email address, phone number), workspace records, and billing
            verification submissions solely to provide and secure your
            INVENTOVEN subscription.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-base font-bold text-slate-900">
            2. Multi-Tenant Data Isolation
          </h2>
          <p>
            Every business workspace is isolated by tenant identifier in our
            database and protected by server-side authorization checks. Uploaded
            manual bank transfer receipts are stored in private non-public
            storage accessible only to authorized billing administrators.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-base font-bold text-slate-900">
            3. Google Authentication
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
