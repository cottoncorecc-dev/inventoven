import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { User } from "@/models/User";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Subscription } from "@/models/Subscription";
import { getServerSession, getSessionFromRequest } from "@/lib/auth/session";
import {
  computeTrialStatus,
  evaluateTrialReminderForBusiness,
  type TrialStatusSummary,
} from "@/lib/subscriptions/trial";
import { Plan } from "@/models/Plan";
import type { BusinessRole, SessionPayload } from "@/types";

export interface VerifiedCustomerContext {
  session: SessionPayload;
  userId: string;
  businessId: string;
  businessName: string;
  businessStatus: "active" | "suspended";
  businessRole: BusinessRole;
  subscriptionStatus: TrialStatusSummary;
}

export async function requireCustomerContext(): Promise<VerifiedCustomerContext> {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  if (session.systemRole === "saas_admin") {
    redirect("/saas-admin/dashboard");
  }
  if (!isDatabaseConfigured()) {
    redirect("/login?error=database_unconfigured");
  }

  await connectDB();
  const user = await User.findById(session.userId).lean();
  if (!user || !user.isActive || user.systemRole !== "customer") {
    redirect("/login");
  }

  if (!session.activeBusinessId) {
    const activeMembershipsCount = await BusinessMembership.countDocuments({
      userId: user._id,
      status: "active",
    });
    if (activeMembershipsCount === 0) {
      redirect("/complete-registration");
    }
    if (activeMembershipsCount > 1) {
      redirect("/select-workspace");
    }
  }

  const membershipQuery: Record<string, unknown> = session.activeBusinessId
    ? { userId: user._id, businessId: session.activeBusinessId, status: "active" }
    : { userId: user._id, status: "active" };

  const membership = await BusinessMembership.findOne(membershipQuery).lean();
  if (!membership) {
    redirect("/login?error=no_business_workspace");
  }

  const business = await Business.findById(membership.businessId).lean();
  if (!business) {
    redirect("/login?error=no_business_workspace");
  }
  if (business.status === "suspended") {
    redirect("/login?error=business_suspended");
  }

  await evaluateTrialReminderForBusiness(business._id).catch(() => {});

  const subscription = await Subscription.findOne({
    businessId: business._id,
  }).lean();

  const plan = subscription?.planCode
    ? await Plan.findOne({ code: subscription.planCode }).lean()
    : null;

  const subscriptionStatus = computeTrialStatus(subscription, plan?.name ?? null);

  return {
    session,
    userId: String(user._id),
    businessId: String(business._id),
    businessName: business.name,
    businessStatus: business.status,
    businessRole: membership.role,
    subscriptionStatus,
  };
}

export async function requireSaasAdminContext(): Promise<{
  session: SessionPayload;
  adminId: string;
  adminName: string;
  adminEmail: string;
}> {
  const session = await getServerSession();
  if (!session) {
    redirect("/saas-admin/login");
  }
  if (session.systemRole !== "saas_admin") {
    redirect("/app/dashboard?error=forbidden_admin_area");
  }

  if (isDatabaseConfigured()) {
    await connectDB();
    const admin = await User.findById(session.userId).lean();
    if (!admin || !admin.isActive || admin.systemRole !== "saas_admin") {
      redirect("/saas-admin/login");
    }
    return {
      session,
      adminId: String(admin._id),
      adminName: admin.fullName,
      adminEmail: admin.email,
    };
  }

  return {
    session,
    adminId: session.userId,
    adminName: session.fullName,
    adminEmail: session.email,
  };
}

export async function requireApiSaasAdmin(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.systemRole !== "saas_admin") {
    return null;
  }
  if (!isDatabaseConfigured()) return null;
  await connectDB();
  const admin = await User.findById(session.userId).lean();
  if (!admin || !admin.isActive || admin.systemRole !== "saas_admin") {
    return null;
  }
  return { session, admin };
}

export async function requireApiCustomer(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.systemRole !== "customer") {
    return null;
  }
  if (!isDatabaseConfigured()) return null;
  await connectDB();
  const user = await User.findById(session.userId).lean();
  if (!user || !user.isActive || user.systemRole !== "customer") {
    return null;
  }
  const membership = await BusinessMembership.findOne(
    session.activeBusinessId
      ? { userId: user._id, businessId: session.activeBusinessId, status: "active" }
      : { userId: user._id, status: "active" }
  ).lean();
  if (!membership) return null;

  const business = await Business.findById(membership.businessId).lean();
  if (!business || business.status === "suspended") return null;

  const subscription = await Subscription.findOne({
    businessId: business._id,
  }).lean();

  const plan = subscription?.planCode
    ? await Plan.findOne({ code: subscription.planCode }).lean()
    : null;

  return {
    session,
    user,
    business,
    membership,
    subscriptionStatus: computeTrialStatus(subscription, plan?.name ?? null),
  };
}
