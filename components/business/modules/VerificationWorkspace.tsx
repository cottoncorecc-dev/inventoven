"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiCopy, FiEye, FiMessageSquare, FiTruck } from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  QuickLinkBar,
  SkeletonTableRows,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateTime } from "@/lib/utils/format";

interface VerificationRow {
  id: string;
  salesOrderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  publicLinkPath: string;
  expiresAt: string;
  status: string;
  usedAt?: string;
  shopOwnerName?: string;
  signatureData?: string;
  comments?: string;
  orderAmountSnapshot: number;
  orderStatus: string;
  invoiceNumber?: string | null;
  salesmanName: string;
}

const LINKS = [
  { label: "All Requests", href: "/app/verification/requests" },
  { label: "Pending", href: "/app/verification/pending" },
  { label: "Approved", href: "/app/verification/approved" },
  { label: "Rejected", href: "/app/verification/rejected" },
  { label: "Signed Invoices", href: "/app/verification/signed-invoices" },
  { label: "History", href: "/app/verification/history" },
];

export default function VerificationWorkspace({
  mode,
  currency = "PKR",
}: {
  mode: "requests" | "pending" | "approved" | "rejected" | "signed-invoices" | "history";
  currency?: string;
}) {
  const { addToast } = useToast();
  const [rows, setRows] = useState<VerificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewSig, setPreviewSig] = useState<VerificationRow | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const statusParam =
        mode === "pending"
          ? "pending"
          : mode === "approved" || mode === "signed-invoices"
          ? "approved"
          : mode === "rejected"
          ? "rejected"
          : "all";
      const res = await fetch(`/api/app/verifications?status=${statusParam}`);
      if (res.ok) {
        const j = await res.json();
        let list: VerificationRow[] = j.verifications || [];
        if (mode === "signed-invoices") {
          list = list.filter((v) => Boolean(v.invoiceNumber));
        }
        setRows(list);
      }
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function copyLink(path: string) {
    const full = `${window.location.origin}${path}`;
    navigator.clipboard?.writeText(full);
    addToast({ type: "info", title: "Link Copied", message: full });
  }

  function buildWhatsAppUrl(r: VerificationRow) {
    const full = `${typeof window !== "undefined" ? window.location.origin : ""}${r.publicLinkPath}`;
    const digits = r.customerPhone.replace(/[^\d]/g, "");
    const text = encodeURIComponent(
      `Please review and digitally sign wholesale order ${r.orderNumber} (${formatMoney(
        r.orderAmountSnapshot,
        currency
      )}): ${full}`
    );
    return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
  }

  async function fulfillApprovedOrder(salesOrderId: string) {
    const res = await fetch("/api/app/sales/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: salesOrderId, action: "fulfill" }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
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
          { label: "Order Verification" },
          { label: mode },
        ]}
        title="Shop Owner Order Verification"
        subtitle="Track WhatsApp/URL verification links, digital shop owner signatures, and verified invoices."
      />
      <QuickLinkBar links={LINKS} activeHref={`/app/verification/${mode}`} />

      {previewSig ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Digital Signature — ${previewSig.orderNumber}`}
          onKeyDown={(e) => {
            if (e.key === "Escape") setPreviewSig(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewSig(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs shadow-md">
            <h3 className="font-display text-base font-bold text-[#0F294A]">
              Digital Signature — {previewSig.orderNumber}
            </h3>
            <p>Shop: {previewSig.customerName}</p>
            <p>Signed By: {previewSig.shopOwnerName || "—"}</p>
            <p>Signed At: {formatDateTime(previewSig.usedAt)}</p>
            {previewSig.comments ? <p>Notes: {previewSig.comments}</p> : null}
            {previewSig.signatureData ? (
              <img
                src={previewSig.signatureData}
                alt="Signature"
                className="w-full h-36 object-contain border rounded-lg bg-slate-50"
              />
            ) : (
              <p className="text-slate-500">No signature image recorded.</p>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => setPreviewSig(null)}
              className="w-full h-10 rounded-lg bg-[#0F294A] font-semibold text-white hover:bg-[#1E3A5F]"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Order #</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold text-right">Order Amount</th>
                <th className="px-4 py-3 font-semibold">Verification</th>
                <th className="px-4 py-3 font-semibold">Order / Invoice</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <SkeletonTableRows columns={6} rows={4} />
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No verification records found in this queue.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">
                      {r.orderNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{r.customerName}</p>
                      <p className="text-[11px] text-slate-500">Salesman: {r.salesmanName}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatMoney(r.orderAmountSnapshot, currency)}
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <StatusBadge status={r.status} />
                      {r.shopOwnerName ? (
                        <p className="text-[11px] text-slate-500">By {r.shopOwnerName}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.orderStatus} />
                      {r.invoiceNumber ? (
                        <p className="font-mono text-[11px] text-emerald-700 mt-1">
                          {r.invoiceNumber}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {r.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => copyLink(r.publicLinkPath)}
                            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold"
                          >
                            <FiCopy className="h-3 w-3" />
                            Copy
                          </button>
                          <a
                            href={buildWhatsAppUrl(r)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            <FiMessageSquare className="h-3 w-3" />
                            WhatsApp
                          </a>
                        </>
                      ) : null}
                      {r.signatureData ? (
                        <button
                          type="button"
                          onClick={() => setPreviewSig(r)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#1D4ED8]"
                        >
                          <FiEye className="h-3 w-3" />
                          Signature
                        </button>
                      ) : null}
                      {r.status === "approved" && !r.invoiceNumber ? (
                        <button
                          type="button"
                          onClick={() => void fulfillApprovedOrder(r.salesOrderId)}
                          className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <FiTruck className="h-3 w-3" />
                          Invoice &amp; Dispatch
                        </button>
                      ) : null}
                    </td>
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
