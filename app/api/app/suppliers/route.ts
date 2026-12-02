import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { logBusinessActivity } from "@/lib/services/rbac";
import { roundMoney, withDbTransaction } from "@/lib/services/transactions";
import { escapeRegex } from "@/lib/utils/format";
import { Purchase } from "@/models/Purchase";
import { Supplier } from "@/models/Supplier";
import { SupplierLedgerEntry } from "@/models/SupplierLedgerEntry";
import { SupplierPayment } from "@/models/SupplierPayment";

const supplierSchema = z.object({
  name: z.string().trim().min(2).max(160),
  contactPerson: z.string().trim().max(120).optional(),
  phone: z.string().trim().min(3).max(30),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(300).optional(),
  taxNumber: z.string().trim().max(80).optional(),
  openingBalance: z.coerce.number().default(0),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const supplierId = req.nextUrl.searchParams.get("supplierId")?.trim();
  const q = req.nextUrl.searchParams.get("q")?.trim();

  if (supplierId) {
    if (!mongoose.Types.ObjectId.isValid(supplierId)) {
      return NextResponse.json({ error: "Invalid supplier ID." }, { status: 400 });
    }
    const supplier = await Supplier.findOne({ _id: supplierId, businessId: bId }).lean();
    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found." }, { status: 404 });
    }
    const [purchases, payments, ledger] = await Promise.all([
      Purchase.find({ businessId: bId, supplierId: supplier._id })
        .sort({ purchaseDate: -1 })
        .lean(),
      SupplierPayment.find({ businessId: bId, supplierId: supplier._id })
        .sort({ paymentDate: -1 })
        .lean(),
      SupplierLedgerEntry.find({ businessId: bId, supplierId: supplier._id })
        .sort({ entryDate: 1, createdAt: 1 })
        .lean(),
    ]);

    return NextResponse.json({
      supplier: { ...supplier, id: String(supplier._id) },
      purchases: purchases.map((p) => ({ ...p, id: String(p._id) })),
      payments: payments.map((p) => ({ ...p, id: String(p._id) })),
      ledger: ledger.map((l) => ({ ...l, id: String(l._id) })),
    });
  }

  const filter: Record<string, unknown> = { businessId: bId };
  if (q) {
    const safeQ = escapeRegex(q);
    filter.$or = [
      { name: { $regex: safeQ, $options: "i" } },
      { contactPerson: { $regex: safeQ, $options: "i" } },
      { phone: { $regex: safeQ, $options: "i" } },
    ];
  }

  const suppliers = await Supplier.find(filter).sort({ name: 1 }).lean();
  return NextResponse.json({
    suppliers: suppliers.map((s) => ({
      ...s,
      id: String(s._id),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "purchases.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid supplier details." },
        { status: 400 }
      );
    }

    const opening = roundMoney(parsed.data.openingBalance);

    const supplier = await withDbTransaction(async (session) => {
      const [created] = await Supplier.create(
        [
          {
            businessId: bId,
            name: parsed.data.name,
            contactPerson: parsed.data.contactPerson || undefined,
            phone: parsed.data.phone,
            email: parsed.data.email || undefined,
            address: parsed.data.address || undefined,
            taxNumber: parsed.data.taxNumber || undefined,
            openingBalance: opening,
            currentPayable: opening,
            notes: parsed.data.notes || undefined,
            status: parsed.data.status,
          },
        ],
        session ? { session } : undefined
      );

      if (opening !== 0) {
        await SupplierLedgerEntry.create(
          [
            {
              businessId: bId,
              supplierId: created._id,
              entryType: "opening_balance",
              debit: opening < 0 ? Math.abs(opening) : 0,
              credit: opening > 0 ? opening : 0,
              runningBalance: opening,
              referenceType: "Supplier",
              referenceId: String(created._id),
              referenceNumber: "OPENING",
              description: "Supplier opening balance",
              entryDate: new Date(),
              createdBy: ctx.user._id,
            },
          ],
          session ? { session } : undefined
        );
      }

      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "supplier.created",
        resourceType: "Supplier",
        resourceId: String(created._id),
        details: { name: created.name, openingBalance: opening },
        session,
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Supplier created.",
        supplier: { ...supplier.toObject(), id: String(supplier._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to create supplier." },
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
    const id = String(body.id || "").trim();
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Valid Supplier ID required." }, { status: 400 });
    }

    const supplier = await Supplier.findOne({ _id: id, businessId: bId });
    if (!supplier) return NextResponse.json({ error: "Supplier not found." }, { status: 404 });

    if (body.name !== undefined) supplier.name = String(body.name).trim();
    if (body.contactPerson !== undefined)
      supplier.contactPerson = String(body.contactPerson).trim() || undefined;
    if (body.phone !== undefined) supplier.phone = String(body.phone).trim();
    if (body.email !== undefined)
      supplier.email = String(body.email).trim().toLowerCase() || undefined;
    if (body.address !== undefined)
      supplier.address = String(body.address).trim() || undefined;
    if (body.taxNumber !== undefined)
      supplier.taxNumber = String(body.taxNumber).trim() || undefined;
    if (body.notes !== undefined)
      supplier.notes = String(body.notes).trim() || undefined;
    if (body.status && ["active", "inactive"].includes(body.status)) {
      supplier.status = body.status;
    }

    await supplier.save();

    await logBusinessActivity({
      businessId: bId,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "supplier.updated",
      resourceType: "Supplier",
      resourceId: String(supplier._id),
      details: { name: supplier.name, status: supplier.status },
    });

    return NextResponse.json({
      message: "Supplier updated.",
      supplier: { ...supplier.toObject(), id: String(supplier._id) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to update supplier." },
      { status: 400 }
    );
  }
}
