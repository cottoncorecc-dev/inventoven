"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiCheckCircle, FiLoader, FiLock, FiShield } from "react-icons/fi";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";

export default function SaasAdminLoginPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // First-run claim state (only when DB is configured, no admin exists, and no env password set)
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [fullName, setFullName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/saas-admin/status")
      .then((r) => r.json())
      .then((d) => {
        setDbConfigured(Boolean(d.dbConfigured));
        setNeedsBootstrap(Boolean(d.needsBootstrap));
      })
      .catch(() => {
        // Ignore
      });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Enter a valid administrator email.");
      return;
    }
    if (!password) {
      setErrorMsg("Password is required.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/saas-admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Administrator authentication failed.");
        return;
      }

      setSuccessMsg(data.message);
      addToast({
        type: "success",
        title: "SaaS Admin authenticated",
        message: "Redirecting to Devntom Solutions control portal.",
      });
      router.push(data.redirectTo || "/saas-admin/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg("Full name is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg("Enter a valid administrator email.");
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
      const res = await fetch("/api/auth/saas-admin/bootstrap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ fullName, email, password, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Initial setup failed.");
        return;
      }

      setSuccessMsg(data.message);
      addToast({
        type: "success",
        title: "Super Admin initialized",
        message: "Opening SaaS Super Admin Portal.",
      });
      router.push("/saas-admin/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error during initialization.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      <header className="sticky top-0 z-30 border-b border-slate-200/20 bg-[#0F294A] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight min-w-0">
            <FiShield className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="truncate">INVENTOVEN · SaaS Admin Portal</span>
          </div>
          <Link
            href="/"
            className="text-xs font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Public Website
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Devntom Solutions Restricted Access
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F294A]">
              {needsBootstrap
                ? "Initialize First SaaS Super Admin"
                : "SaaS Admin Login"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {needsBootstrap
                ? "No administrator account exists yet. Claim the initial Super Admin account below; this setup locks automatically once completed."
                : "Authorized Devntom Solutions administrators only. Business accounts cannot access this portal."}
            </p>
          </div>

          {!dbConfigured ? (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                MongoDB is not configured yet. Configure <code>MONGODB_URI</code> (and optionally <code>SAAS_ADMIN_EMAIL</code> / <code>SAAS_ADMIN_PASSWORD</code>) in environment variables to enable SaaS Admin authentication.
              </span>
            </div>
          ) : null}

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

          {needsBootstrap ? (
            <form onSubmit={handleBootstrap} noValidate className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="admin-claim-name"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Administrator full name <span className="text-red-600">*</span>
                </label>
                <input
                  id="admin-claim-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Devntom Administrator"
                  disabled={submitting}
                  className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-claim-email"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Administrator email <span className="text-red-600">*</span>
                </label>
                <input
                  id="admin-claim-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@devntomsolutions.com"
                  disabled={submitting}
                  className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
                />
              </div>

              <PasswordInput
                id="admin-claim-password"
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
                id="admin-claim-confirm"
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

              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FiLock className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {submitting ? "Initializing..." : "Initialize Super Admin"}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} noValidate className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="admin-login-email"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Email <span className="text-red-600">*</span>
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@devntomsolutions.com"
                  disabled={submitting}
                  className="h-10.5 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors"
                />
              </div>

              <PasswordInput
                id="admin-login-password"
                name="password"
                label="Password"
                value={password}
                onChange={setPassword}
                placeholder="Enter administrator password"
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
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FiLock className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{submitting ? "Signing in..." : "Login"}</span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
