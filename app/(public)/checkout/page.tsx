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
    <div className="bg-[#F8FAFC] text-[#111827] overflow-x-clip">
      <section className="border-b border-[#E2E8F0] bg-white pt-12 pb-10 lg:pt-16 lg:pb-12">
        <div className="mx-auto max-w-6xl px-6 lg:px-8 flex items-start gap-4">
          <span className="animate-home-reveal flex h-11 w-11 items-center justify-center rounded-xl bg-[#0E1216] text-white shrink-0 mt-0.5">
            <FiCreditCard className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="animate-home-reveal text-xs font-medium text-[#1D4ED8]">
              /Self-Service Subscription Checkout
            </p>
            <h1
              className="animate-home-reveal mt-1.5 font-display text-[30px] leading-[36px] sm:text-[38px] sm:leading-[44px] font-medium tracking-[-0.03em] text-[#111827]"
              style={{ animationDelay: "70ms" }}
            >
              Complete Your INVENTOVEN Plan
            </h1>
            <p
              className="animate-home-reveal mt-2 text-sm sm:text-base text-[#525C66]"
              style={{ animationDelay: "140ms" }}
            >
              Review your workspace, display currency, and eligible payment methods before confirming.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 py-12 lg:px-8">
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
    </div>
  );
}
