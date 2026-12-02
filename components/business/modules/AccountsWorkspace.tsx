"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiExternalLink, FiRotateCcw, FiUpload } from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  QuickLinkBar,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort } from "@/lib/utils/format";

interface AccountsPayload {
  overview: {
    grossSales: number;
    totalReturns: number;
    netSales: number;
    netCogs: number;
    grossProfit: number;
    totalExpenses: number;
    netProfit: number;
    totalPurchases: number;
    totalReceivables: number;
    totalPayables: number;
    totalCashInflow: number;
    totalCashOutflow: number;
  };
  receivables: {
    id: string;
    shopName: string;
    phone: string;
    area: string;
    currentBalance: number;
    currentDue: number;
    overdueAmount: number;
  }[];
  payables: {
    id: string;
    name: string;
    contactPerson: string;
    phone: string;
    currentPayable: number;
  }[];
  paymentRegister: {
    id: string;
    kind: string;
    direction: "inflow" | "outflow";
    referenceNumber: string;
    partyName: string;
    amount: number;
    paymentMethod: string;
    date: string;
    recordedByName: string;
  }[];
  expenseCategories: { id: string; name: string }[];
  transactions: {
    id: string;
    transactionNumber: string;
    entryType: string;
    direction: string;
    amount: number;
    accountScope: string;
    partyName?: string;
    referenceNumber?: string;
    description: string;
    transactionDate: string;
  }[];
}

interface ExpenseRow {
  id: string;
  expenseNumber: string;
  categoryName: string;
  amount: number;
  expenseDate: string;
  paymentMethod: string;
  description: string;
  receiptUrl?: string;
  status: string;
  recordedByName: string;
}

const LINKS = [
  { label: "Financial Overview", href: "/app/accounts" },
  { label: "Customer Receivables", href: "/app/accounts/receivables" },
  { label: "Supplier Payables", href: "/app/accounts/payables" },
  { label: "Payments Register", href: "/app/accounts/payments" },
  { label: "Expenses", href: "/app/accounts/expenses" },
  { label: "Transactions", href: "/app/accounts/transactions" },
];

