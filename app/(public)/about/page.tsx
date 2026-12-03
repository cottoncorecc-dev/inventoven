import type { Metadata } from "next";
import { AboutView } from "@/components/website/views/AboutView";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "About Devntom Solutions",
  description:
    "Discover how Devntom Solutions engineered INVENTOVEN to give wholesale distributors centralized inventory, batch costing, sales, and ledger control.",
  path: "/about",
});

export default function AboutPage() {
  return <AboutView />;
}
