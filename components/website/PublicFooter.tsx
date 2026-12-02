import React from "react";
import Link from "next/link";
import {
  FiFileText,
  FiHome,
  FiInfo,
  FiLayers,
  FiLock,
  FiLogIn,
  FiMail,
  FiShield,
  FiTag,
  FiUserPlus,
} from "react-icons/fi";

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#0F294A]">
              <img
                src="/icons/brand-icon.png"
                alt=""
                width={32}
                height={32}
                aria-hidden="true"
                className="h-8 w-8 rounded-lg object-contain shrink-0"
              />
              <span>INVENTOVEN</span>
            </div>
            <p className="mt-4 max-w-md text-sm text-slate-600 leading-relaxed">
              Modern wholesale inventory and sales management SaaS platform
              engineered by Devntom Solutions for multi-tenant wholesale
              distributors, suppliers, and sales teams.
            </p>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-900">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiHome className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Home</span>
                </Link>
              </li>
              <li>
                <Link href="/features" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiLayers className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Features</span>
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiTag className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Pricing &amp; Plans</span>
                </Link>
              </li>
              <li>
                <Link href="/about" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiInfo className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>About Us</span>
                </Link>
              </li>
              <li>
                <Link href="/contact" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiMail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Contact Us</span>
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-900">
              Account &amp; Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/login" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiLogIn className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Customer Login</span>
                </Link>
              </li>
              <li>
                <Link href="/register" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiUserPlus className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Start Free Trial</span>
                </Link>
              </li>
              <li>
                <Link href="/terms" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiFileText className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Terms &amp; Conditions</span>
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="inline-flex items-center gap-2 hover:text-[#0F294A] transition-colors duration-150">
                  <FiLock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Privacy Policy</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/saas-admin/login"
                  className="inline-flex items-center gap-2 text-slate-500 hover:text-[#0F294A] transition-colors duration-150"
                >
                  <FiShield className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>SaaS Admin Portal</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-slate-200 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            &copy; {new Date().getFullYear()} Devntom Solutions. All rights reserved.
          </p>
          <p>INVENTOVEN Wholesale Inventory &amp; Sales Management SaaS</p>
        </div>
      </div>
    </footer>
  );
}
