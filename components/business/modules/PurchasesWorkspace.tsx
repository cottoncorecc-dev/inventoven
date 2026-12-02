"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiCheck, FiEye, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  PrintPreviewModal,
  QuickLinkBar,
  SkeletonTableRows,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort } from "@/lib/utils/format";

interface SupplierRow {
  id: string;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address?: string;
  openingBalance: number;
  currentPayable: number;
  status: string;
}

interface ProductOption {
  id: string;
  name: string;
  sku: string;
  defaultPurchaseCost: number;
}

interface PurchaseRow {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseDate: string;
  status: string;
  shippingCost: number;
  otherCosts: number;
  totalAmount: number;
  paidAmount: number;
  remainingPayable: number;
  paymentStatus: string;
  items: {
    productName: string;
    sku: string;
    quantity: number;
    unitCost: number;
    landedUnitCost: number;
    lineTotal: number;
    batchNumber?: string;
  }[];
}

interface PoRow {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  status: string;
  totalAmount: number;
  items: {
    productId: string;
    productName: string;
    sku: string;
    orderedQty: number;
    receivedQty: number;
    unitCost: number;
  }[];
}

interface SupplierPaymentRow {
  id: string;
  receiptNumber: string;
  supplierName: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  allocations: { invoiceNumber: string; amountAllocated: number }[];
  notes?: string;
}

interface LedgerRow {
  id: string;
  entryType: string;
  debit: number;
  credit: number;
  runningBalance: number;
  referenceNumber?: string;
  description: string;
  entryDate: string;
}

const LINKS = [
  { label: "Suppliers", href: "/app/purchases/suppliers" },
  { label: "New Purchase", href: "/app/purchases/new" },
  { label: "Purchase Orders", href: "/app/purchases/orders" },
  { label: "Purchase History", href: "/app/purchases/history" },
  { label: "Purchase Batches", href: "/app/purchases/batches" },
  { label: "Supplier Payments", href: "/app/purchases/payments" },
  { label: "Supplier Ledger", href: "/app/purchases/ledger" },
];

