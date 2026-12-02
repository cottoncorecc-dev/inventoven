import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { logBusinessActivity } from "@/lib/services/rbac";
import { roundMoney, withDbTransaction } from "@/lib/services/transactions";
import { escapeRegex } from "@/lib/utils/format";
import { Customer } from "@/models/Customer";
import { CustomerLedgerEntry } from "@/models/CustomerLedgerEntry";
import { CustomerPayment } from "@/models/CustomerPayment";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesOrder } from "@/models/SalesOrder";
import { SalesReturn } from "@/models/SalesReturn";

const customerSchema = z.object({
  shopName: z.string().trim().min(2).max(160),
  ownerName: z.string().trim().max(120).optional(),
  phone: z.string().trim().min(3).max(30),
  whatsappNumber: z.string().trim().max(30).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(300).optional(),
  area: z.string().trim().max(100).optional(),
  openingBalance: z.coerce.number().default(0),
  creditLimit: z.coerce.number().min(0).default(0),
  paymentTermsDays: z.coerce.number().min(0).default(15),
  assignedSalesmanId: z.string().trim().optional(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "customers.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const customerId = req.nextUrl.searchParams.get("customerId")?.trim();
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const onlyAssigned = req.nextUrl.searchParams.get("mine") === "true";

  if (customerId) {
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return NextResponse.json({ error: "Invalid customer ID." }, { status: 400 });
    }
    const customer = await Customer.findOne({ _id: customerId, businessId: bId })
      .populate("assignedSalesmanId", "fullName email")
      .lean();
    if (!customer) {
      return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    }

    const [orders, invoices, returns, payments, ledger] = await Promise.all([
      SalesOrder.find({ businessId: bId, customerId: customer._id })
        .sort({ orderDate: -1 })
        .lean(),
      SalesInvoice.find({ businessId: bId, customerId: customer._id })
        .sort({ invoiceDate: -1 })
        .lean(),
      SalesReturn.find({ businessId: bId, customerId: customer._id })
        .sort({ returnDate: -1 })
        .lean(),
      CustomerPayment.find({ businessId: bId, customerId: customer._id })
        .sort({ paymentDate: -1 })
        .lean(),
      CustomerLedgerEntry.find({ businessId: bId, customerId: customer._id })
        .sort({ entryDate: 1, createdAt: 1 })
        .lean(),
    ]);

    return NextResponse.json({
      customer: {
        ...customer,
        id: String(customer._id),
        assignedSalesmanName:
          (customer.assignedSalesmanId as unknown as { fullName?: string } | null)
            ?.fullName ?? "Unassigned",
      },
      orders: orders.map((o) => ({ ...o, id: String(o._id) })),
      invoices: invoices.map((i) => ({ ...i, id: String(i._id) })),
      returns: returns.map((r) => ({ ...r, id: String(r._id) })),
      payments: payments.map((p) => ({ ...p, id: String(p._id) })),
      ledger: ledger.map((l) => ({ ...l, id: String(l._id) })),
    });
  }

  const filter: Record<string, unknown> = { businessId: bId };
  if (onlyAssigned && ctx.membership.role === "salesman") {
    filter.assignedSalesmanId = ctx.user._id;
  }
  if (q) {
    const safeQ = escapeRegex(q);
    filter.$or = [
      { shopName: { $regex: safeQ, $options: "i" } },
      { ownerName: { $regex: safeQ, $options: "i" } },
      { phone: { $regex: safeQ, $options: "i" } },
      { area: { $regex: safeQ, $options: "i" } },
    ];
  }

  const [customers, openInvoices] = await Promise.all([
    Customer.find(filter)
      .sort({ shopName: 1 })
      .populate("assignedSalesmanId", "fullName")
      .lean(),
    SalesInvoice.find({
      businessId: bId,
      outstandingAmount: { $gt: 0 },
    })
      .select("customerId dueDate invoiceDate outstandingAmount")
      .lean(),
  ]);

  const now = Date.now();
  const agingMap = new Map<
    string,
    { current: number; d1_30: number; d31_60: number; d61_90: number; d90_plus: number }
  >();

  for (const inv of openInvoices) {
    const cid = String(inv.customerId);
    const bucket = agingMap.get(cid) ?? {
      current: 0,
      d1_30: 0,
      d31_60: 0,
      d61_90: 0,
      d90_plus: 0,
    };
    const refDate = inv.dueDate ? new Date(inv.dueDate).getTime() : new Date(inv.invoiceDate).getTime();
    const overdueDays = Math.floor((now - refDate) / 86400000);
    const amt = inv.outstandingAmount;

    if (overdueDays <= 0) bucket.current = roundMoney(bucket.current + amt);
    else if (overdueDays <= 30) bucket.d1_30 = roundMoney(bucket.d1_30 + amt);
    else if (overdueDays <= 60) bucket.d31_60 = roundMoney(bucket.d31_60 + amt);
    else if (overdueDays <= 90) bucket.d61_90 = roundMoney(bucket.d61_90 + amt);
    else bucket.d90_plus = roundMoney(bucket.d90_plus + amt);

    agingMap.set(cid, bucket);
  }

  return NextResponse.json({
    customers: customers.map((c) => {
      const salesmanObj = c.assignedSalesmanId as unknown as {
        _id?: unknown;
        fullName?: string;
      } | null;
      const aging = agingMap.get(String(c._id)) ?? {
        current: 0,
        d1_30: 0,
        d31_60: 0,
        d61_90: 0,
        d90_plus: 0,
      };
      return {
        ...c,
        id: String(c._id),
        assignedSalesmanId: salesmanObj?._id ? String(salesmanObj._id) : "",
        assignedSalesmanName: salesmanObj?.fullName ?? "Unassigned",
        aging,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "customers.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();

    // CSV bulk import support
    if (Array.isArray(body.bulkItems)) {
      let importedCount = 0;
      const errors: string[] = [];

      for (const raw of body.bulkItems.slice(0, 250)) {
        const parsed = customerSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `${String(raw?.shopName ?? "Row")}: ${parsed.error.issues[0]?.message}`
          );
          continue;
        }
        try {
          const opening = roundMoney(parsed.data.openingBalance);
          await withDbTransaction(async (session) => {
            const [created] = await Customer.create(
              [
                {
                  businessId: bId,
                  shopName: parsed.data.shopName,
                  ownerName: parsed.data.ownerName || undefined,
                  phone: parsed.data.phone,
                  whatsappNumber: parsed.data.whatsappNumber || undefined,
                  email: parsed.data.email || undefined,
                  address: parsed.data.address || undefined,
                  area: parsed.data.area || undefined,
                  openingBalance: opening,
                  currentBalance: opening,
                  creditLimit: parsed.data.creditLimit,
                  paymentTermsDays: parsed.data.paymentTermsDays,
                  assignedSalesmanId:
                    parsed.data.assignedSalesmanId &&
                    mongoose.Types.ObjectId.isValid(parsed.data.assignedSalesmanId)
                      ? parsed.data.assignedSalesmanId
                      : ctx.membership.role === "salesman"
                        ? ctx.user._id
                        : undefined,
                  status: parsed.data.status,
                },
              ],
              session ? { session } : undefined
            );
            if (opening !== 0) {
              await CustomerLedgerEntry.create(
                [
                  {
                    businessId: bId,
                    customerId: created._id,
                    entryType: "opening_balance",
                    debit: opening > 0 ? opening : 0,
                    credit: opening < 0 ? Math.abs(opening) : 0,
                    runningBalance: opening,
                    referenceType: "Customer",
                    referenceId: String(created._id),
                    referenceNumber: "OPENING",
                    description: "CSV import opening balance",
                    entryDate: new Date(),
                    createdBy: ctx.user._id,
                  },
                ],
                session ? { session } : undefined
              );
            }
          });
          importedCount++;
        } catch (err) {
          errors.push(
            `${parsed.data.shopName}: ${err instanceof Error ? err.message : "Failed"}`
          );
        }
      }

      await logBusinessActivity({
        businessId: bId,
        actorUserId: ctx.user._id,
        actorEmail: ctx.user.email,
        action: "customer.csv_imported",
        resourceType: "Customer",
        details: { importedCount, errorCount: errors.length },
      });

      return NextResponse.json(
        {
          message: `Imported ${importedCount} customer(s).`,
          importedCount,
          errors,
        },
        { status: 201 }
      );
    }

    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid customer details." },
        { status: 400 }
      );
    }

    const opening = roundMoney(parsed.data.openingBalance);

    const customer = await withDbTransaction(async (session) => {
      const [created] = await Customer.create(
        [
          {
            businessId: bId,
            shopName: parsed.data.shopName,
            ownerName: parsed.data.ownerName || undefined,
            phone: parsed.data.phone,
            whatsappNumber: parsed.data.whatsappNumber || undefined,
            email: parsed.data.email || undefined,
            address: parsed.data.address || undefined,
            area: parsed.data.area || undefined,
            openingBalance: opening,
            currentBalance: opening,
            creditLimit: parsed.data.creditLimit,
            paymentTermsDays: parsed.data.paymentTermsDays,
            assignedSalesmanId:
              parsed.data.assignedSalesmanId &&
              mongoose.Types.ObjectId.isValid(parsed.data.assignedSalesmanId)
                ? parsed.data.assignedSalesmanId
                : ctx.membership.role === "salesman"
                  ? ctx.user._id
                  : undefined,
            notes: parsed.data.notes || undefined,
            status: parsed.data.status,
          },
        ],
        session ? { session } : undefined
      );

      if (opening !== 0) {
        await CustomerLedgerEntry.create(
          [
            {
              businessId: bId,
              customerId: created._id,
              entryType: "opening_balance",
              debit: opening > 0 ? opening : 0,
              credit: opening < 0 ? Math.abs(opening) : 0,
              runningBalance: opening,
              referenceType: "Customer",
              referenceId: String(created._id),
              referenceNumber: "OPENING",
              description: "Customer opening balance",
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
        action: "customer.created",
        resourceType: "Customer",
        resourceId: String(created._id),
        details: { shopName: created.shopName, openingBalance: opening },
        session,
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Customer created successfully.",
        customer: { ...customer.toObject(), id: String(customer._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to create customer." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "customers.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Valid Customer ID required." }, { status: 400 });
    }

    const customer = await Customer.findOne({ _id: id, businessId: bId });
    if (!customer) return NextResponse.json({ error: "Customer not found." }, { status: 404 });

    if (body.shopName !== undefined) customer.shopName = String(body.shopName).trim();
    if (body.ownerName !== undefined)
      customer.ownerName = String(body.ownerName).trim() || undefined;
    if (body.phone !== undefined) customer.phone = String(body.phone).trim();
    if (body.whatsappNumber !== undefined)
      customer.whatsappNumber = String(body.whatsappNumber).trim() || undefined;
    if (body.email !== undefined)
      customer.email = String(body.email).trim().toLowerCase() || undefined;
    if (body.address !== undefined)
      customer.address = String(body.address).trim() || undefined;
    if (body.area !== undefined) customer.area = String(body.area).trim() || undefined;
    if (body.creditLimit !== undefined) {
      const val = Number(body.creditLimit);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ error: "Invalid credit limit." }, { status: 400 });
      }
      customer.creditLimit = val;
    }
    if (body.paymentTermsDays !== undefined) {
      const val = Number(body.paymentTermsDays);
      if (!Number.isFinite(val) || val < 0) {
        return NextResponse.json({ error: "Invalid payment terms days." }, { status: 400 });
      }
      customer.paymentTermsDays = val;
    }
    if (body.assignedSalesmanId !== undefined) {
      if (
        body.assignedSalesmanId &&
        !mongoose.Types.ObjectId.isValid(String(body.assignedSalesmanId))
      ) {
        return NextResponse.json({ error: "Invalid salesman ID." }, { status: 400 });
      }
      customer.assignedSalesmanId = body.assignedSalesmanId || undefined;
    }
    if (body.notes !== undefined)
      customer.notes = String(body.notes).trim() || undefined;
    if (body.status && ["active", "inactive"].includes(body.status)) {
      customer.status = body.status;
    }

    await customer.save();

    await logBusinessActivity({
      businessId: bId,
      actorUserId: ctx.user._id,
      actorEmail: ctx.user.email,
      action: "customer.updated",
      resourceType: "Customer",
      resourceId: String(customer._id),
      details: { shopName: customer.shopName, status: customer.status },
    });

    return NextResponse.json({
      message: "Customer updated.",
      customer: { ...customer.toObject(), id: String(customer._id) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to update customer." },
      { status: 400 }
    );
  }
}
