import type { Metadata } from "next";
import React from "react";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Start 7-Day Free Trial — Create Account",
  description:
    "Create your INVENTOVEN account and isolated wholesale business workspace. Start a 7-day free trial with no card required or subscribe directly.",
  path: "/register",
});

export default function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
