"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiBell,
  FiCreditCard,
  FiDollarSign,
  FiPackage,
  FiRefreshCw,
  FiShoppingBag,
  FiShoppingCart,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";
import { ErrorStateCard, formatMoney, StatusBadge } from "@/components/business/modules/ui-helpers";
import { formatDateShort } from "@/lib/utils/format";

interface DashboardData {
  currency: string;
  kpis: {
    totalProducts: number;
    totalStockQty: number;
    totalStockValue: number;
    todaysSales: number;
    monthlySales: number;
    todaysPurchases: number;
    totalCustomers: number;
    totalSuppliers: number;
    customerReceivables: number;
    supplierPayables: number;
    grossProfit: number;
    totalExpenses: number;
  };
  salesChart: { date: string; amount: number }[];
  purchaseChart: { date: string; amount: number }[];
  lowStockProducts: {
    id: string;
    name: string;
    sku: string;
    availableQty: number;
    minStockLevel: number;
  }[];
  outOfStockProducts: {
    id: string;
    name: string;
    sku: string;
    minStockLevel: number;
  }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    grandTotal: number;
    status: string;
    orderDate: string;
  }[];
  recentPurchases: {
    id: string;
    invoiceNumber: string;
    supplierName: string;
    totalAmount: number;
    status: string;
    purchaseDate: string;
  }[];
  pendingApprovals: {
    id: string;
    orderNumber: string;
    customerName: string;
    grandTotal: number;
    orderDate: string;
  }[];
  pendingReturns: {
    id: string;
    returnNumber: string;
    customerName: string;
    totalReturnAmount: number;
    status: string;
  }[];
  recentPayments: {
    id: string;
    kind: string;
    party: string;
    reference: string;
    amount: number;
    method: string;
    date: string;
  }[];
  recentTransactions: {
    id: string;
    transactionNumber: string;
    entryType: string;
    direction: string;
    amount: number;
    description: string;
    date: string;
  }[];
  topProducts: {
    productId: string;
    name: string;
    sku: string;
    qty: number;
    revenue: number;
  }[];
  salesmanPerformance: {
    salesmanId: string;
    name: string;
    ordersCount: number;
    salesTotal: number;
  }[];
  notifications: {
    id: string;
    title: string;
    message: string;
    type: string;
    linkHref?: string;
  }[];
}

const RANGE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "this_week", label: "This Week" },
  { key: "this_month", label: "This Month" },
  { key: "this_year", label: "This Year" },
  { key: "custom", label: "Custom" },
];

