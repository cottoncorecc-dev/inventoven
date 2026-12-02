"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FiEye, FiPlus, FiSearch, FiX } from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  QuickLinkBar,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort, formatDateTime } from "@/lib/utils/format";

interface OverviewItem {
  productId: string;
  name: string;
  sku: string;
  minStockLevel: number;
  availableQty: number;
  reservedQty: number;
  damagedQty: number;
  inspectionQty: number;
  stockValue: number;
  batchCount: number;
  stockStatus: string;
}

interface BatchItem {
  id: string;
  batchNumber: string;
  productId: string;
  productName: string;
  sku: string;
  supplierName: string;
  purchaseInvoiceNumber: string;
  sourceType: string;
  receivedAt: string;
  quantityReceived: number;
  remainingQuantity: number;
  damagedQuantity: number;
  inspectionQuantity: number;
  unitPurchaseCost: number;
  allocatedAdditionalCost: number;
  landedUnitCost: number;
  totalBatchCost: number;
  status: string;
}

interface AdjustmentItem {
  id: string;
  adjustmentNumber: string;
  productName: string;
  batchNumber: string;
  adjustmentType: string;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string;
  performedByName: string;
  createdAt: string;
}

interface DamagedItem {
  id: string;
  recordNumber: string;
  productId: string;
  productName: string;
  batchNumber: string;
  quantity: number;
  sourceType: string;
  condition: string;
  status: string;
  reason: string;
  recordedByName: string;
  releasedTo?: string;
  createdAt: string;
}

interface BatchDetailData {
  batch: BatchItem & {
    soldQty: number;
    revenue: number;
    cogs: number;
    profit: number;
  };
  movements: {
    _id: string;
    movementType: string;
    direction: string;
    quantity: number;
    referenceNumber?: string;
    reason?: string;
    performedByName: string;
    createdAt: string;
  }[];
  allocations: {
    _id: string;
    invoiceNumber: string;
    quantityAllocated: number;
    quantityReturned: number;
    unitSellingPrice: number;
    unitLandedCost: number;
    allocatedAt: string;
  }[];
}

const LINKS = [
  { label: "Products", href: "/app/inventory/products" },
  { label: "Stock Overview", href: "/app/inventory/stock-overview" },
  { label: "Batch Inventory", href: "/app/inventory/batches" },
  { label: "Stock Adjustments", href: "/app/inventory/adjustments" },
  { label: "Damaged Stock", href: "/app/inventory/damaged" },
  { label: "Low Stock Alerts", href: "/app/inventory/low-stock" },
];

