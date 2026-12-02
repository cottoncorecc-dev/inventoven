"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiLoader,
  FiMail,
  FiUserPlus,
} from "react-icons/fi";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { OtpInput } from "@/components/ui/OtpInput";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";
import { DEFAULT_PLANS, formatMoney } from "@/config/constants";
import type { CurrencyCode, PlanConfig } from "@/types";

export default function CustomerRegisterPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [plans, setPlans] = useState<PlanConfig[]>(DEFAULT_PLANS);
  const [selectedPlanCode, setSelectedPlanCode] = useState("monthly_5000");
  const [purchaseIntent, setPurchaseIntent] = useState<"trial" | "buy">("trial");

  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("Wholesale Distribution");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>("PKR");
  const [address, setAddress] = useState("");

  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const planParam = params.get("plan");
    const intentParam = params.get("intent");
    const currencyParam = params.get("currency") as CurrencyCode | null;

    if (planParam) setSelectedPlanCode(planParam);
    if (intentParam === "buy" || intentParam === "trial") {
      setPurchaseIntent(intentParam);
    }
    if (
      currencyParam &&
      ["PKR", "USD", "EUR", "GBP", "AED", "SAR"].includes(currencyParam)
    ) {
      setDefaultCurrency(currencyParam);
    }

    fetch("/api/public/catalog")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.plans?.length > 0) {
          setPlans(d.plans);
        }
      })
      .catch(() => {});
  }, []);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    setOtpNotice(null);
    setOtpError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Enter a valid email address before requesting a verification code.");
      return;
    }

    setOtpBusy(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ email: email.trim(), purpose: "register" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to send OTP.");
        return;
      }
      setOtpSent(true);
      setOtpVerified(false);
      setOtpCode("");
      setOtpNotice(data.message);
    } catch {
      setErrorMsg("Network error while sending verification code.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    setOtpError(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpError("Enter all 6 numeric digits of your verification code.");
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ email: email.trim(), code: otpCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpError(data.error || "OTP verification failed. Please check the code or resend a new one.");
        return;
      }
      setOtpVerified(true);
      setOtpError(null);
      setOtpNotice("Email verified successfully.");
    } catch {
      setOtpError("Network error while verifying OTP.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg("Full name must be at least 2 characters.");
      return;
    }
    if (businessName.trim().length < 2) {
      setErrorMsg("Business/company name must be at least 2 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (phone.trim().length < 7) {
      setErrorMsg("Please enter a valid phone number.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    if (!acceptTerms) {
      setErrorMsg("You must accept the Terms and Conditions and Privacy Policy.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({
          fullName,
          businessName,
          businessType,
          email,
          phone,
          country,
          defaultCurrency,
          address: address.trim() || undefined,
          selectedPlanCode,
          purchaseIntent,
          otpCode: otpCode.trim() || undefined,
          password,
          confirmPassword,
          acceptTerms,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Registration failed.");
        return;
      }

      setSuccessMsg(data.message);
      addToast({
        type: "success",
        title: "Account created",
        message: data.message,
      });
      router.push(data.redirectTo || "/app/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error while creating account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          {purchaseIntent === "buy"
            ? "Direct Plan Purchase Onboarding"
            : "7-Day Free Trial Included · No Card Required"}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F294A]">
          Create Business Account
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Set up your isolated INVENTOVEN wholesale workspace.
        </p>
      </div>

      {/* Onboarding Intent & Selected Plan */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-[#F4F6F9] p-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="reg-plan"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Selected Plan
          </label>
          <select
            id="reg-plan"
            value={selectedPlanCode}
            onChange={(e) => setSelectedPlanCode(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
          >
            {plans.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name} ({formatMoney(p.basePrice, "PKR")})
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-1.5">
            Activation Mode
          </span>
          <div className="grid grid-cols-2 gap-1.5 bg-white border border-slate-300 rounded-lg p-1 text-xs h-10 items-center">
            <button
              type="button"
              onClick={() => setPurchaseIntent("trial")}
              className={`h-full rounded-md font-semibold transition-colors ${
                purchaseIntent === "trial"
                  ? "bg-[#0F294A] text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              7-Day Free Trial
            </button>
            <button
              type="button"
              onClick={() => setPurchaseIntent("buy")}
              className={`h-full rounded-md font-semibold transition-colors ${
                purchaseIntent === "buy"
                  ? "bg-[#1D4ED8] text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              Buy Now
            </button>
          </div>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800"
        >
          <FiCheckCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-fullname"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Full name <span className="text-red-600">*</span>
            </label>
            <input
              id="reg-fullname"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Muhammad Ali"
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="reg-phone"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Phone number <span className="text-red-600">*</span>
            </label>
            <input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 0000000"
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            />
          </div>
        </div>

        {/* Email + Optional Email OTP Verification */}
        <div className="space-y-2">
          <label
            htmlFor="reg-email"
            className="block text-sm font-medium text-slate-800"
          >
            Email address <span className="text-red-600">*</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setOtpVerified(false);
                setOtpError(null);
              }}
              placeholder="owner@company.com"
              disabled={submitting}
              className="h-10.5 flex-1 rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            />
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={otpBusy || submitting}
              className="inline-flex h-10.5 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-4 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap transition-colors disabled:opacity-60"
            >
              {otpBusy ? (
                <FiLoader className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FiMail className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{otpBusy ? "Sending..." : otpSent ? "Resend OTP" : "Send Email OTP"}</span>
            </button>
          </div>

          {otpSent ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              {otpNotice ? (
                <p className="text-xs text-slate-600">{otpNotice}</p>
              ) : null}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <OtpInput
                  id="reg-otp"
                  value={otpCode}
                  onChange={(next) => {
                    setOtpCode(next);
                    if (otpError) setOtpError(null);
                  }}
                  disabled={otpVerified || otpBusy}
                  error={otpError}
                  label="Email verification OTP"
                />
                {otpVerified ? (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 shrink-0">
                    <FiCheckCircle className="h-4 w-4" aria-hidden="true" />
                    Email Verified
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={otpBusy || otpCode.length < 6}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-xs font-semibold text-white hover:bg-[#1E3A5F] transition-colors disabled:opacity-50 shrink-0"
                  >
                    {otpBusy ? (
                      <FiLoader className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>{otpBusy ? "Verifying..." : "Verify OTP"}</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Tip: You can paste all 6 digits at once into any box.
              </p>
            </div>
          ) : null}
        </div>

        {/* Business Details */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-business"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Business/company name <span className="text-red-600">*</span>
            </label>
            <input
              id="reg-business"
              type="text"
              autoComplete="organization"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Al-Madina Distributors"
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="reg-biz-type"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Business type
            </label>
            <select
              id="reg-biz-type"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            >
              <option value="Wholesale Distribution">Wholesale Distribution</option>
              <option value="FMCG & Grocery Supply">FMCG &amp; Grocery Supply</option>
              <option value="Pharma & Medical Supply">Pharma &amp; Medical Supply</option>
              <option value="Electronics & Hardware">Electronics &amp; Hardware</option>
              <option value="Import & Export Trading">Import &amp; Export Trading</option>
              <option value="Retail & Cash-and-Carry">Retail &amp; Cash-and-Carry</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-country"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Country
            </label>
            <select
              id="reg-country"
              autoComplete="country-name"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            >
              <option value="Pakistan">Pakistan</option>
              <option value="United Arab Emirates">United Arab Emirates</option>
              <option value="Saudi Arabia">Saudi Arabia</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="United States">United States</option>
              <option value="European Union">European Union</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="reg-currency"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Workspace currency
            </label>
            <select
              id="reg-currency"
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            >
              <option value="PKR">PKR — Pakistani Rupee</option>
              <option value="USD">USD — US Dollar</option>
              <option value="EUR">EUR — Euro</option>
              <option value="GBP">GBP — British Pound</option>
              <option value="AED">AED — UAE Dirham</option>
              <option value="SAR">SAR — Saudi Riyal</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-address"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Business address{" "}
            <span className="text-xs font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="reg-address"
            type="text"
            autoComplete="street-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, Market / Warehouse Area, City"
            disabled={submitting}
            className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PasswordInput
            id="reg-password"
            name="password"
            label="Password"
            value={password}
            onChange={setPassword}
            placeholder="Minimum 8 characters"
            helperText="At least 8 characters required."
            autoComplete="new-password"
            disabled={submitting}
            error={
              password && password.length < 8
                ? "Password must be at least 8 characters."
                : undefined
            }
          />

          <PasswordInput
            id="reg-confirm-password"
            name="confirmPassword"
            label="Confirm password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat password"
            autoComplete="new-password"
            disabled={submitting}
            error={
              confirmPassword && confirmPassword !== password
                ? "Passwords do not match."
                : undefined
            }
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            disabled={submitting}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F294A] focus:ring-[#1D4ED8]"
          />
          <span>
            I agree to the{" "}
            <Link
              href="/terms"
              className="font-semibold text-[#1D4ED8] hover:underline"
            >
              Terms and Conditions
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="font-semibold text-[#1D4ED8] hover:underline"
            >
              Privacy Policy
            </Link>
            . <span className="text-red-600">*</span>
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A] disabled:opacity-60 transition-colors"
        >
          {submitting ? (
            <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FiUserPlus className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {submitting
              ? "Creating Account..."
              : purchaseIntent === "buy"
              ? "Create Account & Continue to Checkout"
              : "Create Account & Start 7-Day Free Trial"}
          </span>
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium text-slate-400">OR</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <GoogleAuthButton
        mode="register"
        businessName={businessName}
        disabled={submitting}
        onError={(msg) => setErrorMsg(msg || null)}
      />

      <p className="mt-6 text-center text-xs text-slate-600">
        Already have an INVENTOVEN account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#1D4ED8] hover:text-[#0F294A]"
        >
          Login here
        </Link>
      </p>
    </div>
  );
}
