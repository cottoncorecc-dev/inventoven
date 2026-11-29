import type { Metadata } from "next";
import Link from "next/link";
import { FiClock } from "react-icons/fi";
import DashboardClient from "@/components/business/DashboardClient";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { requireCustomerContext } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongodb";
import { formatDateTime } from "@/lib/utils/format";
import { Payment } from "@/models/Payment";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Business Dashboard",
};

export default async function BusinessDashboardPage() {
  const ctx = await requireCustomerContext();
  await connectDB();

  const latestPayment = await Payment.findOne({ businessId: ctx.businessId })
    .sort({ createdAt: -1 })
    .lean();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Breadcrumbs items={[{ label: "Workspace" }, { label: "Overview" }]} />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F294A]">
              Welcome, {ctx.session.fullName} — {ctx.businessName}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Live wholesale inventory, batch profitability, and sales workspace overview.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/app/salesmen/pos"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              Open POS
            </Link>
            <Link
              href="/pricing"
              className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] whitespace-nowrap"
            >
              Upgrade Plan
            </Link>
          </div>
        </div>
      </div>

      {/* Subscription & Trial Status Banner */}
      <div
        className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
          ctx.subscriptionStatus.isExpired
            ? "border-red-300 bg-red-50 text-red-900"
            : ctx.subscriptionStatus.isTrial
            ? "border-amber-300 bg-amber-50 text-amber-950"
            : "border-green-300 bg-green-50 text-green-950"
        }`}
      >
        <div className="flex items-start gap-3">
          <FiClock className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">
              Subscription Status: {ctx.subscriptionStatus.status}
              {ctx.subscriptionStatus.isTrial
                ? ` (${ctx.subscriptionStatus.daysRemaining} day(s) / ${ctx.subscriptionStatus.hoursRemaining} hr(s) remaining)`
                : ""}
            </p>
            <p className="text-xs mt-1">
              {ctx.subscriptionStatus.isExpired
                ? "Your trial has expired. Business data is preserved, and protected operational modules require an active paid plan."
                : ctx.subscriptionStatus.isTrial && ctx.subscriptionStatus.trialEndAt
                ? `7-day free trial active until ${formatDateTime(ctx.subscriptionStatus.trialEndAt)}.`
                : "Your business workspace subscription is active."}
            </p>
          </div>
        </div>
        <Link
          href="/checkout"
          className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] whitespace-nowrap shrink-0"
        >
          {ctx.subscriptionStatus.isExpired ? "Restore Access" : "Choose Paid Plan"}
        </Link>
      </div>

      {latestPayment?.paymentStatus === "rejected" ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-red-900">
          <div className="text-xs space-y-1">
            <p className="font-bold text-sm">
              Manual Payment Rejected ({latestPayment.planName})
            </p>
            <p>
              Reason:{" "}
              {latestPayment.reviewNotes ||
                "Your transfer receipt could not be verified by an administrator."}
            </p>
          </div>
          <Link
            href="/checkout"
            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap shrink-0"
          >
            Submit New Payment
          </Link>
        </div>
      ) : latestPayment?.paymentStatus === "pending_approval" ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-blue-950">
          <div className="text-xs space-y-1">
            <p className="font-bold text-sm">
              Manual Payment Pending Verification ({latestPayment.planName})
            </p>
            <p>
              Reference {latestPayment.manualReference || "submitted"} is awaiting
              SaaS Admin approval.
            </p>
          </div>
          <Link
            href={`/payment-verification?paymentId=${String(latestPayment._id)}`}
            className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Check Status
          </Link>
        </div>
      ) : null}

      <DashboardClient />
    </div>
  );
}
