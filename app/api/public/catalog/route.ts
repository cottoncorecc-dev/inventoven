import { NextResponse } from "next/server";
import {
  DEFAULT_BANK_DETAILS,
  DEFAULT_CURRENCIES,
  DEFAULT_PLANS,
} from "@/config/constants";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { Currency } from "@/models/Currency";
import { Plan } from "@/models/Plan";
import { SystemSetting } from "@/models/SystemSetting";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      source: "defaults",
      plans: DEFAULT_PLANS,
      currencies: DEFAULT_CURRENCIES,
      bankDetails: DEFAULT_BANK_DETAILS,
    });
  }

  try {
    await connectDB();
    await ensureBaseCatalogSeeded();

    const [plans, currencies, bankSetting] = await Promise.all([
      Plan.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
      Currency.find({ isActive: true }).sort({ isDefault: -1, code: 1 }).lean(),
      SystemSetting.findOne({ key: "bank_details" }).lean(),
    ]);

    return NextResponse.json({
      source: "database",
      plans: plans.length > 0 ? plans : DEFAULT_PLANS,
      currencies: currencies.length > 0 ? currencies : DEFAULT_CURRENCIES,
      bankDetails: bankSetting?.value ?? DEFAULT_BANK_DETAILS,
    });
  } catch {
    return NextResponse.json({
      source: "defaults",
      plans: DEFAULT_PLANS,
      currencies: DEFAULT_CURRENCIES,
      bankDetails: DEFAULT_BANK_DETAILS,
    });
  }
}
