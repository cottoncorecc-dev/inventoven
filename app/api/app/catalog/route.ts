import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { logBusinessActivity } from "@/lib/services/rbac";
import { Brand } from "@/models/Brand";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { Unit } from "@/models/Unit";
import { UnitConversion } from "@/models/UnitConversion";

const createSchema = z.discriminatedUnion("entity", [
  z.object({
    entity: z.literal("category"),
    name: z.string().trim().min(1).max(120),
    code: z.string().trim().max(40).optional(),
    description: z.string().trim().max(500).optional(),
  }),
  z.object({
    entity: z.literal("brand"),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
  }),
  z.object({
    entity: z.literal("unit"),
    name: z.string().trim().min(1).max(60),
    shortName: z.string().trim().min(1).max(20),
    allowDecimals: z.boolean().default(false),
  }),
  z.object({
    entity: z.literal("conversion"),
    fromUnitId: z
      .string()
      .trim()
      .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid source unit ID."),
    toUnitId: z
      .string()
      .trim()
      .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid target unit ID."),
    factor: z.coerce.number().positive(),
  }),
]);

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const [categories, brands, units, conversions] = await Promise.all([
    Category.find({ businessId: bId }).sort({ name: 1 }).lean(),
    Brand.find({ businessId: bId }).sort({ name: 1 }).lean(),
    Unit.find({ businessId: bId }).sort({ name: 1 }).lean(),
    UnitConversion.find({ businessId: bId }).lean(),
  ]);

  const unitMap = new Map(units.map((u) => [String(u._id), u]));

  return NextResponse.json({
    categories: categories.map((c) => ({ ...c, id: String(c._id) })),
    brands: brands.map((b) => ({ ...b, id: String(b._id) })),
    units: units.map((u) => ({ ...u, id: String(u._id) })),
    conversions: conversions.map((cv) => ({
      id: String(cv._id),
      fromUnitId: String(cv.fromUnitId),
      toUnitId: String(cv.toUnitId),
      fromUnitName: unitMap.get(String(cv.fromUnitId))?.name ?? "Unit",
      toUnitName: unitMap.get(String(cv.toUnitId))?.name ?? "Unit",
      factor: cv.factor,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.entity === "category") {
      const cat = await Category.create({
        businessId: bId,
        name: d.name,
        code: d.code,
        description: d.description,
        isActive: true,
      });
      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "category.created",
        resourceType: "Category",
        resourceId: String(cat._id),
        details: { name: cat.name },
      });
      return NextResponse.json({ category: { ...cat.toObject(), id: String(cat._id) } }, { status: 201 });
    }

    if (d.entity === "brand") {
      const brand = await Brand.create({
        businessId: bId,
        name: d.name,
        description: d.description,
        isActive: true,
      });
      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "brand.created",
        resourceType: "Brand",
        resourceId: String(brand._id),
        details: { name: brand.name },
      });
      return NextResponse.json({ brand: { ...brand.toObject(), id: String(brand._id) } }, { status: 201 });
    }

    if (d.entity === "unit") {
      const unit = await Unit.create({
        businessId: bId,
        name: d.name,
        shortName: d.shortName,
        allowDecimals: d.allowDecimals,
        isActive: true,
      });
      return NextResponse.json({ unit: { ...unit.toObject(), id: String(unit._id) } }, { status: 201 });
    }

    if (d.fromUnitId === d.toUnitId) {
      return NextResponse.json(
        { error: "Source and target units cannot be identical." },
        { status: 400 }
      );
    }

    const [fromUnit, toUnit] = await Promise.all([
      Unit.findOne({ _id: d.fromUnitId, businessId: bId }).lean(),
      Unit.findOne({ _id: d.toUnitId, businessId: bId }).lean(),
    ]);
    if (!fromUnit || !toUnit) {
      return NextResponse.json({ error: "Selected units not found." }, { status: 404 });
    }

    const conversion = await UnitConversion.create({
      businessId: bId,
      fromUnitId: d.fromUnitId,
      toUnitId: d.toUnitId,
      factor: d.factor,
    });
    return NextResponse.json(
      { conversion: { ...conversion.toObject(), id: String(conversion._id) } },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Operation failed.";
    if (msg.includes("duplicate key") || msg.includes("E11000")) {
      return NextResponse.json(
        { error: "An entry with this name already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();
    const entity = String(body.entity || "").trim();
    const id = String(body.id || "").trim();
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Valid Record ID required." }, { status: 400 });
    }

    if (entity === "category") {
      const updated = await Category.findOneAndUpdate(
        { _id: id, businessId: bId },
        {
          ...(body.name ? { name: String(body.name).trim() } : {}),
          ...(body.code !== undefined ? { code: String(body.code).trim() } : {}),
          ...(body.description !== undefined
            ? { description: String(body.description).trim() }
            : {}),
          ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        },
        { new: true }
      );
      if (!updated) return NextResponse.json({ error: "Category not found." }, { status: 404 });
      return NextResponse.json({ category: updated });
    }

    if (entity === "brand") {
      const updated = await Brand.findOneAndUpdate(
        { _id: id, businessId: bId },
        {
          ...(body.name ? { name: String(body.name).trim() } : {}),
          ...(body.description !== undefined
            ? { description: String(body.description).trim() }
            : {}),
          ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        },
        { new: true }
      );
      if (!updated) return NextResponse.json({ error: "Brand not found." }, { status: 404 });
      return NextResponse.json({ brand: updated });
    }

    if (entity === "unit") {
      const updated = await Unit.findOneAndUpdate(
        { _id: id, businessId: bId },
        {
          ...(body.name ? { name: String(body.name).trim() } : {}),
          ...(body.shortName ? { shortName: String(body.shortName).trim() } : {}),
          ...(typeof body.allowDecimals === "boolean"
            ? { allowDecimals: body.allowDecimals }
            : {}),
          ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
        },
        { new: true }
      );
      if (!updated) return NextResponse.json({ error: "Unit not found." }, { status: 404 });
      return NextResponse.json({ unit: updated });
    }

    return NextResponse.json({ error: "Unsupported entity." }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const entity = req.nextUrl.searchParams.get("entity");
  const id = req.nextUrl.searchParams.get("id")?.trim();
  const reassignToId = req.nextUrl.searchParams.get("reassignToId")?.trim();
  if (!entity || !id || !mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Entity and valid id are required." }, { status: 400 });
  }

  if (entity === "category") {
    const dependentCount = await Product.countDocuments({
      businessId: bId,
      categoryId: id,
    });
    if (dependentCount > 0) {
      if (reassignToId && reassignToId !== id) {
        if (!mongoose.Types.ObjectId.isValid(reassignToId)) {
          return NextResponse.json(
            { error: "Invalid target category ID." },
            { status: 400 }
          );
        }
        const targetCat = await Category.findOne({
          _id: reassignToId,
          businessId: bId,
        }).lean();
        if (!targetCat) {
          return NextResponse.json(
            { error: "Target category for reassignment not found." },
            { status: 404 }
          );
        }
        await Product.updateMany(
          { businessId: bId, categoryId: id },
          { $set: { categoryId: targetCat._id } }
        );
      } else {
        return NextResponse.json(
          {
            error: `Cannot delete category: ${dependentCount} product(s) still depend on it. Reassign products or deactivate instead.`,
          },
          { status: 409 }
        );
      }
    }
    await Category.deleteOne({ _id: id, businessId: bId });
    return NextResponse.json({ message: "Category deleted." });
  }

  if (entity === "brand") {
    const dependentCount = await Product.countDocuments({
      businessId: bId,
      brandId: id,
    });
    if (dependentCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete brand: ${dependentCount} product(s) still depend on it.`,
        },
        { status: 409 }
      );
    }
    await Brand.deleteOne({ _id: id, businessId: bId });
    return NextResponse.json({ message: "Brand deleted." });
  }

  if (entity === "unit") {
    const dependentCount = await Product.countDocuments({
      businessId: bId,
      unitId: id,
    });
    if (dependentCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete unit: ${dependentCount} product(s) still use this unit.`,
        },
        { status: 409 }
      );
    }
    await UnitConversion.deleteMany({
      businessId: bId,
      $or: [{ fromUnitId: id }, { toUnitId: id }],
    });
    await Unit.deleteOne({ _id: id, businessId: bId });
    return NextResponse.json({ message: "Unit deleted." });
  }

  if (entity === "conversion") {
    await UnitConversion.deleteOne({ _id: id, businessId: bId });
    return NextResponse.json({ message: "Conversion removed." });
  }

  return NextResponse.json({ error: "Invalid entity." }, { status: 400 });
}
