import mongoose, { type ClientSession } from "mongoose";
import { BatchAllocation } from "@/models/BatchAllocation";
import { DamagedStock } from "@/models/DamagedStock";
import { InventoryBatch, type IInventoryBatch } from "@/models/InventoryBatch";
import { Notification } from "@/models/Notification";
import { Product } from "@/models/Product";
import { StockAdjustment } from "@/models/StockAdjustment";
import { StockMovement } from "@/models/StockMovement";
import {
  getNextSequenceNumber,
  roundMoney,
  roundQty,
  withDbTransaction,
} from "./transactions";
import { logBusinessActivity } from "./rbac";
import { escapeRegex } from "@/lib/utils/format";

export interface ProductStockSummary {
  productId: string;
  availableQty: number;
  reservedQty: number;
  damagedQty: number;
  inspectionQty: number;
  stockValue: number;
  batchCount: number;
}

export async function getProductStockSummaries(
  businessId: mongoose.Types.ObjectId | string,
  productIds?: (mongoose.Types.ObjectId | string)[]
): Promise<Map<string, ProductStockSummary>> {
  const bId = new mongoose.Types.ObjectId(String(businessId));
  const matchBatch: Record<string, unknown> = { businessId: bId };
  const matchDamaged: Record<string, unknown> = {
    businessId: bId,
    status: { $in: ["pending", "approved"] },
  };

  if (productIds && productIds.length > 0) {
    const objIds = productIds.map((id) => new mongoose.Types.ObjectId(String(id)));
    matchBatch.productId = { $in: objIds };
    matchDamaged.productId = { $in: objIds };
  }

  const [batchAgg, damagedAgg] = await Promise.all([
    InventoryBatch.aggregate([
      { $match: matchBatch },
      {
        $group: {
          _id: "$productId",
          availableQty: { $sum: "$remainingQuantity" },
          reservedQty: { $sum: "$reservedQuantity" },
          stockValue: {
            $sum: {
              $multiply: [
                { $max: ["$remainingQuantity", 0] },
                "$landedUnitCost",
              ],
            },
          },
          batchCount: {
            $sum: {
              $cond: [{ $gt: ["$remainingQuantity", 0] }, 1, 0],
            },
          },
        },
      },
    ]),
    DamagedStock.aggregate([
      { $match: matchDamaged },
      {
        $group: {
          _id: { productId: "$productId", condition: "$condition" },
          qty: { $sum: "$quantity" },
        },
      },
    ]),
  ]);

  const map = new Map<string, ProductStockSummary>();

  for (const row of batchAgg) {
    const pid = String(row._id);
    map.set(pid, {
      productId: pid,
      availableQty: roundQty(row.availableQty ?? 0),
      reservedQty: roundQty(row.reservedQty ?? 0),
      damagedQty: 0,
      inspectionQty: 0,
      stockValue: roundMoney(row.stockValue ?? 0),
      batchCount: Number(row.batchCount ?? 0),
    });
  }

  for (const d of damagedAgg) {
    const pid = String(d._id.productId);
    const existing = map.get(pid) ?? {
      productId: pid,
      availableQty: 0,
      reservedQty: 0,
      damagedQty: 0,
      inspectionQty: 0,
      stockValue: 0,
      batchCount: 0,
    };
    if (d._id.condition === "inspection") {
      existing.inspectionQty = roundQty(existing.inspectionQty + (d.qty ?? 0));
    } else {
      existing.damagedQty = roundQty(existing.damagedQty + (d.qty ?? 0));
    }
    map.set(pid, existing);
  }

  return map;
}

