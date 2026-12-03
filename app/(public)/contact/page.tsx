import type { Metadata } from "next";
import { ContactView } from "@/components/website/views/ContactView";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Contact Sales & Support Team",
  description:
    "Reach Devntom Solutions for INVENTOVEN wholesale SaaS onboarding, custom plan questions, payment verification assistance, or technical support.",
  path: "/contact",
});

export default function ContactPage() {
  return <ContactView />;
}
