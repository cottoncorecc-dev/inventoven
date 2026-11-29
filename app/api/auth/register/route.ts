import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { hashPassword } from "@/lib/auth/password";
import {
  setSessionCookieOnResponse,
  signSessionToken,
  verifyMutationOrigin,
} from "@/lib/auth/session";
import { provisionBusinessWorkspaceWithTrial } from "@/lib/subscriptions/trial";
import { registerSchema } from "@/lib/validation/schemas";
import { User } from "@/models/User";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `register:${getClientIp(req)}`,
    maxAttempts: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts from this IP. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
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
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid registration details.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await connectDB();
    await ensureBaseCatalogSeeded();

    const email = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        {
          error:
            "An account with this email address already exists. Please sign in instead.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await User.create({
      fullName: parsed.data.fullName,
      email,
      phone: parsed.data.phone,
      passwordHash,
      authProvider: "credentials",
      emailVerified: false,
      systemRole: "customer",
      isActive: true,
      lastLoginAt: new Date(),
    });

    const { business, eligibleForFreeTrial } =
      await provisionBusinessWorkspaceWithTrial({
        userId: user._id,
        email,
        businessName: parsed.data.businessName,
        phone: parsed.data.phone,
      });

    const token = await signSessionToken(
      {
        userId: String(user._id),
        email: user.email,
        fullName: user.fullName,
        systemRole: "customer",
        activeBusinessId: String(business._id),
        businessRole: "owner",
      },
      false
    );

    const res = NextResponse.json(
      {
        message: eligibleForFreeTrial
          ? "Account created and 7-day free trial activated."
          : "Account and workspace created. Prior trial history detected; select a plan to activate full access.",
        redirectTo: "/app/dashboard",
        eligibleForFreeTrial,
      },
      { status: 201 }
    );

    setSessionCookieOnResponse(res, token, false, req);
    return res;
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json(
      { error: "Unable to complete registration. Please try again." },
      { status: 500 }
    );
  }
}
