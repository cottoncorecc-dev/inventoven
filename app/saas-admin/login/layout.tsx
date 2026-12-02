import type { Metadata } from "next";
import React from "react";
import { NOINDEX_ROBOTS } from "@/lib/website/seo";

export const metadata: Metadata = {
  title: "SaaS Admin Login",
  description: "Restricted Devntom Solutions SaaS Super Admin login.",
  robots: NOINDEX_ROBOTS,
};

export default function SaasAdminLoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
