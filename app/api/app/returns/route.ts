import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { hasApiPermission } from "@/lib/services/rbac";
import { reviewSalesReturn, submitSalesReturn } from "@/lib/services/returns";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesReturn } from "@/models/SalesReturn";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const createReturnSchema = z.object({
  customerId: objectIdString,
  salesInvoiceId: objectIdString,
  settlementType: z
    .enum(["credit_note", "refund", "outstanding_adjustment"])
    .default("credit_note"),
  notes: z.string().trim().max(1000).optional(),
  items: z
    .array(
      z.object({
        productId: objectIdString,
        quantityReturned: z.coerce.number().positive(),
        reason: z
          .enum([
            "damaged",
            "expired",
            "wrong_product",
            "excess_quantity",
            "defective",
            "other",
          ])
          .default("excess_quantity"),
        condition: z
          .enum(["resalable", "damaged", "expired", "inspection_required"])
          .default("resalable"),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "sales.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const status = req.nextUrl.searchParams.get("status")?.trim();
  const customerId = req.nextUrl.searchParams.get("customerId")?.trim();

  const filter: Record<string, unknown> = { businessId: bId };
  if (status && status !== "all") {
    if (status === "pending") {
      filter.status = { $in: ["requested", "pending_review"] };
    } else {
      filter.status = status;
    }
  }
  if (customerId) {
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return NextResponse.json({ error: "Invalid customer ID." }, { status: 400 });
    }
    filter.customerId = customerId;
  }

  const [returns, invoices] = await Promise.all([
    SalesReturn.find(filter)
      .sort({ returnDate: -1, createdAt: -1 })
      .populate("customerId", "shopName phone")
      .lean(),
    customerId
      ? SalesInvoice.find({ businessId: bId, customerId })
          .sort({ invoiceDate: -1 })
          .lean()
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    returns: returns.map((r) => {
      const cust = r.customerId as unknown as {
        _id?: unknown;
        shopName?: string;
      } | null;
      return {
        ...r,
        id: String(r._id),
        customerId: cust?._id ? String(cust._id) : String(r.customerId),
        customerName: cust?.shopName ?? "Customer",
      };
    }),
    customerInvoices: invoices.map((i) => ({
      id: String(i._id),
      invoiceNumber: i.invoiceNumber,
      invoiceDate: i.invoiceDate,
      grandTotal: i.grandTotal,
      outstandingAmount: i.outstandingAmount,
      items: i.items,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "returns.create");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = createReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid return payload." },
        { status: 400 }
      );
    }

    const ret = await submitSalesReturn({
      businessId: ctx.business._id,
      customerId: parsed.data.customerId,
      salesInvoiceId: parsed.data.salesInvoiceId,
      items: parsed.data.items,
      settlementType: parsed.data.settlementType,
      notes: parsed.data.notes,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json(
      {
        message: `Sales return ${ret.returnNumber} submitted for review.`,
        returnRecord: { ...ret.toObject(), id: String(ret._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit return." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "returns.approve");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  if (!hasApiPermission(ctx, "returns.approve")) {
    return NextResponse.json(
      { error: "Permission denied (returns.approve)." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const returnId = String(body.returnId || "").trim();
    const action = String(body.action || "").trim();
    if (!returnId || !action || !mongoose.Types.ObjectId.isValid(returnId)) {
      return NextResponse.json(
        { error: "Valid returnId and action are required." },
        { status: 400 }
      );
    }

    if (action === "complete") {
      const ret = await SalesReturn.findOne({
        _id: returnId,
        businessId: ctx.business._id,
      });
      if (!ret) return NextResponse.json({ error: "Return not found." }, { status: 404 });
      if (ret.status !== "approved") {
        return NextResponse.json(
          { error: "Only approved returns can be marked completed." },
          { status: 409 }
        );
      }
      ret.status = "completed";
      await ret.save();
      return NextResponse.json({ message: `Return ${ret.returnNumber} completed.` });
    }

    const decision = action === "reject" ? "rejected" : "approved";
    const ret = await reviewSalesReturn({
      businessId: ctx.business._id,
      returnId,
      decision,
      decisionNote: body.decisionNote ? String(body.decisionNote) : undefined,
      reviewerId: ctx.user._id,
      reviewerName: ctx.user.fullName,
      reviewerEmail: ctx.user.email,
    });

    return NextResponse.json({
      message: `Sales return ${ret.returnNumber} ${decision}.`,
      returnRecord: { ...ret.toObject(), id: String(ret._id) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Return review failed." },
      { status: 400 }
    );
  }
}
