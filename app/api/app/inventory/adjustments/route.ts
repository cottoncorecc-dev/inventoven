import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { performStockAdjustment } from "@/lib/services/inventory";

const adjSchema = z.object({
  productId: z
    .string()
    .trim()
    .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid product ID."),
  batchId: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), "Invalid batch ID."),
  adjustmentType: z.enum(["increase", "decrease", "recount"]),
  quantityValue: z.coerce.number().min(0),
  reason: z.string().trim().min(3, "Adjustment reason is required.").max(500),
});

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "inventory.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = adjSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid adjustment request." },
        { status: 400 }
      );
    }

    const adj = await performStockAdjustment({
      businessId: ctx.business._id,
      productId: parsed.data.productId,
      batchId: parsed.data.batchId || undefined,
      adjustmentType: parsed.data.adjustmentType,
      quantityValue: parsed.data.quantityValue,
      reason: parsed.data.reason,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json(
      { message: `Stock adjustment ${adj.adjustmentNumber} recorded.`, adjustment: adj },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Adjustment failed." },
      { status: 400 }
    );
  }
}
