import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { receivePurchaseOrderDelivery } from "@/lib/services/purchasing";
import { logBusinessActivity } from "@/lib/services/rbac";
import { getNextSequenceNumber, roundMoney, roundQty } from "@/lib/services/transactions";
import { Product } from "@/models/Product";
import { PurchaseOrder } from "@/models/PurchaseOrder";
import { Supplier } from "@/models/Supplier";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const createPoSchema = z.object({
  supplierId: objectIdString,
  orderDate: z.string().optional(),
  expectedDate: z.string().optional(),
  shippingCost: z.coerce.number().min(0).default(0),
  otherCosts: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(["draft", "confirmed"]).default("confirmed"),
  items: z
    .array(
      z.object({
        productId: objectIdString,
        orderedQty: z.coerce.number().positive(),
        unitCost: z.coerce.number().min(0),
        discount: z.coerce.number().min(0).default(0),
        tax: z.coerce.number().min(0).default(0),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const orders = await PurchaseOrder.find({ businessId: bId })
    .sort({ orderDate: -1, createdAt: -1 })
    .populate("supplierId", "name phone")
    .lean();

  return NextResponse.json({
    purchaseOrders: orders.map((po) => {
      const sup = po.supplierId as unknown as { _id?: unknown; name?: string } | null;
      return {
        ...po,
        id: String(po._id),
        supplierId: sup?._id ? String(sup._id) : String(po.supplierId),
        supplierName: sup?.name ?? "Supplier",
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();
    const parsed = createPoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid PO payload." },
        { status: 400 }
      );
    }

    const supplier = await Supplier.findOne({
      _id: parsed.data.supplierId,
      businessId: bId,
    }).lean();
    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found." }, { status: 404 });
    }

    const products = await Product.find({
      _id: { $in: parsed.data.items.map((i) => i.productId) },
      businessId: bId,
    }).lean();
    const prodMap = new Map(products.map((p) => [String(p._id), p]));

    let subtotal = 0;
    const poItems = parsed.data.items.map((line) => {
      const prod = prodMap.get(String(line.productId));
      if (!prod) throw new Error("Selected product not found.");
      const qty = roundQty(line.orderedQty);
      const unitCost = roundMoney(line.unitCost);
      const discount = roundMoney(line.discount);
      const tax = roundMoney(line.tax);
      const lineTotal = roundMoney(Math.max(0, qty * unitCost - discount + tax));
      subtotal = roundMoney(subtotal + lineTotal);
      return {
        productId: prod._id,
        productName: prod.name,
        sku: prod.sku,
        orderedQty: qty,
        receivedQty: 0,
        unitCost,
        discount,
        tax,
        lineTotal,
      };
    });

    const poNumber = await getNextSequenceNumber(bId, "purchase_order", "PO");
    const totalAmount = roundMoney(
      subtotal + parsed.data.shippingCost + parsed.data.otherCosts
    );

    const po = await PurchaseOrder.create({
      businessId: bId,
      poNumber,
      supplierId: supplier._id,
      orderDate: parsed.data.orderDate ? new Date(parsed.data.orderDate) : new Date(),
      expectedDate: parsed.data.expectedDate
        ? new Date(parsed.data.expectedDate)
        : undefined,
      status: parsed.data.status,
      items: poItems,
      shippingCost: parsed.data.shippingCost,
      otherCosts: parsed.data.otherCosts,
      subtotal,
      totalAmount,
      notes: parsed.data.notes,
      createdBy: ctx.user._id,
    });

    await logBusinessActivity({
      businessId: bId,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "purchase_order.created",
      resourceType: "PurchaseOrder",
      resourceId: String(po._id),
      details: { poNumber, supplier: supplier.name, totalAmount },
    });

    return NextResponse.json(
      {
        message: `Purchase Order ${poNumber} created.`,
        purchaseOrder: { ...po.toObject(), id: String(po._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create PO." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();
    const purchaseOrderId = String(body.purchaseOrderId || "").trim();
    const action = String(body.action || "").trim();
    if (!purchaseOrderId || !action || !mongoose.Types.ObjectId.isValid(purchaseOrderId)) {
      return NextResponse.json(
        { error: "Valid purchaseOrderId and action are required." },
        { status: 400 }
      );
    }

    if (action === "receive") {
      const deliveries = Array.isArray(body.deliveries) ? body.deliveries : [];
      const shippingCost = Number(body.shippingCost ?? 0);
      const otherCosts = Number(body.otherCosts ?? 0);
      const paidAmount = Number(body.paidAmount ?? 0);
      if (
        !Number.isFinite(shippingCost) ||
        shippingCost < 0 ||
        !Number.isFinite(otherCosts) ||
        otherCosts < 0 ||
        !Number.isFinite(paidAmount) ||
        paidAmount < 0
      ) {
        return NextResponse.json(
          { error: "Shipping, other costs, and paid amount must be valid non-negative numbers." },
          { status: 400 }
        );
      }
      const purchase = await receivePurchaseOrderDelivery({
        businessId: bId,
        purchaseOrderId,
        deliveries,
        shippingCost,
        otherCosts,
        paidAmount,
        paymentMethod: body.paymentMethod ?? "credit",
        notes: body.notes,
        userId: ctx.user._id,
        userName: ctx.user.fullName,
        userEmail: ctx.user.email,
      });
      return NextResponse.json({
        message: `Goods received (${purchase.invoiceNumber}) and batches generated.`,
        purchase: { ...purchase.toObject(), id: String(purchase._id) },
      });
    }

    const po = await PurchaseOrder.findOne({ _id: purchaseOrderId, businessId: bId });
    if (!po) {
      return NextResponse.json({ error: "Purchase order not found." }, { status: 404 });
    }

    if (action === "confirm") {
      if (po.status !== "draft") {
        return NextResponse.json(
          { error: "Only draft POs can be confirmed." },
          { status: 409 }
        );
      }
      po.status = "confirmed";
      await po.save();
      return NextResponse.json({ message: `PO ${po.poNumber} confirmed.` });
    }

    if (action === "cancel") {
      if (po.status === "partial" || po.status === "completed") {
        return NextResponse.json(
          { error: "Cannot cancel a PO that already has received deliveries." },
          { status: 409 }
        );
      }
      po.status = "cancelled";
      await po.save();
      return NextResponse.json({ message: `PO ${po.poNumber} cancelled.` });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update PO." },
      { status: 400 }
    );
  }
}
