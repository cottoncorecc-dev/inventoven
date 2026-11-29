import { NextRequest, NextResponse } from "next/server";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { Business } from "@/models/Business";
import { Currency } from "@/models/Currency";
import { Payment } from "@/models/Payment";
import { Subscription } from "@/models/Subscription";

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  await ensureBaseCatalogSeeded();
  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");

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
  const hasDateFilter = Object.keys(dateFilter).length > 0;

  const [currencies, businesses, subscriptions, payments] = await Promise.all([
    Currency.find().lean(),
    Business.find(hasDateFilter ? { createdAt: dateFilter } : {}).lean(),
    Subscription.find().lean(),
    Payment.find(hasDateFilter ? { createdAt: dateFilter } : {})
      .populate("businessId", "name")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const rateFromPKRMap = new Map(
    currencies.map((c) => [c.code, c.exchangeRateFromPKR || 1])
  );
  const toPKR = (amount: number, currency: string): number => {
    if (currency === "PKR") return amount;
    const rate = rateFromPKRMap.get(currency as "PKR") ?? 1;
    return rate > 0 ? Math.round(amount / rate) : amount;
  };

  const now = new Date();
  let activeTrials = 0;
  let activeMonthly = 0;
  let lifetimeCount = 0;
  let expiredCount = 0;
  let convertedCount = 0;

  for (const s of subscriptions) {
    if (s.status === "Active") {
      activeMonthly++;
      convertedCount++;
    } else if (s.status === "Lifetime") {
      lifetimeCount++;
      convertedCount++;
    } else if (s.status === "Trial" && s.trialEndAt && new Date(s.trialEndAt) > now) {
      activeTrials++;
    } else if (
      s.status === "Expired" ||
      (s.status === "Trial" && s.trialEndAt && new Date(s.trialEndAt) <= now)
    ) {
      expiredCount++;
    }
  }

  let totalRevenuePKR = 0;
  let approvedPayments = 0;
  let pendingPayments = 0;
  let rejectedPayments = 0;
  let failedPayments = 0;

  const revenueByPlanMap = new Map<string, { planCode: string; count: number; amountPKR: number }>();
  const byProviderMap = new Map<string, { provider: string; count: number; amountPKR: number }>();
  const monthlyMap = new Map<string, number>();

  for (const p of payments) {
    const pkrVal = toPKR(p.paymentAmount, p.paymentCurrency);
    if (p.paymentStatus === "approved" || p.paymentStatus === "paid") {
      approvedPayments++;
      totalRevenuePKR += pkrVal;

      const planEntry = revenueByPlanMap.get(p.planCode) ?? {
        planCode: p.planCode,
        count: 0,
        amountPKR: 0,
      };
      planEntry.count += 1;
      planEntry.amountPKR += pkrVal;
      revenueByPlanMap.set(p.planCode, planEntry);

      const provEntry = byProviderMap.get(p.provider) ?? {
        provider: p.provider,
        count: 0,
        amountPKR: 0,
      };
      provEntry.count += 1;
      provEntry.amountPKR += pkrVal;
      byProviderMap.set(p.provider, provEntry);

      const d = new Date(p.createdAt);
      const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      monthlyMap.set(ym, (monthlyMap.get(ym) ?? 0) + pkrVal);
    } else if (p.paymentStatus === "pending_approval" || p.paymentStatus === "pending") {
      pendingPayments++;
    } else if (p.paymentStatus === "rejected") {
      rejectedPayments++;
    } else if (p.paymentStatus === "failed") {
      failedPayments++;
    }
  }

  const trialConversionRate =
    subscriptions.length > 0
      ? Math.round((convertedCount / subscriptions.length) * 1000) / 10
      : 0;

  return NextResponse.json({
    summary: {
      totalRevenuePKR,
      mrrPKR: activeMonthly * 5000,
      totalBusinesses: businesses.length,
      activeBusinesses: businesses.filter((b) => b.status === "active").length,
      suspendedBusinesses: businesses.filter((b) => b.status === "suspended").length,
      activeTrials,
      activeMonthly,
      lifetimeCount,
      expiredCount,
      trialConversionRate,
      totalPayments: payments.length,
      approvedPayments,
      pendingPayments,
      rejectedPayments,
      failedPayments,
    },
    monthlyRevenueSeries: Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, amountPKR]) => ({ month, amountPKR })),
    revenueByPlan: Array.from(revenueByPlanMap.values()),
    paymentsByProvider: Array.from(byProviderMap.values()),
  });
}