export async function createInventoryBatch(params: {
  businessId: mongoose.Types.ObjectId | string;
  productId: mongoose.Types.ObjectId | string;
  supplierId?: mongoose.Types.ObjectId | string;
  purchaseId?: mongoose.Types.ObjectId | string;
  purchaseInvoiceNumber?: string;
  purchaseReceiptId?: mongoose.Types.ObjectId | string;
  sourceType: "purchase" | "opening_stock" | "adjustment" | "return";
  receivedAt?: Date;
  quantity: number;
  unitPurchaseCost: number;
  allocatedAdditionalCost?: number;
  sellingPriceReference?: number;
  referenceType: string;
  referenceId?: string;
  referenceNumber?: string;
  reason?: string;
  performedBy?: mongoose.Types.ObjectId | string;
  performedByName?: string;
  notes?: string;
  session?: ClientSession;
}): Promise<IInventoryBatch> {
  const qty = roundQty(params.quantity);
  if (qty <= 0) {
    throw new Error("Batch quantity must be greater than zero.");
  }

  const batchNumber = await getNextSequenceNumber(
    params.businessId,
    "batch",
    "BAT",
    params.session,
    6
  );

  const extra = roundMoney(params.allocatedAdditionalCost ?? 0);
  const unitPurchaseCost = roundMoney(params.unitPurchaseCost);
  const landedUnitCost = roundMoney(unitPurchaseCost + extra / qty);
  const totalBatchCost = roundMoney(landedUnitCost * qty);

  const [batch] = await InventoryBatch.create(
    [
      {
        businessId: params.businessId,
        batchNumber,
        productId: params.productId,
        supplierId: params.supplierId,
        purchaseId: params.purchaseId,
        purchaseInvoiceNumber: params.purchaseInvoiceNumber,
        purchaseReceiptId: params.purchaseReceiptId,
        sourceType: params.sourceType,
        receivedAt: params.receivedAt ?? new Date(),
        quantityReceived: qty,
        remainingQuantity: qty,
        reservedQuantity: 0,
        damagedQuantity: 0,
        inspectionQuantity: 0,
        unitPurchaseCost,
        allocatedAdditionalCost: extra,
        landedUnitCost,
        totalBatchCost,
        sellingPriceReference: roundMoney(params.sellingPriceReference ?? 0),
        status: "active",
        notes: params.notes,
      },
    ],
    params.session ? { session: params.session } : undefined
  );

  await StockMovement.create(
    [
      {
        businessId: params.businessId,
        productId: params.productId,
        batchId: batch._id,
        batchNumber: batch.batchNumber,
        movementType:
          params.sourceType === "opening_stock"
            ? "opening_stock"
            : params.sourceType === "purchase"
            ? "purchase_receipt"
            : "adjustment_in",
        direction: "in",
        quantity: qty,
        quantityBefore: 0,
        quantityAfter: qty,
        unitCost: landedUnitCost,
        referenceType: params.referenceType,
        referenceId: params.referenceId ?? String(batch._id),
        referenceNumber: params.referenceNumber ?? batch.batchNumber,
        reason: params.reason ?? "Batch stock received",
        performedBy: params.performedBy,
        performedByName: params.performedByName,
      },
    ],
    params.session ? { session: params.session } : undefined
  );

  return batch;
}

