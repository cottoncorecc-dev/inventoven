"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiCheck, FiX } from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  QuickLinkBar,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort } from "@/lib/utils/format";

interface ReturnRow {
  id: string;
  returnNumber: string;
  customerName: string;
  invoiceNumber: string;
  returnDate: string;
  status: string;
  settlementType: string;
  totalReturnAmount: number;
  totalCogsReversed: number;
  items: {
    productName: string;
    quantityReturned: number;
    unitPrice: number;
    condition: string;
    reason: string;
    lineReturnAmount: number;
  }[];
}

interface CustomerInvOption {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  grandTotal: number;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    lineTotal: number;
  }[];
}

const LINKS = [
  { label: "New Return", href: "/app/returns/new" },
  { label: "All Returns", href: "/app/returns" },
  { label: "Pending", href: "/app/returns/pending" },
  { label: "Approved", href: "/app/returns/approved" },
  { label: "Rejected", href: "/app/returns/rejected" },
  { label: "History", href: "/app/returns/history" },
];

export default function ReturnsWorkspace({
  mode,
  currency = "PKR",
  userRole = "owner",
}: {
  mode: "new" | "all" | "pending" | "approved" | "rejected" | "history";
  currency?: string;
  userRole?: string;
}) {
  const { addToast } = useToast();
  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [customers, setCustomers] = useState<{ id: string; shopName: string }[]>([]);
  const [custInvoices, setCustInvoices] = useState<CustomerInvOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [customerId, setCustomerId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [settlementType, setSettlementType] = useState<
    "credit_note" | "refund" | "outstanding_adjustment"
  >("credit_note");
  const [notes, setNotes] = useState("");
  const [retLines, setRetLines] = useState<
    Record<
      string,
      {
        selected: boolean;
        qty: string;
        condition: "resalable" | "damaged" | "expired" | "inspection_required";
        reason: "damaged" | "expired" | "wrong_product" | "excess_quantity" | "defective" | "other";
      }
    >
  >({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const statusParam =
        mode === "pending"
          ? "pending"
          : mode === "approved" || mode === "rejected"
          ? mode
          : "all";
      const [rRes, cRes] = await Promise.all([
        fetch(`/api/app/returns?status=${statusParam}`),
        fetch("/api/app/customers"),
      ]);
      if (rRes.ok) {
        const rj = await rRes.json();
        setReturns(rj.returns || []);
      }
      if (cRes.ok) {
        const cj = await cRes.json();
        setCustomers(cj.customers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (mode === "new" && customerId) {
      fetch(`/api/app/returns?customerId=${customerId}`)
        .then((r) => r.json())
        .then((j) => {
          setCustInvoices(j.customerInvoices || []);
          setInvoiceId("");
          setRetLines({});
        })
        .catch(() => setCustInvoices([]));
    }
  }, [mode, customerId]);

  const selectedInvoice = custInvoices.find((i) => i.id === invoiceId);

  async function submitReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || !invoiceId) {
      addToast({ type: "error", title: "Select customer and invoice." });
      return;
    }
    const items = Object.entries(retLines)
      .filter(([, v]) => v.selected && Number(v.qty) > 0)
      .map(([productId, v]) => ({
        productId,
        quantityReturned: Number(v.qty),
        condition: v.condition,
        reason: v.reason,
      }));
    if (items.length === 0) {
      addToast({ type: "error", title: "Select at least one item to return." });
      return;
    }
    const res = await fetch("/api/app/returns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId,
        salesInvoiceId: invoiceId,
        settlementType,
        notes,
        items,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Submit Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setInvoiceId("");
      setRetLines({});
      setNotes("");
      await loadData();
    }
  }

  async function handleReview(returnId: string, action: "approve" | "reject" | "complete") {
    const res = await fetch("/api/app/returns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnId, action }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Review Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
  }

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Sales Returns" },
          { label: mode },
        ]}
        title={mode === "new" ? "Submit Invoice-Linked Sales Return" : "Sales Returns"}
        subtitle="Handle resalable batch restoration, damaged stock quarantine, and exact COGS reversal."
      />
      <QuickLinkBar
        links={LINKS}
        activeHref={mode === "all" ? "/app/returns" : `/app/returns/${mode}`}
      />

      {mode === "new" ? (
        <form
          onSubmit={submitReturn}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Customer *</label>
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Shop</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shopName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Sales Invoice *
              </label>
              <select
                required
                value={invoiceId}
                onChange={(e) => {
                  setInvoiceId(e.target.value);
                  const inv = custInvoices.find((i) => i.id === e.target.value);
                  const map: typeof retLines = {};
                  if (inv) {
                    for (const it of inv.items) {
                      map[String(it.productId)] = {
                        selected: false,
                        qty: String(it.quantity),
                        condition: "resalable",
                        reason: "excess_quantity",
                      };
                    }
                  }
                  setRetLines(map);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Invoice</option>
                {custInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} ({formatMoney(inv.grandTotal, currency)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Settlement</label>
              <select
                value={settlementType}
                onChange={(e) =>
                  setSettlementType(
                    e.target.value as "credit_note" | "refund" | "outstanding_adjustment"
                  )
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="credit_note">Credit Note / Reduce Balance</option>
                <option value="outstanding_adjustment">Outstanding Adjustment</option>
                <option value="refund">Cash Refund</option>
              </select>
            </div>
          </div>

          {selectedInvoice ? (
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b text-slate-600">
                    <tr>
                      <th className="p-2.5">Return</th>
                      <th className="p-2.5">Product (Invoiced Qty)</th>
                      <th className="p-2.5 w-24">Return Qty</th>
                      <th className="p-2.5">Condition</th>
                      <th className="p-2.5">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoice.items.map((it) => {
                      const pid = String(it.productId);
                      const state = retLines[pid] ?? {
                        selected: false,
                        qty: String(it.quantity),
                        condition: "resalable",
                        reason: "excess_quantity",
                      };
                      return (
                        <tr key={pid}>
                          <td className="p-2.5">
                            <input
                              type="checkbox"
                              checked={state.selected}
                              onChange={(e) =>
                                setRetLines({
                                  ...retLines,
                                  [pid]: { ...state, selected: e.target.checked },
                                })
                              }
                            />
                          </td>
                          <td className="p-2.5 font-semibold">
                            {it.productName} (Inv: {it.quantity})
                          </td>
                          <td className="p-2.5">
                            <input
                              type="number"
                              min="0.01"
                              max={it.quantity}
                              step="0.01"
                              value={state.qty}
                              onChange={(e) =>
                                setRetLines({
                                  ...retLines,
                                  [pid]: { ...state, qty: e.target.value },
                                })
                              }
                              className="w-20 rounded border px-2 py-1 font-mono"
                            />
                          </td>
                          <td className="p-2.5">
                            <select
                              value={state.condition}
                              onChange={(e) =>
                                setRetLines({
                                  ...retLines,
                                  [pid]: {
                                    ...state,
                                    condition: e.target.value as typeof state.condition,
                                  },
                                })
                              }
                              className="rounded border px-2 py-1 bg-white"
                            >
                              <option value="resalable">Resalable (Restore Batch)</option>
                              <option value="damaged">Damaged (Quarantine)</option>
                              <option value="expired">Expired (Quarantine)</option>
                              <option value="inspection_required">Inspection Required</option>
                            </select>
                          </td>
                          <td className="p-2.5">
                            <select
                              value={state.reason}
                              onChange={(e) =>
                                setRetLines({
                                  ...retLines,
                                  [pid]: {
                                    ...state,
                                    reason: e.target.value as typeof state.reason,
                                  },
                                })
                              }
                              className="rounded border px-2 py-1 bg-white"
                            >
                              <option value="excess_quantity">Excess Quantity</option>
                              <option value="damaged">Damaged</option>
                              <option value="expired">Expired</option>
                              <option value="wrong_product">Wrong Product</option>
                              <option value="defective">Defective</option>
                              <option value="other">Other</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Return notes..."
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#0F294A] px-5 py-2.5 font-semibold text-white hover:bg-[#1E3A5F]"
            >
              Submit Return Request
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Return #</th>
                  <th className="px-4 py-3 font-semibold">Customer / Invoice</th>
                  <th className="px-4 py-3 font-semibold">Items</th>
                  <th className="px-4 py-3 font-semibold text-right">Return Value</th>
                  <th className="px-4 py-3 font-semibold text-right">COGS Reversed</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                      Loading returns...
                    </td>
                  </tr>
                ) : returns.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                      No sales returns found in this queue.
                    </td>
                  </tr>
                ) : (
                  returns.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">
                        {r.returnNumber}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          {formatDateShort(r.returnDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{r.customerName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {r.invoiceNumber}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[11px]">
                        {r.items.map((it, i) => (
                          <p key={i}>
                            {it.productName} x{it.quantityReturned} ({it.condition})
                          </p>
                        ))}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatMoney(r.totalReturnAmount, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600">
                        {formatMoney(r.totalCogsReversed, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        {(r.status === "pending_review" || r.status === "requested") &&
                        userRole !== "salesman" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleReview(r.id, "approve")}
                              className="inline-flex items-center gap-0.5 rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              <FiCheck className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReview(r.id, "reject")}
                              className="inline-flex items-center gap-0.5 rounded border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700"
                            >
                              <FiX className="h-3 w-3" />
                              Reject
                            </button>
                          </>
                        ) : r.status === "approved" && userRole !== "salesman" ? (
                          <button
                            type="button"
                            onClick={() => void handleReview(r.id, "complete")}
                            className="rounded bg-[#0F294A] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Mark Completed
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
