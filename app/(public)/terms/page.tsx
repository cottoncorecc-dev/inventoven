import type { Metadata } from "next";
import { TermsView } from "@/components/website/views/LegalView";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Terms & Conditions",
  description:
    "Read the INVENTOVEN SaaS Terms & Conditions covering 7-day free trials, subscriptions, payment verification, and multi-tenant security by Devntom Solutions.",
  path: "/terms",
});

export default function TermsPage() {
  return <TermsView />;
}
