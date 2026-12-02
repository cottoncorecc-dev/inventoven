import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { getProductStockSummaries } from "@/lib/services/inventory";
import { roundMoney, roundQty } from "@/lib/services/transactions";
import { BatchAllocation } from "@/models/BatchAllocation";
import { DamagedStock } from "@/models/DamagedStock";
import { InventoryBatch } from "@/models/InventoryBatch";
import { Product } from "@/models/Product";
import { StockAdjustment } from "@/models/StockAdjustment";
import { StockMovement } from "@/models/StockMovement";
import { Supplier } from "@/models/Supplier";

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const view = req.nextUrl.searchParams.get("view") || "overview";
  const batchId = req.nextUrl.searchParams.get("batchId")?.trim();

  if (view === "batch_detail" && batchId) {
    if (!mongoose.Types.ObjectId.isValid(batchId)) {
      return NextResponse.json({ error: "Invalid batch ID." }, { status: 400 });
    }
    const [batch, movements, allocations] = await Promise.all([
      InventoryBatch.findOne({ _id: batchId, businessId: bId })
        .populate("productId", "name sku")
        .populate("supplierId", "name")
        .lean(),
      StockMovement.find({ businessId: bId, batchId })
        .sort({ createdAt: -1 })
        .lean(),
      BatchAllocation.find({ businessId: bId, batchId })
        .sort({ allocatedAt: -1 })
        .lean(),
    ]);
    if (!batch) {
      return NextResponse.json({ error: "Batch not found." }, { status: 404 });
    }
    const soldQty = roundQty(
      allocations.reduce(
        (s, a) => s + (a.quantityAllocated - a.quantityReturned),
        0
      )
    );
    const revenue = roundMoney(
      allocations.reduce(
        (s, a) =>
          s + (a.quantityAllocated - a.quantityReturned) * a.unitSellingPrice,
        0
      )
    );
    const cogs = roundMoney(
      allocations.reduce(
        (s, a) =>
          s + (a.quantityAllocated - a.quantityReturned) * a.unitLandedCost,
        0
      )
    );

    return NextResponse.json({
      batch: {
        id: String(batch._id),
        batchNumber: batch.batchNumber,
        productName:
          (batch.productId as unknown as { name?: string } | null)?.name ?? "Product",
        sku: (batch.productId as unknown as { sku?: string } | null)?.sku ?? "",
        supplierName:
          (batch.supplierId as unknown as { name?: string } | null)?.name ??
          "Internal",
        purchaseInvoiceNumber: batch.purchaseInvoiceNumber ?? "—",
        receivedAt: batch.receivedAt,
        quantityReceived: batch.quantityReceived,
        remainingQuantity: batch.remainingQuantity,
        damagedQuantity: batch.damagedQuantity,
        inspectionQuantity: batch.inspectionQuantity,
        unitPurchaseCost: batch.unitPurchaseCost,
        allocatedAdditionalCost: batch.allocatedAdditionalCost,
        landedUnitCost: batch.landedUnitCost,
        totalBatchCost: batch.totalBatchCost,
        status: batch.status,
        soldQty,
        revenue,
        cogs,
        profit: roundMoney(revenue - cogs),
      },
      movements,
      allocations,
    });
  }

  const [products, batches, adjustments, damaged, suppliers, movements] =
    await Promise.all([
      Product.find({ businessId: bId, status: { $ne: "archived" } })
        .sort({ name: 1 })
        .lean(),
      InventoryBatch.find({ businessId: bId })
        .sort({ receivedAt: 1, createdAt: 1 })
        .lean(),
      StockAdjustment.find({ businessId: bId })
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("productId", "name sku")
        .lean(),
      DamagedStock.find({ businessId: bId })
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("productId", "name sku")
        .lean(),
      Supplier.find({ businessId: bId }).lean(),
      StockMovement.find({ businessId: bId })
        .sort({ createdAt: -1 })
        .limit(80)
        .populate("productId", "name sku")
        .lean(),
    ]);

  const prodMap = new Map(products.map((p) => [String(p._id), p]));
  const suppMap = new Map(suppliers.map((s) => [String(s._id), s.name]));
  const summaries = await getProductStockSummaries(
    bId,
    products.map((p) => p._id)
  );

  const overview = products.map((p) => {
    const sum = summaries.get(String(p._id));
    const availableQty = sum?.availableQty ?? 0;
    const stockStatus =
      availableQty <= 0
        ? "Out of Stock"
        : availableQty <= p.minStockLevel
        ? "Low Stock"
        : "In Stock";
    return {
      productId: String(p._id),
      name: p.name,
      sku: p.sku,
      minStockLevel: p.minStockLevel,
      availableQty,
      reservedQty: sum?.reservedQty ?? 0,
      damagedQty: sum?.damagedQty ?? 0,
      inspectionQty: sum?.inspectionQty ?? 0,
      stockValue: sum?.stockValue ?? 0,
      batchCount: sum?.batchCount ?? 0,
      stockStatus,
    };
  });

  const batchList = batches.map((b) => {
    const p = prodMap.get(String(b.productId));
    return {
      id: String(b._id),
      batchNumber: b.batchNumber,
      productId: String(b.productId),
      productName: p?.name ?? "Product",
      sku: p?.sku ?? "",
      supplierId: b.supplierId ? String(b.supplierId) : "",
      supplierName: b.supplierId ? suppMap.get(String(b.supplierId)) ?? "—" : "Internal",
      purchaseInvoiceNumber: b.purchaseInvoiceNumber ?? "—",
      sourceType: b.sourceType,
      receivedAt: b.receivedAt,
      quantityReceived: b.quantityReceived,
      remainingQuantity: b.remainingQuantity,
      reservedQuantity: b.reservedQuantity,
      damagedQuantity: b.damagedQuantity,
      inspectionQuantity: b.inspectionQuantity,
      unitPurchaseCost: b.unitPurchaseCost,
      allocatedAdditionalCost: b.allocatedAdditionalCost,
      landedUnitCost: b.landedUnitCost,
      totalBatchCost: b.totalBatchCost,
      sellingPriceReference: b.sellingPriceReference,
      status: b.status,
    };
  });

  return NextResponse.json({
    overview,
    batches: batchList,
    adjustments: adjustments.map((a) => ({
      id: String(a._id),
      adjustmentNumber: a.adjustmentNumber,
      productName:
        (a.productId as unknown as { name?: string } | null)?.name ?? "Product",
      batchNumber: a.batchNumber,
      adjustmentType: a.adjustmentType,
      quantityChange: a.quantityChange,
      quantityBefore: a.quantityBefore,
      quantityAfter: a.quantityAfter,
      reason: a.reason,
      performedByName: a.performedByName,
      createdAt: a.createdAt,
    })),
    damaged: damaged.map((d) => ({
      id: String(d._id),
      recordNumber: d.recordNumber,
      productId: String(
        (d.productId as unknown as { _id?: string } | null)?._id ?? d.productId
      ),
      productName:
        (d.productId as unknown as { name?: string } | null)?.name ?? "Product",
      batchNumber: d.batchNumber ?? "—",
      quantity: d.quantity,
      sourceType: d.sourceType,
      condition: d.condition,
      status: d.status,
      reason: d.reason,
      recordedByName: d.recordedByName,
      releasedTo: d.releasedTo,
      createdAt: d.createdAt,
    })),
    movements: movements.map((m) => ({
      id: String(m._id),
      productName:
        (m.productId as unknown as { name?: string } | null)?.name ?? "Product",
      batchNumber: m.batchNumber ?? "—",
      movementType: m.movementType,
      direction: m.direction,
      quantity: m.quantity,
      quantityBefore: m.quantityBefore,
      quantityAfter: m.quantityAfter,
      referenceNumber: m.referenceNumber ?? "—",
      reason: m.reason ?? "",
      performedByName: m.performedByName ?? "System",
      createdAt: m.createdAt,
    })),
  });
}
