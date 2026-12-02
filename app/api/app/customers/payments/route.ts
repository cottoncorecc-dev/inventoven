import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { recordCustomerPayment } from "@/lib/services/finance";
import { CustomerPayment } from "@/models/CustomerPayment";
import { SalesInvoice } from "@/models/SalesInvoice";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const customerPaymentSchema = z.object({
  customerId: objectIdString,
  amount: z.coerce.number().positive(),
  paymentMethod: z.enum(["cash", "bank_transfer", "card", "other"]).default("cash"),
  paymentDate: z.string().optional(),
  referenceNumber: z.string().trim().max(80).optional(),
  allocations: z
    .array(
      z.object({
        salesInvoiceId: objectIdString,
        amountAllocated: z.coerce.number().positive(),
      })
    )
    .optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "customers.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const customerId = req.nextUrl.searchParams.get("customerId")?.trim();
  const filter: Record<string, unknown> = { businessId: bId };
  if (customerId) {
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return NextResponse.json({ error: "Invalid customer ID." }, { status: 400 });
    }
    filter.customerId = customerId;
  }

  const [payments, openInvoices] = await Promise.all([
    CustomerPayment.find(filter)
      .sort({ paymentDate: -1, createdAt: -1 })
      .populate("customerId", "shopName phone")
      .lean(),
    customerId
      ? SalesInvoice.find({
          businessId: bId,
          customerId,
          outstandingAmount: { $gt: 0 },
        })
          .sort({ invoiceDate: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    payments: payments.map((p) => {
      const cust = p.customerId as unknown as {
        _id?: unknown;
        shopName?: string;
      } | null;
      return {
        ...p,
        id: String(p._id),
        customerId: cust?._id ? String(cust._id) : String(p.customerId),
        customerName: cust?.shopName ?? "Customer",
      };
    }),
    openInvoices: openInvoices.map((i) => ({
      id: String(i._id),
      invoiceNumber: i.invoiceNumber,
      invoiceDate: i.invoiceDate,
      dueDate: i.dueDate,
      grandTotal: i.grandTotal,
      paidAmount: i.paidAmount,
      outstandingAmount: i.outstandingAmount,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "customers.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = customerPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment payload." },
        { status: 400 }
      );
    }

    const payment = await recordCustomerPayment({
      businessId: ctx.business._id,
      customerId: parsed.data.customerId,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      paymentDate: parsed.data.paymentDate ? new Date(parsed.data.paymentDate) : undefined,
      referenceNumber: parsed.data.referenceNumber,
      allocations: parsed.data.allocations,
      notes: parsed.data.notes,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
      salesmanId: String(ctx.user._id),
    });

    return NextResponse.json(
      {
        message: `Receipt ${payment.receiptNumber} recorded successfully.`,
        payment: { ...payment.toObject(), id: String(payment._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment recording failed." },
      { status: 400 }
    );
  }
}
