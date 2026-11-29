import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Subscription } from "@/models/Subscription";
import { computeTrialStatus } from "@/lib/subscriptions/trial";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }

  if (session.systemRole === "saas_admin" || !isDatabaseConfigured()) {
    return NextResponse.json({
      authenticated: true,
      user: session,
      business: null,
      subscription: null,
    });
  }

  await connectDB();
  const membership = await BusinessMembership.findOne(
    session.activeBusinessId
      ? { userId: session.userId, businessId: session.activeBusinessId, status: "active" }
      : { userId: session.userId, status: "active" }
  ).lean();

  const business = membership
    ? await Business.findById(membership.businessId).lean()
    : null;
  const subscription = business
    ? await Subscription.findOne({ businessId: business._id }).lean()
    : null;

  return NextResponse.json({
    authenticated: true,
    user: session,
    business: business
      ? { id: String(business._id), name: business.name, defaultCurrency: business.defaultCurrency }
      : null,
    subscription: computeTrialStatus(subscription),
  });
}
