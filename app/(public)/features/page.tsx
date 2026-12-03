import type { Metadata } from "next";
import { FeaturesView } from "@/components/website/views/FeaturesView";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Wholesale Inventory, POS & ERP Features",
  description:
    "Explore INVENTOVEN modules: FIFO batch inventory, purchases, sales & POS, customer ledgers, digital order verification, returns, finance, and security.",
  path: "/features",
  keywords: [
    "FIFO batch inventory tracking",
    "wholesale POS software",
    "digital order verification",
    "customer aging receivables",
  ],
});

export default function FeaturesPage() {
  return <FeaturesView />;
}
