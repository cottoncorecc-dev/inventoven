import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashToken } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { EmailVerification } from "@/models/EmailVerification";
import { User } from "@/models/User";

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `otp_verify:${getClientIp(req)}`,
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid verification code." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    await connectDB();

    const record = await EmailVerification.findOne({ email }).sort({ createdAt: -1 });
    if (!record) {
      return NextResponse.json(
        { error: "No verification code found for this email. Request a new code." },
        { status: 404 }
      );
    }

    if (record.verifiedAt) {
      return NextResponse.json({ verified: true, message: "Email is already verified." });
    }

    if (record.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Verification code expired. Please request a new code." },
        { status: 400 }
      );
    }

    if (record.attempts >= 5) {
      return NextResponse.json(
        { error: "Maximum OTP attempts reached. Request a new verification code." },
        { status: 429 }
      );
    }

    const providedHash = hashToken(parsed.data.code);
    const a = Buffer.from(providedHash, "utf8");
    const b = Buffer.from(record.otpHash, "utf8");
    const matches = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!matches) {
      record.attempts += 1;
      await record.save();
      return NextResponse.json(
        { error: "Incorrect verification code. Please double-check and try again." },
        { status: 400 }
      );
    }

    record.verifiedAt = new Date();
    await record.save();

    await User.updateOne({ email }, { $set: { emailVerified: true } }).catch(() => {});

    return NextResponse.json({
      verified: true,
      message: "Email verified successfully.",
    });
  } catch (err) {
    console.error("Verify OTP error:", err);
    return NextResponse.json(
      { error: "Unable to verify code right now." },
      { status: 500 }
    );
  }
}
