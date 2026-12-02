import type { Metadata } from "next";
import React from "react";
import { NOINDEX_ROBOTS } from "@/lib/website/seo";

export const metadata: Metadata = {
  title: "Select Business Workspace",
  description: "Choose an active INVENTOVEN business workspace.",
  robots: NOINDEX_ROBOTS,
};

export default function SelectWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
