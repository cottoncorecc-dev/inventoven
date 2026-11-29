"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FiDownload, FiPrinter } from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  QuickLinkBar,
} from "@/components/business/modules/ui-helpers";
import { downloadCsvInBrowser } from "@/lib/utils/csv";
import { formatDateShort } from "@/lib/utils/format";

export type ReportType =
  | "sales"
  | "purchases"
  | "batch-profit"
  | "product-profit"
  | "stock-valuation"
  | "returns"
  | "customers"
  | "suppliers"
  | "salesmen"
  | "expenses";

const REPORT_LINKS = [
  { label: "Sales", href: "/app/reports/sales" },
  { label: "Purchases", href: "/app/reports/purchases" },
  { label: "Batch Profit", href: "/app/reports/batch-profit" },
  { label: "Product Profit", href: "/app/reports/product-profit" },
  { label: "Stock Valuation", href: "/app/reports/stock-valuation" },
  { label: "Returns", href: "/app/reports/returns" },
  { label: "Customers", href: "/app/reports/customers" },
  { label: "Suppliers", href: "/app/reports/suppliers" },
  { label: "Salesmen", href: "/app/reports/salesmen" },
  { label: "Expenses", href: "/app/reports/expenses" },
];

const TITLES: Record<ReportType, string> = {
  sales: "Sales & Net Profit Report",
  purchases: "Purchases & Payables Report",
  "batch-profit": "Batch-Wise Profitability Report",
  "product-profit": "Product-Wise Profitability Report",
  "stock-valuation": "FIFO Stock Valuation Report",
  returns: "Sales Returns & COGS Reversal Report",
  customers: "Customer Sales & Balance Report",
  suppliers: "Supplier Purchases & Payables Report",
  salesmen: "Salesman Performance & Collections Report",
  expenses: "Operating Expenses Report",
};

export default function ReportsWorkspace({
  reportType,
  currency = "PKR",
}: {
  reportType: ReportType;
  currency?: string;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ type: reportType });
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);
      const res = await fetch(`/api/app/reports?${qs.toString()}`);
      if (res.ok) {
        const j = await res.json();
        setSummary(j.summary || {});
        setRows(j.rows || []);
      }
    } finally {
      setLoading(false);
    }
  }, [reportType, from, to]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const lq = search.toLowerCase();
    return rows.filter((r) =>
      Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(lq))
    );
  }, [rows, search]);

  const columns = useMemo(() => {
    if (filteredRows.length === 0) return [];
    return Object.keys(filteredRows[0]).filter((k) => k !== "id");
  }, [filteredRows]);

  function formatCell(key: string, val: unknown): string {
    if (val === null || val === undefined) return "—";
    if (key.toLowerCase().includes("date") || key === "receivedAt") {
      return formatDateShort(String(val));
    }
    if (typeof val === "number") {
      if (
        key.toLowerCase().includes("qty") ||
        key.toLowerCase().includes("count") ||
        key.toLowerCase().includes("units") ||
        key.toLowerCase().includes("batches")
      ) {
        return val.toLocaleString("en-US");
      }
      if (key.toLowerCase().includes("pct")) {
        return `${val}%`;
      }
      return formatMoney(val, currency);
    }
    return String(val);
  }

  function exportCsv() {
    if (filteredRows.length === 0) return;
    downloadCsvInBrowser(
      `inventoven-${reportType}-report.csv`,
      columns,
      filteredRows.map((r) => columns.map((c) => r[c] as string | number))
    );
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Reports & Analytics" },
          { label: TITLES[reportType] },
        ]}
        title={TITLES[reportType]}
        subtitle="Real-time operational analytics calculated from live batches, invoices, and ledgers."
        actions={
          <>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <FiDownload className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-2 text-xs font-semibold text-white"
            >
              <FiPrinter className="h-3.5 w-3.5" />
              Print / PDF
            </button>
          </>
        }
      />
      <QuickLinkBar links={REPORT_LINKS} activeHref={`/app/reports/${reportType}`} />

      {/* Date & Search Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3 text-xs print:hidden">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search inside report..."
          className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2"
        />
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-lg border border-slate-300 px-2.5 py-2"
        />
        <span>to</span>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-lg border border-slate-300 px-2.5 py-2"
        />
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Object.entries(summary).map(([k, v]) => (
          <div key={k} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              {k.replace(/([A-Z])/g, " $1")}
            </p>
            <p className="mt-1.5 font-mono text-lg font-bold text-[#0F294A]">
              {k.toLowerCase().includes("count") || k.toLowerCase().includes("units")
                ? v.toLocaleString("en-US")
                : formatMoney(v, currency)}
            </p>
          </div>
        ))}
      </div>

      {/* Data Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase">
              <tr>
                {columns.map((c) => (
                  <th key={c} className="px-4 py-3 font-semibold whitespace-nowrap">
                    {c.replace(/([A-Z])/g, " $1")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center text-slate-500">
                    Generating report...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center text-slate-500">
                    No matching records in selected date range.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr key={String(row.id ?? idx)} className="hover:bg-slate-50">
                    {columns.map((col) => (
                      <td key={col} className="px-4 py-3 whitespace-nowrap font-mono sm:font-sans">
                        {formatCell(col, row[col])}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
