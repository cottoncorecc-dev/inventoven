"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiArrowRight, FiBriefcase } from "react-icons/fi";
import { useToast } from "@/components/ui/ToastProvider";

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
  const [phone, setPhone] = useState("");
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
          phone: phone.trim(),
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
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          One More Step · 7-Day Free Trial
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0F294A]">
          Set Up Your Business Workspace
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Signed in as <strong className="text-slate-900">{userName}</strong> ({userEmail}). Enter your wholesale business details to activate your isolated INVENTOVEN workspace.
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="complete-business-name"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Business / Company Name <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <FiBriefcase className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              id="complete-business-name"
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Al-Madina Wholesale Distributors"
              disabled={submitting}
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="complete-phone"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Business Phone Number <span className="text-red-600">*</span>
          </label>
          <input
            id="complete-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+92 300 0000000"
            disabled={submitting}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A] disabled:opacity-60 transition-colors"
        >
          <span>
            {submitting ? "Creating Workspace..." : "Create Workspace & Start 7-Day Trial"}
          </span>
          <FiArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
