"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiDownload, FiPrinter, FiSearch, FiUpload } from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  PrintPreviewModal,
  QuickLinkBar,
  SkeletonTableRows,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { downloadCsvInBrowser, parseCsvRows } from "@/lib/utils/csv";
import { formatDateShort } from "@/lib/utils/format";

interface CustomerRow {
  id: string;
  shopName: string;
  ownerName?: string;
  phone: string;
  whatsappNumber?: string;
  email?: string;
  address?: string;
  area?: string;
  openingBalance: number;
  currentBalance: number;
  creditLimit: number;
  paymentTermsDays: number;
  assignedSalesmanName?: string;
  status: string;
  aging?: {
    current: number;
    d1_30: number;
    d31_60: number;
    d61_90: number;
    d90_plus: number;
  };
}

interface CustomerPaymentRow {
  id: string;
  receiptNumber: string;
  customerName: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  allocations: { invoiceNumber: string; amountAllocated: number }[];
  notes?: string;
}

const LINKS = [
  { label: "All Customers", href: "/app/customers" },
  { label: "Add Customer", href: "/app/customers/new" },
  { label: "Customer Details", href: "/app/customers/details" },
  { label: "Customer Ledger", href: "/app/customers/ledger" },
  { label: "Outstanding Aging", href: "/app/customers/outstanding" },
  { label: "Collect Payment", href: "/app/customers/payments" },
];