export default function AccountsWorkspace({
  mode,
  currency = "PKR",
}: {
  mode: "overview" | "receivables" | "payables" | "payments" | "expenses" | "transactions";
  currency?: string;
}) {
  const { addToast } = useToast();
  const [data, setData] = useState<AccountsPayload | null>(null);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [expForm, setExpForm] = useState({
    categoryId: "",
    amount: "",
    paymentMethod: "cash" as "cash" | "bank_transfer" | "card" | "other",
    description: "",
    referenceNumber: "",
    receiptUrl: "",
  });
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [reverseTargetId, setReverseTargetId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    const [aRes, eRes] = await Promise.all([
      fetch(`/api/app/accounts?${qs.toString()}`),
      fetch("/api/app/accounts/expenses"),
    ]);
    if (aRes.ok) {
      setData(await aRes.json());
    }
    if (eRes.ok) {
      const ej = await eRes.json();
      setExpenses(ej.expenses || []);
    }
  }, [from, to]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleExpenseReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    try {
      const fd = new FormData();
      fd.append("purpose", "expense_receipts");
      fd.append("file", file);
      const res = await fetch("/api/app/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Receipt Upload Failed", message: json.error });
      } else {
        setExpForm((prev) => ({ ...prev, receiptUrl: json.url || "" }));
        addToast({ type: "success", title: "Expense receipt uploaded" });
      }
    } finally {
      setUploadingReceipt(false);
      e.target.value = "";
    }
  }

  async function postExpense(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/accounts/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: expForm.categoryId || undefined,
        amount: Number(expForm.amount),
        paymentMethod: expForm.paymentMethod,
        description: expForm.description,
        referenceNumber: expForm.referenceNumber || undefined,
        receiptUrl: expForm.receiptUrl || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setExpForm({
        ...expForm,
        amount: "",
        description: "",
        referenceNumber: "",
        receiptUrl: "",
      });
      await loadData();
    }
  }

  async function addExpenseCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch("/api/app/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName.trim() }),
    });
    const json = await res.json();
    if (res.ok) {
      addToast({ type: "success", title: json.message });
      setNewCatName("");
      await loadData();
    }
  }

  async function confirmReverseExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!reverseTargetId) return;
    const res = await fetch("/api/app/accounts/expenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expenseId: reverseTargetId, reason: reverseReason }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Reversal Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setReverseTargetId(null);
      setReverseReason("");
      await loadData();
    }
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Accounts & Finance" },
          { label: mode },
        ]}
        title={
          mode === "receivables"
            ? "Customer Receivables"
            : mode === "payables"
            ? "Supplier Payables"
            : mode === "payments"
            ? "Centralized Payment Register"
            : mode === "expenses"
            ? "Operating Expenses & Reversals"
            : mode === "transactions"
            ? "Chronological Financial Transactions"
            : "Financial Overview & P&L"
        }
        subtitle="Real-time receivables, payables, gross/net profitability, and immutable financial ledger."
      />
      <QuickLinkBar
        links={LINKS}
        activeHref={mode === "overview" ? "/app/accounts" : `/app/accounts/${mode}`}
      />

      {mode === "overview" && data ? (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-slate-600">Period Filter:</span>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded border px-2.5 py-1.5"
            />
            <span>to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded border px-2.5 py-1.5"
            />
            <button
              type="button"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
              className="rounded border px-3 py-1.5 font-semibold"
            >
              All Time
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Net Sales", val: data.overview.netSales },
              { label: "Net COGS (Batch)", val: data.overview.netCogs },
              { label: "Gross Profit", val: data.overview.grossProfit },
              { label: "Operating Expenses", val: data.overview.totalExpenses },
              { label: "Net Profit", val: data.overview.netProfit },
              { label: "Total Receivables", val: data.overview.totalReceivables },
              { label: "Total Payables", val: data.overview.totalPayables },
              { label: "Confirmed Purchases", val: data.overview.totalPurchases },
            ].map((c) => (
              <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">{c.label}</p>
                <p className="mt-2 font-mono text-xl font-bold text-[#0F294A]">
                  {formatMoney(c.val, currency)}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {mode === "receivables" && data && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Shop</th>
                  <th className="px-4 py-3 font-semibold">Phone / Area</th>
                  <th className="px-4 py-3 font-semibold text-right">Current Due</th>
                  <th className="px-4 py-3 font-semibold text-right">Overdue</th>
                  <th className="px-4 py-3 font-semibold text-right">Total Receivable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.receivables.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold">{r.shopName}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {r.phone} · {r.area}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {formatMoney(r.currentDue, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-red-700 font-semibold">
                      {formatMoney(r.overdueAmount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                      {formatMoney(r.currentBalance, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === "payables" && data && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold text-right">Total Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.payables.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold">{p.name}</td>
                    <td className="px-4 py-3">{p.contactPerson}</td>
                    <td className="px-4 py-3">{p.phone}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-red-700">
                      {formatMoney(p.currentPayable, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === "payments" && data && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Party</th>
                  <th className="px-4 py-3 font-semibold">Method / Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.paymentRegister.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono font-bold">{p.referenceNumber}</td>
                    <td className="px-4 py-3">{p.kind}</td>
                    <td className="px-4 py-3 font-semibold">{p.partyName}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {p.paymentMethod} · {formatDateShort(p.date)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold ${
                        p.direction === "inflow" ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {p.direction === "inflow" ? "+" : "-"}
                      {formatMoney(p.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === "expenses" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={postExpense}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs"
            >
              <h2 className="font-display text-sm font-bold text-[#0F294A]">
                Record Business Expense
              </h2>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={expForm.categoryId}
                  onChange={(e) => setExpForm({ ...expForm, categoryId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">General</option>
                  {(data?.expenseCategories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Amount ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={expForm.amount}
                  onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Method</label>
                <select
                  value={expForm.paymentMethod}
                  onChange={(e) =>
                    setExpForm({
                      ...expForm,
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
                <label className="block font-semibold text-slate-700 mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={2}
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Receipt Attachment (Cloudinary)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <FiUpload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingReceipt ? "Uploading..." : "Upload Receipt"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      onChange={handleExpenseReceiptUpload}
                      disabled={uploadingReceipt}
                      className="hidden"
                    />
                  </label>
                  {expForm.receiptUrl ? (
                    <a
                      href={expForm.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                    >
                      <span>Attached</span>
                      <FiExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white"
              >
                Post Expense
              </button>
            </form>

            <form
              onSubmit={addExpenseCategory}
              className="rounded-xl border border-slate-200 bg-white p-4 flex gap-2 text-xs"
            >
              <input
                placeholder="New expense category..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 font-semibold text-white"
              >
                Add
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {reverseTargetId ? (
              <form
                onSubmit={confirmReverseExpense}
                className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center gap-2 text-xs"
              >
                <input
                  required
                  minLength={3}
                  placeholder="Enter mandatory reversal reason..."
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  className="flex-1 rounded border border-amber-300 bg-white px-3 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded bg-red-700 px-3 py-1.5 font-semibold text-white"
                >
                  Confirm Reversal
                </button>
                <button
                  type="button"
                  onClick={() => setReverseTargetId(null)}
                  className="rounded border bg-white px-3 py-1.5"
                >
                  Cancel
                </button>
              </form>
            ) : null}

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Ref #</th>
                      <th className="px-4 py-3 font-semibold">Category / Description</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold text-right">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td className="px-4 py-3 font-mono font-bold">{ex.expenseNumber}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{ex.categoryName}</p>
                          <p className="text-[11px] text-slate-500">{ex.description}</p>
                          {ex.receiptUrl ? (
                            <a
                              href={ex.receiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] hover:underline"
                            >
                              <span>Receipt</span>
                              <FiExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {formatDateShort(ex.expenseDate)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold">
                          {formatMoney(ex.amount, currency)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={ex.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {ex.status === "posted" ? (
                            <button
                              type="button"
                              onClick={() => setReverseTargetId(ex.id)}
                              className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700"
                            >
                              <FiRotateCcw className="h-3 w-3" />
                              Reverse
                            </button>
                          ) : (
                            <span className="text-slate-400">Reversed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === "transactions" && data && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tx #</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Type / Scope</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono font-bold">{t.transactionNumber}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateShort(t.transactionDate)}
                    </td>
                    <td className="px-4 py-3 uppercase text-[11px]">
                      {t.entryType.replace(/_/g, " ")} · {t.accountScope}
                    </td>
                    <td className="px-4 py-3">{t.description}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                      {t.direction.toUpperCase()} {formatMoney(t.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
