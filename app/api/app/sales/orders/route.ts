import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { hasApiPermission, logBusinessActivity } from "@/lib/services/rbac";
import {
  createSalesOrder,
  fulfillAndInvoiceSalesOrder,
  generateOrderVerificationLink,
} from "@/lib/services/sales";
import { BatchAllocation } from "@/models/BatchAllocation";
import { InventoryBatch } from "@/models/InventoryBatch";
import { OrderVerification } from "@/models/OrderVerification";
import { SalesOrder } from "@/models/SalesOrder";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const createOrderSchema = z.object({
  customerId: objectIdString,
  salesmanId: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), "Invalid salesman ID."),
  salesmanName: z.string().trim().optional(),
  source: z.enum(["order", "pos"]).default("order"),
  orderDate: z.string().optional(),
  paymentTerms: z.enum(["cash", "credit"]).default("credit"),
  initialPaidAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z
    .enum(["cash", "bank_transfer", "card", "other"])
    .default("cash"),
  notes: z.string().trim().max(1000).optional(),
  action: z
    .enum(["draft", "submit_verification", "confirm_now"])
    .default("draft"),
  items: z
    .array(
      z.object({
        productId: objectIdString,
        quantity: z.coerce.number().positive(),
        unitPrice: z.coerce.number().min(0).optional(),
        discountPercent: z.coerce.number().min(0).max(100).default(0),
        taxAmount: z.coerce.number().min(0).default(0),
        fifoOverride: z.boolean().optional(),
        overrideBatchId: z
          .string()
          .trim()
          .optional()
          .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), "Invalid batch ID."),
        overrideReason: z.string().trim().max(300).optional(),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "sales.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const orderId = req.nextUrl.searchParams.get("orderId")?.trim();
  const status = req.nextUrl.searchParams.get("status")?.trim();
  const source = req.nextUrl.searchParams.get("source")?.trim();
  const salesmanId = req.nextUrl.searchParams.get("salesmanId")?.trim();
  const includeBatches = req.nextUrl.searchParams.get("includeBatches") === "true";

  if (orderId) {
    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json({ error: "Invalid order ID." }, { status: 400 });
    }
    const order = await SalesOrder.findOne({ _id: orderId, businessId: bId })
      .populate("customerId", "shopName ownerName phone whatsappNumber area currentBalance creditLimit")
      .lean();
    if (!order) {
      return NextResponse.json({ error: "Sales order not found." }, { status: 404 });
    }
    if (
      ctx.membership.role === "salesman" &&
      String(order.salesmanId || "") !== String(ctx.user._id)
    ) {
      return NextResponse.json({ error: "Access restricted to your own orders." }, { status: 403 });
    }

    const [verification, allocations] = await Promise.all([
      OrderVerification.findOne({ businessId: bId, salesOrderId: order._id })
        .sort({ createdAt: -1 })
        .lean(),
      order.invoiceId
        ? BatchAllocation.find({ businessId: bId, salesInvoiceId: order.invoiceId }).lean()
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      order: { ...order, id: String(order._id) },
      verification: verification ? { ...verification, id: String(verification._id) } : null,
      allocations: allocations.map((a) => ({ ...a, id: String(a._id) })),
    });
  }

  const filter: Record<string, unknown> = { businessId: bId };
  if (ctx.membership.role === "salesman") {
    filter.salesmanId = ctx.user._id;
  } else if (salesmanId) {
    if (!mongoose.Types.ObjectId.isValid(salesmanId)) {
      return NextResponse.json({ error: "Invalid salesman ID." }, { status: 400 });
    }
    filter.salesmanId = salesmanId;
  }
  if (status && status !== "all") filter.status = status;
  if (source && source !== "all") filter.source = source;

  const [orders, verifications, activeBatches] = await Promise.all([
    SalesOrder.find(filter)
      .sort({ orderDate: -1, createdAt: -1 })
      .populate("customerId", "shopName phone whatsappNumber area")
      .lean(),
    OrderVerification.find({ businessId: bId })
      .sort({ createdAt: -1 })
      .lean(),
    includeBatches
      ? InventoryBatch.find({
          businessId: bId,
          status: "active",
          remainingQuantity: { $gt: 0 },
        })
          .sort({ receivedAt: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  const latestVerByOrder = new Map<
    string,
    { status: string; publicLinkPath: string; expiresAt: Date }
  >();
  for (const v of verifications) {
    const oid = String(v.salesOrderId);
    if (!latestVerByOrder.has(oid)) {
      latestVerByOrder.set(oid, {
        status: v.status,
        publicLinkPath: v.publicLinkPath,
        expiresAt: v.expiresAt,
      });
    }
  }

  return NextResponse.json({
    orders: orders.map((o) => {
      const cust = o.customerId as unknown as {
        _id?: unknown;
        shopName?: string;
        phone?: string;
        whatsappNumber?: string;
        area?: string;
      } | null;
      const ver = latestVerByOrder.get(String(o._id));
      return {
        ...o,
        id: String(o._id),
        customerId: cust?._id ? String(cust._id) : String(o.customerId),
        customerName: cust?.shopName ?? "Customer",
        customerPhone: cust?.whatsappNumber || cust?.phone || "",
        verificationLink: ver?.publicLinkPath ?? null,
        verificationStatus: ver?.status ?? null,
      };
    }),
    availableBatches: activeBatches.map((b) => ({
      id: String(b._id),
      productId: String(b.productId),
      batchNumber: b.batchNumber,
      remainingQuantity: b.remainingQuantity,
      landedUnitCost: b.landedUnitCost,
      receivedAt: b.receivedAt,
    })),
    maxDiscountPercent:
      ctx.membership.role === "owner" ? 100 : ctx.membership.maxDiscountPercent ?? 10,
    businessPolicies: {
      allowNegativeStock: ctx.business.allowNegativeStock,
      allowFifoOverride: ctx.business.allowFifoOverride,
      requireOrderVerification: ctx.business.requireOrderVerification,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req);
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order payload." },
        { status: 400 }
      );
    }

    const permNeeded = parsed.data.source === "pos" ? "pos.use" : "sales.create";
    if (!hasApiPermission(ctx, permNeeded)) {
      return NextResponse.json(
        { error: `Permission denied (${permNeeded}).` },
        { status: 403 }
      );
    }

    if (
      parsed.data.source !== "pos" &&
      parsed.data.action === "confirm_now" &&
      !hasApiPermission(ctx, "sales.confirm")
    ) {
      return NextResponse.json(
        {
          error:
            "You do not have permission to directly confirm wholesale orders. Submit for verification or save as draft.",
        },
        { status: 403 }
      );
    }

    const hasOverride = parsed.data.items.some((i) => i.fifoOverride);
    if (hasOverride && !hasApiPermission(ctx, "batches.override")) {
      return NextResponse.json(
        { error: "Permission denied (batches.override)." },
        { status: 403 }
      );
    }

    const result = await createSalesOrder({
      businessId: ctx.business._id,
      customerId: parsed.data.customerId,
      salesmanId: parsed.data.salesmanId || String(ctx.user._id),
      salesmanName: parsed.data.salesmanName || ctx.user.fullName,
      source: parsed.data.source,
      orderDate: parsed.data.orderDate ? new Date(parsed.data.orderDate) : undefined,
      paymentTerms: parsed.data.paymentTerms,
      items: parsed.data.items,
      initialPaidAmount: parsed.data.initialPaidAmount,
      paymentMethod: parsed.data.paymentMethod,
      notes: parsed.data.notes,
      action: parsed.data.action,
      actorUserId: ctx.user._id,
      actorName: ctx.user.fullName,
      actorEmail: ctx.user.email,
      actorRole: ctx.membership.role,
    });

    return NextResponse.json(
      {
        message: result.invoice
          ? `Order ${result.order.orderNumber} confirmed & invoiced (${result.invoice.invoiceNumber}).`
          : result.verificationUrl
          ? `Order ${result.order.orderNumber} submitted with verification link.`
          : `Order ${result.order.orderNumber} saved as draft.`,
        order: { ...result.order.toObject(), id: String(result.order._id) },
        verificationUrl: result.verificationUrl,
        invoice: result.invoice
          ? { ...result.invoice.toObject(), id: String(result.invoice._id) }
          : null,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "sales.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();
    const orderId = String(body.orderId || "").trim();
    const action = String(body.action || "").trim();
    if (!orderId || !action || !mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json(
        { error: "Valid orderId and action are required." },
        { status: 400 }
      );
    }

    const order = await SalesOrder.findOne({ _id: orderId, businessId: bId });
    if (!order) {
      return NextResponse.json({ error: "Sales order not found." }, { status: 404 });
    }

    if (action === "generate_verification") {
      if (!hasApiPermission(ctx, "sales.create")) {
        return NextResponse.json({ error: "Permission denied." }, { status: 403 });
      }
      if (
        ctx.membership.role === "salesman" &&
        String(order.salesmanId || "") !== String(ctx.user._id)
      ) {
        return NextResponse.json(
          { error: "Access restricted to your own orders." },
          { status: 403 }
        );
      }
      const res = await generateOrderVerificationLink({
        businessId: bId,
        salesOrderId: String(order._id),
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
      });
      return NextResponse.json({
        message: "Verification link generated.",
        publicLinkPath: res.publicLinkPath,
      });
    }

    if (action === "confirm") {
      if (!hasApiPermission(ctx, "sales.confirm")) {
        return NextResponse.json(
          { error: "Permission denied (sales.confirm)." },
          { status: 403 }
        );
      }
      if (order.status !== "draft" && order.status !== "pending_approval") {
        return NextResponse.json(
          { error: `Order ${order.orderNumber} cannot be confirmed from ${order.status}.` },
          { status: 409 }
        );
      }
      if (
        ctx.business.requireOrderVerification &&
        order.verificationRequired &&
        order.status === "pending_approval" &&
        ctx.membership.role !== "owner"
      ) {
        return NextResponse.json(
          {
            error:
              "Order requires shop owner verification approval before confirmation.",
          },
          { status: 409 }
        );
      }
      order.status = "confirmed";
      order.statusHistory.push({
        status: "confirmed",
        changedBy: ctx.user._id,
        changedByName: ctx.user.fullName,
        note: body.note ? String(body.note).trim() : "Confirmed internally",
        changedAt: new Date(),
      });
      await order.save();
      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "sales_order.confirmed",
        resourceType: "SalesOrder",
        resourceId: String(order._id),
        details: { orderNumber: order.orderNumber },
      });
      return NextResponse.json({ message: `Order ${order.orderNumber} confirmed.` });
    }

    if (action === "fulfill" || action === "dispatch") {
      if (!hasApiPermission(ctx, "sales.dispatch") && !hasApiPermission(ctx, "sales.confirm")) {
        return NextResponse.json(
          { error: "Permission denied (sales.dispatch)." },
          { status: 403 }
        );
      }
      if (
        ctx.business.requireOrderVerification &&
        order.verificationRequired &&
        order.status === "pending_approval"
      ) {
        return NextResponse.json(
          {
            error:
              "Order requires shop owner verification before dispatch & invoicing.",
          },
          { status: 409 }
        );
      }
      const initialPaidAmount = Number(body.initialPaidAmount ?? 0);
      if (!Number.isFinite(initialPaidAmount) || initialPaidAmount < 0) {
        return NextResponse.json(
          { error: "Initial paid amount must be a non-negative number." },
          { status: 400 }
        );
      }
      const allowedMethods = ["cash", "bank_transfer", "card", "other"] as const;
      const rawMethod = String(body.paymentMethod ?? "cash");
      const paymentMethod = allowedMethods.includes(
        rawMethod as (typeof allowedMethods)[number]
      )
        ? (rawMethod as (typeof allowedMethods)[number])
        : "cash";

      const invoice = await fulfillAndInvoiceSalesOrder({
        businessId: bId,
        salesOrderId: String(order._id),
        initialPaidAmount,
        paymentMethod,
        actorUserId: ctx.user._id,
        actorName: ctx.user.fullName,
        actorEmail: ctx.user.email,
        markCompleted: Boolean(body.markCompleted),
      });
      return NextResponse.json({
        message: `Order fulfilled & invoiced (${invoice?.invoiceNumber ?? ""}).`,
        invoice,
      });
    }

    if (action === "complete") {
      if (!hasApiPermission(ctx, "sales.dispatch")) {
        return NextResponse.json({ error: "Permission denied." }, { status: 403 });
      }
      if (order.status !== "dispatched") {
        return NextResponse.json(
          { error: "Only dispatched orders can be marked completed." },
          { status: 409 }
        );
      }
      order.status = "completed";
      order.statusHistory.push({
        status: "completed",
        changedBy: ctx.user._id,
        changedByName: ctx.user.fullName,
        note: "Delivery completed",
        changedAt: new Date(),
      });
      await order.save();
      return NextResponse.json({ message: `Order ${order.orderNumber} marked completed.` });
    }

    if (action === "cancel") {
      if (!hasApiPermission(ctx, "sales.confirm") && String(order.createdBy) !== String(ctx.user._id)) {
        return NextResponse.json({ error: "Permission denied." }, { status: 403 });
      }
      if (order.stockDeducted || ["dispatched", "completed", "cancelled"].includes(order.status)) {
        return NextResponse.json(
          { error: `Cannot cancel order ${order.orderNumber} after fulfillment.` },
          { status: 409 }
        );
      }
      order.status = "cancelled";
      order.statusHistory.push({
        status: "cancelled",
        changedBy: ctx.user._id,
        changedByName: ctx.user.fullName,
        note: body.note ? String(body.note).trim() : "Order cancelled",
        changedAt: new Date(),
      });
      await order.save();
      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "sales_order.cancelled",
        resourceType: "SalesOrder",
        resourceId: String(order._id),
        details: { orderNumber: order.orderNumber },
      });
      return NextResponse.json({ message: `Order ${order.orderNumber} cancelled.` });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order." },
      { status: 400 }
    );
  }
}
