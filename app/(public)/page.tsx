import type { Metadata } from "next";
import Link from "next/link";
import {
  FiArrowRight,
  FiBarChart2,
  FiCheckCircle,
  FiLayers,
  FiLock,
  FiPackage,
  FiShield,
  FiTruck,
  FiUsers,
} from "react-icons/fi";
import { DEFAULT_PLANS, formatMoney } from "@/config/constants";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import {
  DEFAULT_HOME_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";
import { Plan } from "@/models/Plan";
import type { PlanConfig } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wholesale Inventory & Sales Management SaaS",
  description:
    "INVENTOVEN by Devntom Solutions unifies batch inventory, supplier purchases, salesman POS, customer shop ledgers, order verification, and financial reporting.",
  alternates: { canonical: "/" },
};

const BENEFITS = [
  {
    icon: FiLayers,
    title: "Multi-Tenant Data Isolation",
    description:
      "Every registered wholesale business operates inside its own isolated workspace with tenant-scoped data access.",
  },
  {
    icon: FiPackage,
    title: "Batch & Stock Control",
    description:
      "Structured FIFO batch inventory, stock adjustments, damaged goods tracking, and low-stock alerts.",
  },
  {
    icon: FiTruck,
    title: "Field Salesmen & Order Verification",
    description:
      "Dedicated controls for salesmen POS, shop balances, signed WhatsApp order verification, and approval workflows.",
  },
  {
    icon: FiShield,
    title: "Role-Based Access Control",
    description:
      "Separate permissions for Business Owners, Managers, and Salesmen enforced on both interface and server APIs.",
  },
];

const KEY_FEATURES = [
  "Product & Category Catalog",
  "Batch-Based FIFO Inventory Tracking",
  "Supplier Purchases & Payable Ledgers",
  "Wholesale Sales & Dispatch Orders",
  "Salesman POS & Performance Tracking",
  "Customer Shops & Receivables",
  "Signed Invoice Order Verification",
  "Sales Returns & Approval Queue",
  "Accounts, Expenses & Profit Reports",
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Create Your Business Workspace",
    description:
      "Register with email or Google to provision an isolated wholesale workspace and activate your 7-day free trial automatically.",
  },
  {
    step: "02",
    title: "Configure Team Roles & Catalog",
    description:
      "Invite managers and salesmen with scoped workspace permissions, add products, and receive supplier batches.",
  },
  {
    step: "03",
    title: "Manage Operations & Scale",
    description:
      "Upgrade smoothly to Starter Lifetime, Professional Lifetime, Enterprise Lifetime, or Monthly Subscription via Stripe, GoPayFast, or Bank Transfer.",
  },
];

