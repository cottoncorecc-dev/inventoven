import type { Metadata } from "next";
import Link from "next/link";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";
import { ManualPaymentActions } from "@/components/saas-admin/ManualPaymentActions";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { formatDateShort } from "@/lib/utils/format";
import { Business } from "@/models/Business";
import { Currency } from "@/models/Currency";
import { Payment } from "@/models/Payment";
import { Subscription } from "@/models/Subscription";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SaaS Admin Dashboard",
};

function getLastSixMonthsKeys(): { key: string; label: string }[] {
  const result: { key: string; label: string }[] = [];
  const base = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    result.push({ key, label });
  }
  return result;
}

export default async function SaasAdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const fromParam = sp.from?.trim() || "";
  const toParam = sp.to?.trim() || "";

  let dbConnected = false;
  let totalBusinesses = 0;
  let activeBusinesses = 0;
  let activeTrials = 0;
  let expiredSubscriptions = 0;
  let mrrPKR = 0;
  let lifetimeSalesPKR = 0;
  let pendingManualCount = 0;

  let monthlyRevenueSeries = getLastSixMonthsKeys().map((m) => ({
    month: m.label,
    amount: 0,
  }));

  let recentRegistrations: Array<{
    id: string;
    name: string;
    email: string;
    status: string;
    createdAt: string;
  }> = [];

  let recentPayments: Array<{
    id: string;
    planName: string;
    provider: string;
    amount: string;
    status: string;
    createdAt: string;
  }> = [];

  let pendingManualApprovals: Array<{
    id: string;
    planName: string;
    reference: string;
    amount: string;
    hasReceipt: boolean;
    createdAt: string;
  }> = [];

  const subscriptionBreakdown = {
    Trial: 0,
    Active: 0,
    Lifetime: 0,
    Expired: 0,
    Pending: 0,
  };

  if (isDatabaseConfigured()) {
    try {
      await connectDB();
      await ensureBaseCatalogSeeded();
      dbConnected = true;

      const dateFilter: Record<string, Date> = {};
      if (fromParam) {
        const d = new Date(fromParam);
        if (!Number.isNaN(d.getTime())) dateFilter.$gte = d;
      }
      if (toParam) {
        const d = new Date(toParam);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          dateFilter.$lte = d;
        }
      }
      const hasRange = Object.keys(dateFilter).length > 0;

      const now = new Date();
      const [
        bizTotal,
        bizActive,
        trialCount,
        expiredCount,
        subsAll,
        currencies,
        paidPayments,
        recentBizDocs,
        recentPayDocs,
        pendingDocs,
      ] = await Promise.all([
        Business.countDocuments(hasRange ? { createdAt: dateFilter } : {}),
        Business.countDocuments({
          status: "active",
          ...(hasRange ? { createdAt: dateFilter } : {}),
        }),
        Subscription.countDocuments({
          status: "Trial",
          trialEndAt: { $gt: now },
        }),
        Subscription.countDocuments({
          $or: [
            { status: "Expired" },
            { status: "Trial", trialEndAt: { $lte: now } },
          ],
        }),
        Subscription.find().lean(),
        Currency.find().lean(),
        Payment.find({
          paymentStatus: { $in: ["approved", "paid"] },
          ...(hasRange ? { createdAt: dateFilter } : {}),
        }).lean(),
        Business.find(hasRange ? { createdAt: dateFilter } : {})
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        Payment.find(hasRange ? { createdAt: dateFilter } : {})
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        Payment.find({
          provider: "manual_bank_transfer",
          paymentStatus: "pending_approval",
        })
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
      ]);

      totalBusinesses = bizTotal;
      activeBusinesses = bizActive;
      activeTrials = trialCount;
      expiredSubscriptions = expiredCount;
      pendingManualCount = pendingDocs.length;

      const rateMap = new Map(currencies.map((c) => [c.code, c.exchangeRateFromPKR || 1]));
      const toPKR = (amt: number, cur: string) => {
        if (cur === "PKR") return amt;
        const rate = rateMap.get(cur as "PKR") ?? 1;
        return rate > 0 ? Math.round(amt / rate) : amt;
      };

      for (const s of subsAll) {
        if (s.status === "Trial") {
          if (s.trialEndAt && new Date(s.trialEndAt) <= now) {
            subscriptionBreakdown.Expired += 1;
          } else {
            subscriptionBreakdown.Trial += 1;
          }
        } else if (s.status === "Active") {
          subscriptionBreakdown.Active += 1;
          mrrPKR += 5000;
        } else if (s.status === "Lifetime") {
          subscriptionBreakdown.Lifetime += 1;
        } else if (s.status === "Expired") {
          subscriptionBreakdown.Expired += 1;
        } else {
          subscriptionBreakdown.Pending += 1;
        }
      }

      const monthTotals = new Map<string, number>();
      for (const p of paidPayments) {
        const pkrVal = toPKR(p.paymentAmount, p.paymentCurrency);
        if (p.planCode?.startsWith("lifetime")) {
          lifetimeSalesPKR += pkrVal;
        }
        const d = new Date(p.createdAt);
        const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
        monthTotals.set(ym, (monthTotals.get(ym) ?? 0) + pkrVal);
      }

      monthlyRevenueSeries = getLastSixMonthsKeys().map((m) => ({
        month: m.label,
        amount: monthTotals.get(m.key) ?? 0,
      }));

      recentRegistrations = recentBizDocs.map((b) => ({
        id: String(b._id),
        name: b.name,
        email: b.email,
        status: b.status,
        createdAt: formatDateShort(b.createdAt),
      }));

      recentPayments = recentPayDocs.map((p) => ({
        id: String(p._id),
        planName: p.planName,
        provider: p.provider,
        amount: `${p.paymentCurrency} ${p.paymentAmount.toLocaleString()}`,
        status: p.paymentStatus,
        createdAt: formatDateShort(p.createdAt),
      }));

      pendingManualApprovals = pendingDocs.map((p) => ({
        id: String(p._id),
        planName: p.planName,
        reference: p.manualReference || "—",
        amount: `${p.paymentCurrency} ${p.paymentAmount.toLocaleString()}`,
        hasReceipt: Boolean(p.receiptFilePath),
        createdAt: formatDateShort(p.createdAt),
      }));
    } catch {
      dbConnected = false;
    }
  }

  const statCards = [
    { label: "Total Businesses", value: totalBusinesses.toLocaleString(), icon: FiUsers },
    { label: "Active Businesses", value: activeBusinesses.toLocaleString(), icon: FiCheckCircle },
    { label: "Active Trials", value: activeTrials.toLocaleString(), icon: FiClock },
    { label: "Expired Subscriptions", value: expiredSubscriptions.toLocaleString(), icon: FiAlertCircle },
    { label: "Monthly Recurring Revenue", value: `PKR ${mrrPKR.toLocaleString()}`, icon: FiTrendingUp },
    { label: "Lifetime Sales", value: `PKR ${lifetimeSalesPKR.toLocaleString()}`, icon: FiCreditCard },
    { label: "Pending Manual Payments", value: pendingManualCount.toLocaleString(), icon: FiClock },
  ];

  const maxChart = Math.max(1, ...monthlyRevenueSeries.map((d) => d.amount));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Breadcrumbs items={[{ label: "SaaS Admin" }, { label: "Dashboard" }]} />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F294A]">
              SaaS Super Admin Overview
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Platform-wide metrics for Devntom Solutions INVENTOVEN SaaS operations.
            </p>
          </div>
          <Link
            href="/saas-admin/payments/pending"
            className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] whitespace-nowrap shrink-0"
          >
            Review Pending Payments
          </Link>
        </div>
      </div>

      {/* Date Range Filter */}
      <form
        method="GET"
        className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3 text-xs"
      >
        <span className="font-semibold text-slate-600">Filter Period:</span>
        <input
          type="date"
          name="from"
          defaultValue={fromParam}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
        />
        <span className="text-slate-500">to</span>
        <input
          type="date"
          name="to"
          defaultValue={toParam}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#0F294A] px-3.5 py-1.5 font-semibold text-white hover:bg-[#1E3A5F] transition-colors"
        >
          Apply
        </button>
        {(fromParam || toParam) ? (
          <Link
            href="/saas-admin/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Reset
          </Link>
        ) : null}
      </form>

      {!dbConnected ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            <strong>Database Status:</strong> MongoDB is not configured yet. Numeric metrics and monthly revenue totals reflect zero live records until <code>MONGODB_URI</code> is connected.
          </p>
        </div>
      ) : null}

      {/* 7 Required KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <Icon className="h-4 w-4 text-[#1D4ED8]" />
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Revenue Chart + Subscription Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Monthly Verified Revenue (PKR)
              </h2>
              <p className="text-xs text-slate-500">
                Live aggregation from approved &amp; paid subscription transactions over the last 6 months
              </p>
            </div>
            <Link
              href="/saas-admin/reports/revenue"
              className="text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              Detailed Reports
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-6 gap-3 items-end h-48 border-b border-slate-200 pb-2">
            {monthlyRevenueSeries.map((bar) => {
              const pct = bar.amount > 0 ? Math.max(8, Math.round((bar.amount / maxChart) * 100)) : 2;
              return (
                <div key={bar.month} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    {bar.amount >= 1000 ? `${(bar.amount / 1000).toFixed(0)}k` : bar.amount}
                  </span>
                  <div
                    className={`w-full max-w-[44px] rounded-t-md ${
                      bar.amount > 0 ? "bg-[#0F294A]" : "bg-slate-200"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                  <span className="text-xs font-medium text-slate-600">
                    {bar.month}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Subscription Overview
          </h2>
          <dl className="space-y-3 text-sm">
            {[
              { label: "Active Trials", value: subscriptionBreakdown.Trial },
              { label: "Active Monthly", value: subscriptionBreakdown.Active },
              { label: "Lifetime Accounts", value: subscriptionBreakdown.Lifetime },
              { label: "Expired", value: subscriptionBreakdown.Expired },
              { label: "Pending Payment", value: subscriptionBreakdown.Pending },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between border-b border-slate-100 pb-2.5"
              >
                <dt className="text-slate-600">{row.label}</dt>
                <dd className="font-mono font-semibold text-[#0F294A] tabular-nums">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* Pending Payment Approvals */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Pending Payment Approvals
          </h2>
          <Link
            href="/saas-admin/payments/pending"
            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            View All
          </Link>
        </div>

        {pendingManualApprovals.length === 0 ? (
          <p className="px-6 py-8 text-center text-xs text-slate-500">
            No manual bank transfer payments awaiting approval.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/90 font-semibold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Plan</th>
                  <th className="px-6 py-3">Reference</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Submitted</th>
                  <th className="px-6 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pendingManualApprovals.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {p.planName}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-slate-700 tabular-nums">
                      {p.reference}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-slate-900 tabular-nums">
                      {p.amount}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 tabular-nums">{p.createdAt}</td>
                    <td className="px-6 py-3.5">
                      <ManualPaymentActions
                        paymentId={p.id}
                        hasReceipt={p.hasReceipt}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Registrations & Recent Payments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Recent Registrations
            </h2>
            <Link
              href="/saas-admin/businesses"
              className="text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              All Businesses
            </Link>
          </div>
          {recentRegistrations.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-slate-500">
              No registered businesses recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/90 font-semibold uppercase text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Business</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {recentRegistrations.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {b.name}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{b.email}</td>
                      <td className="px-5 py-3 capitalize text-slate-700">
                        {b.status}
                      </td>
                      <td className="px-5 py-3 text-slate-500 tabular-nums">{b.createdAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Recent Payments
            </h2>
            <Link
              href="/saas-admin/payments"
              className="text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              All Payments
            </Link>
          </div>
          {recentPayments.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-slate-500">
              No payment records submitted yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/90 font-semibold uppercase text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Plan</th>
                    <th className="px-5 py-3">Provider</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {recentPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {p.planName}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{p.provider}</td>
                      <td className="px-5 py-3 font-mono text-slate-900 tabular-nums">
                        {p.amount}
                      </td>
                      <td className="px-5 py-3 uppercase text-slate-700">
                        {p.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
