import type { Metadata } from "next";
import { HomeView } from "@/components/website/views/HomeView";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "INVENTOVEN — Wholesale Inventory, POS & ERP SaaS",
  description:
    "Run wholesale inventory, FIFO batch costing, supplier purchases, sales, POS, shop ledgers, and accounting in one platform. Start a 7-day free trial.",
  path: "/",
  absoluteTitle: true,
  keywords: [
    "wholesale inventory management software",
    "wholesale ERP SaaS",
    "FIFO batch costing software",
    "wholesale POS and billing",
    "customer credit ledger software",
    "order verification system",
    "Devntom Solutions INVENTOVEN",
  ],
});

export default function HomePage() {
  return <HomeView />;
}
