import { NextRequest, NextResponse } from "next/server";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { hashPassword } from "@/lib/auth/password";
import {
  setSessionCookieOnResponse,
  signSessionToken,
  verifyMutationOrigin,
} from "@/lib/auth/session";
import { saasAdminBootstrapSchema } from "@/lib/validation/schemas";
import { ActivityLog } from "@/models/ActivityLog";
import { AdminRole } from "@/models/AdminRole";
import { User } from "@/models/User";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured. Please set MONGODB_URI first." },
      { status: 503 }
    );
  }

  if (
    process.env.SAAS_ADMIN_EMAIL?.trim() &&
    process.env.SAAS_ADMIN_PASSWORD?.trim()
  ) {
    return NextResponse.json(
      {
        error:
          "First-run setup is locked because SAAS_ADMIN_EMAIL and SAAS_ADMIN_PASSWORD are configured in environment variables.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = saasAdminBootstrapSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid administrator details." },
        { status: 400 }
      );
    }

    await connectDB();
    await ensureBaseCatalogSeeded();

    const existingAdminCount = await User.countDocuments({
      systemRole: "saas_admin",
    });
    if (existingAdminCount > 0) {
      return NextResponse.json(
        { error: "A SaaS Super Admin already exists. Setup is locked." },
        { status: 403 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existingEmail = await User.findOne({ email }).lean();
    if (existingEmail) {
      return NextResponse.json(
        { error: "This email is already registered as a customer account." },
        { status: 409 }
      );
    }

    const superRole = await AdminRole.findOne({ slug: "super_admin" }).lean();
    const passwordHash = await hashPassword(parsed.data.password);

    const admin = await User.create({
      fullName: parsed.data.fullName,
      email,
      passwordHash,
      authProvider: "credentials",
      emailVerified: true,
      systemRole: "saas_admin",
      adminRoleId: superRole?._id,
      isActive: true,
      lastLoginAt: new Date(),
    });

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: admin._id,
      actorEmail: admin.email,
      action: "saas_admin.bootstrap_claimed",
      resourceType: "User",
      resourceId: String(admin._id),
    });

    const token = await signSessionToken(
      {
        userId: String(admin._id),
        email: admin.email,
        fullName: admin.fullName,
        systemRole: "saas_admin",
        adminRoleSlug: "super_admin",
      },
      false
    );

    const res = NextResponse.json(
      {
        message: "Initial SaaS Super Admin account created.",
        redirectTo: "/saas-admin/dashboard",
      },
      { status: 201 }
    );
    setSessionCookieOnResponse(res, token, false, req);
    return res;
  } catch (err) {
    console.error("SaaS Admin bootstrap error:", err);
    return NextResponse.json(
      { error: "Unable to create initial administrator account." },
      { status: 500 }
    );
  }
}
