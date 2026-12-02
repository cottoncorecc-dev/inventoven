"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiArrowRight, FiBriefcase, FiLoader } from "react-icons/fi";
import { useToast } from "@/components/ui/ToastProvider";
import type { CurrencyCode } from "@/types";

export function CompleteRegistrationClient({
  userName,
  userEmail,
}: {
  userName: string;
  userEmail: string;
}) {
  const router = useRouter();
  const { addToast } = useToast();

  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("Wholesale Distribution");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>("PKR");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    if (businessName.trim().length < 2) {
      setErrorMsg("Business/company name must be at least 2 characters.");
      return;
    }
    if (phone.trim().length < 7) {
      setErrorMsg("Please enter a valid business phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/complete-registration", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({
          businessName: businessName.trim(),
          businessType,
          phone: phone.trim(),
          country,
          defaultCurrency,
          address: address.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to complete business setup.");
        return;
      }

      addToast({
        type: "success",
        title: "Workspace ready",
        message: data.message || "Your 7-day free trial is now active.",
      });
      router.push(data.redirectTo || "/app/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error while creating workspace. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 shadow-xs">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          One More Step · 7-Day Free Trial
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F294A]">
          Set Up Your Business Workspace
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Signed in as <strong className="text-slate-900">{userName}</strong> ({userEmail}). Enter your wholesale business details to activate your isolated INVENTOVEN workspace.
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label
            htmlFor="complete-business-name"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Business / Company Name <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <FiBriefcase className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              id="complete-business-name"
              type="text"
              autoComplete="organization"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Al-Madina Wholesale Distributors"
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="complete-biz-type"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Business Type
            </label>
            <select
              id="complete-biz-type"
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
            </select>
          </div>

          <div>
            <label
              htmlFor="complete-phone"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Business Phone <span className="text-red-600">*</span>
            </label>
            <input
              id="complete-phone"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="complete-country"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Country
            </label>
            <select
              id="complete-country"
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
            </select>
          </div>

          <div>
            <label
              htmlFor="complete-currency"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Currency
            </label>
            <select
              id="complete-currency"
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
              disabled={submitting}
              className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
            >
              <option value="PKR">PKR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
              <option value="AED">AED</option>
              <option value="SAR">SAR</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="complete-address"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Business Address{" "}
            <span className="text-xs font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="complete-address"
            type="text"
            autoComplete="street-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Warehouse / Office address"
            disabled={submitting}
            className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A] disabled:opacity-60 transition-colors"
        >
          {submitting ? (
            <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          <span>
            {submitting ? "Creating Workspace..." : "Create Workspace & Start 7-Day Trial"}
          </span>
          {!submitting ? <FiArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </button>
      </form>
    </div>
  );
}
