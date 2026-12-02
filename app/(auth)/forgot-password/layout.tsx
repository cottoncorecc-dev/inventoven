import type { Metadata } from "next";
import React from "react";
import { NOINDEX_ROBOTS } from "@/lib/website/seo";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Request a password reset link for your INVENTOVEN account.",
  robots: NOINDEX_ROBOTS,
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