export default function PurchasesWorkspace({
  mode,
  currency = "PKR",
}: {
  mode: "suppliers" | "new" | "orders" | "history" | "payments" | "ledger";
  currency?: string;
}) {
  const { addToast } = useToast();
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [pos, setPos] = useState<PoRow[]>([]);
  const [payments, setPayments] = useState<SupplierPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [ledgerEntries, setLedgerEntries] = useState<LedgerRow[]>([]);
  const [openBills, setOpenBills] = useState<
    { id: string; invoiceNumber: string; remainingPayable: number }[]
  >([]);

  // Print / Bill preview
  const [viewPurchase, setViewPurchase] = useState<PurchaseRow | null>(null);

  // Receive PO Modal
  const [receivingPo, setReceivingPo] = useState<PoRow | null>(null);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>({});
  const [receiveShipping, setReceiveShipping] = useState("0");

  // Supplier Form
  const [supForm, setSupForm] = useState({
    name: "",
    contactPerson: "",
    phone: "",
    email: "",
    address: "",
    openingBalance: "0",
  });

  // New Purchase / PO Form
  const [purSupplierId, setPurSupplierId] = useState("");
  const [purInvoice, setPurInvoice] = useState("");
  const [purShipping, setPurShipping] = useState("0");
  const [purOther, setPurOther] = useState("0");
  const [purPaid, setPurPaid] = useState("0");
  const [purMethod, setPurMethod] = useState<"cash" | "bank_transfer" | "credit">("credit");
  const [purLines, setPurLines] = useState<
    { productId: string; quantity: string; unitCost: string; discount: string; tax: string }[]
  >([{ productId: "", quantity: "1", unitCost: "0", discount: "0", tax: "0" }]);
  const [submitting, setSubmitting] = useState(false);

  // Payment Form
  const [payForm, setPayForm] = useState({
    supplierId: "",
    amount: "",
    paymentMethod: "cash" as "cash" | "bank_transfer" | "card" | "other",
    referenceNumber: "",
    notes: "",
    purchaseId: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, pRes, purRes, poRes, payRes] = await Promise.all([
        fetch("/api/app/suppliers"),
        fetch("/api/app/products"),
        fetch("/api/app/purchases"),
        fetch("/api/app/purchase-orders"),
        fetch("/api/app/suppliers/payments"),
      ]);
      if (sRes.ok) {
        const sj = await sRes.json();
        setSuppliers(sj.suppliers || []);
      }
      if (pRes.ok) {
        const pj = await pRes.json();
        setProducts(pj.products || []);
      }
      if (purRes.ok) {
        const purj = await purRes.json();
        setPurchases(purj.purchases || []);
      }
      if (poRes.ok) {
        const poj = await poRes.json();
        setPos(poj.purchaseOrders || []);
      }
      if (payRes.ok) {
        const payj = await payRes.json();
        setPayments(payj.payments || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (mode === "ledger" && selectedSupplierId) {
      fetch(`/api/app/suppliers?supplierId=${selectedSupplierId}`)
        .then((r) => r.json())
        .then((j) => setLedgerEntries(j.ledger || []))
        .catch(() => setLedgerEntries([]));
    }
  }, [mode, selectedSupplierId]);

  useEffect(() => {
    if (mode === "payments" && payForm.supplierId) {
      fetch(`/api/app/suppliers/payments?supplierId=${payForm.supplierId}`)
        .then((r) => r.json())
        .then((j) => setOpenBills(j.openBills || []))
        .catch(() => setOpenBills([]));
    }
  }, [mode, payForm.supplierId]);

  async function handleCreateSupplier(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...supForm,
        openingBalance: Number(supForm.openingBalance || 0),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Supplier Error", message: json.error });
    } else {
      addToast({ type: "success", title: "Supplier Added" });
      setSupForm({
        name: "",
        contactPerson: "",
        phone: "",
        email: "",
        address: "",
        openingBalance: "0",
      });
      await loadData();
    }
  }

  async function submitPurchase(status: "draft" | "confirmed", asPo = false) {
    if (!purSupplierId) {
      addToast({ type: "error", title: "Select Supplier" });
      return;
    }
    const validLines = purLines.filter((l) => l.productId && Number(l.quantity) > 0);
    if (validLines.length === 0) {
      addToast({ type: "error", title: "Add at least one valid product line." });
      return;
    }
    setSubmitting(true);
    try {
      const url = asPo ? "/api/app/purchase-orders" : "/api/app/purchases";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          asPo
            ? {
                supplierId: purSupplierId,
                shippingCost: Number(purShipping || 0),
                otherCosts: Number(purOther || 0),
                status,
                items: validLines.map((l) => ({
                  productId: l.productId,
                  orderedQty: Number(l.quantity),
                  unitCost: Number(l.unitCost),
                  discount: Number(l.discount || 0),
                  tax: Number(l.tax || 0),
                })),
              }
            : {
                supplierId: purSupplierId,
                invoiceNumber: purInvoice || undefined,
                shippingCost: Number(purShipping || 0),
                otherCosts: Number(purOther || 0),
                paidAmount: Number(purPaid || 0),
                paymentMethod: purMethod,
                status,
                items: validLines.map((l) => ({
                  productId: l.productId,
                  quantity: Number(l.quantity),
                  unitCost: Number(l.unitCost),
                  discount: Number(l.discount || 0),
                  tax: Number(l.tax || 0),
                })),
              }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        setPurInvoice("");
        setPurShipping("0");
        setPurOther("0");
        setPurPaid("0");
        setPurLines([{ productId: "", quantity: "1", unitCost: "0", discount: "0", tax: "0" }]);
        await loadData();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmOrCancelPurchase(purchaseId: string, action: "confirm" | "cancel") {
    const res = await fetch("/api/app/purchases", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purchaseId, action }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Error", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
  }

  async function submitPoDelivery(e: React.FormEvent) {
    e.preventDefault();
    if (!receivingPo) return;
    const deliveries = Object.entries(receiveQtys)
      .map(([productId, qty]) => ({ productId, qtyReceivedNow: Number(qty || 0) }))
      .filter((d) => d.qtyReceivedNow > 0);
    const res = await fetch("/api/app/purchase-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purchaseOrderId: receivingPo.id,
        action: "receive",
        deliveries,
        shippingCost: Number(receiveShipping || 0),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Receiving Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setReceivingPo(null);
      await loadData();
    }
  }

  async function handleSupplierPayment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/suppliers/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId: payForm.supplierId,
        amount: Number(payForm.amount),
        paymentMethod: payForm.paymentMethod,
        referenceNumber: payForm.referenceNumber || undefined,
        notes: payForm.notes || undefined,
        allocations: payForm.purchaseId
          ? [{ purchaseId: payForm.purchaseId, amountAllocated: Number(payForm.amount) }]
          : undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Payment Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setPayForm({ ...payForm, amount: "", referenceNumber: "", notes: "", purchaseId: "" });
      await loadData();
    }
  }

  const lineSubtotal = purLines.reduce((acc, l) => {
    const q = Number(l.quantity || 0);
    const c = Number(l.unitCost || 0);
    const d = Number(l.discount || 0);
    const t = Number(l.tax || 0);
    return acc + Math.max(0, q * c - d + t);
  }, 0);
  const grandPurchaseTotal =
    lineSubtotal + Number(purShipping || 0) + Number(purOther || 0);

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Purchases" },
          {
            label:
              mode === "suppliers"
                ? "Suppliers"
                : mode === "new"
                ? "New Purchase"
                : mode === "orders"
                ? "Purchase Orders"
                : mode === "history"
                ? "Purchase History"
                : mode === "payments"
                ? "Supplier Payments"
                : "Supplier Ledger",
          },
        ]}
        title={
          mode === "suppliers"
            ? "Suppliers Directory"
            : mode === "new"
            ? "Record New Purchase / Goods Receipt"
            : mode === "orders"
            ? "Purchase Orders & Partial Receiving"
            : mode === "history"
            ? "Purchase History"
            : mode === "payments"
            ? "Supplier Payments"
            : "Supplier Ledger"
        }
        subtitle="Manage supplier payables, landed cost batch generation, PO receiving, and ledgers."
      />
      <QuickLinkBar links={LINKS} activeHref={`/app/purchases/${mode}`} />

      {/* Printable Purchase Modal */}
      {viewPurchase ? (
        <PrintPreviewModal
          title={`Purchase Bill ${viewPurchase.invoiceNumber}`}
          onClose={() => setViewPurchase(null)}
        >
          <div className="space-y-4 text-xs">
            <div className="flex justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0F294A]">
                  Bill #{viewPurchase.invoiceNumber}
                </h2>
                <p className="text-slate-600">Supplier: {viewPurchase.supplierName}</p>
              </div>
              <div className="text-right">
                <p>Date: {formatDateShort(viewPurchase.purchaseDate)}</p>
                <p>Status: {viewPurchase.status.toUpperCase()}</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border border-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-2">Product</th>
                    <th className="p-2">Batch #</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Unit Cost</th>
                    <th className="p-2 text-right">Landed Cost</th>
                    <th className="p-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewPurchase.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2 font-semibold">{it.productName}</td>
                      <td className="p-2 font-mono">{it.batchNumber || "Pending"}</td>
                      <td className="p-2 text-right font-mono">{it.quantity}</td>
                      <td className="p-2 text-right font-mono">
                        {formatMoney(it.unitCost, currency)}
                      </td>
                      <td className="p-2 text-right font-mono">
                        {formatMoney(it.landedUnitCost, currency)}
                      </td>
                      <td className="p-2 text-right font-mono font-semibold">
                        {formatMoney(it.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <div className="w-64 space-y-1">
                <div className="flex justify-between">
                  <span>Freight &amp; Other Costs:</span>
                  <span className="font-mono">
                    {formatMoney(viewPurchase.shippingCost + viewPurchase.otherCosts, currency)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm border-t pt-1">
                  <span>Total Bill:</span>
                  <span className="font-mono">
                    {formatMoney(viewPurchase.totalAmount, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Paid:</span>
                  <span className="font-mono">{formatMoney(viewPurchase.paidAmount, currency)}</span>
                </div>
                <div className="flex justify-between text-red-700 font-semibold">
                  <span>Remaining Payable:</span>
                  <span className="font-mono">
                    {formatMoney(viewPurchase.remainingPayable, currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </PrintPreviewModal>
      ) : null}

      {/* Receive PO Modal */}
      {receivingPo ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Receive Goods Against ${receivingPo.poNumber}`}
          onKeyDown={(e) => {
            if (e.key === "Escape") setReceivingPo(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setReceivingPo(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
        >
          <form
            onSubmit={submitPoDelivery}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs shadow-md"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-display text-base font-bold text-[#0F294A]">
                Receive Goods Against {receivingPo.poNumber}
              </h3>
              <button
                type="button"
                onClick={() => setReceivingPo(null)}
                title="Close modal (Esc)"
                aria-label="Close receive goods modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <FiX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-2">
              {receivingPo.items.map((it) => {
                const rem = Math.max(0, it.orderedQty - it.receivedQty);
                return (
                  <div
                    key={it.productId}
                    className="flex items-center justify-between gap-3 border rounded-lg p-2.5"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{it.productName}</p>
                      <p className="text-slate-500">
                        Ordered: {it.orderedQty} · Received: {it.receivedQty} · Pending: {rem}
                      </p>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={rem}
                      step="0.01"
                      value={receiveQtys[it.productId] ?? String(rem)}
                      onChange={(e) =>
                        setReceiveQtys({ ...receiveQtys, [it.productId]: e.target.value })
                      }
                      className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-right"
                    />
                  </div>
                );
              })}
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Freight / Shipping Cost ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={receiveShipping}
                onChange={(e) => setReceiveShipping(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceivingPo(null)}
                className="rounded-lg border px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white"
              >
                Confirm Delivery &amp; Generate Batches
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* SUPPLIERS */}
      {mode === "suppliers" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateSupplier}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-display text-sm font-bold text-[#0F294A]">Add Supplier</h2>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Supplier Name *</label>
              <input
                required
                value={supForm.name}
                onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contact Person</label>
              <input
                value={supForm.contactPerson}
                onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                required
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={supForm.email}
                onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Opening Payable ({currency})
              </label>
              <input
                type="number"
                step="0.01"
                value={supForm.openingBalance}
                onChange={(e) => setSupForm({ ...supForm, openingBalance: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
            >
              Save Supplier
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Supplier</th>
                    <th className="px-4 py-3 font-semibold">Contact</th>
                    <th className="px-4 py-3 font-semibold text-right">Payable</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{s.name}</p>
                        <p className="text-[11px] text-slate-500">{s.contactPerson || "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{s.phone}</p>
                        {s.email ? <p className="text-[11px]">{s.email}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-red-700">
                        {formatMoney(s.currentPayable, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* NEW PURCHASE */}
      {mode === "new" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Supplier *</label>
              <select
                value={purSupplierId}
                onChange={(e) => setPurSupplierId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.phone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Bill / Invoice # (auto if blank)
              </label>
              <input
                value={purInvoice}
                onChange={(e) => setPurInvoice(e.target.value)}
                placeholder="PUR-0001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={purMethod}
                onChange={(e) =>
                  setPurMethod(e.target.value as "cash" | "bank_transfer" | "credit")
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="credit">Supplier Credit</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#0F294A]">Line Items</h3>
              <button
                type="button"
                onClick={() =>
                  setPurLines([
                    ...purLines,
                    { productId: "", quantity: "1", unitCost: "0", discount: "0", tax: "0" },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold"
              >
                <FiPlus className="h-3.5 w-3.5" />
                Add Line
              </button>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b text-slate-600">
                  <tr>
                    <th className="p-2.5">Product</th>
                    <th className="p-2.5 w-24">Qty</th>
                    <th className="p-2.5 w-28">Unit Cost</th>
                    <th className="p-2.5 w-24">Discount</th>
                    <th className="p-2.5 w-24">Tax</th>
                    <th className="p-2.5 text-right">Line Total</th>
                    <th className="p-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purLines.map((line, i) => {
                    const total = Math.max(
                      0,
                      Number(line.quantity || 0) * Number(line.unitCost || 0) -
                        Number(line.discount || 0) +
                        Number(line.tax || 0)
                    );
                    return (
                      <tr key={i}>
                        <td className="p-2">
                          <select
                            value={line.productId}
                            onChange={(e) => {
                              const prod = products.find((p) => p.id === e.target.value);
                              const next = [...purLines];
                              next[i] = {
                                ...line,
                                productId: e.target.value,
                                unitCost: prod
                                  ? String(prod.defaultPurchaseCost)
                                  : line.unitCost,
                              };
                              setPurLines(next);
                            }}
                            className="w-full rounded border border-slate-300 px-2 py-1.5 bg-white"
                          >
                            <option value="">Select Product</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.sku})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={line.quantity}
                            onChange={(e) => {
                              const next = [...purLines];
                              next[i].quantity = e.target.value;
                              setPurLines(next);
                            }}
                            className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitCost}
                            onChange={(e) => {
                              const next = [...purLines];
                              next[i].unitCost = e.target.value;
                              setPurLines(next);
                            }}
                            className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.discount}
                            onChange={(e) => {
                              const next = [...purLines];
                              next[i].discount = e.target.value;
                              setPurLines(next);
                            }}
                            className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.tax}
                            onChange={(e) => {
                              const next = [...purLines];
                              next[i].tax = e.target.value;
                              setPurLines(next);
                            }}
                            className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
                          />
                        </td>
                        <td className="p-2 text-right font-mono font-semibold">
                          {formatMoney(total, currency)}
                        </td>
                        <td className="p-2 text-center">
                          {purLines.length > 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPurLines(purLines.filter((_, idx) => idx !== i))
                              }
                              className="text-red-600"
                            >
                              <FiTrash2 className="h-4 w-4" />
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 border-t pt-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Freight / Shipping ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={purShipping}
                onChange={(e) => setPurShipping(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Other Landed Costs ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={purOther}
                onChange={(e) => setPurOther(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Initial Payment ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={purPaid}
                onChange={(e) => setPurPaid(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex flex-col justify-center">
              <span className="text-slate-500">Total Bill (Landed)</span>
              <span className="font-mono text-lg font-bold text-[#0F294A]">
                {formatMoney(grandPurchaseTotal, currency)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitPurchase("confirmed", true)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Create Purchase Order (PO)
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitPurchase("draft", false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitPurchase("confirmed", false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-5 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
            >
              <FiCheck className="h-4 w-4" />
              Confirm Purchase &amp; Generate Batches
            </button>
          </div>
        </div>
      )}

      {/* PURCHASE ORDERS */}
      {mode === "orders" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">PO #</th>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pos.map((po) => (
                  <tr key={po.id}>
                    <td className="px-4 py-3 font-mono font-bold">{po.poNumber}</td>
                    <td className="px-4 py-3 font-semibold">{po.supplierName}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDateShort(po.orderDate)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatMoney(po.totalAmount, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={po.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {po.status === "confirmed" || po.status === "partial" ? (
                        <button
                          type="button"
                          onClick={() => {
                            const init: Record<string, string> = {};
                            for (const it of po.items) {
                              init[it.productId] = String(
                                Math.max(0, it.orderedQty - it.receivedQty)
                              );
                            }
                            setReceiveQtys(init);
                            setReceivingPo(po);
                          }}
                          className="rounded bg-[#0F294A] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Receive Goods
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PURCHASE HISTORY */}
      {mode === "history" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Bill #</th>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Remaining</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <SkeletonTableRows columns={7} rows={5} />
                ) : (
                  purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">
                        {p.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold">{p.supplierName}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDateShort(p.purchaseDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        {formatMoney(p.totalAmount, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-red-700">
                        {formatMoney(p.remainingPayable, currency)}
                      </td>
                      <td className="px-4 py-3 space-x-1">
                        <StatusBadge status={p.status} />
                        <StatusBadge status={p.paymentStatus} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => setViewPurchase(p)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#1D4ED8]"
                        >
                          <FiEye className="h-3 w-3" />
                          Bill
                        </button>
                        {p.status === "draft" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void confirmOrCancelPurchase(p.id, "confirm")}
                              className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => void confirmOrCancelPurchase(p.id, "cancel")}
                              className="rounded border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700"
                            >
                              Cancel
                            </button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUPPLIER PAYMENTS */}
      {mode === "payments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSupplierPayment}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-display text-sm font-bold text-[#0F294A]">
              Record Supplier Payment
            </h2>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Supplier *</label>
              <select
                required
                value={payForm.supplierId}
                onChange={(e) => setPayForm({ ...payForm, supplierId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Payable: {formatMoney(s.currentPayable, currency)})
                  </option>
                ))}
              </select>
            </div>
            {openBills.length > 0 ? (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Apply to Bill (FIFO auto if blank)
                </label>
                <select
                  value={payForm.purchaseId}
                  onChange={(e) => setPayForm({ ...payForm, purchaseId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">Auto-allocate Oldest Bills</option>
                  {openBills.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.invoiceNumber} (Due: {formatMoney(b.remainingPayable, currency)})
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
              className="w-full rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
            >
              Post Supplier Payment
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Receipt #</th>
                    <th className="px-4 py-3 font-semibold">Supplier</th>
                    <th className="px-4 py-3 font-semibold">Method / Date</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-bold">{p.receiptNumber}</td>
                      <td className="px-4 py-3 font-semibold">{p.supplierName}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {p.paymentMethod} · {formatDateShort(p.paymentDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                        {formatMoney(p.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUPPLIER LEDGER */}
      {mode === "ledger" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3 text-xs">
            <label className="font-semibold text-slate-700">Select Supplier:</label>
            <select
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white min-w-[260px]"
            >
              <option value="">Choose a supplier...</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Payable: {formatMoney(s.currentPayable, currency)})
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold text-right">Debit (Paid)</th>
                    <th className="px-4 py-3 font-semibold text-right">Credit (Billed)</th>
                    <th className="px-4 py-3 font-semibold text-right">Running Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                        Select a supplier to view chronological ledger entries.
                      </td>
                    </tr>
                  ) : (
                    ledgerEntries.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3 text-slate-500">
                          {formatDateShort(l.entryDate)}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold">
                          {l.referenceNumber || "—"}
                        </td>
                        <td className="px-4 py-3">{l.description}</td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-700">
                          {l.debit > 0 ? formatMoney(l.debit, currency) : "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-700">
                          {l.credit > 0 ? formatMoney(l.credit, currency) : "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                          {formatMoney(l.runningBalance, currency)}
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
    </div>
  );
}
