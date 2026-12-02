import type { Metadata } from "next";
import React from "react";
import { NOINDEX_ROBOTS } from "@/lib/website/seo";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Set a new password for your INVENTOVEN account.",
  robots: NOINDEX_ROBOTS,
};

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
