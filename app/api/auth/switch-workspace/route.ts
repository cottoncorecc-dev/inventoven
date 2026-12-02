import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import {
  getSessionFromRequest,
  setSessionCookieOnResponse,
  signSessionToken,
  verifyMutationOrigin,
} from "@/lib/auth/session";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";

const switchSchema = z.object({
  businessId: z
    .string()
    .trim()
    .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid workspace ID."),
});

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSessionFromRequest(req);
  if (!session || session.systemRole !== "customer") {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = switchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select a valid workspace." },
        { status: 400 }
      );
    }

    await connectDB();

    // Always verify membership server-side; never trust client businessId alone
    const membership = await BusinessMembership.findOne({
      userId: session.userId,
      businessId: parsed.data.businessId,
      status: "active",
    }).lean();

    if (!membership) {
      return NextResponse.json(
        { error: "Access denied. You are not a member of that business workspace." },
        { status: 403 }
      );
    }

    const business = await Business.findById(membership.businessId).lean();
    if (!business) {
      return NextResponse.json({ error: "Business not found." }, { status: 404 });
    }
    if (business.status === "suspended") {
      return NextResponse.json(
        { error: "This business workspace is currently suspended." },
        { status: 403 }
      );
    }

    const newToken = await signSessionToken(
      {
        userId: session.userId,
        email: session.email,
        fullName: session.fullName,
        systemRole: "customer",
        activeBusinessId: String(business._id),
        businessRole: membership.role,
      },
      Boolean(session.rememberMe)
    );

    const res = NextResponse.json({
      message: `Switched workspace to ${business.name}.`,
      redirectTo: "/app/dashboard",
    });
    setSessionCookieOnResponse(res, newToken, Boolean(session.rememberMe), req);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to switch business workspace." },
      { status: 500 }
    );
  }
}
