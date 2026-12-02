import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { ActivityLog } from "@/models/ActivityLog";
import { AdminRole } from "@/models/AdminRole";
import { User } from "@/models/User";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const createAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  adminRoleId: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), "Invalid role ID."),
});

const patchAdminSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_admin"),
    userId: objectIdString,
    isActive: z.boolean().optional(),
    adminRoleId: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), "Invalid role ID."),
  }),
  z.object({
    action: z.literal("update_role"),
    roleId: objectIdString,
    permissions: z.array(z.string().trim()).min(1),
    description: z.string().trim().max(300).optional(),
  }),
]);

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  await ensureBaseCatalogSeeded();
  const [admins, roles, activityLogs] = await Promise.all([
    User.find({ systemRole: "saas_admin" })
      .populate("adminRoleId", "name slug")
      .sort({ createdAt: -1 })
      .lean(),
    AdminRole.find().sort({ isSystem: -1, name: 1 }).lean(),
    ActivityLog.find({ scope: "saas_admin" })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
  ]);

  return NextResponse.json({
    admins: admins.map((a) => {
      const r = a.adminRoleId as unknown as { _id?: unknown; name?: string; slug?: string } | null;
      return {
        id: String(a._id),
        fullName: a.fullName,
        email: a.email,
        roleId: r?._id ? String(r._id) : "",
        roleName: r?.name ?? "Super Admin",
        isActive: a.isActive,
        lastLoginAt: a.lastLoginAt ?? null,
        createdAt: a.createdAt,
      };
    }),
    roles: roles.map((r) => ({
      id: String(r._id),
      name: r.name,
      slug: r.slug,
      description: r.description ?? "",
      permissions: r.permissions,
      isSystem: r.isSystem,
      updatedAt: r.updatedAt,
    })),
    activityLogs: activityLogs.map((l) => ({
      id: String(l._id),
      actorEmail: l.actorEmail,
      action: l.action,
      resourceType: l.resourceType,
      resourceId: l.resourceId ?? "—",
      createdAt: l.createdAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid administrator details." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    let roleId = parsed.data.adminRoleId;
    if (roleId) {
      const roleExists = await AdminRole.exists({ _id: roleId });
      if (!roleExists) {
        return NextResponse.json({ error: "Selected admin role not found." }, { status: 404 });
      }
    } else {
      const defaultRole = await AdminRole.findOne({ slug: "support_admin" }).lean();
      roleId = defaultRole ? String(defaultRole._id) : undefined;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const created = await User.create({
      fullName: parsed.data.fullName,
      email,
      passwordHash,
      authProvider: "credentials",
      emailVerified: true,
      systemRole: "saas_admin",
      adminRoleId: roleId || undefined,
      isActive: true,
    });

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: "saas_admin.created",
      resourceType: "User",
      resourceId: String(created._id),
      details: { email },
    });

    return NextResponse.json(
      { message: `SaaS Admin ${created.fullName} added.`, id: String(created._id) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create SaaS Admin error:", err);
    return NextResponse.json(
      { error: "Unable to create administrator account." },
      { status: 500 }
    );
  }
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
    const parsed = patchAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "update_role") {
      const role = await AdminRole.findById(parsed.data.roleId);
      if (!role) {
        return NextResponse.json({ error: "Role not found." }, { status: 404 });
      }
      if (role.slug === "super_admin") {
        return NextResponse.json(
          { error: "Super Admin wildcard permission cannot be restricted." },
          { status: 409 }
        );
      }
      role.permissions = parsed.data.permissions;
      if (parsed.data.description !== undefined) {
        role.description = parsed.data.description;
      }
      await role.save();

      await ActivityLog.create({
        scope: "saas_admin",
        actorUserId: auth.admin._id,
        actorEmail: auth.admin.email,
        action: "admin_role.updated",
        resourceType: "AdminRole",
        resourceId: String(role._id),
      });

      return NextResponse.json({ message: `Role ${role.name} updated.` });
    }

    const target = await User.findOne({
      _id: parsed.data.userId,
      systemRole: "saas_admin",
    });
    if (!target) {
      return NextResponse.json({ error: "Administrator not found." }, { status: 404 });
    }
    if (String(target._id) === String(auth.admin._id) && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "You cannot suspend your own active administrator session." },
        { status: 409 }
      );
    }

    if (typeof parsed.data.isActive === "boolean") {
      target.isActive = parsed.data.isActive;
    }
    if (parsed.data.adminRoleId) {
      const roleExists = await AdminRole.exists({ _id: parsed.data.adminRoleId });
      if (!roleExists) {
        return NextResponse.json({ error: "Selected admin role not found." }, { status: 404 });
      }
      target.adminRoleId = parsed.data.adminRoleId as unknown as typeof target.adminRoleId;
    }
    await target.save();

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: "saas_admin.updated",
      resourceType: "User",
      resourceId: String(target._id),
      details: { isActive: target.isActive },
    });

    return NextResponse.json({ message: `Administrator ${target.email} updated.` });
  } catch (err) {
    console.error("Update SaaS Admin error:", err);
    return NextResponse.json(
      { error: "Unable to update administrator." },
      { status: 500 }
    );
  }
}
