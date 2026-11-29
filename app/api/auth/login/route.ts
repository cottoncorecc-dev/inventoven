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
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { User } from "@/models/User";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRl = checkRateLimit({
    key: `login:${ip}`,
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!ipRl.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait a few minutes and try again." },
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

    const email = parsed.data.email.toLowerCase();
    const emailRl = checkRateLimit({
      key: `login_email:${ip}:${email}`,
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!emailRl.allowed) {
      return NextResponse.json(
        { error: "Too many failed login attempts for this account. Try again later." },
        { status: 429, headers: { "Retry-After": String(emailRl.retryAfterSeconds) } }
      );
    }

    await connectDB();
    await ensureBaseCatalogSeeded();
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user) {
      await ActivityLog.create({
        scope: "business",
        actorEmail: email,
        action: "auth.login_failed",
        resourceType: "User",
        details: { reason: "account_not_found", ip },
      }).catch(() => {});
      return NextResponse.json(
        { error: "Invalid email address or password." },
        { status: 401 }
      );
    }

    if (user.systemRole === "saas_admin") {
      return NextResponse.json(
        {
          error:
            "Administrator accounts must sign in through the dedicated SaaS Admin Portal.",
        },
        { status: 403 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "This account is suspended. Contact your administrator." },
        { status: 403 }
      );
    }

    if (!user.passwordHash) {
      return NextResponse.json(
        {
          error:
            "This account uses Google Sign-In. Please choose Continue with Google.",
        },
        { status: 400 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      await ActivityLog.create({
        scope: "business",
        actorUserId: user._id,
        actorEmail: user.email,
        action: "auth.login_failed",
        resourceType: "User",
        resourceId: String(user._id),
        details: { reason: "invalid_password", ip },
      }).catch(() => {});
      return NextResponse.json(
        { error: "Invalid email address or password." },
        { status: 401 }
      );
    }

    const memberships = await BusinessMembership.find({
      userId: user._id,
      status: "active",
    }).lean();

    if (memberships.length === 0) {
      return NextResponse.json(
        { error: "No active business workspace is assigned to this account." },
        { status: 403 }
      );
    }

    const businesses = await Business.find({
      _id: { $in: memberships.map((m) => m.businessId) },
    }).lean();

    const activeMemberships = memberships.filter((m) => {
      const biz = businesses.find((b) => String(b._id) === String(m.businessId));
      return biz && biz.status !== "suspended";
    });

    if (activeMemberships.length === 0) {
      return NextResponse.json(
        {
          error:
            "Your business workspace is suspended. Please contact Devntom Solutions support.",
        },
        { status: 403 }
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    const isMultiWorkspace = activeMemberships.length > 1;
    const primaryMembership = activeMemberships[0];

    await ActivityLog.create({
      scope: "business",
      businessId: primaryMembership.businessId,
      actorUserId: user._id,
      actorEmail: user.email,
      action: "auth.login_succeeded",
      resourceType: "User",
      resourceId: String(user._id),
      details: { ip },
    }).catch(() => {});

    const token = await signSessionToken(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        systemRole: "customer",
        activeBusinessId: isMultiWorkspace
          ? undefined
          : String(primaryMembership.businessId),
        businessRole: isMultiWorkspace ? undefined : primaryMembership.role,
      },
      parsed.data.rememberMe
    );

    const res = NextResponse.json({
      message: "Signed in successfully.",
      redirectTo: isMultiWorkspace ? "/select-workspace" : "/app/dashboard",
    });

    setSessionCookieOnResponse(res, token, parsed.data.rememberMe, req);
    return res;
  } catch (err) {
    console.error("Customer login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
