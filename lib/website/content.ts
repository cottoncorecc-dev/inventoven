import { unstable_cache } from "next/cache";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { SystemSetting } from "@/models/SystemSetting";

export interface WebsiteHomeContent {
  eyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  ctaBannerTitle: string;
  ctaBannerSubtitle: string;
}

export interface WebsiteFeaturesContent {
  eyebrow: string;
  title: string;
  subtitle: string;
}

export interface WebsiteAboutContent {
  eyebrow: string;
  title: string;
  intro: string;
  purposeTitle: string;
  purposeBody: string;
  companyTitle: string;
  companyBody: string;
}

export interface WebsiteContactContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  supportEmail: string;
  salesEmail: string;
  supportHours: string;
  companyLabel: string;
}

export interface WebsitePricingContent {
  eyebrow: string;
  title: string;
  subtitle: string;
}

export interface WebsiteFaqItem {
  q: string;
  a: string;
}

export const DEFAULT_HOME_CONTENT: WebsiteHomeContent = {
  eyebrow: "INVENTOVEN by Devntom Solutions",
  heroTitle: "Complete Wholesale Business Management, All in One Place.",
  heroSubtitle:
    "Manage inventory, purchases, sales, customers, suppliers, payments, accounts and business operations from one centralized platform.",
  ctaPrimaryLabel: "Start 7-Day Free Trial",
  ctaSecondaryLabel: "View Pricing",
  ctaBannerTitle: "Start Managing Your Wholesale Business Smarter.",
  ctaBannerSubtitle:
    "Create your isolated business workspace in minutes with a 7-day free trial or direct plan activation.",
};

export const DEFAULT_FEATURES_CONTENT: WebsiteFeaturesContent = {
  eyebrow: "INVENTOVEN Capabilities",
  title: "Built for End-to-End Wholesale Trade & Distribution",
  subtitle:
    "Every module in INVENTOVEN connects inventory batches, supplier procurement, POS, field salesmen, credit ledgers, returns, and accounting inside one unified system.",
};

export const DEFAULT_ABOUT_CONTENT: WebsiteAboutContent = {
  eyebrow: "About Us",
  title: "Wholesale Operations Software Built by Devntom Solutions",
  intro:
    "Devntom Solutions created INVENTOVEN to eliminate disconnected spreadsheets, untracked batch costs, and unverified field sales for wholesale distributors and trading companies.",
  purposeTitle: "Solving Real Wholesale Challenges",
  purposeBody:
    "Wholesale distributors operate with batch lots, expiry dates, freight landed costs, shop credit limits, field salesmen collections, and partial invoice returns. INVENTOVEN brings every one of those workflows into a structured, tenant-isolated SaaS platform.",
  companyTitle: "Devntom Solutions Reliability",
  companyBody:
    "Devntom Solutions designs dependable business platforms focused on accuracy, transparent financial tracking, role-based access control, and long-term operational reliability without external implementation bottlenecks.",
};

export const DEFAULT_CONTACT_CONTENT: WebsiteContactContent = {
  eyebrow: "Contact Us",
  title: "Contact Devntom Solutions",
  subtitle:
    "Reach our support and sales teams regarding INVENTOVEN plans, onboarding, payment verification, or technical assistance.",
  supportEmail: "support@devntomsolutions.com",
  salesEmail: "sales@devntomsolutions.com",
  supportHours: "Monday – Saturday, 9:00 AM – 6:00 PM PKT",
  companyLabel: "Devntom Solutions · INVENTOVEN SaaS Platform",
};

export const DEFAULT_PRICING_CONTENT: WebsitePricingContent = {
  eyebrow: "Pricing & Plans",
  title: "Simple, Transparent SaaS Pricing",
  subtitle:
    "Start a 7-day free trial on any plan with no card required, or buy directly to activate immediately.",
};

export const DEFAULT_FAQS: WebsiteFaqItem[] = [
  {
    q: "What is INVENTOVEN?",
    a: "INVENTOVEN is a multi-tenant wholesale business management SaaS platform developed by Devntom Solutions covering inventory, FIFO batches, supplier purchases, sales, POS, customer ledgers, order verification, returns, accounts, and reporting.",
  },
  {
    q: "Who can use it?",
    a: "Wholesale distributors, importers, FMCG suppliers, trading houses, pharmaceutical/electronics distributors, and multi-branch supply businesses with owners, managers, and field salesmen.",
  },
  {
    q: "Is there a free trial?",
    a: "Yes. Every plan includes a 7-day free trial so you can evaluate the complete workflow with your team before making a payment.",
  },
  {
    q: "What happens after seven days?",
    a: "If you do not upgrade before your trial ends, operational modules are temporarily locked while all of your business data stays preserved. Once you complete a plan payment, full access restores immediately.",
  },
  {
    q: "Can I purchase directly?",
    a: "Yes. Every plan has a Buy Now option alongside Start 7-Day Free Trial so you can activate Monthly, Yearly, Lifetime Standard, or Lifetime Premium immediately.",
  },
  {
    q: "Which payment methods are available?",
    a: "INVENTOVEN supports GoPayFast and Manual Bank / Mobile Wallet Payment for PKR checkout, and Stripe for international currencies (USD, EUR, GBP, AED, SAR).",
  },
  {
    q: "Can I upgrade my plan?",
    a: "Yes. You can upgrade from a trial or an existing plan at any time directly inside your workspace under Settings -> Subscription & Billing or through /pricing.",
  },
  {
    q: "Can multiple employees use it?",
    a: "Yes. Depending on your selected plan, you can invite multiple managers, cashiers, and field salesmen with role-based permissions inside your business workspace.",
  },
  {
    q: "Is my business data separate from other businesses?",
    a: "Yes. INVENTOVEN enforces strict tenant isolation so products, batches, invoices, customers, ledgers, and user records are scoped exclusively to your business.",
  },
  {
    q: "Can I cancel my subscription?",
    a: "Yes. Monthly and Yearly subscriptions can be cancelled anytime from Settings -> Subscription & Billing. You keep access through the end of your current paid period and your data stays preserved.",
  },
];

export const WEBSITE_CONTENT_TAG = "website-content";

export const WEBSITE_CONTENT_KEYS = {
  home: "website_content_home",
  features: "website_content_features",
  about: "website_content_about",
  contact: "website_content_contact",
  pricing: "website_content_pricing",
  faqs: "website_content_faqs",
} as const;

const fetchRawWebsiteSetting = unstable_cache(
  async (key: string): Promise<unknown | null> => {
    if (!isDatabaseConfigured()) return null;
    try {
      await connectDB();
      const doc = await SystemSetting.findOne({ key }).lean();
      return doc?.value ?? null;
    } catch {
      return null;
    }
  },
  ["inventoven-website-cms-v1"],
  { revalidate: 60, tags: [WEBSITE_CONTENT_TAG] }
);

export async function getWebsiteSectionContent<T>(
  key: string,
  fallback: T
): Promise<T> {
  const value = await fetchRawWebsiteSetting(key);
  if (!value) return fallback;
  if (Array.isArray(fallback)) {
    return Array.isArray(value) ? (value as T) : fallback;
  }
  return { ...fallback, ...(value as Record<string, unknown>) };
}
