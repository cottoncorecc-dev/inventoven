import { NextRequest, NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { OrderVerification } from "@/models/OrderVerification";
import { SalesOrder } from "@/models/SalesOrder";

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "sales.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const status = req.nextUrl.searchParams.get("status")?.trim();
  const filter: Record<string, unknown> = { businessId: bId };
  if (status && status !== "all") filter.status = status;

  const verifications = await OrderVerification.find(filter)
    .sort({ createdAt: -1 })
    .populate("customerId", "shopName ownerName phone whatsappNumber area")
    .lean();

  const orderIds = verifications.map((v) => v.salesOrderId);
  const orders = await SalesOrder.find({ _id: { $in: orderIds }, businessId: bId })
    .select("orderNumber status invoiceId invoiceNumber salesmanId salesmanName")
    .lean();
  const orderMap = new Map(orders.map((o) => [String(o._id), o]));

  const filtered =
    ctx.membership.role === "salesman"
      ? verifications.filter((v) => {
          const o = orderMap.get(String(v.salesOrderId));
          return o && String(o.salesmanId || "") === String(ctx.user._id);
        })
      : verifications;

  return NextResponse.json({
    verifications: filtered.map((v) => {
      const cust = v.customerId as unknown as {
        _id?: unknown;
        shopName?: string;
        ownerName?: string;
        phone?: string;
        whatsappNumber?: string;
      } | null;
      const ord = orderMap.get(String(v.salesOrderId));
      return {
        ...v,
        id: String(v._id),
        customerId: cust?._id ? String(cust._id) : String(v.customerId),
        customerName: cust?.shopName ?? "Customer",
        customerPhone: cust?.whatsappNumber || cust?.phone || "",
        orderStatus: ord?.status ?? "unknown",
        invoiceId: ord?.invoiceId ? String(ord.invoiceId) : null,
        invoiceNumber: ord?.invoiceNumber ?? null,
        salesmanName: ord?.salesmanName ?? "—",
      };
    }),
  });
}
