import type { Metadata } from "next";

export const SITE_NAME = "INVENTOVEN";
export const COMPANY_NAME = "Devntom Solutions";
export const SUPPORT_EMAIL = "support@devntomsolutions.com";
export const SALES_EMAIL = "sales@devntomsolutions.com";

export const DEFAULT_SEO_TITLE =
  "INVENTOVEN — Wholesale Business Management SaaS";
export const DEFAULT_SEO_DESCRIPTION =
  "Manage wholesale inventory, FIFO batches, purchases, sales, POS, customers, suppliers, and accounts in one SaaS platform. Start a 7-day free trial.";

export const DEFAULT_KEYWORDS = [
  "INVENTOVEN",
  "Devntom Solutions",
  "wholesale business management software",
  "wholesale inventory management SaaS",
  "FIFO batch inventory software",
  "wholesale POS software",
  "multi-tenant wholesale ERP",
  "supplier and customer ledger software",
  "digital order verification",
  "wholesale accounting and billing SaaS",
];

export const NOINDEX_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export function getSiteUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && raw !== "MY_APP_URL" && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, "");
  }
  return "https://inventoven.devntomsolutions.com";
}

export function buildPublicMetadata(opts: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  absoluteTitle?: boolean;
}): Metadata {
  const fullTitle = opts.absoluteTitle
    ? opts.title
    : `${opts.title} | ${SITE_NAME}`;

  const mergedKeywords = Array.from(
    new Set([...(opts.keywords || []), ...DEFAULT_KEYWORDS])
  );

  return {
    title: opts.absoluteTitle ? { absolute: opts.title } : opts.title,
    description: opts.description,
    keywords: mergedKeywords,
    alternates: {
      canonical: opts.path,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      title: fullTitle,
      description: opts.description,
      url: opts.path,
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: "INVENTOVEN — Complete Wholesale Business Management SaaS by Devntom Solutions",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: opts.description,
      images: ["/og-image.png"],
    },
  };
}