export default function InventoryWorkspace({
  mode,
  currency = "PKR",
}: {
  mode: "stock-overview" | "batches" | "adjustments" | "damaged" | "low-stock" | "purchase-batches";
  currency?: string;
}) {
  const { addToast } = useToast();
  const [overview, setOverview] = useState<OverviewItem[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [adjustments, setAdjustments] = useState<AdjustmentItem[]>([]);
  const [damaged, setDamaged] = useState<DamagedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const [batchDetail, setBatchDetail] = useState<BatchDetailData | null>(null);

  // Adjustment Form
  const [adjForm, setAdjForm] = useState({
    productId: "",
    batchId: "",
    adjustmentType: "decrease" as "increase" | "decrease",
    quantity: "1",
    unitCost: "",
    reason: "",
  });

  // Damaged Form
  const [dmgForm, setDmgForm] = useState({
    productId: "",
    batchId: "",
    quantity: "1",
    condition: "damaged" as "damaged" | "expired" | "inspection",
    reason: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/app/inventory");
      if (res.ok) {
        const j = await res.json();
        setOverview(j.overview || []);
        setBatches(j.batches || []);
        setAdjustments(j.adjustments || []);
        setDamaged(j.damaged || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function openBatchDetail(batchId: string) {
    const res = await fetch(`/api/app/inventory?view=batch_detail&batchId=${batchId}`);
    if (res.ok) {
      setBatchDetail(await res.json());
    }
  }

  async function submitAdjustment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/inventory/adjustments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: adjForm.productId,
        batchId: adjForm.batchId || undefined,
        adjustmentType: adjForm.adjustmentType,
        quantity: Number(adjForm.quantity),
        unitCost: adjForm.unitCost ? Number(adjForm.unitCost) : undefined,
        reason: adjForm.reason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Adjustment Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setAdjForm({
        productId: "",
        batchId: "",
        adjustmentType: "decrease",
        quantity: "1",
        unitCost: "",
        reason: "",
      });
      await loadData();
    }
  }

  async function submitDamaged(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/inventory/damaged", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: dmgForm.productId,
        batchId: dmgForm.batchId || undefined,
        quantity: Number(dmgForm.quantity),
        condition: dmgForm.condition,
        reason: dmgForm.reason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setDmgForm({
        productId: "",
        batchId: "",
        quantity: "1",
        condition: "damaged",
        reason: "",
      });
      await loadData();
    }
  }

  async function handleDamagedAction(
    recordId: string,
    action: "approve" | "reject" | "release_saleable" | "release_damaged"
  ) {
    const res = await fetch("/api/app/inventory/damaged", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recordId, action }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Action Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
  }

  const titleMap: Record<typeof mode, string> = {
    "stock-overview": "Stock Overview",
    batches: "Batch Inventory (FIFO)",
    "purchase-batches": "Purchase Batches",
    adjustments: "Stock Adjustments",
    damaged: "Damaged, Expired & Inspection Stock",
    "low-stock": "Low Stock & Out-of-Stock Alerts",
  };

  const lq = q.trim().toLowerCase();

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: mode === "purchase-batches" ? "Purchases" : "Products & Inventory" },
          { label: titleMap[mode] },
        ]}
        title={titleMap[mode]}
        subtitle="Real-time batch quantities, landed costs, FIFO ordering, and audited inventory movements."
      />
      <QuickLinkBar
        links={LINKS}
        activeHref={
          mode === "purchase-batches"
            ? "/app/inventory/batches"
            : `/app/inventory/${mode}`
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            aria-label="Filter inventory"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by product, SKU, or batch number..."
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
        {q ? (
          <button
            type="button"
            onClick={() => setQ("")}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Reset
          </button>
        ) : null}
      </div>

      {/* Batch Detail Modal */}
      {batchDetail ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Batch ${batchDetail.batch.batchNumber} details`}
          onKeyDown={(e) => {
            if (e.key === "Escape") setBatchDetail(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setBatchDetail(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-5 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F294A]">
                  Batch {batchDetail.batch.batchNumber} — {batchDetail.batch.productName}
                </h3>
                <p className="text-xs text-slate-500">
                  Supplier: {batchDetail.batch.supplierName} · Bill:{" "}
                  {batchDetail.batch.purchaseInvoiceNumber} · Received{" "}
                  {formatDateShort(batchDetail.batch.receivedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchDetail(null)}
                title="Close modal (Esc)"
                aria-label="Close batch detail modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <FiX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-slate-500">Landed Cost / Unit</p>
                <p className="mt-1 font-mono font-bold text-[#0F294A]">
                  {formatMoney(batchDetail.batch.landedUnitCost, currency)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-slate-500">Remaining / Initial</p>
                <p className="mt-1 font-mono font-bold text-[#0F294A]">
                  {batchDetail.batch.remainingQuantity} / {batchDetail.batch.quantityReceived}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-slate-500">Net Sold Qty</p>
                <p className="mt-1 font-mono font-bold text-[#0F294A]">
                  {batchDetail.batch.soldQty}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-emerald-50 p-3">
                <p className="text-emerald-700">Batch Gross Profit</p>
                <p className="mt-1 font-mono font-bold text-emerald-900">
                  {formatMoney(batchDetail.batch.profit, currency)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-display text-sm font-bold text-slate-900">
                Sales Allocations from This Batch
              </h4>
              {batchDetail.allocations.length === 0 ? (
                <p className="text-xs text-slate-500">No sales allocated from this batch yet.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Invoice</th>
                        <th className="px-3 py-2 text-right">Qty Sold</th>
                        <th className="px-3 py-2 text-right">Returned</th>
                        <th className="px-3 py-2 text-right">Sell Price</th>
                        <th className="px-3 py-2 text-right">Landed Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {batchDetail.allocations.map((a) => (
                        <tr key={a._id}>
                          <td className="px-3 py-2 font-mono font-semibold">{a.invoiceNumber}</td>
                          <td className="px-3 py-2 text-right font-mono">{a.quantityAllocated}</td>
                          <td className="px-3 py-2 text-right font-mono">{a.quantityReturned}</td>
                          <td className="px-3 py-2 text-right font-mono">
                            {formatMoney(a.unitSellingPrice, currency)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">
                            {formatMoney(a.unitLandedCost, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="font-display text-sm font-bold text-slate-900">
                Stock Movement Audit Log
              </h4>
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2">Reason</th>
                      <th className="px-3 py-2">By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {batchDetail.movements.map((m) => (
                      <tr key={m._id}>
                        <td className="px-3 py-2 text-slate-500">
                          {formatDateTime(m.createdAt)}
                        </td>
                        <td className="px-3 py-2 font-semibold">{m.movementType}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {m.direction === "in" ? "+" : m.direction === "out" ? "-" : ""}
                          {m.quantity}
                        </td>
                        <td className="px-3 py-2">{m.reason}</td>
                        <td className="px-3 py-2">{m.performedByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mode 1: Stock Overview or Low Stock */}
      {(mode === "stock-overview" || mode === "low-stock") && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">SKU</th>
                  <th className="px-4 py-3 font-semibold text-right">Available</th>
                  <th className="px-4 py-3 font-semibold text-right">Min Level</th>
                  <th className="px-4 py-3 font-semibold text-right">Damaged</th>
                  <th className="px-4 py-3 font-semibold text-right">Inspection</th>
                  <th className="px-4 py-3 font-semibold text-right">Stock Value</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                      Loading inventory...
                    </td>
                  </tr>
                ) : (
                  overview
                    .filter((o) =>
                      mode === "low-stock" ? o.availableQty <= o.minStockLevel : true
                    )
                    .filter((o) =>
                      lq
                        ? o.name.toLowerCase().includes(lq) ||
                          o.sku.toLowerCase().includes(lq)
                        : true
                    )
                    .map((o) => (
                      <tr key={o.productId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-slate-900">{o.name}</td>
                        <td className="px-4 py-3 font-mono text-slate-600">{o.sku}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold">
                          {o.availableQty}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-500">
                          {o.minStockLevel}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-700">
                          {o.damagedQty}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-amber-700">
                          {o.inspectionQty}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">
                          {formatMoney(o.stockValue, currency)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={o.stockStatus} />
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode 2: Batches */}
      {(mode === "batches" || mode === "purchase-batches") && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Batch # (FIFO)</th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Supplier / Source</th>
                  <th className="px-4 py-3 font-semibold">Received</th>
                  <th className="px-4 py-3 font-semibold text-right">Remaining / Init</th>
                  <th className="px-4 py-3 font-semibold text-right">Landed Cost</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches
                  .filter((b) =>
                    mode === "purchase-batches" ? b.sourceType === "purchase" : true
                  )
                  .filter((b) =>
                    lq
                      ? b.batchNumber.toLowerCase().includes(lq) ||
                        b.productName.toLowerCase().includes(lq) ||
                        b.sku.toLowerCase().includes(lq)
                      : true
                  )
                  .map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">
                        {b.batchNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{b.productName}</p>
                        <p className="text-[11px] text-slate-500">{b.sku}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p>{b.supplierName}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {b.purchaseInvoiceNumber}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateShort(b.receivedAt)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        {b.remainingQuantity} / {b.quantityReceived}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatMoney(b.landedUnitCost, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void openBatchDetail(b.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-blue-50"
                        >
                          <FiEye className="h-3 w-3" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode 3: Adjustments */}
      {mode === "adjustments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={submitAdjustment}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-display text-sm font-bold text-[#0F294A]">
              Record Audited Stock Adjustment
            </h2>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Product *</label>
              <select
                required
                value={adjForm.productId}
                onChange={(e) =>
                  setAdjForm({ ...adjForm, productId: e.target.value, batchId: "" })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Product</option>
                {overview.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.name} ({p.availableQty} avail)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Target Batch (FIFO default if blank)
              </label>
              <select
                value={adjForm.batchId}
                onChange={(e) => setAdjForm({ ...adjForm, batchId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Auto / New Batch</option>
                {batches
                  .filter(
                    (b) =>
                      b.productId === adjForm.productId &&
                      (adjForm.adjustmentType === "increase" || b.remainingQuantity > 0)
                  )
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} (Rem: {b.remainingQuantity})
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Type *</label>
                <select
                  value={adjForm.adjustmentType}
                  onChange={(e) =>
                    setAdjForm({
                      ...adjForm,
                      adjustmentType: e.target.value as "increase" | "decrease",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="decrease">Decrease (-)</option>
                  <option value="increase">Increase (+)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quantity *</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={adjForm.quantity}
                  onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Mandatory Audit Reason *
              </label>
              <textarea
                required
                minLength={3}
                rows={2}
                value={adjForm.reason}
                onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                placeholder="Physical cycle count variance, shrinkage, etc."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
            >
              <FiPlus className="h-3.5 w-3.5" />
              Post Adjustment
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref #</th>
                  <th className="px-4 py-3 font-semibold">Product / Batch</th>
                  <th className="px-4 py-3 font-semibold text-right">Change</th>
                  <th className="px-4 py-3 font-semibold">Reason</th>
                  <th className="px-4 py-3 font-semibold">By / Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {adjustments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-mono font-semibold">{a.adjustmentNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{a.productName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{a.batchNumber}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      <span
                        className={
                          a.adjustmentType === "increase" ? "text-emerald-700" : "text-red-700"
                        }
                      >
                        {a.adjustmentType === "increase" ? "+" : "-"}
                        {a.quantityChange}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {a.quantityBefore} &rarr; {a.quantityAfter}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{a.reason}</td>
                    <td className="px-4 py-3 text-slate-500">
                      <p>{a.performedByName}</p>
                      <p className="text-[10px]">{formatDateShort(a.createdAt)}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode 4: Damaged / Expired / Inspection Stock */}
      {mode === "damaged" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={submitDamaged}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-display text-sm font-bold text-[#0F294A]">
              Quarantine / Record Damaged Stock
            </h2>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Product *</label>
              <select
                required
                value={dmgForm.productId}
                onChange={(e) =>
                  setDmgForm({ ...dmgForm, productId: e.target.value, batchId: "" })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Product</option>
                {overview.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.name} ({p.availableQty} avail)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Batch (optional)</label>
              <select
                value={dmgForm.batchId}
                onChange={(e) => setDmgForm({ ...dmgForm, batchId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Oldest Active FIFO Batch</option>
                {batches
                  .filter((b) => b.productId === dmgForm.productId && b.remainingQuantity > 0)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} (Avail: {b.remainingQuantity})
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Condition *</label>
                <select
                  value={dmgForm.condition}
                  onChange={(e) =>
                    setDmgForm({
                      ...dmgForm,
                      condition: e.target.value as "damaged" | "expired" | "inspection",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="damaged">Damaged</option>
                  <option value="expired">Expired</option>
                  <option value="inspection">Inspection Hold</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quantity *</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={dmgForm.quantity}
                  onChange={(e) => setDmgForm({ ...dmgForm, quantity: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason *</label>
              <textarea
                required
                rows={2}
                value={dmgForm.reason}
                onChange={(e) => setDmgForm({ ...dmgForm, reason: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white hover:bg-[#1E3A5F]"
            >
              Submit Record
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref #</th>
                  <th className="px-4 py-3 font-semibold">Product / Batch</th>
                  <th className="px-4 py-3 font-semibold text-right">Qty</th>
                  <th className="px-4 py-3 font-semibold">Condition / Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {damaged.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-mono font-semibold">{d.recordNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{d.productName}</p>
                      <p className="text-[11px] text-slate-500">
                        {d.batchNumber} · {d.reason}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{d.quantity}</td>
                    <td className="px-4 py-3 space-y-1">
                      <StatusBadge status={d.condition} />
                      <div className="mt-1">
                        <StatusBadge status={d.status} />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {d.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleDamagedAction(d.id, "approve")}
                            className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDamagedAction(d.id, "reject")}
                            className="rounded border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700"
                          >
                            Reject
                          </button>
                        </>
                      ) : d.condition === "inspection" && !d.releasedTo ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void handleDamagedAction(d.id, "release_saleable")
                            }
                            className="rounded bg-[#1D4ED8] px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Release Saleable
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleDamagedAction(d.id, "release_damaged")
                            }
                            className="rounded border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700"
                          >
                            Confirm Damaged
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {d.releasedTo ? `Released: ${d.releasedTo}` : "Finalized"}
                        </span>
                      )}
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
