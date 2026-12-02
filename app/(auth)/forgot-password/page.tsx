"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FiAlertCircle, FiCheckCircle, FiLoader, FiMail } from "react-icons/fi";
import { useToast } from "@/components/ui/ToastProvider";

export default function ForgotPasswordPage() {
  const { addToast } = useToast();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to process recovery request.");
        return;
      }

      setSuccessMsg(data.message);
      addToast({
        type: "success",
        title: "Recovery request processed",
        message: "Check your email configuration for token delivery.",
      });
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          Account Recovery
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F294A]">
          Reset Your Password
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter your registered email address to request a secure password reset token.
        </p>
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
        <div>
          <label
            htmlFor="recovery-email"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Email address <span className="text-red-600">*</span>
          </label>
          <input
            id="recovery-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            disabled={submitting}
            className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60 transition-colors"
        >
          {submitting ? (
            <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FiMail className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{submitting ? "Generating Token..." : "Request Reset Token"}</span>
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-600">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
        >
          Back to Customer Login
        </Link>
      </p>
    </div>
  );
}
