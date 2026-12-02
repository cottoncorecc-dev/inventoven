import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { hashPassword, hashToken } from "@/lib/auth/password";
import {
  setSessionCookieOnResponse,
  signSessionToken,
  verifyMutationOrigin,
} from "@/lib/auth/session";
import { provisionBusinessWorkspaceWithTrial } from "@/lib/subscriptions/trial";
import { registerSchema } from "@/lib/validation/schemas";
import { EmailVerification } from "@/models/EmailVerification";
import { User } from "@/models/User";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `register:${getClientIp(req)}`,
    maxAttempts: 12,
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

    let emailVerified = false;
    const recentVerification = await EmailVerification.findOne({ email }).sort({
      createdAt: -1,
    });

    if (parsed.data.otpCode && parsed.data.otpCode.trim().length > 0) {
      if (!recentVerification || recentVerification.expiresAt.getTime() < Date.now()) {
        return NextResponse.json(
          { error: "Verification code expired or not found. Please request a new OTP." },
          { status: 400 }
        );
      }
      if (recentVerification.attempts >= 5) {
        return NextResponse.json(
          { error: "Maximum OTP verification attempts exceeded. Request a new code." },
          { status: 429 }
        );
      }
      const providedHash = hashToken(parsed.data.otpCode.trim());
      const a = Buffer.from(providedHash, "utf8");
      const b = Buffer.from(recentVerification.otpHash, "utf8");
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        recentVerification.attempts += 1;
        await recentVerification.save();
        return NextResponse.json(
          { error: "Incorrect email verification OTP code." },
          { status: 400 }
        );
      }
      recentVerification.verifiedAt = new Date();
      await recentVerification.save();
      emailVerified = true;
    } else if (
      recentVerification?.verifiedAt &&
      Date.now() - recentVerification.verifiedAt.getTime() <= 30 * 60 * 1000
    ) {
      emailVerified = true;
    }

    if (process.env.EMAIL_OTP_REQUIRED === "true" && !emailVerified) {
      return NextResponse.json(
        { error: "Please verify your email address with the 6-digit OTP code before registering." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await User.create({
      fullName: parsed.data.fullName,
      email,
      phone: parsed.data.phone,
      passwordHash,
      authProvider: "credentials",
      emailVerified,
      systemRole: "customer",
      isActive: true,
      lastLoginAt: new Date(),
    });

    const isDirectBuy = parsed.data.purchaseIntent === "buy";
    const selectedPlanCode = parsed.data.selectedPlanCode || "monthly_5000";

    const { business, eligibleForFreeTrial, selectedPlan } =
      await provisionBusinessWorkspaceWithTrial({
        userId: user._id,
        email,
        businessName: parsed.data.businessName,
        businessType: parsed.data.businessType,
        phone: parsed.data.phone,
        country: parsed.data.country,
        defaultCurrency: parsed.data.defaultCurrency,
        address: parsed.data.address,
        selectedPlanCode,
        skipTrialActivation: isDirectBuy,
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

    const checkoutParams = new URLSearchParams({
      plan: selectedPlan?.code || selectedPlanCode,
      currency: parsed.data.defaultCurrency || "PKR",
    });

    const redirectTo = isDirectBuy
      ? `/checkout?${checkoutParams.toString()}`
      : "/app/dashboard";

    const res = NextResponse.json(
      {
        message: isDirectBuy
          ? "Account created. Redirecting to secure checkout to activate your selected plan."
          : eligibleForFreeTrial
          ? "Account created and 7-day free trial activated."
          : "Account and workspace created. Prior trial history detected; select a plan to activate full access.",
        redirectTo,
        eligibleForFreeTrial,
        emailVerified,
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
