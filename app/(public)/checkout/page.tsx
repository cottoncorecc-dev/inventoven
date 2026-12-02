import type { Metadata } from "next";
import { FiCreditCard } from "react-icons/fi";
import { CheckoutClient } from "@/components/website/CheckoutClient";
import { getServerSession } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import {
  getCachedBankDetails,
  getCachedPublicCurrencies,
  getCachedPublicPlans,
} from "@/lib/website/catalog-cache";
import { NOINDEX_ROBOTS } from "@/lib/website/seo";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Subscription } from "@/models/Subscription";
import type { CurrencyCode } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Select your plan, review pricing in your preferred currency, and complete INVENTOVEN checkout securely.",
  robots: NOINDEX_ROBOTS,
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{
    plan?: string;
    currency?: string;
    intent?: string;
    cancelled?: string;
  }>;
}) {
  const [params, session, plans, currencies, bankDetails] = await Promise.all([
    searchParams,
    getServerSession(),
    getCachedPublicPlans(),
    getCachedPublicCurrencies(),
    getCachedBankDetails(),
  ]);

  const isAuthenticated = Boolean(session && session.systemRole === "customer");
  let workspaces: {
    id: string;
    name: string;
    email: string;
    subscriptionStatus: string;
    trialUsed: boolean;
  }[] = [];

  if (isDatabaseConfigured() && isAuthenticated && session?.userId) {
    try {
      await connectDB();
      const memberships = await BusinessMembership.find({
        userId: session.userId,
        status: "active",
      }).lean();

      const bizIds = memberships.map((m) => m.businessId);
      if (bizIds.length > 0) {
        const [bizDocs, subDocs] = await Promise.all([
          Business.find({ _id: { $in: bizIds }, status: "active" }).lean(),
          Subscription.find({ businessId: { $in: bizIds } }).lean(),
        ]);
        const subByBiz = new Map(
          subDocs.map((s) => [String(s.businessId), s.status])
        );
        workspaces = bizDocs.map((b) => ({
          id: String(b._id),
          name: b.name,
          email: b.email,
          subscriptionStatus: subByBiz.get(String(b._id)) || "Trial",
          trialUsed: Boolean(b.trialUsed),
        }));
      }
    } catch {
      workspaces = [];
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-slate-200 pb-6 flex items-start gap-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white shrink-0 mt-0.5 shadow-xs">
          <FiCreditCard className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            Self-Service Subscription Checkout
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0F294A]">
            Complete Your INVENTOVEN Plan
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Review your workspace, display currency, and eligible payment methods before confirming.
          </p>
        </div>
      </div>

      <CheckoutClient
        initialPlanCode={params.plan}
        initialCurrency={params.currency as CurrencyCode | undefined}
        initialIntent={params.intent === "trial" ? "trial" : "buy"}
        wasCancelled={params.cancelled === "1"}
        isAuthenticated={isAuthenticated}
        userFullName={session?.fullName}
        userEmail={session?.email}
        activeBusinessId={session?.activeBusinessId}
        workspaces={workspaces}
        plans={plans}
        currencies={currencies}
        bankDetails={bankDetails}
      />
    </div>
  );
}
