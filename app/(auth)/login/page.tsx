"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiCheckCircle, FiLoader, FiLogIn } from "react-icons/fi";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";

const LOGIN_ERROR_MAP: Record<string, string> = {
  business_suspended:
    "Your business workspace has been suspended. Please contact Devntom Solutions support.",
  no_business_workspace:
    "No active business workspace was found for your account.",
  database_unconfigured:
    "Database is not configured yet. Please configure MONGODB_URI first.",
};

export default function CustomerLoginPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [redirectPath, setRedirectPath] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    if (code) {
      setErrorMsg(LOGIN_ERROR_MAP[code] || code);
    }
    const next = params.get("redirect");
    if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/saas-admin")) {
      setRedirectPath(next);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ email, password, rememberMe }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Sign in failed.");
        return;
      }

      setSuccessMsg(data.message || "Signed in successfully.");
      addToast({
        type: "success",
        title: "Welcome back",
        message: "Opening your INVENTOVEN business workspace.",
      });
      router.push(redirectPath || data.redirectTo || "/app/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          Business Workspace Access
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F294A]">
          Customer Login
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Sign in to manage your wholesale business on INVENTOVEN.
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
            htmlFor="login-email"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Email address <span className="text-red-600">*</span>
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@company.com"
            disabled={submitting}
            className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
          />
        </div>

        <PasswordInput
          id="login-password"
          name="password"
          label="Password"
          value={password}
          onChange={setPassword}
          placeholder="Enter your password"
          autoComplete="current-password"
          disabled={submitting}
        />

        <div className="flex items-center justify-between gap-2 text-xs">
          <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={submitting}
              className="h-4 w-4 rounded border-slate-300 text-[#0F294A] focus:ring-[#1D4ED8]"
            />
            <span>Remember me</span>
          </label>
          <Link
            href="/forgot-password"
            className="font-medium text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A] disabled:opacity-60 transition-colors"
        >
          {submitting ? (
            <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FiLogIn className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{submitting ? "Signing in..." : "Login"}</span>
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium text-slate-400">OR</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <GoogleAuthButton
        mode="login"
        disabled={submitting}
        onError={(msg) => setErrorMsg(msg || null)}
      />

      <p className="mt-6 text-center text-xs text-slate-600">
        New to INVENTOVEN?{" "}
        <Link
          href="/register"
          className="font-semibold text-[#1D4ED8] hover:text-[#0F294A] transition-colors"
        >
          Create an account &amp; start 7-day trial
        </Link>
      </p>
    </div>
  );
}
