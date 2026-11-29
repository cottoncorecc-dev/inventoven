"use client";

import React from "react";
import Link from "next/link";
import { FiPrinter, FiX } from "react-icons/fi";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";

export function formatMoney(amount: number | undefined | null, currency = "PKR"): string {
  const num = Number(amount ?? 0);
  return `${currency} ${num.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function StatusBadge({
  status,
}: {
  status: string;
}) {
  const s = status.toLowerCase();
  let cls = "bg-slate-100 text-slate-700 border-slate-200";
  if (
    [
      "active",
      "approved",
      "completed",
      "confirmed",
      "paid",
      "in stock",
      "posted",
      "verified",
      "resalable",
    ].includes(s)
  ) {
    cls = "bg-emerald-50 text-emerald-800 border-emerald-200";
  } else if (
    [
      "pending",
      "pending_approval",
      "pending_review",
      "partial",
      "dispatched",
      "low stock",
      "requested",
      "inspection",
      "inspection_required",
    ].includes(s)
  ) {
    cls = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (
    [
      "rejected",
      "cancelled",
      "expired",
      "unpaid",
      "out of stock",
      "damaged",
      "reversed",
      "depleted",
      "inactive",
      "suspended",
    ].includes(s)
  ) {
    cls = "bg-red-50 text-red-800 border-red-200";
  } else if (["draft"].includes(s)) {
    cls = "bg-blue-50 text-blue-800 border-blue-200";
  }

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function ModuleHeader({
  breadcrumbs,
  title,
  subtitle,
  actions,
}: {
  breadcrumbs: { label: string; href?: string }[];
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="space-y-2 print:hidden">
      <Breadcrumbs items={breadcrumbs} />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F294A]">{title}</h1>
          {subtitle ? (
            <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function QuickLinkBar({
  links,
  activeHref,
}: {
  links: { label: string; href: string }[];
  activeHref?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 print:hidden">
      {links.map((l) => {
        const active = activeHref === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              active
                ? "bg-[#0F294A] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </div>
  );
}

export function PrintPreviewModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:static print:bg-white print:p-0">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl print:max-h-none print:border-none print:shadow-none">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 print:hidden">
          <h3 className="font-display text-base font-bold text-slate-900">{title}</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A5F]"
            >
              <FiPrinter className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="p-6 print:p-2">{children}</div>
      </div>
    </div>
  );
}
