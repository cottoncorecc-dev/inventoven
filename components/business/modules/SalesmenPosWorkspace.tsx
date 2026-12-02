"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FiCheck,
  FiPlus,
  FiPrinter,
  FiSearch,
  FiShoppingCart,
  FiTrash2,
} from "react-icons/fi";
import {
  formatMoney,
  ModuleHeader,
  PrintPreviewModal,
  QuickLinkBar,
  StatusBadge,
} from "@/components/business/modules/ui-helpers";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateShort } from "@/lib/utils/format";

interface SalesmanMetric {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  maxDiscountPercent: number;
  salesTarget: number;
  totalOrders: number;
  pendingOrdersCount: number;
  totalSales: number;
  completedSales: number;
  collectedPayments: number;
  outstandingAmounts: number;
  handedOverApproved: number;
  cashInHandEstimate: number;
  targetAchievementPct: number;
}

interface HandoverRow {
  id: string;
  handoverNumber: string;
  salesmanName: string;
  amount: number;
  handoverDate: string;
  paymentMethod: string;
  referenceNumber?: string;
  status: string;
  notes?: string;
}

interface PosProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  categoryName: string;
  defaultSellingPrice: number;
  availableQty: number;
}

interface PosCustomer {
  id: string;
  shopName: string;
  phone: string;
  currentBalance: number;
}

const LINKS = [
  { label: "POS Terminal", href: "/app/salesmen/pos" },
  { label: "Salesmen Directory", href: "/app/salesmen" },
  { label: "Salesman Orders", href: "/app/salesmen/orders" },
  { label: "Performance", href: "/app/salesmen/performance" },
  { label: "Cash Handovers", href: "/app/salesmen/payments" },
];

