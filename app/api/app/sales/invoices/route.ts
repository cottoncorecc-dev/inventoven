import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { BatchAllocation } from "@/models/BatchAllocation";
import { SalesInvoice } from "@/models/SalesInvoice";

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "sales.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const invoiceId = req.nextUrl.searchParams.get("invoiceId")?.trim();
  const paymentStatus = req.nextUrl.searchParams.get("paymentStatus")?.trim();

  if (invoiceId) {
    if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID." }, { status: 400 });
    }
    const invoice = await SalesInvoice.findOne({ _id: invoiceId, businessId: bId })
      .populate("customerId", "shopName ownerName phone address area currentBalance")
      .lean();
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }
    if (
      ctx.membership.role === "salesman" &&
      String(invoice.salesmanId || "") !== String(ctx.user._id)
    ) {
      return NextResponse.json({ error: "Access restricted." }, { status: 403 });
    }

    const allocations = await BatchAllocation.find({
      businessId: bId,
      salesInvoiceId: invoice._id,
    }).lean();

    return NextResponse.json({
      invoice: {
        ...invoice,
        id: String(invoice._id),
      },
      allocations: allocations.map((a) => ({ ...a, id: String(a._id) })),
      business: {
        name: ctx.business.name,
        email: ctx.business.email,
        phone: ctx.business.phone ?? "",
        address: ctx.business.address ?? "",
        city: ctx.business.city ?? "",
        country: ctx.business.country ?? "",
        taxNumber: ctx.business.taxNumber ?? "",
        invoiceFooter: ctx.business.invoiceFooter ?? "",
        logoUrl: ctx.business.logoUrl ?? "",
        defaultCurrency: ctx.business.defaultCurrency,
      },
    });
  }

  const filter: Record<string, unknown> = { businessId: bId };
  if (ctx.membership.role === "salesman") {
    filter.salesmanId = ctx.user._id;
  }
  if (paymentStatus && paymentStatus !== "all") {
    filter.paymentStatus = paymentStatus;
  }

  const invoices = await SalesInvoice.find(filter)
    .sort({ invoiceDate: -1, createdAt: -1 })
    .populate("customerId", "shopName phone area")
    .lean();

  return NextResponse.json({
    invoices: invoices.map((inv) => {
      const cust = inv.customerId as unknown as {
        _id?: unknown;
        shopName?: string;
        phone?: string;
        area?: string;
      } | null;
      return {
        ...inv,
        id: String(inv._id),
        customerId: cust?._id ? String(cust._id) : String(inv.customerId),
        customerName: cust?.shopName ?? "Customer",
        customerPhone: cust?.phone ?? "",
      };
    }),
    business: {
      name: ctx.business.name,
      email: ctx.business.email,
      phone: ctx.business.phone ?? "",
      address: ctx.business.address ?? "",
      city: ctx.business.city ?? "",
      country: ctx.business.country ?? "",
      taxNumber: ctx.business.taxNumber ?? "",
      invoiceFooter: ctx.business.invoiceFooter ?? "",
      logoUrl: ctx.business.logoUrl ?? "",
      defaultCurrency: ctx.business.defaultCurrency,
    },
  });
}
