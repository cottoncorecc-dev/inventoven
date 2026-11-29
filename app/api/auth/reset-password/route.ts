import { NextRequest, NextResponse } from "next/server";
import { hashPassword, hashToken } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { resetPasswordSchema } from "@/lib/validation/schemas";
import { ActivityLog } from "@/models/ActivityLog";
import { User } from "@/models/User";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `reset_pw:${getClientIp(req)}`,
    maxAttempts: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many password reset attempts. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet. Please set MONGODB_URI." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid password reset details.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    await connectDB();
    const tokenHash = hashToken(parsed.data.token.trim());
    const now = new Date();

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: now },
      isActive: true,
    });

    if (!user) {
      return NextResponse.json(
        { error: "Reset token is invalid or has expired." },
        { status: 400 }
      );
    }

    user.passwordHash = await hashPassword(parsed.data.password);
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpiresAt = undefined;
    await user.save();

    await ActivityLog.create({
      scope: user.systemRole === "saas_admin" ? "saas_admin" : "business",
      actorUserId: user._id,
      actorEmail: user.email,
      action: "auth.password_reset_completed",
      resourceType: "User",
      resourceId: String(user._id),
    });

    return NextResponse.json({
      message: "Your password has been updated. You can now sign in with your new password.",
      redirectTo: user.systemRole === "saas_admin" ? "/saas-admin/login" : "/login",
    });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { error: "Unable to complete password reset right now." },
      { status: 500 }
    );
  }
}
