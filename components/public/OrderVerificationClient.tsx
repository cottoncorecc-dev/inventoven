"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiClock,
  FiEdit3,
  FiRotateCcw,
  FiShield,
  FiXCircle,
} from "react-icons/fi";
import { formatMoney } from "@/components/business/modules/ui-helpers";
import { formatDateShort, formatDateTime } from "@/lib/utils/format";

interface VerificationPayload {
  verification: {
    id: string;
    status: "pending" | "approved" | "rejected" | "expired";
    expiresAt: string;
    usedAt?: string;
    shopOwnerName?: string;
    comments?: string;
    previousBalanceSnapshot: number;
    orderAmountSnapshot: number;
    projectedBalanceSnapshot: number;
  };
  business: {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    defaultCurrency: string;
    terms: string;
  };
  customer: {
    shopName: string;
    ownerName: string;
    phone: string;
    area: string;
    currentBalance: number;
  };
  order: {
    orderNumber: string;
    orderDate: string;
    paymentTerms: string;
    salesmanName: string;
    items: {
      productName: string;
      sku: string;
      quantity: number;
      unitPrice: number;
      discountPercent: number;
      discountAmount: number;
      taxAmount: number;
      lineTotal: number;
    }[];
    subtotal: number;
    discountTotal: number;
    taxTotal: number;
    grandTotal: number;
    notes: string;
  };
}

