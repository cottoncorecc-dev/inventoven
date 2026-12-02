import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import {
  createInventoryBatch,
  recordDamagedStockEntry,
} from "@/lib/services/inventory";
import { logBusinessActivity } from "@/lib/services/rbac";
import { roundQty, withDbTransaction } from "@/lib/services/transactions";
import { DamagedStock } from "@/models/DamagedStock";
import { InventoryBatch } from "@/models/InventoryBatch";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const createDamagedSchema = z.object({
  productId: objectIdString,
  batchId: objectIdString,
  quantity: z.coerce.number().positive(),
  condition: z.enum(["damaged", "expired", "inspection"]).default("damaged"),
  reason: z.string().trim().min(3).max(500),
  evidenceNote: z.string().trim().max(500).optional(),
});

const patchDamagedSchema = z.object({
  id: objectIdString,
  action: z.enum(["approve", "reject", "release_saleable", "release_damaged"]),
});

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = createDamagedSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid damaged stock input." },
        { status: 400 }
      );
    }

    const record = await recordDamagedStockEntry({
      businessId: ctx.business._id,
      productId: parsed.data.productId,
      batchId: parsed.data.batchId,
      quantity: parsed.data.quantity,
      condition: parsed.data.condition,
      reason: parsed.data.reason,
      evidenceNote: parsed.data.evidenceNote,
      autoApprove: ctx.membership.role === "owner",
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json(
      { message: `Record ${record.recordNumber} created (${record.status}).`, record },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to record damaged stock." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = patchDamagedSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const result = await withDbTransaction(async (session) => {
      const rec = await DamagedStock.findOne({
        _id: parsed.data.id,
        businessId: ctx.business._id,
      }).session(session ?? null);
      if (!rec) throw new Error("Record not found.");

      if (parsed.data.action === "approve" || parsed.data.action === "reject") {
        if (rec.status !== "pending") {
          throw new Error(`Record ${rec.recordNumber} is already ${rec.status}.`);
        }
        rec.reviewedBy = ctx.user._id;
        rec.reviewedAt = new Date();
        if (parsed.data.action === "reject") {
          rec.status = "rejected";
          await rec.save({ session });
          return rec;
        }
        if (rec.batchId) {
          const batch = await InventoryBatch.findOne({
            _id: rec.batchId,
            businessId: ctx.business._id,
          }).session(session ?? null);
          if (!batch || batch.remainingQuantity < rec.quantity) {
            throw new Error("Insufficient batch quantity to approve adjustment.");
          }
          const before = batch.remainingQuantity;
          batch.remainingQuantity = roundQty(before - rec.quantity);
          if (rec.condition === "inspection") {
            batch.inspectionQuantity = roundQty(batch.inspectionQuantity + rec.quantity);
          } else {
            batch.damagedQuantity = roundQty(batch.damagedQuantity + rec.quantity);
          }
          if (batch.remainingQuantity <= 0) batch.status = "depleted";
          await batch.save({ session });

          await StockMovement.create(
            [
              {
                businessId: ctx.business._id,
                productId: rec.productId,
                batchId: batch._id,
                batchNumber: batch.batchNumber,
                movementType:
                  rec.condition === "inspection" ? "inspection_in" : "damage",
                direction: "out",
                quantity: rec.quantity,
                quantityBefore: before,
                quantityAfter: batch.remainingQuantity,
                unitCost: batch.landedUnitCost,
                referenceType: "DamagedStock",
                referenceId: String(rec._id),
                referenceNumber: rec.recordNumber,
                reason: rec.reason,
                performedBy: ctx.user._id,
                performedByName: ctx.user.fullName,
              },
            ],
            session ? { session } : undefined
          );
        }
        rec.status = "approved";
        await rec.save({ session });
        return rec;
      }

      // Release from inspection stock -> saleable OR damaged
      if (rec.condition !== "inspection" || rec.status !== "approved") {
        throw new Error("Only approved inspection stock records can be released.");
      }

      const toSaleable = parsed.data.action === "release_saleable";
      rec.status = "released";
      rec.releasedTo = toSaleable ? "saleable" : "damaged";
      rec.releasedAt = new Date();
      await rec.save({ session });

      if (rec.batchId) {
        const batch = await InventoryBatch.findOne({
          _id: rec.batchId,
          businessId: ctx.business._id,
        }).session(session ?? null);

        if (batch) {
          batch.inspectionQuantity = roundQty(
            Math.max(0, batch.inspectionQuantity - rec.quantity)
          );
          if (toSaleable) {
            const before = batch.remainingQuantity;
            batch.remainingQuantity = roundQty(before + rec.quantity);
            batch.status = "active";
            await batch.save({ session });

            await StockMovement.create(
              [
                {
                  businessId: ctx.business._id,
                  productId: rec.productId,
                  batchId: batch._id,
                  batchNumber: batch.batchNumber,
                  movementType: "inspection_release",
                  direction: "in",
                  quantity: rec.quantity,
                  quantityBefore: before,
                  quantityAfter: batch.remainingQuantity,
                  unitCost: batch.landedUnitCost,
                  referenceType: "DamagedStock",
                  referenceId: String(rec._id),
                  referenceNumber: rec.recordNumber,
                  reason: "Released from inspection to saleable stock",
                  performedBy: ctx.user._id,
                  performedByName: ctx.user.fullName,
                },
              ],
              session ? { session } : undefined
            );
          } else {
            batch.damagedQuantity = roundQty(batch.damagedQuantity + rec.quantity);
            await batch.save({ session });
            await DamagedStock.create(
              [
                {
                  businessId: ctx.business._id,
                  recordNumber: `${rec.recordNumber}-DMG`,
                  productId: rec.productId,
                  batchId: batch._id,
                  batchNumber: batch.batchNumber,
                  quantity: rec.quantity,
                  sourceType: "inspection",
                  condition: "damaged",
                  status: "approved",
                  reason: `Inspection failed (${rec.recordNumber})`,
                  recordedBy: ctx.user._id,
                  recordedByName: ctx.user.fullName,
                  reviewedBy: ctx.user._id,
                  reviewedAt: new Date(),
                },
              ],
              session ? { session } : undefined
            );
          }
        } else if (toSaleable) {
          const prod = await Product.findById(rec.productId)
            .session(session ?? null)
            .lean();
          await createInventoryBatch({
            businessId: ctx.business._id,
            productId: rec.productId,
            sourceType: "return",
            quantity: rec.quantity,
            unitPurchaseCost: prod?.defaultPurchaseCost ?? 0,
            referenceType: "DamagedStock",
            referenceId: String(rec._id),
            referenceNumber: rec.recordNumber,
            reason: "Released from inspection to saleable stock",
            performedBy: ctx.user._id,
            performedByName: ctx.user.fullName,
            session,
          });
        }
      }

      await logBusinessActivity({
        businessId: ctx.business._id,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: `inventory.inspection_${parsed.data.action}`,
        resourceType: "DamagedStock",
        resourceId: String(rec._id),
        details: { recordNumber: rec.recordNumber, quantity: rec.quantity },
        session,
      });

      return rec;
    });

    return NextResponse.json({
      message: `Record ${result.recordNumber} updated.`,
      record: result,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed." },
      { status: 400 }
    );
  }
}
