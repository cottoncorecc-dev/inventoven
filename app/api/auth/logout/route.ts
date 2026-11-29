import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookieOnResponse,
  getSessionFromRequest,
  verifyMutationOrigin,
} from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { ActivityLog } from "@/models/ActivityLog";

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const session = await getSessionFromRequest(req);
    if (session && isDatabaseConfigured()) {
      await connectDB();
      await ActivityLog.create({
        scope: session.systemRole === "saas_admin" ? "saas_admin" : "business",
        businessId: session.activeBusinessId || undefined,
        actorUserId: session.userId,
        actorEmail: session.email,
        action:
          session.systemRole === "saas_admin"
            ? "saas_admin.logout"
            : "auth.logout",
        resourceType: "User",
        resourceId: session.userId,
      }).catch(() => {});
    }
  } catch {
    // Clearing cookie must still succeed even if audit log write fails
  }

  const res = NextResponse.json({ message: "Signed out successfully." });
  clearSessionCookieOnResponse(res, req);
  return res;
}
