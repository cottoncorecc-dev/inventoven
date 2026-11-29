import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { verifyPassword } from "@/lib/auth/password";
import {
  setSessionCookieOnResponse,
  signSessionToken,
  verifyMutationOrigin,
} from "@/lib/auth/session";
import { loginSchema } from "@/lib/validation/schemas";
import { ActivityLog } from "@/models/ActivityLog";
import { AdminRole } from "@/models/AdminRole";
import { User } from "@/models/User";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRl = checkRateLimit({
    key: `saas_admin_login:${ip}`,
    maxAttempts: 15,
    windowMs: 15 * 60 * 1000,
  });
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: "Too many administrator login attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(ipRl.retryAfterSeconds) } }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Database is not configured yet. Please set MONGODB_URI in your environment variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    await connectDB();
    await ensureBaseCatalogSeeded();

    const email = parsed.data.email.toLowerCase();
    const envEmail = process.env.SAAS_ADMIN_EMAIL?.trim().toLowerCase();
    const envPass = process.env.SAAS_ADMIN_PASSWORD?.trim();

    if (envEmail && envPass && email === envEmail) {
      if (parsed.data.password !== envPass) {
        await ActivityLog.create({
          scope: "saas_admin",
          actorEmail: email,
          action: "saas_admin.login_failed",
          resourceType: "User",
          details: { reason: "invalid_password", ip },
        }).catch(() => {});
        return NextResponse.json(
          { error: "Invalid administrator credentials." },
          { status: 401 }
        );
      }

      const superRole = await AdminRole.findOne({ slug: "super_admin" }).lean();
      let admin = await User.findOne({ email: envEmail });
      if (!admin) {
        admin = await User.create({
          fullName: "Devntom Super Admin",
          email: envEmail,
          authProvider: "credentials",
          emailVerified: true,
          systemRole: "saas_admin",
          adminRoleId: superRole?._id,
          isActive: true,
          lastLoginAt: new Date(),
        });
      } else {
        if (admin.systemRole !== "saas_admin") {
          return NextResponse.json(
            { error: "Access denied. This account is not a SaaS Administrator." },
            { status: 403 }
          );
        }
        admin.lastLoginAt = new Date();
        await admin.save();
      }

      await ActivityLog.create({
        scope: "saas_admin",
        actorUserId: admin._id,
        actorEmail: admin.email,
        action: "saas_admin.login",
        resourceType: "User",
        resourceId: String(admin._id),
        details: { ip },
      }).catch(() => {});

      const token = await signSessionToken(
        {
          userId: String(admin._id),
          email: admin.email,
          fullName: admin.fullName,
          systemRole: "saas_admin",
          adminRoleSlug: "super_admin",
        },
        parsed.data.rememberMe
      );

      const res = NextResponse.json({
        message: "Signed in to SaaS Admin Portal.",
        redirectTo: "/saas-admin/dashboard",
      });
      setSessionCookieOnResponse(res, token, parsed.data.rememberMe, req);
      return res;
    }

    const admin = await User.findOne({ email }).select("+passwordHash");
    if (!admin) {
      await ActivityLog.create({
        scope: "saas_admin",
        actorEmail: email,
        action: "saas_admin.login_failed",
        resourceType: "User",
        details: { reason: "account_not_found", ip },
      }).catch(() => {});
      return NextResponse.json(
        { error: "Invalid administrator credentials." },
        { status: 401 }
      );
    }

    if (admin.systemRole !== "saas_admin") {
      return NextResponse.json(
        {
          error:
            "Unauthorized: Business user accounts cannot access the SaaS Super Admin Portal.",
        },
        { status: 403 }
      );
    }

    if (!admin.isActive || !admin.passwordHash) {
      return NextResponse.json(
        { error: "Administrator account is inactive or lacks password credentials." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, admin.passwordHash);
    if (!valid) {
      await ActivityLog.create({
        scope: "saas_admin",
        actorUserId: admin._id,
        actorEmail: admin.email,
        action: "saas_admin.login_failed",
        resourceType: "User",
        resourceId: String(admin._id),
        details: { reason: "invalid_password", ip },
      }).catch(() => {});
      return NextResponse.json(
        { error: "Invalid administrator credentials." },
        { status: 401 }
      );
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const adminRole = admin.adminRoleId
      ? await AdminRole.findById(admin.adminRoleId).lean()
      : null;

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: admin._id,
      actorEmail: admin.email,
      action: "saas_admin.login",
      resourceType: "User",
      resourceId: String(admin._id),
      details: { ip },
    });

    const token = await signSessionToken(
      {
        userId: String(admin._id),
        email: admin.email,
        fullName: admin.fullName,
        systemRole: "saas_admin",
        adminRoleSlug: adminRole?.slug ?? "super_admin",
      },
      parsed.data.rememberMe
    );

    const res = NextResponse.json({
      message: "Signed in to SaaS Admin Portal.",
      redirectTo: "/saas-admin/dashboard",
    });
    setSessionCookieOnResponse(res, token, parsed.data.rememberMe, req);
    return res;
  } catch (err) {
    console.error("SaaS Admin login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
