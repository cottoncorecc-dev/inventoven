"use client";

import React, { createContext, useContext, useEffect } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_CURRENCIES, DEFAULT_PLANS } from "@/config/constants";
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_FAQS,
  DEFAULT_FEATURES_CONTENT,
  DEFAULT_HOME_CONTENT,
  DEFAULT_PRICING_CONTENT,
  type WebsiteAboutContent,
  type WebsiteContactContent,
  type WebsiteFaqItem,
  type WebsiteFeaturesContent,
  type WebsiteHomeContent,
  type WebsitePricingContent,
} from "@/lib/website/content-defaults";
import type { CurrencyConfig, PlanConfig } from "@/types";

export interface WebsiteBundle {
  plans: PlanConfig[];
  currencies: CurrencyConfig[];
  home: WebsiteHomeContent;
  features: WebsiteFeaturesContent;
  about: WebsiteAboutContent;
  contact: WebsiteContactContent;
  pricing: WebsitePricingContent;
  faqs: WebsiteFaqItem[];
  siteUrl: string;
}

const DEFAULT_BUNDLE: WebsiteBundle = {
  plans: DEFAULT_PLANS,
  currencies: DEFAULT_CURRENCIES,
  home: DEFAULT_HOME_CONTENT,
  features: DEFAULT_FEATURES_CONTENT,
  about: DEFAULT_ABOUT_CONTENT,
  contact: DEFAULT_CONTACT_CONTENT,
  pricing: DEFAULT_PRICING_CONTENT,
  faqs: DEFAULT_FAQS,
  siteUrl: "https://inventoven.devntomsolutions.com",
};

const PUBLIC_MARKETING_ROUTES = [
  "/",
  "/features",
  "/pricing",
  "/about",
  "/contact",
  "/terms",
  "/privacy",
] as const;

const WebsiteDataContext = createContext<WebsiteBundle>(DEFAULT_BUNDLE);

export function WebsiteDataProvider({
  initialData,
  children,
}: {
  initialData: WebsiteBundle;
  children: React.ReactNode;
}) {
  const router = useRouter();

  useEffect(() => {
    const prefetchAll = () => {
      for (const route of PUBLIC_MARKETING_ROUTES) {
        router.prefetch(route);
      }
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prefetchAll, { timeout: 600 });
      return () => window.cancelIdleCallback(id);
    }

    const timer = setTimeout(prefetchAll, 50);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <WebsiteDataContext.Provider value={initialData}>
      {children}
    </WebsiteDataContext.Provider>
  );
}

export function useWebsiteData(): WebsiteBundle {
  return useContext(WebsiteDataContext);
}
