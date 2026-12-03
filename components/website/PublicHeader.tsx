"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FiArrowRight,
  FiGlobe,
  FiHome,
  FiInfo,
  FiLayers,
  FiLogIn,
  FiMail,
  FiMenu,
  FiTag,
  FiX,
} from "react-icons/fi";
import { useWebsiteCurrency } from "@/components/website/CurrencyContext";
import type { CurrencyCode } from "@/types";

const NAV_LINKS = [
  { label: "Home", href: "/", icon: FiHome },
  { label: "Features", href: "/features", icon: FiLayers },
  { label: "Pricing", href: "/pricing", icon: FiTag },
  { label: "About Us", href: "/about", icon: FiInfo },
  { label: "Contact", href: "/contact", icon: FiMail },
];

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { currency, setCurrency, currencies } = useWebsiteCurrency();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          prefetch={true}
          className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
        >
          <img
            src="/icons/brand-icon.png"
            alt=""
            width={32}
            height={32}
            aria-hidden="true"
            className="h-8 w-8 rounded-lg object-contain shrink-0"
          />
          <span>INVENTOVEN</span>
        </Link>

        <nav
          aria-label="Primary website navigation"
          className="hidden lg:flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1"
        >
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch={true}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-1.5 text-sm transition-all duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-white font-semibold text-[#111827] shadow-xs ring-1 ring-[#E2E8F0]"
                    : "font-medium text-[#525C66] hover:text-[#111827]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 transition-colors hover:border-slate-300">
            <FiGlobe className="h-3.5 w-3.5 text-[#525C66] shrink-0" aria-hidden="true" />
            <label htmlFor="header-currency" className="sr-only">
              Select display currency
            </label>
            <select
              id="header-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              title="Select display currency"
              className="bg-transparent text-xs font-semibold text-[#111827] focus:outline-none cursor-pointer"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>

          <Link
            href="/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#111827] hover:bg-[#F8FAFC] hover:border-slate-300 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <FiLogIn className="h-3.5 w-3.5 text-[#525C66]" aria-hidden="true" />
            <span>Login</span>
          </Link>
          <Link
            href={`/register?intent=trial&currency=${currency}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0E1216] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span>Start Free Trial</span>
            <FiArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          title={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#111827] hover:bg-[#F8FAFC] transition-colors"
        >
          {mobileOpen ? (
            <FiX className="h-5 w-5" aria-hidden="true" />
          ) : (
            <FiMenu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen ? (
        <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-2 max-h-[calc(100vh-4.5rem)] overflow-y-auto">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch={true}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                    : "text-[#334155] hover:bg-[#F8FAFC]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{link.label}</span>
              </Link>
            );
          })}

          <div className="pt-2">
            <label
              htmlFor="mobile-currency"
              className="block text-xs font-semibold text-[#525C66] mb-1.5"
            >
              Currency
            </label>
            <select
              id="mobile-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="h-10 w-full rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm font-medium text-[#111827]"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#111827] hover:bg-[#F8FAFC] transition-colors"
            >
              <FiLogIn className="h-4 w-4" aria-hidden="true" />
              <span>Login</span>
            </Link>
            <Link
              href={`/register?intent=trial&currency=${currency}`}
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#0E1216] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
            >
              <span>Start Free Trial</span>
              <FiArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
