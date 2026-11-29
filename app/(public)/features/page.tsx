import type { Metadata } from "next";
import Link from "next/link";
import {
  FiActivity,
  FiBarChart2,
  FiCheckSquare,
  FiDollarSign,
  FiLayers,
  FiMonitor,
  FiPackage,
  FiRotateCcw,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiTruck,
  FiUsers,
} from "react-icons/fi";
import {
  DEFAULT_FEATURES_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore INVENTOVEN wholesale inventory, batch tracking, POS, order verification, and accounting features.",
  alternates: { canonical: "/features" },
};

const FEATURE_MODULES = [
  {
    icon: FiPackage,
    title: "Product Management",
    description:
      "Organize SKUs, categories, brands, packaging units, and wholesale pricing structures in a centralized catalog.",
  },
  {
    icon: FiLayers,
    title: "Inventory Management",
    description:
      "Monitor stock levels across your business workspace with stock adjustments, damaged goods logs, and low-stock alerts.",
  },
  {
    icon: FiActivity,
    title: "Batch-Based Inventory",
    description:
      "Track incoming stock by batch lot and purchase cost to maintain accurate batch-wise valuation and profit visibility.",
  },
  {
    icon: FiShoppingBag,
    title: "Purchase Management",
    description:
      "Manage new purchases, purchase orders, purchase history, and incoming supplier batch allocations.",
  },
  {
    icon: FiTruck,
    title: "Supplier Management",
    description:
      "Maintain supplier directories, supplier payments, and complete payable ledgers for wholesale procurement.",
  },
  {
    icon: FiShoppingCart,
    title: "Sales and Orders",
    description:
      "Handle wholesale order lifecycles from creation and pending status to confirmation, dispatch, completion, and invoicing.",
  },
  {
    icon: FiMonitor,
    title: "Salesman POS",
    description:
      "Equip field salesmen and counter staff with a dedicated POS interface, salesman order logs, and performance tracking.",
  },
  {
    icon: FiUsers,
    title: "Customer and Shop Management",
    description:
      "Manage retail shops and wholesale buyers, credit balances, customer ledgers, and payment collections.",
  },
  {
    icon: FiCheckSquare,
    title: "Order Verification",
    description:
      "Audit orders through verification requests, approval/rejection workflows, signed invoices, and verification history.",
  },
  {
    icon: FiRotateCcw,
    title: "Sales Returns",
    description:
      "Process return requests with pending approval queues, approved/rejected tracking, and full return history.",
  },
  {
    icon: FiDollarSign,
    title: "Accounts and Finance",
    description:
      "Track customer receivables, supplier payables, business expenses, payments, and financial transactions.",
  },
  {
    icon: FiBarChart2,
    title: "Reports and Analytics",
    description:
      "Access structured reporting for sales, purchases, batch-wise profit, product-wise profit, and stock valuation.",
  },
  {
    icon: FiShield,
    title: "User Roles and Permissions",
    description:
      "Assign Owner, Manager, and Salesman roles with server-enforced workspace isolation and permissions.",
  },
];

export default async function FeaturesPage() {
  const content = await getWebsiteSectionContent(
    WEBSITE_CONTENT_KEYS.features,
    DEFAULT_FEATURES_CONTENT
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          {content.eyebrow}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#0F294A] sm:text-4xl">
          {content.title}
        </h1>
        <p className="mt-3 text-base text-slate-600 leading-relaxed">
          {content.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {FEATURE_MODULES.map((mod, index) => {
          const Icon = mod.icon;
          return (
            <article
              key={mod.title}
              className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-400">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                  {mod.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {mod.description}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F294A]">
            Explore INVENTOVEN in Your Business Workspace
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Start a 7-day free trial or review pricing plans.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/pricing"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            Pricing &amp; Plans
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] whitespace-nowrap"
          >
            Start Free Trial
          </Link>
        </div>
      </div>
    </div>
  );
}
