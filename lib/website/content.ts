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
  heroTitle: "Wholesale Inventory & Sales Management Built for Multi-Tenant Scale",
  heroSubtitle:
    "INVENTOVEN unifies batch inventory, supplier purchases, salesman POS, customer shop ledgers, order verification, and financial reporting inside a clean, tenant-isolated SaaS platform.",
  ctaPrimaryLabel: "Start 7-Day Free Trial",
  ctaSecondaryLabel: "View Pricing & Plans",
  ctaBannerTitle: "Ready to Start Your 7-Day Free Trial?",
  ctaBannerSubtitle:
    "Launch your isolated INVENTOVEN business workspace in minutes with email registration or Google sign-in.",
};

export const DEFAULT_FEATURES_CONTENT: WebsiteFeaturesContent = {
  eyebrow: "INVENTOVEN Capabilities",
  title: "Complete Wholesale Operations Architecture",
  subtitle:
    "Every module in INVENTOVEN is purpose-built for wholesale trade, inventory batch accountability, and multi-user distribution teams.",
};

export const DEFAULT_ABOUT_CONTENT: WebsiteAboutContent = {
  eyebrow: "About INVENTOVEN",
  title: "Purpose-Built Wholesale Management Software by Devntom Solutions",
  intro:
    "INVENTOVEN is a multi-tenant SaaS platform engineered to give wholesale distributors, importers, and regional supply businesses complete operational clarity over inventory, sales, field salesmen, and accounts.",
  purposeTitle: "Product Purpose",
  purposeBody:
    "Traditional retail tools do not account for batch-level purchase costing, salesman routes, shop credit ledgers, signed order verification, and partial wholesale returns. INVENTOVEN brings those workflows together into a single structured workspace for every registered business.",
  companyTitle: "About Devntom Solutions",
  companyBody:
    "Devntom Solutions builds reliable business software and enterprise SaaS products. Through INVENTOVEN, Devntom Solutions provides wholesale companies with dedicated tenant isolation, verifiable financial tracking, and dependable support.",
};

export const DEFAULT_CONTACT_CONTENT: WebsiteContactContent = {
  eyebrow: "Contact Devntom Solutions",
  title: "Get in Touch With Our Team",
  subtitle:
    "Have questions about INVENTOVEN plans, payment verification, or wholesale onboarding? Send us an inquiry below.",
  supportEmail: "support@devntomsolutions.com",
  supportHours: "Monday – Saturday, 9:00 AM – 6:00 PM PKT",
  companyLabel: "Devntom Solutions · INVENTOVEN SaaS Division",
};

export const DEFAULT_PRICING_CONTENT: WebsitePricingContent = {
  eyebrow: "Pricing & Plans",
  title: "Flexible Monthly & Lifetime Plans",
  subtitle:
    "Start with an automatic 7-day free trial on registration, or choose a Starter, Professional, Enterprise, or Monthly plan managed by Devntom Solutions.",
};

export const DEFAULT_FAQS: WebsiteFaqItem[] = [
  {
    q: "How does the 7-day free trial work?",
    a: "Eligible new business registrations automatically receive a 7-day free trial upon account creation without requiring manual approval. All your workspace configuration and operational records are preserved if the trial expires.",
  },
  {
    q: "Which currencies are supported for display and checkout?",
    a: "You can preview plan prices in PKR, USD, GBP, SAR, and AED. During checkout, INVENTOVEN clearly displays both your selected display currency and the actual payment settlement currency used by Stripe, GoPayFast, or Manual Bank Transfer.",
  },
  {
    q: "How are Manual Bank Transfer payments verified?",
    a: "When submitting a manual bank transfer, you upload your payment receipt screenshot and enter your transaction reference. Authorized Devntom Solutions administrators review and approve the payment before activating the subscription.",
  },
  {
    q: "Are plan prices and details configurable?",
    a: "Yes. Plan names, descriptions, limits, and currency pricing rules can be managed dynamically through the INVENTOVEN SaaS Super Admin Portal.",
  },
];

export const WEBSITE_CONTENT_KEYS = {
  home: "website_content_home",
  features: "website_content_features",
  about: "website_content_about",
  contact: "website_content_contact",
  pricing: "website_content_pricing",
  faqs: "website_content_faqs",
} as const;

export async function getWebsiteSectionContent<T>(
  key: string,
  fallback: T
): Promise<T> {
  if (!isDatabaseConfigured()) return fallback;
  try {
    await connectDB();
    const doc = await SystemSetting.findOne({ key }).lean();
    if (!doc || !doc.value) return fallback;
    if (Array.isArray(fallback)) {
      return Array.isArray(doc.value) ? (doc.value as T) : fallback;
    }
    return { ...fallback, ...(doc.value as Record<string, unknown>) };
  } catch {
    return fallback;
  }
}
