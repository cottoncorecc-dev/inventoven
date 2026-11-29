"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiCreditCard,
  FiInfo,
  FiUpload,
} from "react-icons/fi";
import {
  DEFAULT_BANK_DETAILS,
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
  PROVIDER_SETTLEMENT_CURRENCIES,
  convertFromPKR,
  formatMoney,
} from "@/config/constants";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import type {
  CurrencyCode,
  CurrencyConfig,
  PaymentProvider,
  PlanConfig,
} from "@/types";

export function CheckoutClient({
  initialPlanCode,
  initialCurrency,
  isAuthenticated,
  plans = DEFAULT_PLANS,
  currencies = DEFAULT_CURRENCIES,
  bankDetails = DEFAULT_BANK_DETAILS,
}: {
  initialPlanCode?: string;
  initialCurrency?: CurrencyCode;
  isAuthenticated: boolean;
  plans?: PlanConfig[];
  currencies?: CurrencyConfig[];
  bankDetails?: typeof DEFAULT_BANK_DETAILS;
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [selectedPlanCode, setSelectedPlanCode] = useState(
    plans.some((p) => p.code === initialPlanCode)
      ? (initialPlanCode as string)
      : plans[0].code
  );
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    currencies.some((c) => c.code === initialCurrency)
      ? (initialCurrency as CurrencyCode)
      : "PKR"
  );
  const [provider, setProvider] = useState<PaymentProvider>("manual_bank_transfer");
  const [manualReference, setManualReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.code === selectedPlanCode) ?? plans[0],
    [plans, selectedPlanCode]
  );

  const displayAmount = convertFromPKR(
    selectedPlan.basePrice,
    displayCurrency,
    currencies
  );

  const providerMeta = PROVIDER_SETTLEMENT_CURRENCIES[provider];
  const settlementCurrency = providerMeta.settlementCurrency;
  const settlementAmount = convertFromPKR(
    selectedPlan.basePrice,
    settlementCurrency,
    currencies
  );

  const handleSubmit = async () => {
    setConfirmOpen(false);
    setErrorMsg(null);

    if (!isAuthenticated) {
      setErrorMsg("Please sign in to your business account before submitting payment.");
      return;
    }

    if (provider === "manual_bank_transfer") {
      if (manualReference.trim().length < 3) {
        setErrorMsg("Please enter a valid bank transaction reference.");
        return;
      }
      if (!receiptFile) {
        setErrorMsg("Please upload your payment receipt screenshot.");
        return;
      }
    }

    setSubmitting(true);
    try {
      let res: Response;
      if (provider === "manual_bank_transfer") {
        const formData = new FormData();
        formData.append("planCode", selectedPlan.code);
        formData.append("displayCurrency", displayCurrency);
        formData.append("provider", provider);
        formData.append("manualReference", manualReference.trim());
        if (receiptFile) {
          formData.append("receipt", receiptFile);
        }
        res = await fetch("/api/checkout", {
          method: "POST",
          headers: { "X-Requested-With": "INVENTOVEN" },
          body: formData,
        });
      } else {
        res = await fetch("/api/checkout", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "INVENTOVEN",
          },
          body: JSON.stringify({
            planCode: selectedPlan.code,
            displayCurrency,
            provider,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to initiate payment.");
        addToast({
          type: "error",
          title: "Checkout error",
          message: data.error || "Unable to initiate payment.",
        });
        return;
      }

      addToast({
        type: "success",
        title: "Submission recorded",
        message: data.message,
      });
      router.push(data.redirectTo || "/payment-verification");
    } catch {
      setErrorMsg("Network error while submitting payment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-6">
        {!isAuthenticated ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <FiInfo className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  Account sign-in required for checkout
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Sign in or register your business workspace first so your payment links directly to your subscription.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/login"
                className="rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] whitespace-nowrap"
              >
                Register
              </Link>
            </div>
          </div>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {/* Step 1: Select Plan & Display Currency */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900">
            1. Plan &amp; Display Currency
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {plans.map((p) => {
              const active = p.code === selectedPlan.code;
              return (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => setSelectedPlanCode(p.code)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    active
                      ? "border-[#1D4ED8] bg-blue-50/60"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <p className="text-xs font-semibold uppercase text-[#1D4ED8]">
                    {p.billingType}
                  </p>
                  <p className="mt-1 font-display text-base font-bold text-slate-900">
                    {p.name}
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-800 tabular-nums">
                    {formatMoney(p.basePrice, "PKR", currencies)}
                    {p.billingType === "monthly" ? "/month" : ""}
                  </p>
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="checkout-currency"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Display Currency
            </label>
            <select
              id="checkout-currency"
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
              className="w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Step 2: Select Payment Method */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900">
            2. Payment Method
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                {
                  id: "manual_bank_transfer",
                  title: "Manual Bank Transfer",
                  sub: "Settles in PKR · Admin approval",
                },
                {
                  id: "gopayfast",
                  title: "GoPayFast",
                  sub: "Settles in PKR · Online gateway",
                },
                {
                  id: "stripe",
                  title: "Stripe",
                  sub: "Settles in USD · Online card",
                },
              ] as const
            ).map((opt) => {
              const active = provider === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProvider(opt.id)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    active
                      ? "border-[#1D4ED8] bg-blue-50/60"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <FiCreditCard className="h-4 w-4 text-[#0F294A]" />
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    {opt.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{opt.sub}</p>
                </button>
              );
            })}
          </div>

          {provider === "manual_bank_transfer" ? (
            <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Bank Transfer Details
                </h3>
                <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                  <div>
                    <dt className="text-slate-500">Bank Name</dt>
                    <dd className="font-medium text-slate-900">
                      {bankDetails.bankName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Account Title</dt>
                    <dd className="font-medium text-slate-900">
                      {bankDetails.accountTitle}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Account Number</dt>
                    <dd className="font-mono font-medium text-slate-900">
                      {bankDetails.accountNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">IBAN</dt>
                    <dd className="font-mono font-medium text-slate-900">
                      {bankDetails.iban}
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <label
                  htmlFor="manual-ref"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Transaction Reference <span className="text-red-600">*</span>
                </label>
                <input
                  id="manual-ref"
                  type="text"
                  value={manualReference}
                  onChange={(e) => setManualReference(e.target.value)}
                  placeholder="Enter bank transfer / TID reference"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="receipt-upload"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Payment Receipt Screenshot <span className="text-red-600">*</span>
                </label>
                <label
                  htmlFor="receipt-upload"
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-5 text-sm text-slate-600 hover:border-[#1D4ED8] hover:text-[#0F294A]"
                >
                  <FiUpload className="h-4 w-4" />
                  <span>
                    {receiptFile
                      ? `${receiptFile.name} (${Math.round(receiptFile.size / 1024)} KB)`
                      : "Upload PNG, JPG, WEBP, or PDF (max 5MB)"}
                  </span>
                  <input
                    id="receipt-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) =>
                      setReceiptFile(e.target.files?.[0] ?? null)
                    }
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 leading-relaxed">
              <p className="font-semibold text-slate-900">
                Server-Side Payment Verification Notice
              </p>
              <p className="mt-1">
                {providerMeta.notes} Automatic activation only occurs after verified server-side webhook confirmation — never from a browser redirect alone. Requires valid gateway credentials in server environment variables.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Summary Column */}
      <aside className="rounded-xl border border-slate-200 bg-white p-6 h-fit space-y-5">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Checkout Summary
        </h2>

        <dl className="space-y-3 border-t border-slate-100 pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Selected Plan</dt>
            <dd className="font-semibold text-slate-900">{selectedPlan.name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Billing Cycle</dt>
            <dd className="capitalize text-slate-900">{selectedPlan.billingType}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Display Price ({displayCurrency})</dt>
            <dd className="font-mono font-medium text-slate-800 tabular-nums">
              {formatMoney(displayAmount, displayCurrency, currencies)}
            </dd>
          </div>
          <div className="border-t border-slate-100 pt-3 flex justify-between gap-4">
            <dt className="font-semibold text-slate-900">
              Actual Payment Currency
            </dt>
            <dd className="font-mono font-bold text-[#0F294A] tabular-nums">
              {settlementCurrency}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-semibold text-slate-900">
              Actual Charge Amount
            </dt>
            <dd className="font-mono text-lg font-bold text-[#0F294A] tabular-nums">
              {formatMoney(settlementAmount, settlementCurrency, currencies)}
            </dd>
          </div>
        </dl>

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 flex items-start gap-2">
          <FiCheckCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#1D4ED8]" />
          <span>
            Payment currency and amount shown above reflect the exact settlement currency of {providerMeta.label}.
          </span>
        </div>

        <button
          type="button"
          disabled={submitting || !isAuthenticated}
          onClick={() => setConfirmOpen(true)}
          className="w-full rounded-lg bg-[#0F294A] px-4 py-3 text-sm font-medium text-white hover:bg-[#1E3A5F] disabled:opacity-50 transition-colors"
        >
          {submitting
            ? "Submitting..."
            : provider === "manual_bank_transfer"
            ? "Submit Payment Proof"
            : `Continue with ${providerMeta.label}`}
        </button>
      </aside>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Payment Submission"
        description={`You are submitting a ${providerMeta.label} payment for ${selectedPlan.name} with actual settlement amount ${formatMoney(
          settlementAmount,
          settlementCurrency,
          currencies
        )}.`}
        confirmLabel="Confirm & Submit"
        loading={submitting}
        onConfirm={handleSubmit}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
