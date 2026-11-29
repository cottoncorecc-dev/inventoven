"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiCheckCircle, FiUserPlus } from "react-icons/fi";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useToast } from "@/components/ui/ToastProvider";

export default function CustomerRegisterPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
      setErrorMsg("You must accept the Terms and Conditions to continue.");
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
          email,
          phone,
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
    <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          7-Day Free Trial Included
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#0F294A]">
          Create Business Account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Set up your isolated INVENTOVEN wholesale workspace.
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-green-200 bg-green-50 p-3.5 text-sm text-green-800"
        >
          <FiCheckCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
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
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Muhammad Ali"
              disabled={submitting}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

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
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Al-Madina Distributors"
              disabled={submitting}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-email"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Email address <span className="text-red-600">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@company.com"
              disabled={submitting}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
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
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 0000000"
              disabled={submitting}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PasswordInput
            id="reg-password"
            name="password"
            label="Password"
            value={password}
            onChange={setPassword}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
            disabled={submitting}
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

        <label className="flex items-start gap-2.5 text-xs text-slate-700">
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
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F294A] disabled:opacity-60 transition-colors"
        >
          <FiUserPlus className="h-4 w-4" />
          <span>{submitting ? "Creating Account..." : "Create Account"}</span>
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
