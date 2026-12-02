import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSaasAdmin } from "@/lib/auth/guards";
import { verifyMutationOrigin } from "@/lib/auth/session";
import { ensureBaseCatalogSeeded } from "@/lib/db/seed";
import { ActivityLog } from "@/models/ActivityLog";
import { Plan } from "@/models/Plan";

const planSchema = z.object({
  code: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(80),
  billingType: z.enum(["monthly", "yearly", "lifetime"]),
  basePrice: z.coerce.number().min(0),
  discountPercent: z.coerce.number().min(0).max(90).optional().default(0),
  discountLabel: z.string().trim().max(80).optional().default(""),
  description: z.string().trim().max(400).optional().default(""),
  features: z.array(z.string().trim()).optional().default([]),
  limits: z
    .object({
      businesses: z.string().trim().default("1 business"),
      users: z.string().trim().default("Up to 5 users"),
      products: z.string().trim().default("Unlimited products"),
      branches: z.string().trim().default("Up to 2 branches"),
      dataIsolation: z.string().trim().default("Dedicated tenant scope"),
      maxUsers: z.number().int().positive().nullable().optional().default(null),
      maxProducts: z.number().int().positive().nullable().optional().default(null),
      maxBranches: z.number().int().positive().nullable().optional().default(null),
    })
    .optional(),
  sortOrder: z.coerce.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional().default(true),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiSaasAdmin(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }
  await ensureBaseCatalogSeeded();
  const plans = await Plan.find().sort({ sortOrder: 1 }).lean();
  return NextResponse.json({ plans });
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
    const parsed = planSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid plan data." },
        { status: 400 }
      );
    }

    const updateSet: Record<string, unknown> = {
      name: parsed.data.name,
      billingType: parsed.data.billingType,
      baseCurrency: "PKR",
      basePrice: parsed.data.basePrice,
      discountPercent: parsed.data.discountPercent,
      discountLabel: parsed.data.discountLabel,
      description: parsed.data.description,
      features: parsed.data.features,
      isActive: parsed.data.isActive,
    };
    if (parsed.data.limits) {
      updateSet.limits = parsed.data.limits;
    }
    if (parsed.data.sortOrder !== undefined) {
      updateSet.sortOrder = parsed.data.sortOrder;
    }

    const plan = await Plan.findOneAndUpdate(
      { code: parsed.data.code },
      { $set: updateSet },
      { upsert: true, new: true }
    );

    await ActivityLog.create({
      scope: "saas_admin",
      actorUserId: auth.admin._id,
      actorEmail: auth.admin.email,
      action: "plan.upserted",
      resourceType: "Plan",
      resourceId: String(plan._id),
      details: { code: plan.code, basePrice: plan.basePrice },
    });

    revalidateTag("public-catalog", { expire: 0 });
    revalidatePath("/", "layout");

    return NextResponse.json({ message: "Plan saved.", plan });
  } catch (err) {
    console.error("Plan save error:", err);
    return NextResponse.json({ error: "Unable to save plan." }, { status: 500 });
  }
}
