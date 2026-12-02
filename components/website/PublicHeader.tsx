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
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#0F294A] whitespace-nowrap shrink-0"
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
          className="hidden lg:flex items-center gap-8"
        >
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`relative py-1 text-sm transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? "font-semibold text-[#0F294A] after:absolute after:inset-x-0 after:-bottom-[19px] after:h-0.5 after:bg-[#1D4ED8]"
                    : "font-medium text-slate-600 hover:text-[#0F294A]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <div className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 transition-colors hover:border-slate-300">
            <FiGlobe className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <label htmlFor="header-currency" className="sr-only">
              Select display currency
            </label>
            <select
              id="header-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              title="Select display currency"
              className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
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
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0F294A] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <FiLogIn className="h-4 w-4" aria-hidden="true" />
            <span>Login</span>
          </Link>
          <Link
            href={`/register?intent=trial&currency=${currency}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-sm font-medium text-white hover:bg-[#1E3A5F] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <span>Start Free Trial</span>
            <FiArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          title={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
        >
          {mobileOpen ? (
            <FiX className="h-5 w-5" aria-hidden="true" />
          ) : (
            <FiMenu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen ? (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 max-h-[calc(100vh-4rem)] overflow-y-auto">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? "bg-blue-50 text-[#1D4ED8] font-semibold" : "text-slate-700 hover:bg-slate-50"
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
              className="block text-xs font-semibold text-slate-500 mb-1.5"
            >
              Currency
            </label>
            <select
              id="mobile-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <FiLogIn className="h-4 w-4" aria-hidden="true" />
              <span>Login</span>
            </Link>
            <Link
              href={`/register?intent=trial&currency=${currency}`}
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0F294A] px-4 text-sm font-medium text-white hover:bg-[#1E3A5F] transition-colors"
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
