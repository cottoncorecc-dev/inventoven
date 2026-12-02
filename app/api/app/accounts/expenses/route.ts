import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import {
  recordBusinessExpense,
  reverseBusinessExpense,
} from "@/lib/services/finance";
import { Expense } from "@/models/Expense";

const expenseSchema = z.object({
  categoryId: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), "Invalid category ID."),
  categoryName: z.string().trim().optional(),
  amount: z.coerce.number().positive(),
  expenseDate: z.string().optional(),
  paymentMethod: z.enum(["cash", "bank_transfer", "card", "other"]).default("cash"),
  description: z.string().trim().min(2).max(400),
  referenceNumber: z.string().trim().max(80).optional(),
  receiptUrl: z.string().trim().max(500).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "accounts.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  const expenses = await Expense.find({ businessId: ctx.business._id })
    .sort({ expenseDate: -1, createdAt: -1 })
    .lean();

  return NextResponse.json({
    expenses: expenses.map((e) => ({ ...e, id: String(e._id) })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "accounts.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense details." },
        { status: 400 }
      );
    }

    const expense = await recordBusinessExpense({
      businessId: ctx.business._id,
      categoryId: parsed.data.categoryId,
      categoryName: parsed.data.categoryName,
      amount: parsed.data.amount,
      expenseDate: parsed.data.expenseDate
        ? new Date(parsed.data.expenseDate)
        : undefined,
      paymentMethod: parsed.data.paymentMethod,
      description: parsed.data.description,
      referenceNumber: parsed.data.referenceNumber,
      receiptUrl: parsed.data.receiptUrl || undefined,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json(
      {
        message: `Expense ${expense.expenseNumber} posted.`,
        expense: { ...expense.toObject(), id: String(expense._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post expense." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "accounts.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const expenseId = String(body.expenseId || "").trim();
    const reason = String(body.reason || "").trim();
    if (!expenseId || !mongoose.Types.ObjectId.isValid(expenseId) || reason.length < 3) {
      return NextResponse.json(
        { error: "Valid expenseId and a reversal reason (min 3 chars) are required." },
        { status: 400 }
      );
    }

    const expense = await reverseBusinessExpense({
      businessId: ctx.business._id,
      expenseId,
      reason,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json({
      message: `Expense ${expense.expenseNumber} reversed with audit entry.`,
      expense: { ...expense.toObject(), id: String(expense._id) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reverse expense." },
      { status: 400 }
    );
  }
}
