import { NextResponse } from "next/server";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbConfigured = isDatabaseConfigured();
  const envConfigured = Boolean(
    process.env.SAAS_ADMIN_EMAIL?.trim() &&
      process.env.SAAS_ADMIN_PASSWORD?.trim()
  );

  if (!dbConfigured) {
    return NextResponse.json({
      dbConfigured: false,
      envConfigured,
      needsBootstrap: false,
    });
  }

  try {
    await connectDB();
    await ensureBaseCatalogSeeded();
    const adminCount = await User.countDocuments({ systemRole: "saas_admin" });
    return NextResponse.json({
      dbConfigured: true,
      envConfigured,
      needsBootstrap: adminCount === 0 && !envConfigured,
    });
  } catch {
    return NextResponse.json({
      dbConfigured: false,
      envConfigured,
      needsBootstrap: false,
    });
  }
}
