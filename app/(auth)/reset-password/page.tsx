"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FiAlertCircle, FiCheckCircle, FiKey, FiLoader } from "react-icons/fi";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToast } = useToast();

  const [token, setToken] = useState(() => searchParams.get("token") ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (token.trim().length < 16) {
      setErrorMsg("Enter a valid password reset token.");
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

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({
          token: token.trim(),
          password,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to reset password.");
        return;
      }

      setSuccessMsg(data.message);
      addToast({
        type: "success",
        title: "Password updated",
        message: "You can now sign in with your new password.",
      });
      setTimeout(() => {
        router.push(data.redirectTo || "/login");
      }, 1200);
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
          Set a New Password
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Paste your recovery token and choose a new password (minimum 8 characters).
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
            htmlFor="reset-token"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Reset Token <span className="text-red-600">*</span>
          </label>
          <input
            id="reset-token"
            type="text"
            autoComplete="one-time-code"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste reset token"
            disabled={submitting}
            className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
          />
        </div>

        <PasswordInput
          id="new-password"
          name="password"
          label="New Password"
          value={password}
          onChange={setPassword}
          placeholder="Minimum 8 characters"
          helperText="At least 8 characters required."
          autoComplete="new-password"
          required
          disabled={submitting}
          error={
            password && password.length < 8
              ? "Password must be at least 8 characters."
              : undefined
          }
        />

        <PasswordInput
          id="confirm-password"
          name="confirmPassword"
          label="Confirm New Password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Repeat new password"
          autoComplete="new-password"
          required
          disabled={submitting}
          error={
            confirmPassword && confirmPassword !== password
              ? "Passwords do not match."
              : undefined
          }
        />

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60 transition-colors"
        >
          {submitting ? (
            <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FiKey className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{submitting ? "Updating Password..." : "Update Password"}</span>
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-600">
        Need a new token?{" "}
        <Link
          href="/forgot-password"
          className="font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
        >
          Request Reset Token
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 space-y-4 animate-pulse">
          <div className="h-4 w-32 rounded bg-slate-200" />
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="h-10 w-full rounded-lg bg-slate-200" />
          <div className="h-10 w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
