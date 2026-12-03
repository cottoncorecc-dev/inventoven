import type { Metadata } from "next";
import { PrivacyView } from "@/components/website/views/LegalView";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Privacy Policy",
  description:
    "Learn how INVENTOVEN and Devntom Solutions protect customer account data, multi-tenant wholesale workspaces, billing receipts, and Google OAuth authentication.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <PrivacyView />;
}
