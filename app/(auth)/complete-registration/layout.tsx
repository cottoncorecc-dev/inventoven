import type { Metadata } from "next";
import React from "react";
import { NOINDEX_ROBOTS } from "@/lib/website/seo";

export const metadata: Metadata = {
  title: "Complete Registration",
  description: "Finish setting up your INVENTOVEN wholesale workspace.",
  robots: NOINDEX_ROBOTS,
};

export default function CompleteRegistrationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
