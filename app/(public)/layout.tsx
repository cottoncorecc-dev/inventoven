import React from "react";
import { JsonLd } from "@/components/seo/JsonLd";
import { CurrencyProvider } from "@/components/website/CurrencyContext";
import { PublicFooter } from "@/components/website/PublicFooter";
import { PublicHeader } from "@/components/website/PublicHeader";
import {
  WebsiteDataProvider,
  type WebsiteBundle,
} from "@/components/website/WebsiteDataContext";
import {
  getCachedPublicCurrencies,
  getCachedPublicPlans,
} from "@/lib/website/catalog-cache";
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_FAQS,
  DEFAULT_FEATURES_CONTENT,
  DEFAULT_HOME_CONTENT,
  DEFAULT_PRICING_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";
import {
  COMPANY_NAME,
  DEFAULT_SEO_DESCRIPTION,
  SALES_EMAIL,
  SITE_NAME,
  SUPPORT_EMAIL,
  getSiteUrl,
} from "@/lib/website/seo";

export const revalidate = 60;

export default async function PublicWebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [
    currencies,
    plans,
    home,
    features,
    about,
    contact,
    pricing,
    faqs,
  ] = await Promise.all([
    getCachedPublicCurrencies(),
    getCachedPublicPlans(),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.home, DEFAULT_HOME_CONTENT),
    getWebsiteSectionContent(
      WEBSITE_CONTENT_KEYS.features,
      DEFAULT_FEATURES_CONTENT
    ),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.about, DEFAULT_ABOUT_CONTENT),
    getWebsiteSectionContent(
      WEBSITE_CONTENT_KEYS.contact,
      DEFAULT_CONTACT_CONTENT
    ),
    getWebsiteSectionContent(
      WEBSITE_CONTENT_KEYS.pricing,
      DEFAULT_PRICING_CONTENT
    ),
    getWebsiteSectionContent(WEBSITE_CONTENT_KEYS.faqs, DEFAULT_FAQS),
  ]);
  const siteUrl = getSiteUrl();

  const initialWebsiteData: WebsiteBundle = {
    plans,
    currencies,
    home,
    features,
    about,
    contact,
    pricing,
    faqs,
    siteUrl,
  };

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: COMPANY_NAME,
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/icons/brand-icon.png`,
      width: 256,
      height: 256,
    },
    email: SUPPORT_EMAIL,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: SUPPORT_EMAIL,
        availableLanguage: ["English"],
      },
      {
        "@type": "ContactPoint",
        contactType: "sales",
        email: SALES_EMAIL,
        availableLanguage: ["English"],
      },
    ],
  };

  const webSiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: SITE_NAME,
    alternateName: `${SITE_NAME} by ${COMPANY_NAME}`,
    url: siteUrl,
    description: DEFAULT_SEO_DESCRIPTION,
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
    inLanguage: "en",
  };

  return (
    <WebsiteDataProvider initialData={initialWebsiteData}>
      <CurrencyProvider initialCurrencies={currencies}>
        <JsonLd data={[organizationJsonLd, webSiteJsonLd]} />
        <div className="min-h-screen flex flex-col bg-white text-[#111827]">
          <PublicHeader />
          <main className="flex-1">{children}</main>
          <PublicFooter />
        </div>
      </CurrencyProvider>
    </WebsiteDataProvider>
  );
}
