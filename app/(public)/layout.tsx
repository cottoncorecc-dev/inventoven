import React from "react";
import { CurrencyProvider } from "@/components/website/CurrencyContext";
import { PublicFooter } from "@/components/website/PublicFooter";
import { PublicHeader } from "@/components/website/PublicHeader";
import { getCachedPublicCurrencies } from "@/lib/website/catalog-cache";

export const revalidate = 60;

export default async function PublicWebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const currencies = await getCachedPublicCurrencies();

  return (
    <CurrencyProvider initialCurrencies={currencies}>
      <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0F172A]">
        <PublicHeader />
        <main className="flex-1">{children}</main>
        <PublicFooter />
      </div>
    </CurrencyProvider>
  );
}
