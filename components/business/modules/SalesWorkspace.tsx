"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FiCheck,
  FiCopy,
  FiEye,
  FiLink,
  FiPlus,
  FiTrash2,
  FiTruck,
  FiX,
} from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  PrintPreviewModal,
  QuickLinkBar,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort, formatDateTime } from "@/lib/utils/format";

interface OrderRow {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  salesmanName?: string;
  source: string;
  orderDate: string;
  status: string;
  paymentTerms: string;
  grandTotal: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentStatus: string;
  invoiceId?: string;
  invoiceNumber?: string;
  verificationLink?: string | null;
  verificationStatus?: string | null;
  items: {
    productName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    lineTotal: number;
  }[];
  statusHistory?: { status: string; changedByName: string; note?: string; changedAt: string }[];
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string;
  invoiceDate: string;
  dueDate?: string;
  items: {
    productName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    lineTotal: number;
    cogsTotal: number;
  }[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  totalCogs: number;
  grossProfit: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentStatus: string;
  verificationStatus: string;
  verifiedByName?: string;
  verificationSignature?: string;
  termsSnapshot?: string;
}

interface BatchOption {
  id: string;
  productId: string;
  batchNumber: string;
  remainingQuantity: number;
  landedUnitCost: number;
}

const LINKS = [
  { label: "All Orders", href: "/app/sales/orders" },
  { label: "Create Order", href: "/app/sales/create" },
  { label: "Pending", href: "/app/sales/pending" },
  { label: "Confirmed", href: "/app/sales/confirmed" },
  { label: "Dispatched", href: "/app/sales/dispatched" },
  { label: "Completed", href: "/app/sales/completed" },
  { label: "Cancelled", href: "/app/sales/cancelled" },
  { label: "Sales Invoices", href: "/app/sales/invoices" },
];

export default function SalesWorkspace({
  mode,
  currency = "PKR",
}: {
  mode:
    | "orders"
    | "create"
    | "pending"
    | "confirmed"
    | "dispatched"
    | "completed"
    | "cancelled"
    | "invoices";
  currency?: string;
}) {
  const { addToast } = useToast();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [businessMeta, setBusinessMeta] = useState<{
    name?: string;
    phone?: string;
    address?: string;
    invoiceFooter?: string;
    logoUrl?: string;
  }>({});
  const [customers, setCustomers] = useState<
    { id: string; shopName: string; currentBalance: number; creditLimit: number }[]
  >([]);
  const [products, setProducts] = useState<
    { id: string; name: string; sku: string; defaultSellingPrice: number; availableQty: number }[]
  >([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [maxDiscount, setMaxDiscount] = useState(100);
  const [allowFifoOverride, setAllowFifoOverride] = useState(true);
  const [loading, setLoading] = useState(true);

  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [printInvoice, setPrintInvoice] = useState<InvoiceRow | null>(null);

  // Create Order state
  const [customerId, setCustomerId] = useState("");
  const [paymentTerms, setPaymentTerms] = useState<"cash" | "credit">("credit");
  const [initialPaid, setInitialPaid] = useState("0");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<
    {
      productId: string;
      quantity: string;
      unitPrice: string;
      discountPercent: string;
      fifoOverride: boolean;
      overrideBatchId: string;
      overrideReason: string;
    }[]
  >([
    {
      productId: "",
      quantity: "1",
      unitPrice: "0",
      discountPercent: "0",
      fifoOverride: false,
      overrideBatchId: "",
      overrideReason: "",
    },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const statusParam =
        mode === "pending"
          ? "pending_approval"
          : ["confirmed", "dispatched", "completed", "cancelled"].includes(mode)
          ? mode
          : "all";

      const [oRes, invRes, cRes, pRes] = await Promise.all([
        fetch(`/api/app/sales/orders?status=${statusParam}&includeBatches=true`),
        fetch("/api/app/sales/invoices"),
        fetch("/api/app/customers"),
        fetch("/api/app/products"),
      ]);
      if (oRes.ok) {
        const oj = await oRes.json();
        setOrders(oj.orders || []);
        setBatches(oj.availableBatches || []);
        setMaxDiscount(oj.maxDiscountPercent ?? 100);
        setAllowFifoOverride(oj.businessPolicies?.allowFifoOverride ?? true);
      }
      if (invRes.ok) {
        const ij = await invRes.json();
        setInvoices(ij.invoices || []);
        setBusinessMeta(ij.business || {});
      }
      if (cRes.ok) {
        const cj = await cRes.json();
        setCustomers(cj.customers || []);
      }
      if (pRes.ok) {
        const pj = await pRes.json();
        setProducts(pj.products || []);
      }
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function submitOrder(action: "draft" | "submit_verification" | "confirm_now") {
    if (!customerId) {
      addToast({ type: "error", title: "Select a customer/shop." });
      return;
    }
    const valid = lines.filter((l) => l.productId && Number(l.quantity) > 0);
    if (valid.length === 0) {
      addToast({ type: "error", title: "Add at least one item line." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/app/sales/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          source: "order",
          paymentTerms,
          initialPaidAmount: Number(initialPaid || 0),
          notes,
          action,
          items: valid.map((l) => ({
            productId: l.productId,
            quantity: Number(l.quantity),
            unitPrice: Number(l.unitPrice),
            discountPercent: Number(l.discountPercent || 0),
            fifoOverride: l.fifoOverride,
            overrideBatchId: l.fifoOverride ? l.overrideBatchId : undefined,
            overrideReason: l.fifoOverride ? l.overrideReason : undefined,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Order Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        setLines([
          {
            productId: "",
            quantity: "1",
            unitPrice: "0",
            discountPercent: "0",
            fifoOverride: false,
            overrideBatchId: "",
            overrideReason: "",
          },
        ]);
        setNotes("");
        setInitialPaid("0");
        await loadData();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function runOrderAction(
    orderId: string,
    action: "confirm" | "fulfill" | "complete" | "cancel" | "generate_verification"
  ) {
    const res = await fetch("/api/app/sales/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, action }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Action Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      if (json.publicLinkPath) {
        const fullUrl = `${window.location.origin}${json.publicLinkPath}`;
        navigator.clipboard?.writeText(fullUrl).catch(() => undefined);
      }
      await loadData();
    }
  }

  function copyVerificationUrl(path: string) {
    const fullUrl = `${window.location.origin}${path}`;
    navigator.clipboard?.writeText(fullUrl);
    addToast({ type: "info", title: "Verification Link Copied", message: fullUrl });
  }

  const orderGrandTotal = lines.reduce((sum, l) => {
    const gross = Number(l.quantity || 0) * Number(l.unitPrice || 0);
    const disc = (gross * Number(l.discountPercent || 0)) / 100;
    return sum + Math.max(0, gross - disc);
  }, 0);

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Sales & Orders" },
          { label: mode === "invoices" ? "Sales Invoices" : mode === "create" ? "Create Order" : `${mode} Orders` },
        ]}
        title={
          mode === "invoices"
            ? "Sales Invoices & Gross Profit"
            : mode === "create"
            ? "Create Wholesale Sales Order"
            : "Wholesale Sales Orders"
        }
        subtitle="Manage customer orders, shop verification links, FIFO dispatch, and verified invoices."
      />
      <QuickLinkBar
        links={LINKS}
        activeHref={mode === "orders" ? "/app/sales/orders" : `/app/sales/${mode}`}
      />

      {/* Order Detail Modal */}
      {selectedOrder ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.orderNumber} details`}
          onKeyDown={(e) => {
            if (e.key === "Escape") setSelectedOrder(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs shadow-md">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F294A]">
                  Order {selectedOrder.orderNumber} — {selectedOrder.customerName}
                </h3>
                <p className="text-slate-500">
                  Date: {formatDateTime(selectedOrder.orderDate)} · Salesman:{" "}
                  {selectedOrder.salesmanName || "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                title="Close modal (Esc)"
                aria-label="Close order details modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <FiX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-x-auto">
            <table className="w-full text-left border border-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-2">Product</th>
                  <th className="p-2 text-right">Qty</th>
                  <th className="p-2 text-right">Price</th>
                  <th className="p-2 text-right">Discount</th>
                  <th className="p-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedOrder.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2 font-semibold">{it.productName}</td>
                    <td className="p-2 text-right font-mono">{it.quantity}</td>
                    <td className="p-2 text-right font-mono">
                      {formatMoney(it.unitPrice, currency)}
                    </td>
                    <td className="p-2 text-right font-mono">
                      {formatMoney(it.discountAmount, currency)}
                    </td>
                    <td className="p-2 text-right font-mono font-semibold">
                      {formatMoney(it.lineTotal, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            {selectedOrder.statusHistory?.length ? (
              <div className="space-y-1">
                <p className="font-bold text-slate-700">Status Audit Trail</p>
                {selectedOrder.statusHistory.map((h, i) => (
                  <p key={i} className="text-slate-600">
                    [{formatDateTime(h.changedAt)}] <strong>{h.status}</strong> by{" "}
                    {h.changedByName} {h.note ? `— ${h.note}` : ""}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Printable Invoice Modal */}
      {printInvoice ? (
        <PrintPreviewModal
          title={`Sales Invoice ${printInvoice.invoiceNumber}`}
          onClose={() => setPrintInvoice(null)}
        >
          <div className="space-y-4 text-xs">
            <div className="flex justify-between border-b border-slate-200 pb-4">
              <div className="flex items-start gap-3">
                {businessMeta.logoUrl ? (
                  <img
                    src={businessMeta.logoUrl}
                    alt={businessMeta.name || "Business Logo"}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-lg border border-slate-200 object-contain bg-white"
                  />
                ) : null}
                <div>
                  <h2 className="text-xl font-bold text-[#0F294A]">
                    {businessMeta.name || "INVENTOVEN Business"}
                  </h2>
                  <p className="text-slate-500">
                    {[businessMeta.address, businessMeta.phone].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-mono text-base font-bold text-[#0F294A]">
                  {printInvoice.invoiceNumber}
                </p>
                <p className="text-slate-600">
                  Date: {formatDateShort(printInvoice.invoiceDate)}
                </p>
                <p className="text-slate-600">Shop: {printInvoice.customerName}</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border border-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-2">Product</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Unit Price</th>
                    <th className="p-2 text-right">Discount</th>
                    <th className="p-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {printInvoice.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2 font-semibold">{it.productName}</td>
                      <td className="p-2 text-right font-mono">{it.quantity}</td>
                      <td className="p-2 text-right font-mono">
                        {formatMoney(it.unitPrice, currency)}
                      </td>
                      <td className="p-2 text-right font-mono">
                        {formatMoney(it.discountAmount, currency)}
                      </td>
                      <td className="p-2 text-right font-mono font-semibold">
                        {formatMoney(it.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row justify-between gap-4 border-t pt-3">
              <div className="space-y-1 max-w-sm">
                {printInvoice.verificationStatus === "verified" ? (
                  <div className="rounded border border-emerald-200 bg-emerald-50 p-2.5">
                    <p className="font-bold text-emerald-900">
                      Digitally Verified by {printInvoice.verifiedByName}
                    </p>
                    {printInvoice.verificationSignature ? (
                      <img
                        src={printInvoice.verificationSignature}
                        alt="Shop owner signature"
                        className="mt-1 h-14 border border-emerald-200 bg-white rounded"
                      />
                    ) : null}
                  </div>
                ) : null}
                {printInvoice.termsSnapshot ? (
                  <p className="text-[11px] text-slate-500">{printInvoice.termsSnapshot}</p>
                ) : null}
              </div>

              <div className="w-64 space-y-1">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-mono">{formatMoney(printInvoice.subtotal, currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Discount:</span>
                  <span className="font-mono">
                    -{formatMoney(printInvoice.discountTotal, currency)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm border-t pt-1">
                  <span>Grand Total:</span>
                  <span className="font-mono">
                    {formatMoney(printInvoice.grandTotal, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Paid:</span>
                  <span className="font-mono">{formatMoney(printInvoice.paidAmount, currency)}</span>
                </div>
                <div className="flex justify-between font-semibold text-red-700">
                  <span>Outstanding:</span>
                  <span className="font-mono">
                    {formatMoney(printInvoice.outstandingAmount, currency)}
                  </span>
                </div>
              </div>
            </div>
            {businessMeta.invoiceFooter ? (
              <p className="text-center text-[11px] text-slate-500 border-t pt-3">
                {businessMeta.invoiceFooter}
              </p>
            ) : null}
          </div>
        </PrintPreviewModal>
      ) : null}

      {/* CREATE ORDER */}
      {mode === "create" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Customer / Shop *
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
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
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Terms</label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value as "cash" | "credit")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="credit">Credit Account</option>
                <option value="cash">Cash Payment</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Initial Payment if Confirming ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={initialPaid}
                onChange={(e) => setInitialPaid(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-900">
                Order Items (Max Authorized Discount: {maxDiscount}%)
              </p>
              <button
                type="button"
                onClick={() =>
                  setLines([
                    ...lines,
                    {
                      productId: "",
                      quantity: "1",
                      unitPrice: "0",
                      discountPercent: "0",
                      fifoOverride: false,
                      overrideBatchId: "",
                      overrideReason: "",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-semibold"
              >
                <FiPlus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-2">
              {lines.map((line, i) => {
                const prodBatches = batches.filter((b) => b.productId === line.productId);
                const gross = Number(line.quantity || 0) * Number(line.unitPrice || 0);
                const net = Math.max(
                  0,
                  gross - (gross * Number(line.discountPercent || 0)) / 100
                );
                return (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-4">
                        <label className="block font-semibold text-slate-600 mb-1">Product</label>
                        <select
                          value={line.productId}
                          onChange={(e) => {
                            const prod = products.find((p) => p.id === e.target.value);
                            const next = [...lines];
                            next[i] = {
                              ...line,
                              productId: e.target.value,
                              unitPrice: prod ? String(prod.defaultSellingPrice) : "0",
                              overrideBatchId: "",
                            };
                            setLines(next);
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 bg-white"
                        >
                          <option value="">Select Product</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.availableQty} avail)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-600 mb-1">Qty</label>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={line.quantity}
                          onChange={(e) => {
                            const next = [...lines];
                            next[i].quantity = e.target.value;
                            setLines(next);
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-600 mb-1">Price</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) => {
                            const next = [...lines];
                            next[i].unitPrice = e.target.value;
                            setLines(next);
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-600 mb-1">Disc %</label>
                        <input
                          type="number"
                          min="0"
                          max={maxDiscount}
                          step="0.1"
                          value={line.discountPercent}
                          onChange={(e) => {
                            const next = [...lines];
                            next[i].discountPercent = e.target.value;
                            setLines(next);
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Line Total</span>
                          <span className="font-mono font-bold text-[#0F294A]">
                            {formatMoney(net, currency)}
                          </span>
                        </div>
                        {lines.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => setLines(lines.filter((_, idx) => idx !== i))}
                            className="text-red-600 p-1"
                          >
                            <FiTrash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {allowFifoOverride && prodBatches.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={line.fifoOverride}
                            onChange={(e) => {
                              const next = [...lines];
                              next[i].fifoOverride = e.target.checked;
                              setLines(next);
                            }}
                          />
                          Override FIFO Batch
                        </label>
                        {line.fifoOverride ? (
                          <>
                            <select
                              value={line.overrideBatchId}
                              onChange={(e) => {
                                const next = [...lines];
                                next[i].overrideBatchId = e.target.value;
                                setLines(next);
                              }}
                              className="rounded border border-slate-300 px-2 py-1 bg-white text-[11px]"
                            >
                              <option value="">Select Specific Batch</option>
                              {prodBatches.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.batchNumber} (Rem: {b.remainingQuantity}, Cost:{" "}
                                  {b.landedUnitCost})
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              placeholder="Audit reason for override..."
                              value={line.overrideReason}
                              onChange={(e) => {
                                const next = [...lines];
                                next[i].overrideReason = e.target.value;
                                setLines(next);
                              }}
                              className="rounded border border-slate-300 px-2 py-1 bg-white text-[11px] min-w-[200px]"
                            />
                          </>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t pt-4">
            <div className="flex-1">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Order notes or delivery instructions..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <span className="text-slate-500 block">Grand Total</span>
                <span className="font-mono text-lg font-bold text-[#0F294A]">
                  {formatMoney(orderGrandTotal, currency)}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitOrder("draft")}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitOrder("submit_verification")}
                  className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 font-semibold text-white"
                >
                  Submit for Verification
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitOrder("confirm_now")}
                  className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white"
                >
                  Confirm &amp; Invoice Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INVOICES LIST */}
      {mode === "invoices" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice #</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">COGS / Profit</th>
                  <th className="px-4 py-3 font-semibold text-right">Outstanding</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-semibold">{inv.customerName}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateShort(inv.invoiceDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatMoney(inv.grandTotal, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      <span className="text-slate-500">{formatMoney(inv.totalCogs, currency)}</span>
                      <span className="block font-bold text-emerald-700">
                        +{formatMoney(inv.grossProfit, currency)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-red-700">
                      {formatMoney(inv.outstandingAmount, currency)}
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <StatusBadge status={inv.paymentStatus} />
                      {inv.verificationStatus === "verified" ? (
                        <div className="mt-1">
                          <StatusBadge status="verified" />
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPrintInvoice(inv)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 font-semibold text-[#1D4ED8] hover:bg-blue-50"
                      >
                        <FiEye className="h-3 w-3" />
                        View / Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS TABLE */}
      {mode !== "create" && mode !== "invoices" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order #</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Salesman / Source</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Loading orders...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No orders in this status queue.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0F294A]">{o.orderNumber}</p>
                        {o.invoiceNumber ? (
                          <p className="font-mono text-[10px] text-emerald-700">
                            Inv: {o.invoiceNumber}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{o.customerName}</p>
                        <p className="text-[11px] text-slate-500">{formatDateShort(o.orderDate)}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{o.salesmanName || "—"}</p>
                        <p className="text-[10px] uppercase">{o.source}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatMoney(o.grandTotal, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(o)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          <FiEye className="h-3 w-3" />
                          Items
                        </button>
                        {o.verificationLink ? (
                          <button
                            type="button"
                            onClick={() => copyVerificationUrl(o.verificationLink!)}
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800"
                          >
                            <FiCopy className="h-3 w-3" />
                            Copy Link
                          </button>
                        ) : null}
                        {(o.status === "draft" || o.status === "pending_approval") && (
                          <button
                            type="button"
                            onClick={() => void runOrderAction(o.id, "generate_verification")}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold"
                          >
                            <FiLink className="h-3 w-3" />
                            Verify Link
                          </button>
                        )}
                        {o.status === "draft" && (
                          <button
                            type="button"
                            onClick={() => void runOrderAction(o.id, "confirm")}
                            className="inline-flex items-center gap-1 rounded bg-[#1D4ED8] px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            <FiCheck className="h-3 w-3" />
                            Confirm
                          </button>
                        )}
                        {(o.status === "confirmed" || o.status === "draft") && (
                          <button
                            type="button"
                            onClick={() => void runOrderAction(o.id, "fulfill")}
                            className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            <FiTruck className="h-3 w-3" />
                            Dispatch &amp; Invoice
                          </button>
                        )}
                        {o.status === "dispatched" && (
                          <button
                            type="button"
                            onClick={() => void runOrderAction(o.id, "complete")}
                            className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Mark Completed
                          </button>
                        )}
                        {!o.invoiceId &&
                          o.status !== "cancelled" &&
                          o.status !== "completed" && (
                            <button
                              type="button"
                              onClick={() => void runOrderAction(o.id, "cancel")}
                              className="rounded border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700"
                            >
                              Cancel
                            </button>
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
