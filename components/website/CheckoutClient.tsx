"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiAlertCircle,
  FiAward,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiInfo,
  FiLoader,
  FiShield,
  FiUpload,
} from "react-icons/fi";
import { useWebsiteCurrency } from "@/components/website/CurrencyContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";
import {
  DEFAULT_BANK_DETAILS,
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
  PROVIDER_SETTLEMENT_CURRENCIES,
  formatMoney,
  getPlanDisplayPrice,
} from "@/config/constants";
import type {
  BankAndWalletDetails,
  CurrencyCode,
  CurrencyConfig,
  PaymentProvider,
  PlanConfig,
} from "@/types";

interface WorkspaceOption {
  id: string;
  name: string;
  email: string;
  subscriptionStatus: string;
  trialUsed: boolean;
}

export function CheckoutClient({
  initialPlanCode,
  initialCurrency,
  initialIntent = "buy",
  wasCancelled = false,
  isAuthenticated,
  userFullName,
  userEmail,
  activeBusinessId,
  workspaces = [],
  plans = DEFAULT_PLANS,
  currencies = DEFAULT_CURRENCIES,
  bankDetails = DEFAULT_BANK_DETAILS,
}: {
  initialPlanCode?: string;
  initialCurrency?: CurrencyCode;
  initialIntent?: "trial" | "buy";
  wasCancelled?: boolean;
  isAuthenticated: boolean;
  userFullName?: string;
  userEmail?: string;
  activeBusinessId?: string;
  workspaces?: WorkspaceOption[];
  plans?: PlanConfig[];
  currencies?: CurrencyConfig[];
  bankDetails?: BankAndWalletDetails;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const { currency: headerCurrency, setCurrency: setHeaderCurrency } =
    useWebsiteCurrency();

  const [selectedPlanCode, setSelectedPlanCode] = useState(
    plans.some((p) => p.code === initialPlanCode)
      ? (initialPlanCode as string)
      : plans[0].code
  );
  const [selectedBusinessId, setSelectedBusinessId] = useState(
    workspaces.find((w) => w.id === activeBusinessId)?.id ||
      workspaces[0]?.id ||
      ""
  );
  const [intent, setIntent] = useState<"trial" | "buy">(initialIntent);
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    currencies.some((c) => c.code === initialCurrency)
      ? (initialCurrency as CurrencyCode)
      : currencies.some((c) => c.code === headerCurrency)
      ? headerCurrency
      : "PKR"
  );

  const [provider, setProvider] = useState<PaymentProvider>(
    displayCurrency === "PKR" ? "manual_bank_transfer" : "stripe"
  );
  const [manualChannel, setManualChannel] = useState<"bank" | "wallet">("bank");
  const [manualReference, setManualReference] = useState("");
  const [senderName, setSenderName] = useState(userFullName || "");
  const [paymentDate, setPaymentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    wasCancelled ? "Previous online checkout session was cancelled. You can retry or switch payment methods below." : null
  );

  // Sync currency when user changes header currency unless explicit query override
  useEffect(() => {
    if (!initialCurrency && currencies.some((c) => c.code === headerCurrency)) {
      setDisplayCurrency(headerCurrency);
    }
  }, [headerCurrency, initialCurrency, currencies]);

  // Filter allowed payment providers strictly for the selected currency
  const allowedProviders = useMemo<PaymentProvider[]>(() => {
    const currencyDoc = currencies.find((c) => c.code === displayCurrency);
    if (currencyDoc?.supportedProviders?.length) {
      return currencyDoc.supportedProviders;
    }
    return displayCurrency === "PKR"
      ? ["gopayfast", "manual_bank_transfer"]
      : ["stripe"];
  }, [currencies, displayCurrency]);

  // Automatically pick a supported provider whenever currency switches
  useEffect(() => {
    if (!allowedProviders.includes(provider)) {
      setProvider(allowedProviders[0] || "stripe");
    }
  }, [allowedProviders, provider]);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.code === selectedPlanCode) ?? plans[0],
    [plans, selectedPlanCode]
  );

  const selectedWorkspace = useMemo(
    () => workspaces.find((w) => w.id === selectedBusinessId) ?? workspaces[0],
    [workspaces, selectedBusinessId]
  );

  const displayAmount = getPlanDisplayPrice(
    selectedPlan,
    displayCurrency,
    currencies
  );
  const baseOriginalAmount = getPlanDisplayPrice(
    { ...selectedPlan, discountPercent: 0 },
    displayCurrency,
    currencies
  );
  const discountSaved = Math.max(
    0,
    Math.round((baseOriginalAmount - displayAmount) * 100) / 100
  );

  const providerMeta = PROVIDER_SETTLEMENT_CURRENCIES[provider];
  const settlementCurrency = providerMeta.supportedCurrencies.includes(
    displayCurrency
  )
    ? displayCurrency
    : providerMeta.defaultSettlementCurrency;
  const settlementAmount = getPlanDisplayPrice(
    selectedPlan,
    settlementCurrency,
    currencies
  );

  const canActivateTrialHere =
    selectedWorkspace &&
    !selectedWorkspace.trialUsed &&
    selectedWorkspace.subscriptionStatus === "Pending Payment";

  const redirectBackUrl = `/checkout?plan=${encodeURIComponent(
    selectedPlan.code
  )}&currency=${displayCurrency}&intent=${intent}`;

  const submitAutoPostForm = (
    actionUrl: string,
    fields: Record<string, string>
  ) => {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = actionUrl;
    form.style.display = "none";
    for (const [k, v] of Object.entries(fields)) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = k;
      input.value = v;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  };

  const handleConfirmSubmit = async () => {
    setConfirmOpen(false);
    setErrorMsg(null);

    if (!isAuthenticated) {
      setErrorMsg("Please login or create a business account before completing checkout.");
      return;
    }
    if (!acceptTerms) {
      setErrorMsg("Please agree to the Terms and Conditions and Refund Policy.");
      return;
    }

    if (intent === "buy" && provider === "manual_bank_transfer") {
      if (senderName.trim().length < 2) {
        setErrorMsg("Please enter the sender / account holder name.");
        return;
      }
      if (manualReference.trim().length < 3) {
        setErrorMsg("Please enter a valid transaction reference / TID.");
        return;
      }
      if (!receiptFile) {
        setErrorMsg("Please upload your payment receipt screenshot or PDF.");
        return;
      }
    }

    setSubmitting(true);
    try {
      let res: Response;
      if (intent === "buy" && provider === "manual_bank_transfer") {
        const formData = new FormData();
        formData.append("planCode", selectedPlan.code);
        formData.append("displayCurrency", displayCurrency);
        formData.append("provider", provider);
        formData.append("intent", "buy");
        formData.append("acceptTerms", "true");
        if (selectedWorkspace?.id) formData.append("businessId", selectedWorkspace.id);
        formData.append("manualChannel", manualChannel);
        formData.append("manualReference", manualReference.trim());
        formData.append("senderName", senderName.trim());
        formData.append("paymentDate", paymentDate);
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
            intent,
            acceptTerms: true,
            businessId: selectedWorkspace?.id || undefined,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to process checkout.");
        addToast({
          type: "error",
          title: "Checkout failed",
          message: data.error || "Unable to process checkout.",
        });
        return;
      }

      if (data.redirectUrl) {
        addToast({
          type: "success",
          title: "Redirecting to Stripe",
          message: "Opening Stripe hosted checkout...",
        });
        window.location.assign(data.redirectUrl);
        return;
      }

      if (data.redirectForm?.actionUrl && data.redirectForm?.fields) {
        addToast({
          type: "success",
          title: "Redirecting to GoPayFast",
          message: "Connecting to GoPayFast payment gateway...",
        });
        submitAutoPostForm(data.redirectForm.actionUrl, data.redirectForm.fields);
        return;
      }

      addToast({
        type: "success",
        title: "Submitted",
        message: data.message,
      });
      router.push(data.redirectTo || "/payment-verification");
    } catch {
      setErrorMsg("Network error while processing checkout.");
    } finally {
      setSubmitting(false);
    }
  };

  const cycleSuffix =
    selectedPlan.billingType === "monthly"
      ? "/month"
      : selectedPlan.billingType === "yearly"
      ? "/year"
      : " one-time";

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-6">
        {!isAuthenticated ? (
          <div className="rounded-[20px] border border-amber-300 bg-amber-50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <FiInfo className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-amber-900">
                  Account sign-in required to complete checkout
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Sign in or register your business workspace — you will return straight back to this plan.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/login?redirect=${encodeURIComponent(redirectBackUrl)}`}
                className="inline-flex h-9 items-center rounded-full border border-amber-400 bg-white px-4 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap transition-colors"
              >
                Login
              </Link>
              <Link
                href={`/register?plan=${encodeURIComponent(
                  selectedPlan.code
                )}&intent=buy&currency=${displayCurrency}`}
                className="inline-flex h-9 items-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-4 text-xs font-medium text-white whitespace-nowrap transition-colors"
              >
                Register &amp; Buy
              </Link>
            </div>
          </div>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {/* Step 1: Plan, Workspace & Currency */}
        <section className="rounded-[24px] border border-[#E2E8F0] bg-white p-6 sm:p-7 space-y-5">
          <h2 className="font-display text-lg font-medium tracking-[-0.02em] text-[#111827]">
            1. Plan, Workspace &amp; Currency
          </h2>

          {workspaces.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <p className="font-medium text-[#525C66]">Customer Account</p>
                <p className="mt-0.5 font-medium text-[#111827] break-words">
                  {userFullName} ({userEmail})
                </p>
              </div>
              <div>
                <label
                  htmlFor="checkout-workspace"
                  className="block font-medium text-[#334155] mb-1"
                >
                  Target Business Workspace
                </label>
                {workspaces.length > 1 ? (
                  <select
                    id="checkout-workspace"
                    value={selectedBusinessId}
                    onChange={(e) => setSelectedBusinessId(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#111827] focus:border-[#1D4ED8] focus:outline-none"
                  >
                    {workspaces.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.subscriptionStatus})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="mt-0.5 font-medium text-[#111827]">
                    {selectedWorkspace?.name} ({selectedWorkspace?.subscriptionStatus})
                  </p>
                )}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {plans.map((p) => {
              const active = p.code === selectedPlan.code;
              const converted = getPlanDisplayPrice(p, displayCurrency, currencies);
              const isLifetime = p.billingType === "lifetime";
              return (
                <button
                  key={p.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedPlanCode(p.code)}
                  className={`rounded-2xl border p-4 text-left transition-all duration-150 ${
                    active
                      ? "border-[#1D4ED8] bg-[#EFF6FF] ring-1 ring-[#1D4ED8]"
                      : isLifetime
                      ? "border-[#E2E8F0] bg-[#F8FAFC] hover:border-slate-300"
                      : "border-[#E2E8F0] bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8]">
                      {isLifetime ? (
                        <FiAward className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {isLifetime ? "One-Time Lifetime" : `${p.billingType} billing`}
                    </span>
                    {p.discountLabel ? (
                      <span className="rounded-full bg-[#1D4ED8] px-2.5 py-0.5 text-[10px] font-medium text-white">
                        {p.discountLabel}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 font-display text-base font-medium text-[#111827]">
                    {p.name}
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#111827] tabular-nums">
                    {formatMoney(converted, displayCurrency, currencies)}
                    {p.billingType === "monthly"
                      ? "/month"
                      : p.billingType === "yearly"
                      ? "/year"
                      : " one-time"}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="sm:w-72">
              <label
                htmlFor="checkout-currency"
                className="block text-sm font-medium text-[#111827] mb-1.5"
              >
                Checkout Currency
              </label>
              <select
                id="checkout-currency"
                value={displayCurrency}
                onChange={(e) => {
                  const next = e.target.value as CurrencyCode;
                  setDisplayCurrency(next);
                  setHeaderCurrency(next);
                }}
                className="h-10.5 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm text-[#111827] focus:bg-white focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
              >
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            {canActivateTrialHere ? (
              <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-xs">
                <button
                  type="button"
                  aria-pressed={intent === "buy"}
                  onClick={() => setIntent("buy")}
                  className={`rounded-full px-4 py-2 font-medium transition-colors ${
                    intent === "buy" ? "bg-[#0E1216] text-white" : "text-[#334155] hover:bg-white"
                  }`}
                >
                  Buy Now
                </button>
                <button
                  type="button"
                  aria-pressed={intent === "trial"}
                  onClick={() => setIntent("trial")}
                  className={`rounded-full px-4 py-2 font-medium transition-colors ${
                    intent === "trial" ? "bg-[#2563EB] text-white" : "text-[#334155] hover:bg-white"
                  }`}
                >
                  Start 7-Day Free Trial (0 Today)
                </button>
              </div>
            ) : null}
          </div>
        </section>

        {/* Step 2: Currency-Scoped Payment Method */}
        {intent === "trial" ? (
          <section className="rounded-[24px] border border-[#1D4ED8]/30 bg-[#EFF6FF] p-6 sm:p-7 space-y-2">
            <h2 className="font-display text-lg font-medium text-[#111827]">
              7-Day Free Trial Activation
            </h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              No payment card is required today. Your workspace starts a 7-day free trial on{" "}
              <strong>{selectedPlan.name}</strong> immediately upon confirmation. You will only be billed if you upgrade or subscribe after Day 7.
            </p>
          </section>
        ) : (
          <section className="rounded-[24px] border border-[#E2E8F0] bg-white p-6 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="font-display text-lg font-medium tracking-[-0.02em] text-[#111827]">
                2. Eligible Payment Method ({displayCurrency})
              </h2>
              <span className="text-xs text-[#525C66]">
                Showing gateways supporting {displayCurrency}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {allowedProviders.map((provId) => {
                const active = provider === provId;
                const info = PROVIDER_SETTLEMENT_CURRENCIES[provId];
                const title =
                  provId === "manual_bank_transfer"
                    ? "Manual Bank / Mobile Wallet"
                    : info.label;
                const sub =
                  provId === "manual_bank_transfer"
                    ? "PKR Bank Transfer, JazzCash & EasyPaisa · Receipt Review"
                    : provId === "gopayfast"
                    ? "PKR Online Gateway (Cards, Bank, Wallet)"
                    : `International Cards via Stripe (${displayCurrency})`;

                return (
                  <button
                    key={provId}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setProvider(provId)}
                    className={`rounded-2xl border p-4 text-left transition-all duration-150 ${
                      active
                        ? "border-[#1D4ED8] bg-[#EFF6FF] ring-1 ring-[#1D4ED8]"
                        : "border-[#E2E8F0] bg-white hover:border-slate-300"
                    }`}
                  >
                    <FiCreditCard className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-[#111827]">
                      {title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#525C66]">{sub}</p>
                  </button>
                );
              })}
            </div>

            {provider === "manual_bank_transfer" ? (
              <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={manualChannel === "bank"}
                    onClick={() => setManualChannel("bank")}
                    className={`rounded-full px-4 py-2 text-xs font-medium border transition-colors ${
                      manualChannel === "bank"
                        ? "bg-[#0E1216] text-white border-[#0E1216]"
                        : "bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    Bank Transfer
                  </button>
                  <button
                    type="button"
                    aria-pressed={manualChannel === "wallet"}
                    onClick={() => setManualChannel("wallet")}
                    className={`rounded-full px-4 py-2 text-xs font-medium border transition-colors ${
                      manualChannel === "wallet"
                        ? "bg-[#0E1216] text-white border-[#0E1216]"
                        : "bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    Mobile Wallet (JazzCash / EasyPaisa)
                  </button>
                </div>

                {manualChannel === "bank" ? (
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525C66]">
                      Official Bank Account Details
                    </h3>
                    <dl className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                      <div>
                        <dt className="text-[#525C66]">Bank Name</dt>
                        <dd className="font-medium text-[#111827]">
                          {bankDetails.bankName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#525C66]">Account Title</dt>
                        <dd className="font-medium text-[#111827]">
                          {bankDetails.accountTitle}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#525C66]">Account Number</dt>
                        <dd className="font-mono font-semibold text-[#111827] tabular-nums break-all">
                          {bankDetails.accountNumber}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#525C66]">IBAN</dt>
                        <dd className="font-mono font-semibold text-[#111827] tabular-nums break-all">
                          {bankDetails.iban}
                        </dd>
                      </div>
                    </dl>
                    {bankDetails.instructions ? (
                      <p className="mt-2.5 text-xs text-[#525C66]">
                        {bankDetails.instructions}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525C66]">
                      Mobile Wallet Payment Details
                    </h3>
                    <dl className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                      <div>
                        <dt className="text-[#525C66]">Wallet Provider</dt>
                        <dd className="font-medium text-[#111827]">
                          {bankDetails.walletProvider || "JazzCash / EasyPaisa"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#525C66]">Account Title</dt>
                        <dd className="font-medium text-[#111827]">
                          {bankDetails.walletAccountTitle || bankDetails.accountTitle}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#525C66]">Wallet Number</dt>
                        <dd className="font-mono font-semibold text-[#111827] tabular-nums break-all">
                          {bankDetails.walletNumber || "Contact support"}
                        </dd>
                      </div>
                    </dl>
                    {bankDetails.walletInstructions ? (
                      <p className="mt-2.5 text-xs text-[#525C66]">
                        {bankDetails.walletInstructions}
                      </p>
                    ) : null}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sender-name"
                      className="block text-xs font-medium text-[#111827] mb-1.5"
                    >
                      Sender / Account Holder Name{" "}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="sender-name"
                      type="text"
                      autoComplete="name"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Full name on sending account"
                      className="h-10.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="payment-date"
                      className="block text-xs font-medium text-[#111827] mb-1.5"
                    >
                      Payment Date <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="payment-date"
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="h-10.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="manual-ref"
                    className="block text-xs font-medium text-[#111827] mb-1.5"
                  >
                    Transaction Reference / TID{" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="manual-ref"
                    type="text"
                    value={manualReference}
                    onChange={(e) => setManualReference(e.target.value)}
                    placeholder="Enter bank transfer TID or wallet reference ID"
                    className="h-10.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="receipt-upload"
                    className="block text-xs font-medium text-[#111827] mb-1.5"
                  >
                    Payment Receipt Screenshot / PDF{" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <label
                    htmlFor="receipt-upload"
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-sm text-[#525C66] hover:border-[#1D4ED8] hover:text-[#111827] transition-colors"
                  >
                    <FiUpload className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {receiptFile
                        ? `${receiptFile.name} (${Math.round(
                            receiptFile.size / 1024
                          )} KB)`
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
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#334155] leading-relaxed flex items-start gap-2.5">
                <FiShield className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-medium text-[#111827]">
                    Hosted {providerMeta.label} Checkout
                  </p>
                  <p className="mt-1">
                    {providerMeta.notes} You will be redirected securely to{" "}
                    {providerMeta.label}, and your subscription activates automatically once verified by server webhook.
                  </p>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Matte Charcoal Order Summary Column */}
      <aside className="rounded-[24px] border border-[#262E38] bg-[#141920] p-6 sm:p-7 text-white h-fit space-y-5 lg:sticky lg:top-24">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-medium tracking-[-0.02em] text-white">
            Order Summary
          </h2>
          <span className="rounded-full border border-[#2C3540] bg-[#0B0E11] px-3 py-0.5 text-[11px] font-medium text-[#93C5FD] capitalize">
            {intent === "trial" ? "7-Day Trial" : selectedPlan.billingType}
          </span>
        </div>

        <dl className="space-y-3 border-t border-[#262E38] pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Plan</dt>
            <dd className="font-medium text-white text-right">{selectedPlan.name}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Billing Frequency</dt>
            <dd className="capitalize text-white text-right">
              {intent === "trial"
                ? "7-Day Free Trial"
                : selectedPlan.billingType === "lifetime"
                ? "One-Time (No Renewal)"
                : selectedPlan.billingType}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Plan Price ({displayCurrency})</dt>
            <dd className="font-mono font-medium text-slate-200 tabular-nums">
              {intent === "trial"
                ? formatMoney(0, displayCurrency, currencies)
                : formatMoney(baseOriginalAmount, displayCurrency, currencies)}
            </dd>
          </div>
          {intent === "buy" && discountSaved > 0 ? (
            <div className="flex justify-between gap-4 text-emerald-400">
              <dt>Discount</dt>
              <dd className="font-mono font-semibold tabular-nums">
                -{formatMoney(discountSaved, displayCurrency, currencies)}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Tax / Processing Fee</dt>
            <dd className="font-mono text-slate-300 tabular-nums">
              {formatMoney(0, displayCurrency, currencies)}
            </dd>
          </div>

          <div className="border-t border-[#262E38] pt-3 flex justify-between gap-4">
            <dt className="font-medium text-white">
              {intent === "trial" ? "Due Today" : `Total (${settlementCurrency})`}
            </dt>
            <dd className="font-mono text-lg font-bold text-[#60A5FA] tabular-nums">
              {intent === "trial"
                ? formatMoney(0, displayCurrency, currencies)
                : formatMoney(settlementAmount, settlementCurrency, currencies)}
            </dd>
          </div>
        </dl>

        <div className="rounded-xl border border-[#262E38] bg-[#0B0E11] p-3.5 text-xs text-slate-300 flex items-start gap-2.5">
          <FiCheckCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#60A5FA]" aria-hidden="true" />
          <span>
            {intent === "trial" ? (
              <>
                <strong className="text-white">0 charged today.</strong> Free 7-day trial starts immediately; future billing applies only if you choose to upgrade after Day 7.
              </>
            ) : (
              <>
                Charged immediately in <strong className="text-white">{settlementCurrency}</strong> via{" "}
                <strong className="text-white">{providerMeta.label}</strong> (
                {selectedPlan.billingType === "lifetime"
                  ? "one-time lifetime license"
                  : `${formatMoney(settlementAmount, settlementCurrency, currencies)}${cycleSuffix}`}
                ).
              </>
            )}
          </span>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            disabled={submitting}
            className="mt-0.5 h-4 w-4 rounded border-[#2C3540] bg-[#0B0E11] text-[#2563EB] focus:ring-[#2563EB]"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="font-medium text-[#60A5FA] hover:text-white underline-offset-2 hover:underline">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-[#60A5FA] hover:text-white underline-offset-2 hover:underline">
              Privacy Policy
            </Link>
            . <span className="text-red-400">*</span>
          </span>
        </label>

        <button
          type="button"
          disabled={submitting || !isAuthenticated}
          onClick={() => setConfirmOpen(true)}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-5 text-sm font-medium text-white disabled:opacity-50 transition-colors"
        >
          {submitting ? (
            <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          <span>
            {submitting
              ? "Processing..."
              : intent === "trial"
              ? "Activate 7-Day Free Trial"
              : provider === "manual_bank_transfer"
              ? "Submit Manual Payment Proof"
              : `Pay Now with ${providerMeta.label}`}
          </span>
        </button>
      </aside>

      <ConfirmDialog
        open={confirmOpen}
        title={
          intent === "trial"
            ? "Activate 7-Day Free Trial"
            : "Confirm Checkout Submission"
        }
        description={
          intent === "trial"
            ? `Start your 7-day free trial on ${selectedPlan.name} with no card charge today.`
            : `Proceed with ${providerMeta.label} for ${selectedPlan.name} (${formatMoney(
                settlementAmount,
                settlementCurrency,
                currencies
              )}).`
        }
        confirmLabel={intent === "trial" ? "Start Trial" : "Confirm & Proceed"}
        loading={submitting}
        onConfirm={handleConfirmSubmit}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