export default function OrderVerificationClient({ token }: { token: string }) {
  const [data, setData] = useState<VerificationPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [shopOwnerName, setShopOwnerName] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [comments, setComments] = useState("");
  const [hasSignature, setHasSignature] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const loadVerification = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/verify-order/${encodeURIComponent(token)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load verification details.");
      } else {
        setData(json);
        if (json.customer?.ownerName) {
          setShopOwnerName(json.customer.ownerName);
        }
      }
    } catch {
      setError("Network error loading verification details.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadVerification();
  }, [loadVerification]);

  function getPoint(
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function startDraw(
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0F294A";
  }

  function moveDraw(
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  }

  function stopDraw() {
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  }

  async function handleSubmit(decision: "approved" | "rejected") {
    if (!data) return;
    if (decision === "approved") {
      if (!shopOwnerName.trim()) {
        setError("Please enter the Shop Owner / Signatory name.");
        return;
      }
      if (!termsAccepted) {
        setError("Please accept the Terms and Conditions before approving.");
        return;
      }
      if (!hasSignature) {
        setError("Please draw your digital signature inside the signature box.");
        return;
      }
    }

    setError(null);
    setSubmitting(true);
    try {
      const signatureData =
        decision === "approved" && canvasRef.current
          ? canvasRef.current.toDataURL("image/png")
          : undefined;

      const res = await fetch(`/api/verify-order/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          shopOwnerName: shopOwnerName.trim() || "Shop Owner",
          termsAccepted,
          signatureData,
          comments: comments.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to submit verification.");
      } else {
        setResultMsg(json.message);
        await loadVerification();
      }
    } catch {
      setError("Network error submitting verification.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-6">
        <div className="rounded-xl border border-slate-200 bg-white px-8 py-6 text-sm font-medium text-slate-600">
          Loading wholesale order verification...
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-red-200 bg-white p-8 text-center space-y-3">
          <FiAlertCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            Invalid Verification Link
          </h1>
          <p className="text-sm text-slate-600">
            {error || "This verification link is invalid or could not be found."}
          </p>
        </div>
      </div>
    );
  }

  const { verification, business, customer, order } = data;
  const cur = business.defaultCurrency || "PKR";
  const isActionable = verification.status === "pending";

  return (
    <div className="min-h-screen bg-[#f4f6f9] py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800">
                <FiShield className="h-3.5 w-3.5" />
                Digital Order Verification
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F294A]">
                {business.name}
              </h1>
              <p className="text-xs text-slate-500">
                {[business.address, business.city, business.phone].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs space-y-1">
              <p className="font-mono text-sm font-bold text-slate-900">
                Order #{order.orderNumber}
              </p>
              <p className="text-slate-500">Date: {formatDateShort(order.orderDate)}</p>
              <p className="text-slate-500">Salesman: {order.salesmanName}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
              <p className="font-semibold text-slate-500 uppercase tracking-wide text-[11px]">
                Customer / Shop Details
              </p>
              <p className="text-sm font-bold text-slate-900">{customer.shopName}</p>
              <p className="text-slate-600">
                {customer.ownerName ? `${customer.ownerName} · ` : ""}
                {customer.phone}
              </p>
              {customer.area ? <p className="text-slate-500">Area: {customer.area}</p> : null}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
              <p className="font-semibold text-slate-500 uppercase tracking-wide text-[11px]">
                Balance Summary ({order.paymentTerms.toUpperCase()})
              </p>
              <div className="flex justify-between">
                <span className="text-slate-600">Previous Balance:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatMoney(verification.previousBalanceSnapshot, cur)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Current Order Total:</span>
                <span className="font-mono font-semibold text-[#1D4ED8]">
                  {formatMoney(verification.orderAmountSnapshot, cur)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1">
                <span className="font-bold text-slate-900">Updated Balance:</span>
                <span className="font-mono font-bold text-[#0F294A]">
                  {formatMoney(verification.projectedBalanceSnapshot, cur)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Status banner if already finalized */}
        {!isActionable ? (
          <div
            className={`rounded-xl border p-5 flex items-start gap-3 ${
              verification.status === "approved"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : verification.status === "rejected"
                ? "border-red-200 bg-red-50 text-red-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {verification.status === "approved" ? (
              <FiCheckCircle className="h-5 w-5 shrink-0 mt-0.5" />
            ) : verification.status === "rejected" ? (
              <FiXCircle className="h-5 w-5 shrink-0 mt-0.5" />
            ) : (
              <FiClock className="h-5 w-5 shrink-0 mt-0.5" />
            )}
            <div className="text-sm space-y-1">
              <p className="font-bold uppercase">
                Verification Status: {verification.status}
              </p>
              {resultMsg ? <p>{resultMsg}</p> : null}
              {verification.usedAt ? (
                <p className="text-xs">
                  Submitted by {verification.shopOwnerName || "Shop Owner"} on{" "}
                  {formatDateTime(verification.usedAt)}. This single-use verification link
                  is now locked.
                </p>
              ) : (
                <p className="text-xs">
                  This verification link expired on {formatDateTime(verification.expiresAt)}.
                  Please request a fresh link from {business.name}.
                </p>
              )}
            </div>
          </div>
        ) : null}

        {/* Order Line Items */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Order Items Breakdown
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/90 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold text-right">Qty</th>
                  <th className="px-4 py-3 font-semibold text-right">Unit Price</th>
                  <th className="px-4 py-3 font-semibold text-right">Discount</th>
                  <th className="px-4 py-3 font-semibold text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.productName}</p>
                      <p className="text-[11px] text-slate-500">SKU: {item.sku}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{item.quantity}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatMoney(item.unitPrice, cur)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatMoney(item.discountAmount, cur)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatMoney(item.lineTotal, cur)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200">
                <tr>
                  <td colSpan={4} className="px-4 py-2 text-right font-medium text-slate-600">
                    Subtotal
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-semibold">
                    {formatMoney(order.subtotal, cur)}
                  </td>
                </tr>
                {order.discountTotal > 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-2 text-right font-medium text-slate-600">
                      Total Discount
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-700">
                      -{formatMoney(order.discountTotal, cur)}
                    </td>
                  </tr>
                ) : null}
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-right text-sm font-bold text-[#0F294A]">
                    Grand Total
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold text-[#0F294A]">
                    {formatMoney(order.grandTotal, cur)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Interactive Signature & Approval Form */}
        {isActionable ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Terms &amp; Digital Confirmation
              </h2>
              <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 leading-relaxed">
                {business.terms}
              </p>
            </div>

            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                {error}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Shop Owner / Authorized Name *
                </label>
                <input
                  type="text"
                  value={shopOwnerName}
                  onChange={(e) => setShopOwnerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Comments / Rejection Note (Optional)
                </label>
                <input
                  type="text"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Any delivery notes or reason if rejecting"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <FiEdit3 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  Digital Signature (Sign inside box below) *
                </label>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <FiRotateCcw className="h-3 w-3" />
                  Clear Signature
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={640}
                height={180}
                onMouseDown={startDraw}
                onMouseMove={moveDraw}
                onMouseUp={stopDraw}
                onMouseLeave={stopDraw}
                onTouchStart={(e) => {
                  e.preventDefault();
                  startDraw(e);
                }}
                onTouchMove={(e) => {
                  e.preventDefault();
                  moveDraw(e);
                }}
                onTouchEnd={stopDraw}
                className="w-full h-40 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 touch-none cursor-crosshair"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F294A]"
              />
              <span>
                I confirm that the quantities, unit prices, and balance summary shown above
                are accurate and accept the wholesale Terms &amp; Conditions.
              </span>
            </label>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit("approved")}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60 transition-colors"
              >
                <FiCheckCircle className="h-4 w-4" />
                {submitting ? "Submitting..." : "Approve & Sign Order"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit("rejected")}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 bg-white px-5 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 transition-colors"
              >
                <FiXCircle className="h-4 w-4" />
                Reject Order
              </button>
            </div>
          </div>
        ) : null}

        <p className="text-center text-xs text-slate-400">
          Powered by INVENTOVEN Wholesale Management · Expires{" "}
          {formatDateTime(verification.expiresAt)}
        </p>
      </div>
    </div>
  );
}
