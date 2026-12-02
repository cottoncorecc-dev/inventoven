import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import {
  recordSalesmanHandover,
  reviewSalesmanHandover,
} from "@/lib/services/finance";
import { hasApiPermission } from "@/lib/services/rbac";
import { SalesmanHandover } from "@/models/SalesmanHandover";

const createHandoverSchema = z.object({
  amount: z.coerce.number().positive(),
  paymentMethod: z.enum(["cash", "bank_transfer"]).default("cash"),
  referenceNumber: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "sales.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const filter: Record<string, unknown> = { businessId: bId };
  if (ctx.membership.role === "salesman") {
    filter.salesmanId = ctx.user._id;
  }

  const handovers = await SalesmanHandover.find(filter)
    .sort({ handoverDate: -1, createdAt: -1 })
    .lean();

  return NextResponse.json({
    handovers: handovers.map((h) => ({ ...h, id: String(h._id) })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "pos.use");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = createHandoverSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid handover input." },
        { status: 400 }
      );
    }

    const handover = await recordSalesmanHandover({
      businessId: ctx.business._id,
      salesmanId: String(ctx.user._id),
      salesmanName: ctx.user.fullName,
      amount: parsed.data.amount,
      paymentMethod: parsed.data.paymentMethod,
      referenceNumber: parsed.data.referenceNumber,
      notes: parsed.data.notes,
      userId: ctx.user._id,
      userEmail: ctx.user.email,
    });

    return NextResponse.json(
      {
        message: `Handover ${handover.handoverNumber} submitted for approval.`,
        handover: { ...handover.toObject(), id: String(handover._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to submit handover." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "accounts.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  if (!hasApiPermission(ctx, "accounts.write")) {
    return NextResponse.json(
      { error: "Only owners/managers with accounts write access can approve handovers." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const handoverId = String(body.handoverId || "").trim();
    const decision = body.decision === "rejected" ? "rejected" : "approved";
    if (!handoverId || !mongoose.Types.ObjectId.isValid(handoverId)) {
      return NextResponse.json({ error: "Valid handoverId is required." }, { status: 400 });
    }

    const handover = await reviewSalesmanHandover({
      businessId: ctx.business._id,
      handoverId,
      decision,
      reviewNotes: body.reviewNotes ? String(body.reviewNotes) : undefined,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json({
      message: `Handover ${handover.handoverNumber} ${decision}.`,
      handover: { ...handover.toObject(), id: String(handover._id) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to review handover." },
      { status: 400 }
    );
  }
}
