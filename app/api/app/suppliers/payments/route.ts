import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { recordSupplierPayment } from "@/lib/services/finance";
import { Purchase } from "@/models/Purchase";
import { SupplierPayment } from "@/models/SupplierPayment";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const supplierPaymentSchema = z.object({
  supplierId: objectIdString,
  amount: z.coerce.number().positive(),
  paymentMethod: z.enum(["cash", "bank_transfer", "card", "other"]).default("cash"),
  paymentDate: z.string().optional(),
  referenceNumber: z.string().trim().max(80).optional(),
  allocations: z
    .array(
      z.object({
        purchaseId: objectIdString,
        amountAllocated: z.coerce.number().positive(),
      })
    )
    .optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const supplierId = req.nextUrl.searchParams.get("supplierId")?.trim();
  const filter: Record<string, unknown> = { businessId: bId };
  if (supplierId) {
    if (!mongoose.Types.ObjectId.isValid(supplierId)) {
      return NextResponse.json({ error: "Invalid supplier ID." }, { status: 400 });
    }
    filter.supplierId = supplierId;
  }

  const [payments, openBills] = await Promise.all([
    SupplierPayment.find(filter)
      .sort({ paymentDate: -1, createdAt: -1 })
      .populate("supplierId", "name phone")
      .lean(),
    supplierId
      ? Purchase.find({
          businessId: bId,
          supplierId,
          status: "confirmed",
          remainingPayable: { $gt: 0 },
        })
          .sort({ purchaseDate: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    payments: payments.map((p) => {
      const sup = p.supplierId as unknown as { _id?: unknown; name?: string } | null;
      return {
        ...p,
        id: String(p._id),
        supplierId: sup?._id ? String(sup._id) : String(p.supplierId),
        supplierName: sup?.name ?? "Supplier",
      };
    }),
    openBills: openBills.map((b) => ({
      id: String(b._id),
      invoiceNumber: b.invoiceNumber,
      purchaseDate: b.purchaseDate,
      totalAmount: b.totalAmount,
      paidAmount: b.paidAmount,
      remainingPayable: b.remainingPayable,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = supplierPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment details." },
        { status: 400 }
      );
    }

    const payment = await recordSupplierPayment({
      businessId: ctx.business._id,
      supplierId: parsed.data.supplierId,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      paymentDate: parsed.data.paymentDate ? new Date(parsed.data.paymentDate) : undefined,
      referenceNumber: parsed.data.referenceNumber,
      allocations: parsed.data.allocations,
      notes: parsed.data.notes,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json(
      {
        message: `Supplier payment ${payment.receiptNumber} recorded.`,
        payment: { ...payment.toObject(), id: String(payment._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment failed." },
      { status: 400 }
    );
  }
}
