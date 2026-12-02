import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { generateSecureToken, hashToken } from "@/lib/auth/password";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import { ActivityLog } from "@/models/ActivityLog";
import { User } from "@/models/User";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `forgot_pw:${getClientIp(req)}`,
    maxAttempts: 8,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many recovery requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Database is not configured yet. Please set MONGODB_URI in your environment variables to issue password reset tokens.",
        },
        { status: 503 }
      );
    }

    await connectDB();
    const email = parsed.data.email.toLowerCase();
    const user = await User.findOne({ email });

    if (user && user.isActive) {
      const rawToken = generateSecureToken(32);
      const tokenHash = hashToken(rawToken);
      user.resetPasswordTokenHash = tokenHash;
      user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      await sendTransactionalEmail({
        to: user.email,
        eventType: "password_reset",
        subject: "Reset Your INVENTOVEN Password",
        heading: "Password Reset Request",
        bodyLines: [
          "We received a request to reset the password for your INVENTOVEN account.",
          "This secure recovery link expires in 30 minutes. If you did not request this reset, please ignore this email.",
        ],
        userId: user._id,
        actionLabel: "Reset Password",
        actionUrl: `/reset-password?token=${encodeURIComponent(rawToken)}`,
      });

      await ActivityLog.create({
        scope: user.systemRole === "saas_admin" ? "saas_admin" : "business",
        actorUserId: user._id,
        actorEmail: user.email,
        action: "auth.password_reset_requested",
        resourceType: "User",
        resourceId: String(user._id),
        details: { expiresInMinutes: 30 },
      });
    }

    return NextResponse.json({
      message:
        "If an account matches that email address, a password recovery email has been queued/dispatched.",
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "Unable to process password recovery request." },
      { status: 500 }
    );
  }
}
