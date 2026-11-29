import React from "react";
import Link from "next/link";
import { FiBox } from "react-icons/fi";

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 font-display text-lg font-bold text-[#0F294A]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F294A] text-white">
                <FiBox className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>INVENTOVEN</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600 leading-relaxed">
              Modern wholesale inventory and sales management SaaS platform
              engineered by Devntom Solutions for multi-tenant wholesale
              distributors, suppliers, and sales teams.
            </p>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-900">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/" className="hover:text-[#0F294A]">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/features" className="hover:text-[#0F294A]">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#0F294A]">
                  Pricing &amp; Plans
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#0F294A]">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#0F294A]">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-900">
              Account &amp; Legal
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/login" className="hover:text-[#0F294A]">
                  Customer Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#0F294A]">
                  Start Free Trial
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#0F294A]">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#0F294A]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/saas-admin/login"
                  className="text-slate-500 hover:text-[#0F294A]"
                >
                  SaaS Admin Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            &copy; {new Date().getFullYear()} Devntom Solutions. All rights reserved.
          </p>
          <p>INVENTOVEN Wholesale Inventory &amp; Sales Management SaaS</p>
        </div>
      </div>
    </footer>
  );
}
