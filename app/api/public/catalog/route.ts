import { NextResponse } from "next/server";
import {
  getCachedBankDetails,
  getCachedPublicCurrencies,
  getCachedPublicPlans,
} from "@/lib/website/catalog-cache";

export async function GET() {
  const [plans, currencies, bankDetails] = await Promise.all([
    getCachedPublicPlans(),
    getCachedPublicCurrencies(),
    getCachedBankDetails(),
  ]);

  return NextResponse.json(
    {
      source: "database",
      plans,
      currencies,
      bankDetails,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      },
    }
  );
}
