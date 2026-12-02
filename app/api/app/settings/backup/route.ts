import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { logBusinessActivity } from "@/lib/services/rbac";
import { getNextSequenceNumber, withDbTransaction } from "@/lib/services/transactions";
import { BackupRecord } from "@/models/BackupRecord";
import { Brand } from "@/models/Brand";
import { Category } from "@/models/Category";
import { Customer } from "@/models/Customer";
import { Expense } from "@/models/Expense";
import { ExpenseCategory } from "@/models/ExpenseCategory";
import { InventoryBatch } from "@/models/InventoryBatch";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { PurchaseOrder } from "@/models/PurchaseOrder";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesOrder } from "@/models/SalesOrder";
import { SalesReturn } from "@/models/SalesReturn";
import { Supplier } from "@/models/Supplier";
import { Unit } from "@/models/Unit";

const backupSnapshotSchema = z.object({
  businessId: z.string().trim().min(12),
  categories: z.array(z.record(z.string(), z.unknown())).optional(),
  brands: z.array(z.record(z.string(), z.unknown())).optional(),
  units: z.array(z.record(z.string(), z.unknown())).optional(),
  products: z.array(z.record(z.string(), z.unknown())).optional(),
  suppliers: z.array(z.record(z.string(), z.unknown())).optional(),
  customers: z.array(z.record(z.string(), z.unknown())).optional(),
  expenseCategories: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "settings.manage");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  const downloadId = req.nextUrl.searchParams.get("downloadId")?.trim();
  if (downloadId) {
    if (!mongoose.Types.ObjectId.isValid(downloadId)) {
      return NextResponse.json({ error: "Invalid backup ID." }, { status: 400 });
    }
    const rec = await BackupRecord.findOne({
      _id: downloadId,
      businessId: ctx.business._id,
    }).lean();
    if (!rec) {
      return NextResponse.json({ error: "Backup record not found." }, { status: 404 });
    }
    return NextResponse.json({
      backup: {
        id: String(rec._id),
        backupCode: rec.backupCode,
        snapshotJson: rec.snapshotJson,
      },
    });
  }

  const backups = await BackupRecord.find({ businessId: ctx.business._id })
    .sort({ createdAt: -1 })
    .select("-snapshotJson")
    .limit(30)
    .lean();

  return NextResponse.json({
    backups: backups.map((b) => ({ ...b, id: String(b._id) })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "settings.manage");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  if (ctx.membership.role !== "owner") {
    return NextResponse.json(
      { error: "Only the Business Owner can create or restore workspace backups." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const action = String(body.action || "create");

    if (action === "restore" || action === "restore_upload") {
      let rawJson = "";
      let rec = null;

      if (action === "restore_upload") {
        rawJson = String(body.snapshotJson || "");
        if (!rawJson || rawJson.length > 10_000_000) {
          return NextResponse.json(
            { error: "Uploaded backup JSON is empty or exceeds size limit (10MB)." },
            { status: 400 }
          );
        }
      } else {
        const backupId = String(body.backupId || "").trim();
        if (!mongoose.Types.ObjectId.isValid(backupId)) {
          return NextResponse.json({ error: "Invalid backup ID." }, { status: 400 });
        }
        rec = await BackupRecord.findOne({ _id: backupId, businessId: bId });
        if (!rec) {
          return NextResponse.json({ error: "Backup snapshot not found." }, { status: 404 });
        }
        rawJson = rec.snapshotJson;
      }

      let decoded: unknown;
      try {
        decoded = JSON.parse(rawJson);
      } catch {
        return NextResponse.json(
          { error: "Invalid JSON syntax in backup snapshot." },
          { status: 400 }
        );
      }

      const validated = backupSnapshotSchema.safeParse(decoded);
      if (!validated.success) {
        return NextResponse.json(
          { error: "Backup schema validation failed: missing or malformed entity arrays." },
          { status: 400 }
        );
      }

      const parsed = validated.data;
      if (parsed.businessId !== String(bId)) {
        return NextResponse.json(
          {
            error:
              "Business ownership mismatch: this backup belongs to a different workspace and cannot be restored here.",
          },
          { status: 403 }
        );
      }

      const restoredCounts = await withDbTransaction(async (session) => {
        // Controlled non-destructive upsert restore of master entities scoped strictly to this businessId
        const upsertDocs = async (
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          model: any,
          docs?: Record<string, unknown>[]
        ) => {
          if (!Array.isArray(docs)) return 0;
          let count = 0;
          for (const doc of docs) {
            const rawId = doc._id ? String(doc._id) : "";
            if (!rawId || !mongoose.Types.ObjectId.isValid(rawId)) continue;
            const clean: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(doc)) {
              if (
                k.startsWith("$") ||
                k === "__v" ||
                k === "__proto__" ||
                k === "constructor" ||
                k === "prototype"
              ) {
                continue;
              }
              clean[k] = v;
            }
            clean._id = new mongoose.Types.ObjectId(rawId);
            clean.businessId = bId;
            await model.updateOne(
              { _id: clean._id, businessId: bId },
              { $setOnInsert: clean },
              { upsert: true, ...(session ? { session } : {}) }
            );
            count++;
          }
          return count;
        };

        return {
          categories: await upsertDocs(Category, parsed.categories),
          brands: await upsertDocs(Brand, parsed.brands),
          units: await upsertDocs(Unit, parsed.units),
          products: await upsertDocs(Product, parsed.products),
          suppliers: await upsertDocs(Supplier, parsed.suppliers),
          customers: await upsertDocs(Customer, parsed.customers),
          expenseCategories: await upsertDocs(ExpenseCategory, parsed.expenseCategories),
        };
      });

      if (rec) {
        rec.restoredAt = new Date();
        rec.restoredBy = ctx.user._id;
        await rec.save();
      }

      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "backup.restored",
        resourceType: "BackupRecord",
        resourceId: rec ? String(rec._id) : "uploaded_json",
        details: {
          backupCode: rec?.backupCode ?? "JSON_UPLOAD",
          restoredCounts,
        },
      });

      return NextResponse.json({
        message: `Controlled master-data restore completed (${rec?.backupCode ?? "uploaded JSON"}).`,
        restoredCounts,
      });
    }

    // Create full JSON snapshot of tenant workspace
    const [
      categories,
      brands,
      units,
      products,
      suppliers,
      customers,
      batches,
      purchaseOrders,
      purchases,
      salesOrders,
      salesInvoices,
      salesReturns,
      expenseCategories,
      expenses,
    ] = await Promise.all([
      Category.find({ businessId: bId }).lean(),
      Brand.find({ businessId: bId }).lean(),
      Unit.find({ businessId: bId }).lean(),
      Product.find({ businessId: bId }).lean(),
      Supplier.find({ businessId: bId }).lean(),
      Customer.find({ businessId: bId }).lean(),
      InventoryBatch.find({ businessId: bId }).lean(),
      PurchaseOrder.find({ businessId: bId }).lean(),
      Purchase.find({ businessId: bId }).lean(),
      SalesOrder.find({ businessId: bId }).lean(),
      SalesInvoice.find({ businessId: bId }).lean(),
      SalesReturn.find({ businessId: bId }).lean(),
      ExpenseCategory.find({ businessId: bId }).lean(),
      Expense.find({ businessId: bId }).lean(),
    ]);

    const snapshot = {
      exportedAt: new Date().toISOString(),
      businessId: String(bId),
      businessName: ctx.business.name,
      categories,
      brands,
      units,
      products,
      suppliers,
      customers,
      batches,
      purchaseOrders,
      purchases,
      salesOrders,
      salesInvoices,
      salesReturns,
      expenseCategories,
      expenses,
    };

    const counts = {
      products: products.length,
      batches: batches.length,
      suppliers: suppliers.length,
      customers: customers.length,
      purchases: purchases.length,
      salesOrders: salesOrders.length,
      salesInvoices: salesInvoices.length,
      returns: salesReturns.length,
      expenses: expenses.length,
    };

    const backupCode = await getNextSequenceNumber(bId, "backup", "BKP");
    const rec = await BackupRecord.create({
      businessId: bId,
      backupCode,
      snapshotJson: JSON.stringify(snapshot),
      counts,
      notes: body.notes ? String(body.notes).trim() : "Manual workspace snapshot",
      createdBy: ctx.user._id,
      createdByEmail: ctx.user.email,
    });

    await logBusinessActivity({
      businessId: bId,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "backup.created",
      resourceType: "BackupRecord",
      resourceId: String(rec._id),
      details: { backupCode, counts },
    });

    return NextResponse.json(
      {
        message: `Backup snapshot ${backupCode} created.`,
        backup: {
          id: String(rec._id),
          backupCode,
          counts,
          createdAt: rec.createdAt,
          createdByEmail: rec.createdByEmail,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Backup operation failed." },
      { status: 400 }
    );
  }
}
