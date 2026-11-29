import React from "react";
import { PublicFooter } from "@/components/website/PublicFooter";
import { PublicHeader } from "@/components/website/PublicHeader";

export default function PublicWebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0F172A]">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