export default function SalesmenPosWorkspace({
  mode,
  currency = "PKR",
  userRole = "owner",
}: {
  mode: "salesmen" | "pos" | "orders" | "performance" | "payments";
  currency?: string;
  userRole?: string;
}) {
  const { addToast } = useToast();
  const [salesmen, setSalesmen] = useState<SalesmanMetric[]>([]);
  const [handovers, setHandovers] = useState<HandoverRow[]>([]);
  const [orders, setOrders] = useState<
    {
      id: string;
      orderNumber: string;
      customerName: string;
      salesmanName?: string;
      orderDate: string;
      grandTotal: number;
      status: string;
      source: string;
    }[]
  >([]);

  // POS State
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [customers, setCustomers] = useState<PosCustomer[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [paymentTerms, setPaymentTerms] = useState<"cash" | "credit">("cash");
  const [paidNow, setPaidNow] = useState("");
  const [cart, setCart] = useState<
    {
      productId: string;
      name: string;
      sku: string;
      unitPrice: number;
      quantity: number;
      discountPercent: number;
      availableQty: number;
    }[]
  >([]);
  const [maxDiscount, setMaxDiscount] = useState(100);
  const [checkingOut, setCheckingOut] = useState(false);
  const [receiptData, setReceiptData] = useState<{
    invoiceNumber: string;
    customerName: string;
    items: { productName: string; quantity: number; lineTotal: number }[];
    grandTotal: number;
    paidAmount: number;
  } | null>(null);

  // Quick Add Customer inline in POS
  const [showQuickCust, setShowQuickCust] = useState(false);
  const [qcName, setQcName] = useState("");
  const [qcPhone, setQcPhone] = useState("");

  // Handover Form
  const [handoverAmount, setHandoverAmount] = useState("");
  const [handoverMethod, setHandoverMethod] = useState<"cash" | "bank_transfer">("cash");
  const [handoverRef, setHandoverRef] = useState("");
  const [handoverNotes, setHandoverNotes] = useState("");

  // Edit target/discount
  const [editTarget, setEditTarget] = useState<Record<string, { disc: string; target: string }>>({});

  const loadData = useCallback(async () => {
    const [sRes, hRes, oRes, pRes, cRes] = await Promise.all([
      fetch("/api/app/salesmen"),
      fetch("/api/app/salesmen/handovers"),
      fetch("/api/app/sales/orders"),
      fetch("/api/app/products"),
      fetch("/api/app/customers"),
    ]);
    if (sRes.ok) {
      const sj = await sRes.json();
      setSalesmen(sj.salesmen || []);
    }
    if (hRes.ok) {
      const hj = await hRes.json();
      setHandovers(hj.handovers || []);
    }
    if (oRes.ok) {
      const oj = await oRes.json();
      setOrders(oj.orders || []);
      setMaxDiscount(oj.maxDiscountPercent ?? 100);
    }
    if (pRes.ok) {
      const pj = await pRes.json();
      setProducts(pj.products || []);
    }
    if (cRes.ok) {
      const cj = await cRes.json();
      setCustomers(cj.customers || []);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function addToCart(p: PosProduct) {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === p.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          unitPrice: p.defaultSellingPrice,
          quantity: 1,
          discountPercent: 0,
          availableQty: p.availableQty,
        },
      ];
    });
  }

  const cartTotal = cart.reduce((sum, item) => {
    const gross = item.quantity * item.unitPrice;
    const net = gross - (gross * item.discountPercent) / 100;
    return sum + Math.max(0, net);
  }, 0);

  async function handleQuickCustomer(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopName: qcName, phone: qcPhone }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: "Customer Added" });
      setQcName("");
      setQcPhone("");
      setShowQuickCust(false);
      await loadData();
      if (json.customer?.id) setSelectedCustomerId(json.customer.id);
    }
  }

  async function checkoutPos(action: "confirm_now" | "submit_verification") {
    if (!selectedCustomerId) {
      addToast({ type: "error", title: "Select a customer/shop first." });
      return;
    }
    if (cart.length === 0) {
      addToast({ type: "error", title: "POS cart is empty." });
      return;
    }
    setCheckingOut(true);
    try {
      const paidAmount =
        action === "confirm_now"
          ? paidNow !== ""
            ? Number(paidNow)
            : paymentTerms === "cash"
            ? cartTotal
            : 0
          : 0;
      const res = await fetch("/api/app/sales/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selectedCustomerId,
          source: "pos",
          paymentTerms,
          initialPaidAmount: paidAmount,
          paymentMethod: "cash",
          action,
          items: cart.map((c) => ({
            productId: c.productId,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            discountPercent: c.discountPercent,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast({ type: "error", title: "POS Checkout Failed", message: json.error });
      } else {
        addToast({ type: "success", title: json.message });
        const custName =
          customers.find((c) => c.id === selectedCustomerId)?.shopName || "Customer";
        if (json.invoice) {
          setReceiptData({
            invoiceNumber: json.invoice.invoiceNumber,
            customerName: custName,
            items: json.invoice.items,
            grandTotal: json.invoice.grandTotal,
            paidAmount: json.invoice.paidAmount,
          });
        }
        setCart([]);
        setPaidNow("");
        await loadData();
      }
    } finally {
      setCheckingOut(false);
    }
  }

  async function submitHandover(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/app/salesmen/handovers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(handoverAmount),
        paymentMethod: handoverMethod,
        referenceNumber: handoverRef || undefined,
        notes: handoverNotes || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      setHandoverAmount("");
      setHandoverRef("");
      setHandoverNotes("");
      await loadData();
    }
  }

  async function reviewHandover(handoverId: string, decision: "approved" | "rejected") {
    const res = await fetch("/api/app/salesmen/handovers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handoverId, decision }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Review Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
  }

  async function saveSalesmanPolicy(membershipId: string) {
    const vals = editTarget[membershipId];
    if (!vals) return;
    const res = await fetch("/api/app/salesmen", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        membershipId,
        maxDiscountPercent: Number(vals.disc),
        salesTarget: Number(vals.target),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast({ type: "error", title: "Update Failed", message: json.error });
    } else {
      addToast({ type: "success", title: json.message });
      await loadData();
    }
  }

  const categories = [
    "All",
    ...Array.from(new Set(products.map((p) => p.categoryName).filter((c) => c !== "—"))),
  ];
  const visibleProducts = products.filter((p) => {
    if (catFilter !== "All" && p.categoryName !== catFilter) return false;
    if (searchTerm.trim()) {
      const lq = searchTerm.toLowerCase();
      return (
        p.name.toLowerCase().includes(lq) ||
        p.sku.toLowerCase().includes(lq) ||
        p.barcode.toLowerCase().includes(lq)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <ModuleHeader
        breadcrumbs={[
          { label: "Workspace", href: "/app/dashboard" },
          { label: "Salesmen & POS" },
          {
            label:
              mode === "pos"
                ? "POS Terminal"
                : mode === "salesmen"
                ? "Salesmen"
                : mode === "orders"
                ? "Salesman Orders"
                : mode === "performance"
                ? "Performance"
                : "Cash Handovers",
          },
        ]}
        title={
          mode === "pos"
            ? "Wholesale Point of Sale (POS)"
            : mode === "salesmen"
            ? "Salesmen & Discount Limits"
            : mode === "orders"
            ? "Salesman Orders"
            : mode === "performance"
            ? "Salesman Targets & Performance"
            : "Salesman Cash Handovers"
        }
        subtitle="Fast FIFO POS billing, discount limit enforcement, targets, and cash handover reconciliation."
      />
      <QuickLinkBar
        links={LINKS}
        activeHref={mode === "salesmen" ? "/app/salesmen" : `/app/salesmen/${mode}`}
      />

      {/* Instant POS Receipt Print Modal */}
      {receiptData ? (
        <PrintPreviewModal
          title={`POS Receipt ${receiptData.invoiceNumber}`}
          onClose={() => setReceiptData(null)}
        >
          <div className="space-y-3 text-xs max-w-md mx-auto">
            <div className="text-center border-b pb-3">
              <h2 className="font-bold text-base text-[#0F294A]">Wholesale POS Receipt</h2>
              <p className="font-mono font-semibold">{receiptData.invoiceNumber}</p>
              <p className="text-slate-600">Customer: {receiptData.customerName}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b">
                    <th className="py-1">Item</th>
                    <th className="py-1 text-right">Qty</th>
                    <th className="py-1 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {receiptData.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-1">{it.productName}</td>
                      <td className="py-1 text-right font-mono">{it.quantity}</td>
                      <td className="py-1 text-right font-mono">
                        {formatMoney(it.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t pt-2 space-y-1 font-mono">
              <div className="flex justify-between font-bold text-sm">
                <span>Grand Total:</span>
                <span>{formatMoney(receiptData.grandTotal, currency)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Paid:</span>
                <span>{formatMoney(receiptData.paidAmount, currency)}</span>
              </div>
            </div>
          </div>
        </PrintPreviewModal>
      ) : null}

      {/* POS MODE */}
      {mode === "pos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Product Search & Grid */}
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <FiSearch className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && visibleProducts.length === 1) {
                      e.preventDefault();
                      addToCart(visibleProducts[0]);
                      setSearchTerm("");
                    }
                  }}
                  placeholder="Scan barcode or search product / SKU..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {visibleProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  className="text-left rounded-xl border border-slate-200 bg-white p-3.5 hover:border-[#1D4ED8] transition-colors flex flex-col justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 line-clamp-2">{p.name}</p>
                    <p className="font-mono text-[10px] text-slate-500 mt-0.5">{p.sku}</p>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span className="font-mono text-xs font-bold text-[#0F294A]">
                      {formatMoney(p.defaultSellingPrice, currency)}
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        p.availableQty <= 0 ? "text-red-600" : "text-emerald-700"
                      }`}
                    >
                      Qty: {p.availableQty}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Cart & Checkout */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4 text-xs h-fit">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="font-display text-sm font-bold text-[#0F294A] flex items-center gap-1.5">
                <FiShoppingCart className="h-4 w-4 text-[#1D4ED8]" />
                Current POS Cart ({cart.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowQuickCust(!showQuickCust)}
                className="text-[#1D4ED8] font-semibold hover:underline inline-flex items-center gap-1"
              >
                <FiPlus className="h-3 w-3" />
                Quick Customer
              </button>
            </div>

            {showQuickCust ? (
              <form
                onSubmit={handleQuickCustomer}
                className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-2"
              >
                <p className="font-semibold text-blue-950">Quick Add Shop</p>
                <input
                  required
                  placeholder="Shop Name *"
                  value={qcName}
                  onChange={(e) => setQcName(e.target.value)}
                  className="w-full rounded border border-blue-200 bg-white px-2.5 py-1.5"
                />
                <input
                  required
                  placeholder="Phone *"
                  value={qcPhone}
                  onChange={(e) => setQcPhone(e.target.value)}
                  className="w-full rounded border border-blue-200 bg-white px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded bg-[#0F294A] px-3 py-1.5 font-semibold text-white"
                >
                  Save &amp; Select
                </button>
              </form>
            ) : null}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Customer *</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Select Shop / Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shopName} (Bal: {formatMoney(c.currentBalance, currency)})
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border rounded-lg">
              {cart.length === 0 ? (
                <p className="p-4 text-center text-slate-400">
                  Tap products on the left to add them to the bill.
                </p>
              ) : (
                cart.map((c, idx) => (
                  <div key={c.productId} className="p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={c.quantity}
                          onChange={(e) => {
                            const next = [...cart];
                            next[idx].quantity = Number(e.target.value || 1);
                            setCart(next);
                          }}
                          className="w-16 rounded border border-slate-300 px-1.5 py-1 font-mono"
                          title="Quantity"
                        />
                        <input
                          type="number"
                          min="0"
                          max={maxDiscount}
                          step="0.5"
                          value={c.discountPercent}
                          onChange={(e) => {
                            const next = [...cart];
                            next[idx].discountPercent = Number(e.target.value || 0);
                            setCart(next);
                          }}
                          className="w-14 rounded border border-slate-300 px-1.5 py-1 font-mono"
                          title={`Discount % (max ${maxDiscount}%)`}
                        />
                        <span className="text-[10px] text-slate-400">% disc</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-bold text-[#0F294A]">
                        {formatMoney(
                          c.quantity * c.unitPrice * (1 - c.discountPercent / 100),
                          currency
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => setCart(cart.filter((_, i) => i !== idx))}
                        className="text-red-600 mt-1"
                      >
                        <FiTrash2 className="h-3.5 w-3.5 inline" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Terms</label>
                <select
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value as "cash" | "credit")}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                >
                  <option value="cash">Cash Sale</option>
                  <option value="credit">Credit Sale</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Paid Now ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidNow}
                  placeholder={paymentTerms === "cash" ? String(cartTotal) : "0"}
                  onChange={(e) => setPaidNow(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono"
                />
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border p-3 flex items-center justify-between">
              <span className="font-semibold text-slate-700">Payable Total</span>
              <span className="font-mono text-xl font-bold text-[#0F294A]">
                {formatMoney(cartTotal, currency)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={checkingOut}
                onClick={() => void checkoutPos("confirm_now")}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2.5 font-semibold text-white hover:bg-[#1E3A5F]"
              >
                <FiPrinter className="h-4 w-4" />
                Complete Sale &amp; Print Receipt
              </button>
              <button
                type="button"
                disabled={checkingOut}
                onClick={() => void checkoutPos("submit_verification")}
                className="w-full rounded-lg border border-[#1D4ED8] bg-white px-4 py-2 font-semibold text-[#1D4ED8] hover:bg-blue-50"
              >
                Create Verification Order Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SALESMEN DIRECTORY & PERFORMANCE */}
      {(mode === "salesmen" || mode === "performance") && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Team Member</th>
                  <th className="px-4 py-3 font-semibold text-right">Orders</th>
                  <th className="px-4 py-3 font-semibold text-right">Total Sales</th>
                  <th className="px-4 py-3 font-semibold text-right">Collected</th>
                  <th className="px-4 py-3 font-semibold text-right">Cash Held</th>
                  <th className="px-4 py-3 font-semibold text-right">Max Disc %</th>
                  <th className="px-4 py-3 font-semibold text-right">Target ({currency})</th>
                  {userRole === "owner" ? (
                    <th className="px-4 py-3 font-semibold text-right">Save Policy</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesmen.map((s) => {
                  const vals = editTarget[s.membershipId] ?? {
                    disc: String(s.maxDiscountPercent),
                    target: String(s.salesTarget),
                  };
                  return (
                    <tr key={s.membershipId}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{s.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          {s.role.toUpperCase()} · {s.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {s.totalOrders} ({s.pendingOrdersCount} open)
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#0F294A]">
                        {formatMoney(s.totalSales, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-700">
                        {formatMoney(s.collectedPayments, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-800">
                        {formatMoney(s.cashInHandEstimate, currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {userRole === "owner" && s.role !== "owner" ? (
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={vals.disc}
                            onChange={(e) =>
                              setEditTarget({
                                ...editTarget,
                                [s.membershipId]: { ...vals, disc: e.target.value },
                              })
                            }
                            className="w-16 rounded border px-2 py-1 text-right font-mono"
                          />
                        ) : (
                          <span className="font-mono">{s.maxDiscountPercent}%</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {userRole === "owner" && s.role !== "owner" ? (
                          <input
                            type="number"
                            min="0"
                            value={vals.target}
                            onChange={(e) =>
                              setEditTarget({
                                ...editTarget,
                                [s.membershipId]: { ...vals, target: e.target.value },
                              })
                            }
                            className="w-24 rounded border px-2 py-1 text-right font-mono"
                          />
                        ) : (
                          <span className="font-mono">
                            {formatMoney(s.salesTarget, currency)} ({s.targetAchievementPct}%)
                          </span>
                        )}
                      </td>
                      {userRole === "owner" ? (
                        <td className="px-4 py-3 text-right">
                          {s.role !== "owner" ? (
                            <button
                              type="button"
                              onClick={() => void saveSalesmanPolicy(s.membershipId)}
                              className="rounded bg-[#0F294A] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Save
                            </button>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SALESMAN ORDERS */}
      {mode === "orders" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order #</th>
                  <th className="px-4 py-3 font-semibold">Salesman</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Source / Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3 font-mono font-bold">{o.orderNumber}</td>
                    <td className="px-4 py-3">{o.salesmanName || "—"}</td>
                    <td className="px-4 py-3 font-semibold">{o.customerName}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {o.source.toUpperCase()} · {formatDateShort(o.orderDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatMoney(o.grandTotal, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SALESMAN HANDOVERS */}
      {mode === "payments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={submitHandover}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs h-fit"
          >
            <h2 className="font-display text-sm font-bold text-[#0F294A]">
              Submit Cash / Bank Handover
            </h2>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Amount ({currency}) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={handoverAmount}
                onChange={(e) => setHandoverAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Method</label>
              <select
                value={handoverMethod}
                onChange={(e) =>
                  setHandoverMethod(e.target.value as "cash" | "bank_transfer")
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="cash">Cash Handover</option>
                <option value="bank_transfer">Bank Deposit / Transfer</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reference</label>
              <input
                value={handoverRef}
                onChange={(e) => setHandoverRef(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes</label>
              <input
                value={handoverNotes}
                onChange={(e) => setHandoverNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F294A] px-4 py-2 font-semibold text-white"
            >
              Submit for Approval
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Ref #</th>
                    <th className="px-4 py-3 font-semibold">Salesman</th>
                    <th className="px-4 py-3 font-semibold">Method / Date</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {handovers.map((h) => (
                    <tr key={h.id}>
                      <td className="px-4 py-3 font-mono font-bold">{h.handoverNumber}</td>
                      <td className="px-4 py-3 font-semibold">{h.salesmanName}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {h.paymentMethod} · {formatDateShort(h.handoverDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold">
                        {formatMoney(h.amount, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={h.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        {h.status === "pending" && userRole !== "salesman" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void reviewHandover(h.id, "approved")}
                              className="inline-flex items-center gap-0.5 rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              <FiCheck className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void reviewHandover(h.id, "rejected")}
                              className="rounded border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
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
