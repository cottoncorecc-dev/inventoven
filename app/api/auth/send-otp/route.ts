import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashToken } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { EmailVerification } from "@/models/EmailVerification";
import { User } from "@/models/User";

const sendOtpSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  purpose: z.enum(["register", "verify"]).optional().default("register"),
});

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipLimit = checkRateLimit({
    key: `otp_send:${ip}`,
    maxAttempts: 12,
    windowMs: 15 * 60 * 1000,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many OTP requests. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Valid email address is required." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const emailLimit = checkRateLimit({
      key: `otp_send_email:${email}`,
      maxAttempts: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many verification codes requested for this email. Please wait a few minutes." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    await connectDB();

    if (parsed.data.purpose === "register") {
      const existing = await User.findOne({ email }).lean();
      if (existing) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in instead." },
          { status: 409 }
        );
      }
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashToken(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await EmailVerification.deleteMany({ email, verifiedAt: { $exists: false } });
    await EmailVerification.create({
      email,
      otpHash,
      expiresAt,
      attempts: 0,
    });

    const mailResult = await sendTransactionalEmail({
      to: email,
      eventType: "email_otp",
      subject: "Your INVENTOVEN Email Verification Code",
      heading: "Verify Your Email Address",
      bodyLines: [
        `Your 6-digit INVENTOVEN verification code is: ${code}`,
        "This verification code expires in 10 minutes.",
        "If you did not request this code, you can safely ignore this email.",
      ],
    });

    return NextResponse.json({
      message:
        mailResult.status === "sent"
          ? "A 6-digit verification code has been sent to your email."
          : "Verification code generated and queued. Configure SMTP settings in SaaS Admin for live email delivery.",
      deliveryStatus: mailResult.status,
      expiresInMinutes: 10,
    });
  } catch (err) {
    console.error("Send OTP error:", err);
    return NextResponse.json(
      { error: "Unable to generate verification code right now." },
      { status: 500 }
    );
  }
}
