import mongoose from "mongoose";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Plan } from "@/models/Plan";
import { Product } from "@/models/Product";
import { Subscription } from "@/models/Subscription";

export interface PlanEntitlements {
  planCode: string | null;
  maxUsers: number | null;
  maxProducts: number | null;
  maxBranches: number | null;
}

export async function getBusinessPlanEntitlements(
  businessId: mongoose.Types.ObjectId | string
): Promise<PlanEntitlements> {
  const sub = await Subscription.findOne({ businessId }).lean();
  if (!sub || sub.status === "Trial" || !sub.planCode) {
    return {
      planCode: sub?.planCode ?? null,
      maxUsers: null,
      maxProducts: null,
      maxBranches: null,
    };
  }

  const plan = await Plan.findOne({ code: sub.planCode }).lean();
  if (!plan) {
    return {
      planCode: sub.planCode,
      maxUsers: null,
      maxProducts: null,
      maxBranches: null,
    };
  }

  return {
    planCode: plan.code,
    maxUsers: typeof plan.limits?.maxUsers === "number" ? plan.limits.maxUsers : null,
    maxProducts:
      typeof plan.limits?.maxProducts === "number" ? plan.limits.maxProducts : null,
    maxBranches:
      typeof plan.limits?.maxBranches === "number" ? plan.limits.maxBranches : null,
  };
}

export async function assertCanAddBusinessUser(
  businessId: mongoose.Types.ObjectId | string
): Promise<{ allowed: true } | { allowed: false; message: string }> {
  const ent = await getBusinessPlanEntitlements(businessId);
  if (ent.maxUsers === null) return { allowed: true };
  const activeCount = await BusinessMembership.countDocuments({
    businessId,
    status: "active",
  });
  if (activeCount >= ent.maxUsers) {
    return {
      allowed: false,
      message: `Your current plan (${ent.planCode}) allows up to ${ent.maxUsers} active users. Upgrade your plan to add more team members.`,
    };
  }
  return { allowed: true };
}

export async function assertCanAddProduct(
  businessId: mongoose.Types.ObjectId | string,
  addingCount = 1
): Promise<{ allowed: true } | { allowed: false; message: string }> {
  const ent = await getBusinessPlanEntitlements(businessId);
  if (ent.maxProducts === null) return { allowed: true };
  const currentCount = await Product.countDocuments({
    businessId,
    status: { $ne: "archived" },
  });
  if (currentCount + addingCount > ent.maxProducts) {
    return {
      allowed: false,
      message: `Your current plan (${ent.planCode}) allows up to ${ent.maxProducts} active products (currently ${currentCount}). Upgrade your plan for unlimited products.`,
    };
  }
  return { allowed: true };
}