export default async function HomePage() {
  const content = await getWebsiteSectionContent(
    WEBSITE_CONTENT_KEYS.home,
    DEFAULT_HOME_CONTENT
  );

  let plans: PlanConfig[] = DEFAULT_PLANS;
  if (isDatabaseConfigured()) {
    try {
      await connectDB();
      await ensureBaseCatalogSeeded();
      const dbPlans = await Plan.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
      if (dbPlans.length > 0) {
        plans = dbPlans.map((p) => ({
          code: p.code,
          name: p.name,
          billingType: p.billingType,
          baseCurrency: p.baseCurrency,
          basePrice: p.basePrice,
          description: p.description,
          features: p.features,
          limits: p.limits,
          sortOrder: p.sortOrder,
          isActive: p.isActive,
        }));
      }
    } catch {
      // Keep default plans cleanly
    }
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                {content.eyebrow}
              </p>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#0F294A] sm:text-5xl leading-[1.1] text-balance">
                {content.heroTitle}
              </h1>
              <p className="mt-5 max-w-2xl text-base text-slate-600 leading-relaxed">
                {content.heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap"
                >
                  <span>{content.ctaPrimaryLabel}</span>
                  <FiArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <span>{content.ctaSecondaryLabel}</span>
                </Link>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                7-day automatic trial for eligible businesses · PKR, USD, GBP, SAR &amp; AED display support
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-[#F4F6F9] p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <span className="font-display text-sm font-bold text-[#0F294A]">
                    Platform Architecture
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    Multi-Tenant SaaS
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <FiLock className="h-4 w-4 text-[#1D4ED8]" />
                    <p className="mt-2 text-xs font-semibold text-slate-900">
                      Isolated Workspaces
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Strict business tenant boundaries enforced server-side.
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <FiUsers className="h-4 w-4 text-[#1D4ED8]" />
                    <p className="mt-2 text-xs font-semibold text-slate-900">
                      Role Permissions
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Dedicated access levels for Owner, Manager, and Salesman.
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <FiBarChart2 className="h-4 w-4 text-[#1D4ED8]" />
                    <p className="mt-2 text-xs font-semibold text-slate-900">
                      FIFO Batch Accounting
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Real-time stock valuation, gross profit, and shop ledgers.
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <FiCheckCircle className="h-4 w-4 text-green-700" />
                    <p className="mt-2 text-xs font-semibold text-slate-900">
                      7-Day Free Trial
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Instant trial activation with full data preservation.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Introduction & Main Benefits */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <h2 className="font-display text-2xl font-bold text-[#0F294A] sm:text-3xl">
            Built Specifically for Wholesale Distribution Operations
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            Wholesale distributors manage complex batch lots, field salesmen,
            shop credit ledgers, and order verification. INVENTOVEN replaces
            disconnected spreadsheets with a unified, cloud-hosted workspace.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.title}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                  {b.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {b.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Key Features */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0F294A]">
                Key Software Capabilities
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Complete end-to-end wholesale modules organized inside one clean workspace.
              </p>
            </div>
            <Link
              href="/features"
              className="text-sm font-semibold text-[#1D4ED8] hover:text-[#0F294A] whitespace-nowrap"
            >
              Explore all features &rarr;
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {KEY_FEATURES.map((feat) => (
              <div
                key={feat}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-[#F4F6F9] px-4 py-3.5"
              >
                <FiCheckCircle className="h-4 w-4 shrink-0 text-green-700" />
                <span className="text-sm font-medium text-slate-900">{feat}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How INVENTOVEN Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="font-display text-2xl font-bold text-[#0F294A]">
          How INVENTOVEN Works
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <span className="font-mono text-sm font-bold text-[#1D4ED8]">
                {item.step}.
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0F294A]">
                Transparent Pricing &amp; Plans
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Starter, Professional, Enterprise Lifetime, and Monthly Subscription plans priced in PKR with multi-currency display.
              </p>
            </div>
            <Link
              href="/pricing"
              className="text-sm font-semibold text-[#1D4ED8] hover:text-[#0F294A] whitespace-nowrap"
            >
              Compare plans &amp; currencies &rarr;
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => (
              <div
                key={plan.code}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F4F6F9] p-6"
              >
                <div>
                  <p className="text-xs font-semibold uppercase text-[#1D4ED8]">
                    {plan.billingType === "monthly" ? "Recurring" : "One-time payment"}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                    {plan.name}
                  </h3>
                  <p className="mt-3 font-mono text-xl font-bold text-[#0F294A] tabular-nums">
                    {formatMoney(plan.basePrice, "PKR")}
                    {plan.billingType === "monthly" ? " / month" : ""}
                  </p>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    {plan.limits.users} · {plan.limits.products || "Unlimited products"}
                  </p>
                </div>
                <Link
                  href={`/checkout?plan=${plan.code}`}
                  className="mt-5 block rounded-lg bg-[#0F294A] px-4 py-2 text-center text-xs font-semibold text-white hover:bg-[#1E3A5F]"
                >
                  Choose Plan
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="bg-[#0F294A] text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-2xl font-bold">
              {content.ctaBannerTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-300 max-w-xl">
              {content.ctaBannerSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/register"
              className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#0F294A] hover:bg-slate-100 whitespace-nowrap"
            >
              Start Free Trial
            </Link>
            <Link
              href="/contact"
              className="rounded-lg border border-slate-400 px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] whitespace-nowrap"
            >
              Contact Devntom Solutions
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
