import React from "react";
import { JsonLd } from "@/components/seo/JsonLd";
import { CurrencyProvider } from "@/components/website/CurrencyContext";
import { PublicFooter } from "@/components/website/PublicFooter";
import { PublicHeader } from "@/components/website/PublicHeader";
import { getCachedPublicCurrencies } from "@/lib/website/catalog-cache";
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
  const currencies = await getCachedPublicCurrencies();
  const siteUrl = getSiteUrl();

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
    <CurrencyProvider initialCurrencies={currencies}>
      <JsonLd data={[organizationJsonLd, webSiteJsonLd]} />
      <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0F172A]">
        <PublicHeader />
        <main className="flex-1">{children}</main>
        <PublicFooter />
      </div>
    </CurrencyProvider>
  );
}
