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
    <footer className="border-t border-[#1E242B] bg-[#0B0E11] text-white">
      <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white p-1 shrink-0">
                <img
                  src="/icons/brand-icon.png"
                  alt=""
                  width={28}
                  height={28}
                  aria-hidden="true"
                  className="h-7 w-7 object-contain"
                />
              </span>
              <span>INVENTOVEN</span>
            </div>
            <p className="mt-4 max-w-md text-sm text-slate-400 leading-relaxed">
              Modern wholesale inventory and sales management SaaS platform
              engineered by Devntom Solutions for multi-tenant wholesale
              distributors, suppliers, and sales teams.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/register?intent=trial"
                className="inline-flex items-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white transition-colors duration-150"
              >
                Start Free Trial
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center rounded-full border border-[#262E38] bg-[#141920] hover:border-[#3B82F6]/60 px-4 py-2 text-xs font-medium text-slate-200 transition-colors duration-150"
              >
                Book Demo
              </Link>
            </div>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li>
                <Link
                  href="/"
                  prefetch={true}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiHome className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Home</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/features"
                  prefetch={true}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiLayers className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Features</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  prefetch={true}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiTag className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Pricing &amp; Plans</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  prefetch={true}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiInfo className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>About Us</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  prefetch={true}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiMail className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Contact Us</span>
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
              Account &amp; Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiLogIn className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Customer Login</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiUserPlus className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Start Free Trial</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  prefetch={true}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiFileText className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Terms &amp; Conditions</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  prefetch={true}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-150"
                >
                  <FiLock className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>Privacy Policy</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/saas-admin/login"
                  className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors duration-150"
                >
                  <FiShield className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                  <span>SaaS Admin Portal</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-[#1E242B] pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            &copy; {new Date().getFullYear()} Devntom Solutions. All rights reserved.
          </p>
          <p>INVENTOVEN Wholesale Inventory &amp; Sales Management SaaS</p>
        </div>
      </div>
    </footer>
  );
}