export async function allocateBatchesForSale(params: {
  businessId: mongoose.Types.ObjectId | string;
  salesOrderId: mongoose.Types.ObjectId | string;
  salesInvoiceId: mongoose.Types.ObjectId | string;
  invoiceNumber: string;
  productId: mongoose.Types.ObjectId | string;
  productName: string;
  quantity: number;
  unitSellingPrice: number;
  allowNegativeStock: boolean;
  allowFifoOverride: boolean;
  fifoOverride?: boolean;
  overrideBatchId?: mongoose.Types.ObjectId | string;
  overrideReason?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  session?: ClientSession;
}): Promise<{
  totalCogs: number;
  allocations: { batchId: string; batchNumber: string; qty: number; unitCost: number }[];
}> {
  let needed = roundQty(params.quantity);
  if (needed <= 0) {
    throw new Error(`Invalid sale quantity for ${params.productName}.`);
  }

  const allBatches = await InventoryBatch.find({
    businessId: params.businessId,
    productId: params.productId,
    remainingQuantity: { $gt: 0 },
    status: "active",
  })
    .sort({ receivedAt: 1, createdAt: 1 })
    .session(params.session ?? null);

  let orderedBatches = [...allBatches];
  let usingOverride = false;

  if (params.fifoOverride && params.overrideBatchId) {
    if (!params.allowFifoOverride) {
      throw new Error("FIFO batch override is disabled in Business Settings.");
    }
    if (!params.overrideReason?.trim()) {
      throw new Error(
        `A reason is required to override FIFO batch allocation for ${params.productName}.`
      );
    }
    const idx = orderedBatches.findIndex(
      (b) => String(b._id) === String(params.overrideBatchId)
    );
    if (idx === -1) {
      throw new Error(
        `Selected override batch for ${params.productName} has no remaining stock.`
      );
    }
    const [chosen] = orderedBatches.splice(idx, 1);
    orderedBatches = [chosen, ...orderedBatches];
    usingOverride = true;
  }

  const totalAvailable = roundQty(
    orderedBatches.reduce((sum, b) => sum + b.remainingQuantity, 0)
  );

  if (!params.allowNegativeStock && totalAvailable + 0.0001 < needed) {
    throw new Error(
      `Insufficient stock for ${params.productName}. Available: ${totalAvailable}, Requested: ${needed}.`
    );
  }

  let totalCogs = 0;
  const allocations: {
    batchId: string;
    batchNumber: string;
    qty: number;
    unitCost: number;
  }[] = [];

  for (const batch of orderedBatches) {
    if (needed <= 0) break;
    const take = roundQty(Math.min(needed, batch.remainingQuantity));
    if (take <= 0) continue;

    const beforeQty = batch.remainingQuantity;
    const afterQty = roundQty(beforeQty - take);
    batch.remainingQuantity = afterQty;
    if (afterQty <= 0) {
      batch.status = "depleted";
    }
    await batch.save({ session: params.session });

    const lineCost = roundMoney(take * batch.landedUnitCost);
    totalCogs = roundMoney(totalCogs + lineCost);

    const isOverrideLine =
      usingOverride && String(batch._id) === String(params.overrideBatchId);

    await BatchAllocation.create(
      [
        {
          businessId: params.businessId,
          salesOrderId: params.salesOrderId,
          salesInvoiceId: params.salesInvoiceId,
          productId: params.productId,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          quantityAllocated: take,
          quantityReturned: 0,
          unitLandedCost: batch.landedUnitCost,
          totalCost: lineCost,
          unitSellingPrice: roundMoney(params.unitSellingPrice),
          allocationMode: isOverrideLine ? "manual_override" : "fifo",
          overrideReason: isOverrideLine ? params.overrideReason?.trim() : undefined,
          allocatedBy: params.userId,
          allocatedByName: params.userName,
        },
      ],
      params.session ? { session: params.session } : undefined
    );

    await StockMovement.create(
      [
        {
          businessId: params.businessId,
          productId: params.productId,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          movementType: "sale_dispatch",
          direction: "out",
          quantity: take,
          quantityBefore: beforeQty,
          quantityAfter: afterQty,
          unitCost: batch.landedUnitCost,
          referenceType: "SalesInvoice",
          referenceId: String(params.salesInvoiceId),
          referenceNumber: params.invoiceNumber,
          reason: isOverrideLine
            ? `Manual batch override: ${params.overrideReason}`
            : "FIFO batch sale dispatch",
          performedBy: params.userId,
          performedByName: params.userName,
        },
      ],
      params.session ? { session: params.session } : undefined
    );

    allocations.push({
      batchId: String(batch._id),
      batchNumber: batch.batchNumber,
      qty: take,
      unitCost: batch.landedUnitCost,
    });

    needed = roundQty(needed - take);
  }

  // If allowNegativeStock is enabled and stock still remains needed
  if (needed > 0 && params.allowNegativeStock) {
    const product = await Product.findById(params.productId)
      .session(params.session ?? null)
      .lean();
    const fallbackCost = roundMoney(product?.defaultPurchaseCost ?? 0);
    const batchNumber = await getNextSequenceNumber(
      params.businessId,
      "batch",
      "NEG",
      params.session,
      6
    );
    const [negBatch] = await InventoryBatch.create(
      [
        {
          businessId: params.businessId,
          batchNumber,
          productId: params.productId,
          sourceType: "adjustment",
          receivedAt: new Date(),
          quantityReceived: 0,
          remainingQuantity: roundQty(-needed),
          unitPurchaseCost: fallbackCost,
          allocatedAdditionalCost: 0,
          landedUnitCost: fallbackCost,
          totalBatchCost: 0,
          sellingPriceReference: roundMoney(params.unitSellingPrice),
          status: "depleted",
          notes: "Negative stock policy allocation",
        },
      ],
      params.session ? { session: params.session } : undefined
    );

    const lineCost = roundMoney(needed * fallbackCost);
    totalCogs = roundMoney(totalCogs + lineCost);

    await BatchAllocation.create(
      [
        {
          businessId: params.businessId,
          salesOrderId: params.salesOrderId,
          salesInvoiceId: params.salesInvoiceId,
          productId: params.productId,
          batchId: negBatch._id,
          batchNumber: negBatch.batchNumber,
          quantityAllocated: needed,
          quantityReturned: 0,
          unitLandedCost: fallbackCost,
          totalCost: lineCost,
          unitSellingPrice: roundMoney(params.unitSellingPrice),
          allocationMode: "fifo",
          allocatedBy: params.userId,
          allocatedByName: params.userName,
        },
      ],
      params.session ? { session: params.session } : undefined
    );

    await StockMovement.create(
      [
        {
          businessId: params.businessId,
          productId: params.productId,
          batchId: negBatch._id,
          batchNumber: negBatch.batchNumber,
          movementType: "sale_dispatch",
          direction: "out",
          quantity: needed,
          quantityBefore: 0,
          quantityAfter: roundQty(-needed),
          unitCost: fallbackCost,
          referenceType: "SalesInvoice",
          referenceId: String(params.salesInvoiceId),
          referenceNumber: params.invoiceNumber,
          reason: "Negative stock policy dispatch",
          performedBy: params.userId,
          performedByName: params.userName,
        },
      ],
      params.session ? { session: params.session } : undefined
    );

    allocations.push({
      batchId: String(negBatch._id),
      batchNumber: negBatch.batchNumber,
      qty: needed,
      unitCost: fallbackCost,
    });
  }

  // Trigger low-stock notification if below minimum level
  await checkAndNotifyLowStock(params.businessId, params.productId, params.session);

  return { totalCogs, allocations };
}

