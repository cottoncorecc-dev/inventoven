import type { Metadata } from "next";
import { PricingView } from "@/components/website/views/PricingView";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Pricing & Plans — 7-Day Free Trial",
  description:
    "Compare INVENTOVEN Monthly, Yearly, Lifetime Standard, and Lifetime Premium wholesale SaaS plans in PKR, USD, EUR, GBP, AED, and SAR. Start free for 7 days.",
  path: "/pricing",
  keywords: [
    "INVENTOVEN pricing",
    "wholesale ERP pricing",
    "7-day free trial wholesale software",
    "lifetime wholesale inventory software",
  ],
});

export default function PricingPage() {
  return <PricingView />;
}
