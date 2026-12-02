import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { createOrConfirmPurchase } from "@/lib/services/purchasing";
import { logBusinessActivity } from "@/lib/services/rbac";
import { Purchase } from "@/models/Purchase";
import { PurchaseReceipt } from "@/models/PurchaseReceipt";

const objectIdString = z
  .string()
  .trim()
  .refine((v) => mongoose.Types.ObjectId.isValid(v), "Invalid ID format.");

const purchaseSchema = z.object({
  supplierId: objectIdString,
  invoiceNumber: z.string().trim().max(60).optional(),
  purchaseDate: z.string().optional(),
  dueDate: z.string().optional(),
  shippingCost: z.coerce.number().min(0).default(0),
  otherCosts: z.coerce.number().min(0).default(0),
  paidAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z
    .enum(["cash", "bank_transfer", "card", "credit", "other"])
    .default("credit"),
  notes: z.string().trim().max(1000).optional(),
  attachmentUrl: z.string().trim().max(500).optional(),
  status: z.enum(["draft", "confirmed"]).default("confirmed"),
  items: z
    .array(
      z.object({
        productId: objectIdString,
        quantity: z.coerce.number().positive(),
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

  const purchaseId = req.nextUrl.searchParams.get("purchaseId")?.trim();
  const status = req.nextUrl.searchParams.get("status")?.trim();
  const supplierId = req.nextUrl.searchParams.get("supplierId")?.trim();

  if (purchaseId) {
    if (!mongoose.Types.ObjectId.isValid(purchaseId)) {
      return NextResponse.json({ error: "Invalid purchase ID." }, { status: 400 });
    }
    const purchase = await Purchase.findOne({ _id: purchaseId, businessId: bId })
      .populate("supplierId", "name phone address taxNumber")
      .lean();
    if (!purchase) {
      return NextResponse.json({ error: "Purchase not found." }, { status: 404 });
    }
    const receipt = await PurchaseReceipt.findOne({
      businessId: bId,
      purchaseId: purchase._id,
    }).lean();
    return NextResponse.json({
      purchase: { ...purchase, id: String(purchase._id) },
      receipt: receipt ? { ...receipt, id: String(receipt._id) } : null,
    });
  }

  const filter: Record<string, unknown> = { businessId: bId };
  if (status && status !== "all") filter.status = status;
  if (supplierId) {
    if (!mongoose.Types.ObjectId.isValid(supplierId)) {
      return NextResponse.json({ error: "Invalid supplier ID." }, { status: 400 });
    }
    filter.supplierId = supplierId;
  }

  const purchases = await Purchase.find(filter)
    .sort({ purchaseDate: -1, createdAt: -1 })
    .populate("supplierId", "name phone")
    .lean();

  return NextResponse.json({
    purchases: purchases.map((p) => {
      const sup = p.supplierId as unknown as { _id?: unknown; name?: string } | null;
      return {
        ...p,
        id: String(p._id),
        supplierId: sup?._id ? String(sup._id) : String(p.supplierId),
        supplierName: sup?.name ?? "Supplier",
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = purchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid purchase payload." },
        { status: 400 }
      );
    }

    const purchase = await createOrConfirmPurchase({
      businessId: ctx.business._id,
      supplierId: parsed.data.supplierId,
      invoiceNumber: parsed.data.invoiceNumber,
      purchaseDate: parsed.data.purchaseDate
        ? new Date(parsed.data.purchaseDate)
        : undefined,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
      items: parsed.data.items,
      shippingCost: parsed.data.shippingCost,
      otherCosts: parsed.data.otherCosts,
      paidAmount: parsed.data.paidAmount,
      paymentMethod: parsed.data.paymentMethod,
      notes: parsed.data.notes,
      attachmentUrl: parsed.data.attachmentUrl || undefined,
      status: parsed.data.status,
      userId: ctx.user._id,
      userName: ctx.user.fullName,
      userEmail: ctx.user.email,
    });

    return NextResponse.json(
      {
        message:
          parsed.data.status === "confirmed"
            ? `Purchase ${purchase.invoiceNumber} confirmed and stock batches generated.`
            : `Purchase draft ${purchase.invoiceNumber} saved.`,
        purchase: { ...purchase.toObject(), id: String(purchase._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save purchase." },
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
    const purchaseId = String(body.purchaseId || "").trim();
    const action = String(body.action || "").trim();
    if (!purchaseId || !action || !mongoose.Types.ObjectId.isValid(purchaseId)) {
      return NextResponse.json(
        { error: "Valid purchaseId and action are required." },
        { status: 400 }
      );
    }

    const draft = await Purchase.findOne({ _id: purchaseId, businessId: bId });
    if (!draft) {
      return NextResponse.json({ error: "Purchase record not found." }, { status: 404 });
    }
    if (draft.status !== "draft") {
      return NextResponse.json(
        {
          error: `Only draft purchases can be modified or cancelled. Confirmed purchase ${draft.invoiceNumber} is immutable.`,
        },
        { status: 409 }
      );
    }

    if (action === "cancel") {
      draft.status = "cancelled";
      await draft.save();
      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "purchase.draft_cancelled",
        resourceType: "Purchase",
        resourceId: String(draft._id),
        details: { invoiceNumber: draft.invoiceNumber },
      });
      return NextResponse.json({ message: "Purchase draft cancelled." });
    }

    if (action === "confirm") {
      const paidAmount = Number(body.paidAmount ?? 0);
      if (!Number.isFinite(paidAmount) || paidAmount < 0) {
        return NextResponse.json(
          { error: "Paid amount must be a valid non-negative number." },
          { status: 400 }
        );
      }
      // Confirming a draft re-uses createOrConfirmPurchase logic cleanly via deleting draft placeholder or confirming items
      const confirmed = await createOrConfirmPurchase({
        businessId: bId,
        supplierId: String(draft.supplierId),
        invoiceNumber: `${draft.invoiceNumber}-C`,
        purchaseDate: draft.purchaseDate,
        dueDate: draft.dueDate,
        items: draft.items.map((i) => ({
          productId: String(i.productId),
          quantity: i.quantity,
          unitCost: i.unitCost,
          discount: i.discount,
          tax: i.tax,
        })),
        shippingCost: draft.shippingCost,
        otherCosts: draft.otherCosts,
        paidAmount,
        paymentMethod: body.paymentMethod ?? draft.paymentMethod,
        notes: draft.notes,
        status: "confirmed",
        userId: ctx.user._id,
        userName: ctx.user.fullName,
        userEmail: ctx.user.email,
      });

      draft.status = "cancelled";
      draft.notes = `${draft.notes ? draft.notes + " | " : ""}Superseded by confirmed ${confirmed.invoiceNumber}`;
      await draft.save();

      return NextResponse.json({
        message: `Purchase confirmed as ${confirmed.invoiceNumber} and batches created.`,
        purchase: { ...confirmed.toObject(), id: String(confirmed._id) },
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update purchase." },
      { status: 400 }
    );
  }
}