export default function CustomersWorkspace({
  mode,
  currency = "PKR",
}: {
  mode: "list" | "new" | "details" | "ledger" | "outstanding" | "payments";
  currency?: string;
}) {
  const { addToast } = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [payments, setPayments] = useState<CustomerPaymentRow[]>([]);
  const [salesmen, setSalesmen] = useState<{ userId: string; fullName: string }[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState("");
  const [detailData, setDetailData] = useState<{
    customer?: CustomerRow;
    orders?: { id: string; orderNumber: string; grandTotal: number; status: string; orderDate: string }[];
    invoices?: { id: string; invoiceNumber: string; grandTotal: number; outstandingAmount: number; invoiceDate: string }[];
    ledger?: {
      id: string;
      entryDate: string;
      referenceNumber?: string;
      description: string;
      debit: number;
      credit: number;
      runningBalance: number;
    }[];
  }>({});

  // Add Customer Form
  const [form, setForm] = useState({
    shopName: "",
    ownerName: "",
    phone: "",
    whatsappNumber: "",
    email: "",
    address: "",
    area: "",
    openingBalance: "0",
    creditLimit: "0",
    paymentTermsDays: "15",
    assignedSalesmanId: "",
  });

  // Payment Collection Form
  const [payForm, setPayForm] = useState({
    customerId: "",
    amount: "",
    paymentMethod: "cash" as "cash" | "bank_transfer" | "card" | "other",
    referenceNumber: "",
    notes: "",
    salesInvoiceId: "",
  });
  const [openInvs, setOpenInvs] = useState<
    { id: string; invoiceNumber: string; outstandingAmount: number }[]
  >([]);
  const [printReceipt, setPrintReceipt] = useState<CustomerPaymentRow | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, pRes, sRes] = await Promise.all([
        fetch("/api/app/customers"),
        fetch("/api/app/customers/payments"),
        fetch("/api/app/salesmen"),
      ]);
      if (cRes.ok) {
        const cj = await cRes.json();
        setCustomers(cj.customers || []);
      }
      if (pRes.ok) {
        const pj = await pRes.json();
        setPayments(pj.payments || []);
      }
      if (sRes.ok) {
        const sj = await sRes.json();
        setSalesmen(sj.salesmen || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if ((mode === "details" || mode === "ledger") && selectedId) {
      fetch(`/api/app/customers?customerId=${selectedId}`)
        .then((r) => r.json())
        .then((j) => setDetailData(j))
        .catch(() => setDetailData({}));
    }
  }, [mode, selectedId]);

  useEffect(() => {
    if (mode === "payments" && payForm.customerId) {
      fetch(`/api/app/customers/payments?customerId=${payForm.customerId}`)
        .then((r) => r.json())
        .then((j) => setOpenInvs(j.openInvoices || []))
        .catch(() => setOpenInvs([]));
    }
  }, [mode, payForm.customerId]);

  async function handleCreateCustomer(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        openingBalance: Number(form.openingBalance || 0),
        creditLimit: Number(form.creditLimit || 0),
        paymentTermsDays: Number(form.paymentTermsDays || 15),
        assignedSalesmanId: form.assignedSalesmanId || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setForm({
        shopName: "",
        ownerName: "",
        phone: "",
        whatsappNumber: "",
        email: "",
        address: "",
        area: "",
        openingBalance: "0",
        creditLimit: "0",
        paymentTermsDays: "15",
        assignedSalesmanId: "",
      });
      await loadData();
    }
  }

  async function handleCollectPayment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/customers/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: payForm.customerId,
        amount: Number(payForm.amount),
        paymentMethod: payForm.paymentMethod,
        referenceNumber: payForm.referenceNumber || undefined,
        notes: payForm.notes || undefined,
        allocations: payForm.salesInvoiceId
          ? [
              {
                salesInvoiceId: payForm.salesInvoiceId,
                amountAllocated: Number(payForm.amount),
              },
            ]
          : undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Payment Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setPayForm({
        ...payForm,
        amount: "",
        referenceNumber: "",
        notes: "",
        salesInvoiceId: "",
      });
      await loadData();
    }
  }

  function handleExportCsv() {
    downloadCsvInBrowser(
      "inventoven-customers.csv",
      ["ShopName", "OwnerName", "Phone", "Area", "CreditLimit", "CurrentBalance", "Status"],
      customers.map((c) => [
        c.shopName,
        c.ownerName ?? "",
        c.phone,
        c.area ?? "",
        c.creditLimit,
        c.currentBalance,
        c.status,
      ])
    );
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvRows(text);
    if (rows.length < 2) return;
    const headers = rows[0].map((h) => h.toLowerCase().trim());
    const idx = (k: string) => headers.indexOf(k);
    const bulkItems = rows.slice(1).map((r) => ({
      shopName: r[idx("shopname")] ?? r[0] ?? "",
      ownerName: idx("ownername") >= 0 ? r[idx("ownername")] : undefined,
      phone: idx("phone") >= 0 ? r[idx("phone")] : r[1] ?? "0000000",
      area: idx("area") >= 0 ? r[idx("area")] : undefined,
      creditLimit: idx("creditlimit") >= 0 ? Number(r[idx("creditlimit")] || 0) : 0,
      openingBalance: idx("openingbalance") >= 0 ? Number(r[idx("openingbalance")] || 0) : 0,
    }));
    const res = await fetch("/api/app/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulkItems }),
    });
    const json = await res.json();
    if (res.ok) {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
    e.target.value = "";
  }

  const filtered = customers.filter((c) =>
    q.trim()
      ? c.shopName.toLowerCase().includes(q.toLowerCase()) ||
        c.phone.includes(q) ||
        (c.area || "").toLowerCase().includes(q.toLowerCase())
      : true
  );

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Customers & Shops" },
          { label: mode === "list" ? "All Customers" : mode },
        ]}
        title={
          mode === "new"
            ? "Add Wholesale Shop / Customer"
            : mode === "details"
            ? "Customer Profile & History"
            : mode === "ledger"
            ? "Customer Ledger"
            : mode === "outstanding"
            ? "Outstanding Receivables & Aging"
            : mode === "payments"
            ? "Customer Payments Collection"
            : "Customers & Shops Directory"
        }
        subtitle="Manage shop credit limits, assigned salesmen, aging receivables, and payment receipts."
        actions={
          <>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <FiUpload className="h-3.5 w-3.5" />
              Import CSV
              <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <FiDownload className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </>
        }
      />
      <QuickLinkBar
        links={LINKS}
        activeHref={mode === "list" ? "/app/customers" : `/app/customers/${mode}`}
      />

      {printReceipt ? (
        <PrintPreviewModal
          title={`Payment Receipt ${printReceipt.receiptNumber}`}
          onClose={() => setPrintReceipt(null)}
        >
          <div className="space-y-3 text-xs max-w-md mx-auto">
            <h2 className="text-lg font-bold text-[#0F294A]">Customer Payment Receipt</h2>
            <p className="font-mono font-semibold">Receipt: {printReceipt.receiptNumber}</p>
            <p>Customer: {printReceipt.customerName}</p>
            <p>Date: {formatDateShort(printReceipt.paymentDate)}</p>
            <p>Method: {printReceipt.paymentMethod.toUpperCase()}</p>
            <p className="font-mono text-base font-bold text-emerald-800 border-t pt-2">
              Amount Received: {formatMoney(printReceipt.amount, currency)}
            </p>
            {printReceipt.allocations?.length ? (
              <div>
                <p className="font-semibold">Invoices Settled:</p>
                {printReceipt.allocations.map((a, idx) => (
                  <p key={idx} className="font-mono">
                    {a.invoiceNumber}: {formatMoney(a.amountAllocated, currency)}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        </PrintPreviewModal>
      ) : null}

      {/* ALL CUSTOMERS */}
      {mode === "list" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <FiSearch
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search shop name, phone, or area..."
                aria-label="Search customers by shop name, phone, or area"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>
            {q ? (
              <button
                type="button"
                onClick={() => setQ("")}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
            ) : null}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Shop / Owner</th>
                    <th className="px-4 py-3 font-semibold">Phone / Area</th>
                    <th className="px-4 py-3 font-semibold">Salesman</th>
                    <th className="px-4 py-3 font-semibold text-right">Credit Limit</th>
                    <th className="px-4 py-3 font-semibold text-right">Balance</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <SkeletonTableRows columns={6} rows={5} />
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No customers match your search.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{c.shopName}</p>
                          <p className="text-[11px] text-slate-500">{c.ownerName || "—"}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <p>{c.phone}</p>
                          <p className="text-[11px]">{c.area || "—"}</p>
                        </td>
                        <td className="px-4 py-3">{c.assignedSalesmanName || "Unassigned"}</td>
                        <td className="px-4 py-3 text-right font-mono">
                          {formatMoney(c.creditLimit, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                          {formatMoney(c.currentBalance, currency)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ADD CUSTOMER */}
      {mode === "new" && (
        <form
          onSubmit={handleCreateCustomer}
          className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Shop Name *</label>
            <input
              required
              value={form.shopName}
              onChange={(e) => setForm({ ...form, shopName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Owner Name</label>
            <input
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Phone *</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">WhatsApp Number</label>
            <input
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Area / Route</label>
            <input
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assigned Salesman</label>
            <select
              value={form.assignedSalesmanId}
              onChange={(e) => setForm({ ...form, assignedSalesmanId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="">Unassigned</option>
              {salesmen.map((s) => (
                <option key={s.userId} value={s.userId}>
                  {s.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Opening Balance ({currency})
            </label>
            <input
              type="number"
              step="0.01"
              value={form.openingBalance}
              onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Credit Limit (0 = unlimited)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.creditLimit}
              onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="rounded-lg bg-[#0F294A] px-5 py-2.5 font-semibold text-white hover:bg-[#1E3A5F]"
            >
              Create Customer
            </button>
          </div>
        </form>
      )}

      {/* DETAILS & LEDGER */}
      {(mode === "details" || mode === "ledger") && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center gap-3 text-xs">
            <label className="font-semibold text-slate-700">Select Shop:</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white min-w-[260px]"
            >
              <option value="">Choose Customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shopName} ({formatMoney(c.currentBalance, currency)})
                </option>
              ))}
            </select>
          </div>

          {detailData.customer && mode === "details" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#0F294A]">
                  {detailData.customer.shopName}
                </h3>
                <p>Owner: {detailData.customer.ownerName || "—"}</p>
                <p>Phone: {detailData.customer.phone}</p>
                <p>Area: {detailData.customer.area || "—"}</p>
                <p>
                  Balance:{" "}
                  <strong className="font-mono">
                    {formatMoney(detailData.customer.currentBalance, currency)}
                  </strong>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#0F294A]">
                  Recent Invoices ({detailData.invoices?.length ?? 0})
                </h3>
                {detailData.invoices?.slice(0, 6).map((inv) => (
                  <div key={inv.id} className="flex justify-between border-b pb-1">
                    <span className="font-mono font-semibold">{inv.invoiceNumber}</span>
                    <span className="font-mono">{formatMoney(inv.grandTotal, currency)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {mode === "ledger" && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold text-right">Debit (Billed)</th>
                    <th className="px-4 py-3 font-semibold text-right">Credit (Paid/Ret)</th>
                    <th className="px-4 py-3 font-semibold text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detailData.ledger || []).map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 text-slate-500">{formatDateShort(l.entryDate)}</td>
                      <td className="px-4 py-3 font-mono font-semibold">
                        {l.referenceNumber || "—"}
                      </td>
                      <td className="px-4 py-3">{l.description}</td>
                      <td className="px-4 py-3 text-right font-mono text-red-700">
                        {l.debit > 0 ? formatMoney(l.debit, currency) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-700">
                        {l.credit > 0 ? formatMoney(l.credit, currency) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                        {formatMoney(l.runningBalance, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* OUTSTANDING AGING */}
      {mode === "outstanding" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Shop</th>
                  <th className="px-4 py-3 font-semibold text-right">Current</th>
                  <th className="px-4 py-3 font-semibold text-right">1–30 Days</th>
                  <th className="px-4 py-3 font-semibold text-right">31–60 Days</th>
                  <th className="px-4 py-3 font-semibold text-right">61–90 Days</th>
                  <th className="px-4 py-3 font-semibold text-right">90+ Days</th>
                  <th className="px-4 py-3 font-semibold text-right">Total Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers
                  .filter((c) => c.currentBalance > 0)
                  .map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{c.shopName}</td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatMoney(c.aging?.current ?? 0, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatMoney(c.aging?.d1_30 ?? 0, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-700">
                        {formatMoney(c.aging?.d31_60 ?? 0, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-orange-700">
                        {formatMoney(c.aging?.d61_90 ?? 0, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-red-700">
                        {formatMoney(c.aging?.d90_plus ?? 0, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                        {formatMoney(c.currentBalance, currency)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CUSTOMER PAYMENTS */}
      {mode === "payments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCollectPayment}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-display text-sm font-bold text-[#0F294A]">
              Collect Customer Payment
            </h2>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Customer *</label>
              <select
                required
                value={payForm.customerId}
                onChange={(e) => setPayForm({ ...payForm, customerId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shopName} (Bal: {formatMoney(c.currentBalance, currency)})
                  </option>
                ))}
              </select>
            </div>
            {openInvs.length > 0 ? (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Apply to Invoice (FIFO auto if blank)
                </label>
                <select
                  value={payForm.salesInvoiceId}
                  onChange={(e) =>
                    setPayForm({ ...payForm, salesInvoiceId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">Auto-allocate Oldest Invoices</option>
                  {openInvs.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} (Due: {formatMoney(inv.outstandingAmount, currency)})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Amount ({currency}) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Method</label>
              <select
                value={payForm.paymentMethod}
                onChange={(e) =>
                  setPayForm({
                    ...payForm,
                    paymentMethod: e.target.value as "cash" | "bank_transfer" | "card" | "other",
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes</label>
              <input
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white"
            >
              Record Receipt
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Receipt #</th>
                    <th className="px-4 py-3 font-semibold">Shop</th>
                    <th className="px-4 py-3 font-semibold">Method / Date</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                    <th className="px-4 py-3 font-semibold text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-bold">{p.receiptNumber}</td>
                      <td className="px-4 py-3 font-semibold">{p.customerName}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {p.paymentMethod} · {formatDateShort(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700">
                        {formatMoney(p.amount, currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintReceipt(p)}
                          className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold"
                        >
                          <FiPrinter className="h-3 w-3" />
                          Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