export async function checkAndNotifyLowStock(
  businessId: mongoose.Types.ObjectId | string,
  productId: mongoose.Types.ObjectId | string,
  session?: ClientSession
) {
  const product = await Product.findOne({ _id: productId, businessId })
    .session(session ?? null)
    .lean();
  if (!product || product.status !== "active") return;

  const batches = await InventoryBatch.find({ businessId, productId })
    .session(session ?? null)
    .lean();
  const totalAvail = roundQty(
    batches.reduce((sum, b) => sum + Math.max(b.remainingQuantity, 0), 0)
  );

  if (totalAvail <= product.minStockLevel) {
    const existingUnread = await Notification.findOne({
      businessId,
      type: "low_stock",
      isRead: false,
      message: { $regex: escapeRegex(product.sku), $options: "i" },
    })
      .session(session ?? null)
      .lean();

    if (!existingUnread) {
      await Notification.create(
        [
          {
            businessId,
            targetRole: "owner",
            type: "low_stock",
            title: totalAvail <= 0 ? "Out of Stock Alert" : "Low Stock Alert",
            message: `${product.name} (${product.sku}) has ${totalAvail} remaining (min: ${product.minStockLevel}).`,
            linkHref: "/app/inventory/low-stock",
          },
        ],
        session ? { session } : undefined
      );
    }
  }
}

