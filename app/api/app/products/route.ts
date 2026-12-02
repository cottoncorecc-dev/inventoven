import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import {
  createInventoryBatch,
  getProductStockSummaries,
} from "@/lib/services/inventory";
import { logBusinessActivity } from "@/lib/services/rbac";
import { assertCanAddProduct } from "@/lib/subscriptions/limits";
import { getNextSequenceNumber, withDbTransaction } from "@/lib/services/transactions";
import { escapeRegex } from "@/lib/utils/format";
import { Brand } from "@/models/Brand";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { Unit } from "@/models/Unit";

const productSchema = z.object({
  name: z.string().trim().min(1).max(180),
  productCode: z.string().trim().min(1).max(60).optional(),
  sku: z.string().trim().min(1).max(60).optional(),
  barcode: z.string().trim().max(80).optional(),
  categoryId: z.string().trim().optional(),
  brandId: z.string().trim().optional(),
  unitId: z.string().trim().optional(),
  description: z.string().trim().max(1000).optional(),
  defaultPurchaseCost: z.coerce.number().min(0).default(0),
  defaultSellingPrice: z.coerce.number().min(0).default(0),
  minStockLevel: z.coerce.number().min(0).default(10),
  openingStock: z.coerce.number().min(0).default(0),
  imageUrl: z.string().trim().max(500).optional(),
  status: z.enum(["active", "inactive", "archived"]).default("active"),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const q = req.nextUrl.searchParams.get("q")?.trim();
  const categoryId = req.nextUrl.searchParams.get("categoryId")?.trim();
  const brandId = req.nextUrl.searchParams.get("brandId")?.trim();
  const status = req.nextUrl.searchParams.get("status")?.trim();

  const filter: Record<string, unknown> = { businessId: bId };
  if (categoryId) {
    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
    }
    filter.categoryId = categoryId;
  }
  if (brandId) {
    if (!mongoose.Types.ObjectId.isValid(brandId)) {
      return NextResponse.json({ error: "Invalid brand ID." }, { status: 400 });
    }
    filter.brandId = brandId;
  }
  if (status && status !== "all") {
    filter.status = status;
  } else if (!status) {
    filter.status = { $ne: "archived" };
  }
  if (q) {
    const safeQ = escapeRegex(q);
    filter.$or = [
      { name: { $regex: safeQ, $options: "i" } },
      { sku: { $regex: safeQ, $options: "i" } },
      { productCode: { $regex: safeQ, $options: "i" } },
      { barcode: { $regex: safeQ, $options: "i" } },
    ];
  }

  const [products, categories, brands, units] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).lean(),
    Category.find({ businessId: bId }).lean(),
    Brand.find({ businessId: bId }).lean(),
    Unit.find({ businessId: bId }).lean(),
  ]);

  const summaries = await getProductStockSummaries(
    bId,
    products.map((p) => p._id)
  );

  const catMap = new Map(categories.map((c) => [String(c._id), c.name]));
  const brandMap = new Map(brands.map((b) => [String(b._id), b.name]));
  const unitMap = new Map(units.map((u) => [String(u._id), u]));

  return NextResponse.json({
    products: products.map((p) => {
      const sum = summaries.get(String(p._id));
      const unitObj = p.unitId ? unitMap.get(String(p.unitId)) : undefined;
      return {
        id: String(p._id),
        name: p.name,
        productCode: p.productCode,
        sku: p.sku,
        barcode: p.barcode ?? "",
        categoryId: p.categoryId ? String(p.categoryId) : "",
        categoryName: p.categoryId ? catMap.get(String(p.categoryId)) ?? "—" : "—",
        brandId: p.brandId ? String(p.brandId) : "",
        brandName: p.brandId ? brandMap.get(String(p.brandId)) ?? "—" : "—",
        unitId: p.unitId ? String(p.unitId) : "",
        unitName: unitObj ? `${unitObj.name} (${unitObj.shortName})` : "—",
        allowDecimals: unitObj?.allowDecimals ?? false,
        description: p.description ?? "",
        defaultPurchaseCost: p.defaultPurchaseCost,
        defaultSellingPrice: p.defaultSellingPrice,
        minStockLevel: p.minStockLevel,
        imageUrl: p.imageUrl ?? "",
        status: p.status,
        availableQty: sum?.availableQty ?? 0,
        reservedQty: sum?.reservedQty ?? 0,
        damagedQty: sum?.damagedQty ?? 0,
        inspectionQty: sum?.inspectionQty ?? 0,
        stockValue: sum?.stockValue ?? 0,
        batchCount: sum?.batchCount ?? 0,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();

    // Support CSV bulk import
    if (Array.isArray(body.bulkItems)) {
      const itemsToImport = body.bulkItems.slice(0, 250);
      const bulkLimitCheck = await assertCanAddProduct(bId, itemsToImport.length);
      if (!bulkLimitCheck.allowed) {
        return NextResponse.json({ error: bulkLimitCheck.message }, { status: 402 });
      }

      let importedCount = 0;
      const errors: string[] = [];

      for (const raw of itemsToImport) {
        const parsed = productSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `${String(raw?.name ?? "Row")}: ${parsed.error.issues[0]?.message}`
          );
          continue;
        }
        try {
          await withDbTransaction(async (session) => {
            const code =
              parsed.data.productCode?.toUpperCase() ||
              (await getNextSequenceNumber(bId, "product_code", "PRD", session));
            const sku = parsed.data.sku?.toUpperCase() || code;
            const [prod] = await Product.create(
              [
                {
                  businessId: bId,
                  name: parsed.data.name,
                  productCode: code,
                  sku,
                  barcode: parsed.data.barcode || undefined,
                  categoryId:
                    parsed.data.categoryId &&
                    mongoose.Types.ObjectId.isValid(parsed.data.categoryId)
                      ? parsed.data.categoryId
                      : undefined,
                  brandId:
                    parsed.data.brandId &&
                    mongoose.Types.ObjectId.isValid(parsed.data.brandId)
                      ? parsed.data.brandId
                      : undefined,
                  unitId:
                    parsed.data.unitId &&
                    mongoose.Types.ObjectId.isValid(parsed.data.unitId)
                      ? parsed.data.unitId
                      : undefined,
                  description: parsed.data.description,
                  defaultPurchaseCost: parsed.data.defaultPurchaseCost,
                  defaultSellingPrice: parsed.data.defaultSellingPrice,
                  minStockLevel: parsed.data.minStockLevel,
                  status: parsed.data.status,
                },
              ],
              session ? { session } : undefined
            );
            if (parsed.data.openingStock > 0) {
              await createInventoryBatch({
                businessId: bId,
                productId: prod._id,
                sourceType: "opening_stock",
                quantity: parsed.data.openingStock,
                unitPurchaseCost: parsed.data.defaultPurchaseCost,
                sellingPriceReference: parsed.data.defaultSellingPrice,
                referenceType: "Product",
                referenceId: String(prod._id),
                referenceNumber: prod.sku,
                reason: "CSV import opening stock",
                performedBy: ctx.user._id,
                performedByName: ctx.user.fullName,
                session,
              });
            }
          });
          importedCount++;
        } catch (rowErr) {
          errors.push(
            `${parsed.data.name}: ${
              rowErr instanceof Error ? rowErr.message : "Duplicate code/SKU"
            }`
          );
        }
      }

      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "product.csv_imported",
        resourceType: "Product",
        details: { importedCount, errorCount: errors.length },
      });

      return NextResponse.json(
        {
          message: `Imported ${importedCount} product(s).`,
          importedCount,
          errors,
        },
        { status: 201 }
      );
    }

    const singleLimitCheck = await assertCanAddProduct(bId, 1);
    if (!singleLimitCheck.allowed) {
      return NextResponse.json({ error: singleLimitCheck.message }, { status: 402 });
    }

    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product details." },
        { status: 400 }
      );
    }

    const created = await withDbTransaction(async (session) => {
      const code =
        parsed.data.productCode?.toUpperCase() ||
        (await getNextSequenceNumber(bId, "product_code", "PRD", session));
      const sku = parsed.data.sku?.toUpperCase() || code;

      const [product] = await Product.create(
        [
          {
            businessId: bId,
            name: parsed.data.name,
            productCode: code,
            sku,
            barcode: parsed.data.barcode || undefined,
            categoryId:
              parsed.data.categoryId &&
              mongoose.Types.ObjectId.isValid(parsed.data.categoryId)
                ? parsed.data.categoryId
                : undefined,
            brandId:
              parsed.data.brandId &&
              mongoose.Types.ObjectId.isValid(parsed.data.brandId)
                ? parsed.data.brandId
                : undefined,
            unitId:
              parsed.data.unitId &&
              mongoose.Types.ObjectId.isValid(parsed.data.unitId)
                ? parsed.data.unitId
                : undefined,
            description: parsed.data.description,
            defaultPurchaseCost: parsed.data.defaultPurchaseCost,
            defaultSellingPrice: parsed.data.defaultSellingPrice,
            minStockLevel: parsed.data.minStockLevel,
            imageUrl: parsed.data.imageUrl || undefined,
            status: parsed.data.status,
          },
        ],
        session ? { session } : undefined
      );

      if (parsed.data.openingStock > 0) {
        await createInventoryBatch({
          businessId: bId,
          productId: product._id,
          sourceType: "opening_stock",
          quantity: parsed.data.openingStock,
          unitPurchaseCost: parsed.data.defaultPurchaseCost,
          sellingPriceReference: parsed.data.defaultSellingPrice,
          referenceType: "Product",
          referenceId: String(product._id),
          referenceNumber: product.sku,
          reason: "Initial opening stock",
          performedBy: ctx.user._id,
          performedByName: ctx.user.fullName,
          session,
        });
      }

      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "product.created",
        resourceType: "Product",
        resourceId: String(product._id),
        details: {
          name: product.name,
          sku: product.sku,
          openingStock: parsed.data.openingStock,
        },
        session,
      });

      return product;
    });

    return NextResponse.json(
      {
        message: "Product created successfully.",
        product: { ...created.toObject(), id: String(created._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to create product.";
    if (msg.includes("duplicate key") || msg.includes("E11000")) {
      return NextResponse.json(
        { error: "Product code, SKU, or barcode already exists in this business." },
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
    const id = String(body.id || "").trim();
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Valid Product ID required." }, { status: 400 });
    }

    const product = await Product.findOne({ _id: id, businessId: bId });
    if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

    // Stock cannot be overwritten here; historical batch costs remain untouched
    if (body.name !== undefined) product.name = String(body.name).trim();
    if (body.productCode !== undefined)
      product.productCode = String(body.productCode).trim().toUpperCase();
    if (body.sku !== undefined) product.sku = String(body.sku).trim().toUpperCase();
    if (body.barcode !== undefined)
      product.barcode = String(body.barcode).trim() || undefined;
    if (body.categoryId !== undefined) {
      if (body.categoryId && !mongoose.Types.ObjectId.isValid(String(body.categoryId))) {
        return NextResponse.json({ error: "Invalid category ID." }, { status: 400 });
      }
      product.categoryId = body.categoryId || undefined;
    }
    if (body.brandId !== undefined) {
      if (body.brandId && !mongoose.Types.ObjectId.isValid(String(body.brandId))) {
        return NextResponse.json({ error: "Invalid brand ID." }, { status: 400 });
      }
      product.brandId = body.brandId || undefined;
    }
    if (body.unitId !== undefined) {
      if (body.unitId && !mongoose.Types.ObjectId.isValid(String(body.unitId))) {
        return NextResponse.json({ error: "Invalid unit ID." }, { status: 400 });
      }
      product.unitId = body.unitId || undefined;
    }
    if (body.description !== undefined)
      product.description = String(body.description).trim();
    if (body.defaultPurchaseCost !== undefined) {
      const val = Number(body.defaultPurchaseCost);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ error: "Invalid default purchase cost." }, { status: 400 });
      }
      product.defaultPurchaseCost = val;
    }
    if (body.defaultSellingPrice !== undefined) {
      const val = Number(body.defaultSellingPrice);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ error: "Invalid default selling price." }, { status: 400 });
      }
      product.defaultSellingPrice = val;
    }
    if (body.minStockLevel !== undefined) {
      const val = Number(body.minStockLevel);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ error: "Invalid minimum stock level." }, { status: 400 });
      }
      product.minStockLevel = val;
    }
    if (body.imageUrl !== undefined)
      product.imageUrl = String(body.imageUrl).trim() || undefined;
    if (body.status && ["active", "inactive", "archived"].includes(body.status)) {
      product.status = body.status;
    }

    await product.save();

    await logBusinessActivity({
      businessId: bId,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "product.updated",
      resourceType: "Product",
      resourceId: String(product._id),
      details: { name: product.name, status: product.status },
    });

    return NextResponse.json({
      message: "Product updated.",
      product: { ...product.toObject(), id: String(product._id) },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed.";
    if (msg.includes("duplicate key") || msg.includes("E11000")) {
      return NextResponse.json(
        { error: "Duplicate product code, SKU, or barcode." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