export default function DashboardClient() {
  const [range, setRange] = useState("this_month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ range });
      if (range === "custom" && from && to) {
        qs.set("from", from);
        qs.set("to", to);
      }
      const res = await fetch(`/api/app/dashboard?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      } else {
        setErrorMsg("Unable to load dashboard metrics. Please try again.");
      }
    } catch {
      setErrorMsg("Network error while refreshing dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }, [range, from, to]);

  useEffect(() => {
    if (range !== "custom" || (from && to)) {
      void loadDashboard();
    }
  }, [loadDashboard, range, from, to]);

  const cur = data?.currency || "PKR";

  const kpiCards = data
    ? [
        {
          label: "Total Products",
          value: String(data.kpis.totalProducts),
          note: `${data.kpis.totalStockQty.toLocaleString()} units in stock`,
          icon: FiPackage,
        },
        {
          label: "Total Stock Value",
          value: formatMoney(data.kpis.totalStockValue, cur),
          note: "FIFO batch cost valuation",
          icon: FiDollarSign,
        },
        {
          label: "Today's Sales",
          value: formatMoney(data.kpis.todaysSales, cur),
          note: `Today's purchases: ${formatMoney(data.kpis.todaysPurchases, cur)}`,
          icon: FiShoppingCart,
        },
        {
          label: "Monthly Sales",
          value: formatMoney(data.kpis.monthlySales, cur),
          note: `Gross Profit (range): ${formatMoney(data.kpis.grossProfit, cur)}`,
          icon: FiTrendingUp,
        },
        {
          label: "Total Customers",
          value: String(data.kpis.totalCustomers),
          note: `Receivables: ${formatMoney(data.kpis.customerReceivables, cur)}`,
          icon: FiUsers,
        },
        {
          label: "Total Suppliers",
          value: String(data.kpis.totalSuppliers),
          note: `Payables: ${formatMoney(data.kpis.supplierPayables, cur)}`,
          icon: FiShoppingBag,
        },
        {
          label: "Customer Receivables",
          value: formatMoney(data.kpis.customerReceivables, cur),
          note: "Open customer ledger balances",
          icon: FiCreditCard,
        },
        {
          label: "Supplier Payables",
          value: formatMoney(data.kpis.supplierPayables, cur),
          note: `Expenses (range): ${formatMoney(data.kpis.totalExpenses, cur)}`,
          icon: FiCreditCard,
        },
        {
          label: "Gross Profit (Period)",
          value: formatMoney(data.kpis.grossProfit, cur),
          note: "Net sales minus net batch COGS",
          icon: FiTrendingUp,
        },
        {
          label: "Today's Purchases",
          value: formatMoney(data.kpis.todaysPurchases, cur),
          note: "Confirmed purchase receipts today",
          icon: FiShoppingBag,
        },
        {
          label: "Expenses (Period)",
          value: formatMoney(data.kpis.totalExpenses, cur),
          note: "Posted operating expenses",
          icon: FiDollarSign,
        },
      ]
    : [];

  const maxSaleChart = Math.max(1, ...(data?.salesChart.map((b) => b.amount) ?? [1]));
  const maxPurChart = Math.max(1, ...(data?.purchaseChart.map((b) => b.amount) ?? [1]));

  return (
    <div className="space-y-6">
      {/* Date Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Dashboard time range" className="flex flex-wrap items-center gap-1.5">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              aria-pressed={range === opt.key}
              onClick={() => setRange(opt.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                range === opt.key
                  ? "bg-[#0F294A] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {range === "custom" ? (
            <>
              <label htmlFor="dash-from" className="sr-only">
                Start date
              </label>
              <input
                id="dash-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8.5 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
              <span className="text-xs text-slate-500">to</span>
              <label htmlFor="dash-to" className="sr-only">
                End date
              </label>
              <input
                id="dash-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-8.5 rounded-lg border border-slate-300 px-2.5 text-xs"
              />
            </>
          ) : null}
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loading}
            title="Refresh dashboard metrics"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {errorMsg ? (
        <ErrorStateCard message={errorMsg} onRetry={() => void loadDashboard()} />
      ) : null}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 animate-pulse">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="h-3.5 w-24 rounded bg-slate-200" />
              <div className="h-6 w-32 rounded bg-slate-200" />
              <div className="h-3 w-36 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : null}

      {/* Live Notifications */}
      {data && data.notifications.length > 0 ? (
        <div className="rounded-xl border border-blue-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F294A] mb-2">
            <FiBell className="h-4 w-4 text-[#1D4ED8]" />
            Workspace Alerts &amp; Notifications ({data.notifications.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {data.notifications.slice(0, 4).map((n) => (
              <Link
                key={n.id}
                href={n.linkHref || "/app/dashboard"}
                className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs hover:bg-slate-100"
              >
                <p className="font-semibold text-slate-900">{n.title}</p>
                <p className="text-slate-600 mt-0.5">{n.message}</p>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* 11 Live KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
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
              <p className="mt-3 font-mono text-xl font-bold text-[#0F294A] tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{card.note}</p>
            </div>
          );
        })}
      </div>

      {/* Sales & Purchase Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Sales Trend
              </h2>
              <p className="text-xs text-slate-500">Live daily sales invoices</p>
            </div>
            <Link
              href="/app/reports/sales"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
            >
              <span>Full Report</span>
              <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {!data || data.salesChart.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500">
              No sales recorded in the selected period yet.
            </div>
          ) : (
            <div className="mt-6 flex items-end gap-2 h-44 border-b border-slate-200 pb-2 overflow-x-auto">
              {data.salesChart.map((bar) => {
                const pct = Math.max(8, Math.round((bar.amount / maxSaleChart) * 100));
                return (
                  <div
                    key={bar.date}
                    className="flex-1 min-w-[36px] flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {bar.amount >= 1000
                        ? `${(bar.amount / 1000).toFixed(0)}k`
                        : bar.amount}
                    </span>
                    <div
                      className="w-full max-w-[36px] rounded-t-md bg-[#1D4ED8] hover:bg-blue-600 transition-colors"
                      style={{ height: `${pct}%` }}
                      title={`${bar.date}: ${formatMoney(bar.amount, cur)}`}
                    />
                    <span className="text-[10px] text-slate-500 tabular-nums">{bar.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Purchase Trend
              </h2>
              <p className="text-xs text-slate-500">Confirmed supplier bills</p>
            </div>
            <Link
              href="/app/reports/purchases"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
            >
              <span>Full Report</span>
              <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {!data || data.purchaseChart.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500">
              No purchases confirmed in the selected period yet.
            </div>
          ) : (
            <div className="mt-6 flex items-end gap-2 h-44 border-b border-slate-200 pb-2 overflow-x-auto">
              {data.purchaseChart.map((bar) => {
                const pct = Math.max(8, Math.round((bar.amount / maxPurChart) * 100));
                return (
                  <div
                    key={bar.date}
                    className="flex-1 min-w-[36px] flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {bar.amount >= 1000
                        ? `${(bar.amount / 1000).toFixed(0)}k`
                        : bar.amount}
                    </span>
                    <div
                      className="w-full max-w-[36px] rounded-t bg-[#0F294A]"
                      style={{ height: `${pct}%` }}
                      title={`${bar.date}: ${formatMoney(bar.amount, cur)}`}
                    />
                    <span className="text-[10px] text-slate-500">{bar.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Stock Alerts & Pending Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <FiAlertTriangle className="h-4 w-4 text-amber-600" />
              Low &amp; Out-of-Stock Alerts
            </h3>
            <Link href="/app/inventory/low-stock" className="text-xs font-semibold text-[#1D4ED8]">
              View All
            </Link>
          </div>
          {!data ||
          (data.outOfStockProducts.length === 0 && data.lowStockProducts.length === 0) ? (
            <p className="text-xs text-slate-500">All active products are adequately stocked.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.outOfStockProducts.slice(0, 4).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                >
                  <span className="font-medium text-slate-800">{p.name}</span>
                  <span className="font-semibold text-red-700">0 (Out)</span>
                </li>
              ))}
              {data.lowStockProducts.slice(0, 4).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                >
                  <span className="font-medium text-slate-800">{p.name}</span>
                  <span className="font-mono font-semibold text-amber-700">
                    {p.availableQty} / {p.minStockLevel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Pending Order Verifications
            </h3>
            <Link href="/app/verification/pending" className="text-xs font-semibold text-[#1D4ED8]">
              Open Queue
            </Link>
          </div>
          {!data || data.pendingApprovals.length === 0 ? (
            <p className="text-xs text-slate-500">No orders waiting for shop verification.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.pendingApprovals.map((o) => (
                <li key={o.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <div>
                    <p className="font-semibold text-slate-900">{o.orderNumber}</p>
                    <p className="text-slate-500">{o.customerName}</p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatMoney(o.grandTotal, cur)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Pending Sales Returns
            </h3>
            <Link href="/app/returns/pending" className="text-xs font-semibold text-[#1D4ED8]">
              Review Returns
            </Link>
          </div>
          {!data || data.pendingReturns.length === 0 ? (
            <p className="text-xs text-slate-500">No pending return requests.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.pendingReturns.map((r) => (
                <li key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <div>
                    <p className="font-semibold text-slate-900">{r.returnNumber}</p>
                    <p className="text-slate-500">{r.customerName}</p>
                  </div>
                  <span className="font-mono font-semibold text-amber-800">
                    {formatMoney(r.totalReturnAmount, cur)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Orders, Purchases, Payments, Financial Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Recent Sales Orders</h3>
            <Link
              href="/app/sales/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
            >
              <span>All Orders</span>
              <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {!data || data.recentOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No sales orders yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/90 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-2.5 py-2 font-semibold">Order</th>
                    <th className="px-2.5 py-2 font-semibold">Shop</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Total</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-2.5 py-2.5 font-mono font-semibold tabular-nums">{o.orderNumber}</td>
                      <td className="px-2.5 py-2.5">{o.customerName}</td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">{formatMoney(o.grandTotal, cur)}</td>
                      <td className="px-2.5 py-2.5 text-right">
                        <StatusBadge status={o.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Recent Purchases</h3>
            <Link
              href="/app/purchases/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
            >
              <span>Purchase History</span>
              <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {!data || data.recentPurchases.length === 0 ? (
            <p className="text-xs text-slate-500">No supplier purchases yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/90 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-2.5 py-2 font-semibold">Bill #</th>
                    <th className="px-2.5 py-2 font-semibold">Supplier</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Amount</th>
                    <th className="px-2.5 py-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentPurchases.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-2.5 py-2.5 font-mono font-semibold tabular-nums">{p.invoiceNumber}</td>
                      <td className="px-2.5 py-2.5">{p.supplierName}</td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">{formatMoney(p.totalAmount, cur)}</td>
                      <td className="px-2.5 py-2.5 text-right">
                        <StatusBadge status={p.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Top Products, Salesman Performance, Recent Payments & Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900">Top Selling Products</h3>
          {!data || data.topProducts.length === 0 ? (
            <p className="text-xs text-slate-500">No invoiced product movement in this period.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.topProducts.map((tp) => (
                <li key={tp.productId} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <div>
                    <p className="font-semibold text-slate-900">{tp.name}</p>
                    <p className="text-slate-500">Qty: {tp.qty}</p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatMoney(tp.revenue, cur)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Salesman Performance</h3>
            <Link href="/app/salesmen/performance" className="text-xs font-semibold text-[#1D4ED8]">
              Details
            </Link>
          </div>
          {!data || data.salesmanPerformance.length === 0 ? (
            <p className="text-xs text-slate-500">No salesman invoice activity in this period.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.salesmanPerformance.map((sp) => (
                <li key={sp.salesmanId} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <div>
                    <p className="font-semibold text-slate-900">{sp.name}</p>
                    <p className="text-slate-500">{sp.ordersCount} invoice(s)</p>
                  </div>
                  <span className="font-mono font-semibold text-[#0F294A]">
                    {formatMoney(sp.salesTotal, cur)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">Recent Payments</h3>
            <Link href="/app/accounts/payments" className="text-xs font-semibold text-[#1D4ED8]">
              Register
            </Link>
          </div>
          {!data || data.recentPayments.length === 0 ? (
            <p className="text-xs text-slate-500">No payments recorded yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.recentPayments.slice(0, 5).map((p) => (
                <li key={p.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <div>
                    <p className="font-semibold text-slate-900">{p.party}</p>
                    <p className="text-slate-500">
                      {p.kind} · {formatDateShort(p.date)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatMoney(p.amount, cur)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Financial Transactions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Recent Financial Transactions
          </h3>
          <Link
            href="/app/accounts/transactions"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
          >
            <span>Full Ledger</span>
            <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        {!data || data.recentTransactions.length === 0 ? (
          <p className="text-xs text-slate-500">No financial transactions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/90 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-2.5 py-2 font-semibold">Ref #</th>
                  <th className="px-2.5 py-2 font-semibold">Description</th>
                  <th className="px-2.5 py-2 font-semibold">Date</th>
                  <th className="px-2.5 py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-2.5 py-2.5 font-mono font-semibold tabular-nums">{tx.transactionNumber}</td>
                    <td className="px-2.5 py-2.5">{tx.description}</td>
                    <td className="px-2.5 py-2.5 text-slate-500 tabular-nums">{formatDateShort(tx.date)}</td>
                    <td className="px-2.5 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatMoney(tx.amount, cur)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