export async function performStockAdjustment(params: {
  businessId: mongoose.Types.ObjectId | string;
  productId: string;
  batchId?: string;
  adjustmentType: "increase" | "decrease" | "recount";
  quantityValue: number;
  reason: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const product = await Product.findOne({
      _id: params.productId,
      businessId: params.businessId,
    })
      .session(session ?? null)
      .lean();
    if (!product) throw new Error("Product not found.");

    let batch: IInventoryBatch | null = null;
    if (params.batchId) {
      batch = await InventoryBatch.findOne({
        _id: params.batchId,
        businessId: params.businessId,
        productId: product._id,
      }).session(session ?? null);
      if (!batch) throw new Error("Selected batch not found for this product.");
    } else if (params.adjustmentType === "increase") {
      // Create a controlled adjustment batch preserving purchase costs
      batch = await createInventoryBatch({
        businessId: params.businessId,
        productId: product._id,
        sourceType: "adjustment",
        quantity: params.quantityValue,
        unitPurchaseCost: product.defaultPurchaseCost,
        sellingPriceReference: product.defaultSellingPrice,
        referenceType: "StockAdjustment",
        reason: params.reason,
        performedBy: params.userId,
        performedByName: params.userName,
        notes: "Controlled stock adjustment batch",
        session,
      });

      const adjustmentNumber = await getNextSequenceNumber(
        params.businessId,
        "adjustment",
        "ADJ",
        session
      );

      const [adj] = await StockAdjustment.create(
        [
          {
            businessId: params.businessId,
            adjustmentNumber,
            productId: product._id,
            batchId: batch._id,
            batchNumber: batch.batchNumber,
            adjustmentType: "increase",
            quantityChange: roundQty(params.quantityValue),
            quantityBefore: 0,
            quantityAfter: roundQty(params.quantityValue),
            reason: params.reason,
            performedBy: params.userId,
            performedByName: params.userName,
          },
        ],
        session ? { session } : undefined
      );

      await logBusinessActivity({
        businessId: params.businessId,
        actorUserId: params.userId,
        actorEmail: params.userEmail,
        action: "inventory.stock_adjusted",
        resourceType: "StockAdjustment",
        resourceId: String(adj._id),
        details: {
          product: product.name,
          batchNumber: batch.batchNumber,
          adjustmentType: "increase",
          quantityChange: params.quantityValue,
          reason: params.reason,
        },
        session,
      });

      return adj;
    } else {
      throw new Error("Please select the target batch for decrease or recount adjustments.");
    }

    const beforeQty = batch.remainingQuantity;
    let afterQty = beforeQty;
    let change = 0;

    if (params.adjustmentType === "increase") {
      change = roundQty(params.quantityValue);
      afterQty = roundQty(beforeQty + change);
    } else if (params.adjustmentType === "decrease") {
      change = roundQty(-params.quantityValue);
      afterQty = roundQty(beforeQty - params.quantityValue);
      if (afterQty < 0) {
        throw new Error(
          `Cannot decrease batch ${batch.batchNumber} below zero (remaining: ${beforeQty}).`
        );
      }
    } else {
      afterQty = roundQty(params.quantityValue);
      if (afterQty < 0) {
        throw new Error("Recount quantity cannot be negative.");
      }
      change = roundQty(afterQty - beforeQty);
    }

    batch.remainingQuantity = afterQty;
    batch.status = afterQty > 0 ? "active" : "depleted";
    await batch.save({ session });

    const adjustmentNumber = await getNextSequenceNumber(
      params.businessId,
      "adjustment",
      "ADJ",
      session
    );

    const [adj] = await StockAdjustment.create(
      [
        {
          businessId: params.businessId,
          adjustmentNumber,
          productId: product._id,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          adjustmentType: params.adjustmentType,
          quantityChange: change,
          quantityBefore: beforeQty,
          quantityAfter: afterQty,
          reason: params.reason,
          performedBy: params.userId,
          performedByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await StockMovement.create(
      [
        {
          businessId: params.businessId,
          productId: product._id,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          movementType: change >= 0 ? "adjustment_in" : "adjustment_out",
          direction: change >= 0 ? "in" : "out",
          quantity: Math.abs(change),
          quantityBefore: beforeQty,
          quantityAfter: afterQty,
          unitCost: batch.landedUnitCost,
          referenceType: "StockAdjustment",
          referenceId: String(adj._id),
          referenceNumber: adjustmentNumber,
          reason: params.reason,
          performedBy: params.userId,
          performedByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: "inventory.stock_adjusted",
      resourceType: "StockAdjustment",
      resourceId: String(adj._id),
      details: {
        product: product.name,
        batchNumber: batch.batchNumber,
        beforeQty,
        afterQty,
        reason: params.reason,
      },
      session,
    });

    await checkAndNotifyLowStock(params.businessId, product._id, session);
    return adj;
  });
}

export async function recordDamagedStockEntry(params: {
  businessId: mongoose.Types.ObjectId | string;
  productId: string;
  batchId: string;
  quantity: number;
  condition: "damaged" | "expired" | "inspection";
  reason: string;
  evidenceNote?: string;
  autoApprove: boolean;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const qty = roundQty(params.quantity);
    if (qty <= 0) throw new Error("Quantity must be greater than zero.");

    const batch = await InventoryBatch.findOne({
      _id: params.batchId,
      businessId: params.businessId,
      productId: params.productId,
    }).session(session ?? null);

    if (!batch) throw new Error("Batch not found for selected product.");
    if (batch.remainingQuantity < qty) {
      throw new Error(
        `Insufficient saleable stock in batch ${batch.batchNumber} (${batch.remainingQuantity} available).`
      );
    }

    const recordNumber = await getNextSequenceNumber(
      params.businessId,
      "damaged",
      "DMG",
      session
    );

    const status = params.autoApprove ? "approved" : "pending";

    if (params.autoApprove) {
      const before = batch.remainingQuantity;
      batch.remainingQuantity = roundQty(before - qty);
      if (params.condition === "inspection") {
        batch.inspectionQuantity = roundQty(batch.inspectionQuantity + qty);
      } else {
        batch.damagedQuantity = roundQty(batch.damagedQuantity + qty);
      }
      if (batch.remainingQuantity <= 0) batch.status = "depleted";
      await batch.save({ session });

      await StockMovement.create(
        [
          {
            businessId: params.businessId,
            productId: params.productId,
            batchId: batch._id,
            batchNumber: batch.batchNumber,
            movementType:
              params.condition === "inspection" ? "inspection_in" : "damage",
            direction: "out",
            quantity: qty,
            quantityBefore: before,
            quantityAfter: batch.remainingQuantity,
            unitCost: batch.landedUnitCost,
            referenceType: "DamagedStock",
            referenceNumber: recordNumber,
            reason: params.reason,
            performedBy: params.userId,
            performedByName: params.userName,
          },
        ],
        session ? { session } : undefined
      );
    }

    const [damaged] = await DamagedStock.create(
      [
        {
          businessId: params.businessId,
          recordNumber,
          productId: params.productId,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          quantity: qty,
          sourceType:
            params.condition === "inspection" ? "inspection" : "warehouse_damage",
          condition: params.condition,
          status,
          reason: params.reason,
          evidenceNote: params.evidenceNote,
          recordedBy: params.userId,
          recordedByName: params.userName,
          reviewedBy: params.autoApprove ? params.userId : undefined,
          reviewedAt: params.autoApprove ? new Date() : undefined,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: "inventory.damaged_recorded",
      resourceType: "DamagedStock",
      resourceId: String(damaged._id),
      details: {
        recordNumber,
        batchNumber: batch.batchNumber,
        quantity: qty,
        condition: params.condition,
        status,
      },
      session,
    });

    await checkAndNotifyLowStock(params.businessId, params.productId, session);
    return damaged;
  });
}
