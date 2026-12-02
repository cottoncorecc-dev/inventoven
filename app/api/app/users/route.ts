import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiCustomer } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { verifyMutationOrigin } from "@/lib/auth/session";
import {
  ALL_BUSINESS_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  logBusinessActivity,
  resolveEffectivePermissions,
} from "@/lib/services/rbac";
import { assertCanAddBusinessUser } from "@/lib/subscriptions/limits";
import { BusinessMembership } from "@/models/BusinessMembership";
import { User } from "@/models/User";

const addBusinessUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional(),
  role: z.enum(["manager", "salesman"]),
  password: z.string().min(8).max(128),
  permissions: z.array(z.string()).optional(),
  maxDiscountPercent: z.coerce.number().min(0).max(100).optional(),
  salesTarget: z.coerce.number().min(0).optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (ctx.membership.role !== "owner") {
    return NextResponse.json(
      { error: "Only the Business Owner can manage workspace users." },
      { status: 403 }
    );
  }

  const memberships = await BusinessMembership.find({
    businessId: ctx.business._id,
  })
    .populate("userId", "fullName email phone isActive lastLoginAt")
    .lean();

  return NextResponse.json({
    memberships: memberships.map((m) => {
      const u = m.userId as unknown as {
        _id?: unknown;
        fullName?: string;
        email?: string;
        phone?: string;
        isActive?: boolean;
        lastLoginAt?: Date;
      } | null;
      return {
        id: String(m._id),
        userId: u?._id ? String(u._id) : String(m.userId),
        fullName: u?.fullName ?? "User",
        email: u?.email ?? "",
        phone: u?.phone ?? "",
        role: m.role,
        status: m.status,
        permissions: Array.from(resolveEffectivePermissions(m.role, m.permissions)),
        maxDiscountPercent: m.role === "owner" ? 100 : m.maxDiscountPercent ?? 10,
        salesTarget: m.salesTarget ?? 0,
        lastLoginAt: u?.lastLoginAt ?? null,
      };
    }),
    allPermissions: ALL_BUSINESS_PERMISSIONS,
    defaultRolePermissions: DEFAULT_ROLE_PERMISSIONS,
  });
}

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (ctx.membership.role !== "owner") {
    return NextResponse.json(
      { error: "Only the Business Owner can add workspace users." },
      { status: 403 }
    );
  }

  if (!ctx.subscriptionStatus.hasActiveAccess) {
    return NextResponse.json(
      { error: "Subscription expired. Upgrade your plan to add workspace users." },
      { status: 402 }
    );
  }

  const userLimitCheck = await assertCanAddBusinessUser(ctx.business._id);
  if (!userLimitCheck.allowed) {
    return NextResponse.json({ error: userLimitCheck.message }, { status: 402 });
  }

  try {
    const body = await req.json();
    const parsed = addBusinessUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user details." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    let targetUser = await User.findOne({ email });

    if (targetUser && targetUser.systemRole === "saas_admin") {
      return NextResponse.json(
        { error: "This email cannot be added as a business workspace member." },
        { status: 400 }
      );
    }

    if (!targetUser) {
      const passwordHash = await hashPassword(parsed.data.password);
      targetUser = await User.create({
        fullName: parsed.data.fullName,
        email,
        phone: parsed.data.phone,
        passwordHash,
        authProvider: "credentials",
        emailVerified: true,
        systemRole: "customer",
        isActive: true,
      });
    }

    const existingMembership = await BusinessMembership.findOne({
      businessId: ctx.business._id,
      userId: targetUser._id,
    });

    if (existingMembership) {
      return NextResponse.json(
        { error: "This user is already a member of your business workspace." },
        { status: 409 }
      );
    }

    const allowedPermissionKeys = new Set<string>(
      ALL_BUSINESS_PERMISSIONS.map((p) => p.key)
    );
    const filteredPerms = Array.isArray(parsed.data.permissions)
      ? parsed.data.permissions.filter((p) => allowedPermissionKeys.has(p))
      : [];
    const perms =
      filteredPerms.length > 0
        ? filteredPerms
        : DEFAULT_ROLE_PERMISSIONS[parsed.data.role];

    const membership = await BusinessMembership.create({
      businessId: ctx.business._id,
      userId: targetUser._id,
      role: parsed.data.role,
      permissions: perms,
      maxDiscountPercent:
        parsed.data.maxDiscountPercent ?? (parsed.data.role === "manager" ? 25 : 10),
      salesTarget: parsed.data.salesTarget ?? 0,
      status: "active",
      invitedBy: ctx.user._id,
    });

    await logBusinessActivity({
      businessId: ctx.business._id,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "business_user.added",
      resourceType: "BusinessMembership",
      resourceId: String(membership._id),
      details: { email, role: parsed.data.role },
    });

    return NextResponse.json(
      {
        message: "Team member added to your workspace.",
        membershipId: String(membership._id),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Add business user error:", err);
    return NextResponse.json(
      { error: "Unable to add business user." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ctx = await requireApiCustomer(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (ctx.membership.role !== "owner") {
    return NextResponse.json(
      { error: "Only the Business Owner can modify workspace users." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const membershipId = String(body.membershipId || "").trim();
    if (!membershipId || !mongoose.Types.ObjectId.isValid(membershipId)) {
      return NextResponse.json({ error: "Valid membershipId is required." }, { status: 400 });
    }

    const membership = await BusinessMembership.findOne({
      _id: membershipId,
      businessId: ctx.business._id,
    });
    if (!membership) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }
    if (membership.role === "owner") {
      return NextResponse.json(
        { error: "The Business Owner account role and status cannot be downgraded here." },
        { status: 409 }
      );
    }

    if (body.role && ["manager", "salesman"].includes(body.role)) {
      membership.role = body.role;
      if (!Array.isArray(body.permissions)) {
        membership.permissions = DEFAULT_ROLE_PERMISSIONS[body.role as "manager" | "salesman"];
      }
    }
    if (Array.isArray(body.permissions)) {
      const allowedPermissionKeys = new Set<string>(
        ALL_BUSINESS_PERMISSIONS.map((p) => p.key)
      );
      const filteredPerms = body.permissions
        .map(String)
        .filter((p: string) => allowedPermissionKeys.has(p));
      if (filteredPerms.length === 0) {
        return NextResponse.json(
          { error: "At least one valid workspace permission is required." },
          { status: 400 }
        );
      }
      membership.permissions = filteredPerms;
    }
    if (body.status && ["active", "suspended"].includes(body.status)) {
      membership.status = body.status;
    }
    if (body.maxDiscountPercent !== undefined) {
      const val = Number(body.maxDiscountPercent);
      if (!Number.isFinite(val)) {
        return NextResponse.json({ error: "Invalid max discount percent." }, { status: 400 });
      }
      membership.maxDiscountPercent = Math.max(0, Math.min(100, val));
    }
    if (body.salesTarget !== undefined) {
      const val = Number(body.salesTarget);
      if (!Number.isFinite(val)) {
        return NextResponse.json({ error: "Invalid sales target." }, { status: 400 });
      }
      membership.salesTarget = Math.max(0, val);
    }

    await membership.save();

    await logBusinessActivity({
      businessId: ctx.business._id,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "business_user.updated",
      resourceType: "BusinessMembership",
      resourceId: String(membership._id),
      details: {
        role: membership.role,
        status: membership.status,
        maxDiscountPercent: membership.maxDiscountPercent,
      },
    });

    return NextResponse.json({ message: "Team member permissions updated." });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update user." },
      { status: 400 }
    );
  }
}
