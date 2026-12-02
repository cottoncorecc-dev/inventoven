import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { ActivityLog } from "@/models/ActivityLog";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Notification } from "@/models/Notification";
import { Plan } from "@/models/Plan";
import { Product } from "@/models/Product";
import { Subscription } from "@/models/Subscription";
import { User } from "@/models/User";

const patchBusinessSchema = z.object({
  businessId: z
    .string()
    .trim()
    .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid business ID."),
  action: z.enum(["suspend", "reactivate", "update_subscription"]),
  status: z
    .enum(["Trial", "Active", "Lifetime", "Expired", "Cancelled", "Pending Payment"])
    .optional(),
  planCode: z.string().trim().optional(),
  extendDays: z.coerce.number().int().min(1).max(365).optional(),
  notes: z.string().trim().max(300).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  await ensureBaseCatalogSeeded();
  const statusFilter = req.nextUrl.searchParams.get("status")?.trim();
  const bizQuery: Record<string, unknown> =
    statusFilter === "active" || statusFilter === "suspended"
      ? { status: statusFilter }
      : {};

  const businesses = await Business.find(bizQuery)
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const bizIds = businesses.map((b) => b._id);
  const ownerIds = businesses.map((b) => b.ownerId);

  const [owners, subscriptions, userCounts, productCounts] = await Promise.all([
    User.find({ _id: { $in: ownerIds } })
      .select("fullName email phone lastLoginAt")
      .lean(),
    Subscription.find({ businessId: { $in: bizIds } }).lean(),
    BusinessMembership.aggregate([
      { $match: { businessId: { $in: bizIds }, status: "active" } },
      { $group: { _id: "$businessId", count: { $sum: 1 } } },
    ]),
    Product.aggregate([
      { $match: { businessId: { $in: bizIds }, status: { $ne: "archived" } } },
      { $group: { _id: "$businessId", count: { $sum: 1 } } },
    ]),
  ]);

  const ownerMap = new Map(owners.map((o) => [String(o._id), o]));
  const subMap = new Map(subscriptions.map((s) => [String(s.businessId), s]));
  const userCountMap = new Map(
    userCounts.map((u: { _id: unknown; count: number }) => [String(u._id), u.count])
  );
  const prodCountMap = new Map(
    productCounts.map((p: { _id: unknown; count: number }) => [String(p._id), p.count])
  );

  return NextResponse.json({
    businesses: businesses.map((b) => {
      const owner = ownerMap.get(String(b.ownerId));
      const sub = subMap.get(String(b._id));
      return {
        id: String(b._id),
        name: b.name,
        slug: b.slug,
        email: b.email,
        phone: b.phone ?? "",
        city: b.city ?? "",
        country: b.country ?? "Pakistan",
        defaultCurrency: b.defaultCurrency,
        status: b.status,
        ownerName: owner?.fullName ?? "Owner",
        ownerEmail: owner?.email ?? b.email,
        lastLoginAt: owner?.lastLoginAt ?? null,
        subscriptionId: sub ? String(sub._id) : null,
        subscriptionStatus: sub?.status ?? "Pending Payment",
        planCode: sub?.planCode ?? "7-Day Free Trial",
        trialStartAt: sub?.trialStartAt ?? null,
        trialEndAt: sub?.trialEndAt ?? null,
        currentPeriodEnd: sub?.currentPeriodEnd ?? null,
        activeUsers: userCountMap.get(String(b._id)) ?? 1,
        activeProducts: prodCountMap.get(String(b._id)) ?? 0,
        createdAt: b.createdAt,
      };
    }),
  });
}

export async function PATCH(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchBusinessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload." },
        { status: 400 }
      );
    }

    const business = await Business.findById(parsed.data.businessId);
    if (!business) {
      return NextResponse.json({ error: "Business not found." }, { status: 404 });
    }

    if (parsed.data.action === "suspend" || parsed.data.action === "reactivate") {
      business.status = parsed.data.action === "suspend" ? "suspended" : "active";
      await business.save();

      await Notification.create({
        businessId: business._id,
        targetRole: "owner",
        type: "system",
        title:
          business.status === "suspended"
            ? "Workspace Suspended"
            : "Workspace Reactivated",
        message:
          business.status === "suspended"
            ? "Your INVENTOVEN workspace has been suspended by Devntom Solutions administration."
            : "Your INVENTOVEN workspace has been reactivated.",
      }).catch(() => {});

      await ActivityLog.create({
        scope: "saas_admin",
        businessId: business._id,
        actorUserId: auth.admin._id,
        actorEmail: auth.admin.email,
        action: `business.${parsed.data.action}`,
        resourceType: "Business",
        resourceId: String(business._id),
        details: { notes: parsed.data.notes ?? "" },
      });

      return NextResponse.json({
        message: `Business ${business.name} is now ${business.status}.`,
        status: business.status,
      });
    }

    let sub = await Subscription.findOne({ businessId: business._id });
    if (!sub) {
      sub = await Subscription.create({
        businessId: business._id,
        status: "Trial",
      });
    }

    if (parsed.data.planCode) {
      const plan = await Plan.findOne({ code: parsed.data.planCode }).lean();
      if (!plan) {
        return NextResponse.json({ error: "Selected plan not found." }, { status: 404 });
      }
      sub.planId = plan._id;
      sub.planCode = plan.code;
    }

    if (parsed.data.status) {
      sub.status = parsed.data.status;
      if (parsed.data.status === "Active" && !sub.currentPeriodEnd) {
        sub.currentPeriodStart = new Date();
        sub.currentPeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      }
      if (parsed.data.status === "Lifetime") {
        sub.currentPeriodStart = new Date();
        sub.currentPeriodEnd = undefined;
      }
    }

    if (parsed.data.extendDays) {
      const baseMs =
        sub.status === "Trial"
          ? Math.max(Date.now(), sub.trialEndAt ? new Date(sub.trialEndAt).getTime() : Date.now())
          : Math.max(
              Date.now(),
              sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).getTime() : Date.now()
            );
      const nextDate = new Date(baseMs + parsed.data.extendDays * 86400000);
      if (sub.status === "Trial" || sub.status === "Expired") {
        sub.status = "Trial";
        sub.trialStartAt = sub.trialStartAt ?? new Date();
        sub.trialEndAt = nextDate;
      } else {
        sub.currentPeriodEnd = nextDate;
      }
    }

    await sub.save();

    await Notification.create({
      businessId: business._id,
      targetRole: "owner",
      type: "system",
      title: "Subscription Updated",
      message: `Your subscription status is now ${sub.status}${
        parsed.data.extendDays ? ` (extended by ${parsed.data.extendDays} days)` : ""
      }.`,
      linkHref: "/app/settings",
    }).catch(() => {});

    await ActivityLog.create({
      scope: "saas_admin",
      businessId: business._id,
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: "subscription.updated",
      resourceType: "Subscription",
      resourceId: String(sub._id),
      details: {
        status: sub.status,
        planCode: sub.planCode ?? null,
        extendDays: parsed.data.extendDays ?? null,
      },
    });

    return NextResponse.json({
      message: `Subscription for ${business.name} updated (${sub.status}).`,
    });
  } catch (err) {
    console.error("SaaS Admin business PATCH error:", err);
    return NextResponse.json(
      { error: "Unable to update business record." },
      { status: 500 }
    );
  }
}
