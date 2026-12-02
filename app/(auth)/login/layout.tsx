import type { Metadata } from "next";
import React from "react";
import { buildPublicMetadata } from "@/lib/website/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Customer Login",
  description:
    "Sign in to your INVENTOVEN wholesale business workspace to manage inventory, FIFO batches, purchases, sales, POS, and ledgers.",
  path: "/login",
});

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
