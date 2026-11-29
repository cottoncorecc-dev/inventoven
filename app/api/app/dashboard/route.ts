import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { getProductStockSummaries } from "@/lib/services/inventory";
import { roundMoney, roundQty } from "@/lib/services/transactions";
import { Customer } from "@/models/Customer";
import { CustomerPayment } from "@/models/CustomerPayment";
import { Expense } from "@/models/Expense";
import { FinancialTransaction } from "@/models/FinancialTransaction";
import { Notification } from "@/models/Notification";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesOrder } from "@/models/SalesOrder";
import { SalesReturn } from "@/models/SalesReturn";
import { Supplier } from "@/models/Supplier";
import { SupplierPayment } from "@/models/SupplierPayment";

function resolveDateRange(req: NextRequest): { start: Date; end: Date } {
  const preset = req.nextUrl.searchParams.get("range") || "this_month";
  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");

  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (preset === "custom" && fromParam && toParam) {
    const s = new Date(fromParam);
    const e = new Date(toParam);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
      s.setHours(0, 0, 0, 0);
      e.setHours(23, 59, 59, 999);
      return { start: s, end: e };
    }
  }

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (preset === "today") {
    return { start, end };
  }
  if (preset === "this_week") {
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    return { start, end };
  }
  if (preset === "this_year") {
    start.setMonth(0, 1);
    return { start, end };
  }
  // this_month default
  start.setDate(1);
  return { start, end };
}

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, undefined, { allowExpired: true });
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = new mongoose.Types.ObjectId(String(ctx.business._id));

  const { start, end } = resolveDateRange(req);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const invoiceScope: Record<string, unknown> = { businessId: bId };
  const orderScope: Record<string, unknown> = { businessId: bId };
  if (ctx.membership.role === "salesman") {
    invoiceScope.salesmanId = ctx.user._id;
    orderScope.salesmanId = ctx.user._id;
  }

  const [
    products,
    customers,
    suppliers,
    invoicesRange,
    invoicesToday,
    invoicesMonth,
    purchasesRange,
    purchasesToday,
    recentOrders,
    recentPurchases,
    pendingApprovals,
    pendingReturns,
    recentCustPayments,
    recentSuppPayments,
    recentTransactions,
    returnsApprovedRange,
    expensesRange,
    notifications,
  ] = await Promise.all([
    Product.find({ businessId: bId, status: { $ne: "archived" } }).lean(),
    Customer.find({ businessId: bId, status: "active" }).lean(),
    Supplier.find({ businessId: bId, status: "active" }).lean(),
    SalesInvoice.find({
      ...invoiceScope,
      invoiceDate: { $gte: start, $lte: end },
    }).lean(),
    SalesInvoice.find({
      ...invoiceScope,
      invoiceDate: { $gte: todayStart },
    }).lean(),
    SalesInvoice.find({
      ...invoiceScope,
      invoiceDate: { $gte: monthStart },
    }).lean(),
    Purchase.find({
      businessId: bId,
      status: "confirmed",
      purchaseDate: { $gte: start, $lte: end },
    }).lean(),
    Purchase.find({
      businessId: bId,
      status: "confirmed",
      purchaseDate: { $gte: todayStart },
    }).lean(),
    SalesOrder.find(orderScope)
      .sort({ createdAt: -1 })
      .limit(6)
      .populate("customerId", "shopName")
      .lean(),
    Purchase.find({ businessId: bId })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate("supplierId", "name")
      .lean(),
    SalesOrder.find({
      ...orderScope,
      status: "pending_approval",
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate("customerId", "shopName")
      .lean(),
    SalesReturn.find({
      businessId: bId,
      status: { $in: ["requested", "pending_review"] },
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate("customerId", "shopName")
      .lean(),
    CustomerPayment.find({ businessId: bId })
      .sort({ paymentDate: -1 })
      .limit(5)
      .populate("customerId", "shopName")
      .lean(),
    SupplierPayment.find({ businessId: bId })
      .sort({ paymentDate: -1 })
      .limit(5)
      .populate("supplierId", "name")
      .lean(),
    FinancialTransaction.find({ businessId: bId })
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(8)
      .lean(),
    SalesReturn.find({
      businessId: bId,
      status: { $in: ["approved", "completed"] },
      returnDate: { $gte: start, $lte: end },
    }).lean(),
    Expense.find({
      businessId: bId,
      status: "posted",
      expenseDate: { $gte: start, $lte: end },
    }).lean(),
    Notification.find({ businessId: bId, isRead: false })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const stockSummaries = await getProductStockSummaries(
    bId,
    products.map((p) => p._id)
  );

  let totalStockQty = 0;
  let totalStockValue = 0;
  const lowStockProducts: {
    id: string;
    name: string;
    sku: string;
    availableQty: number;
    minStockLevel: number;
  }[] = [];
  const outOfStockProducts: {
    id: string;
    name: string;
    sku: string;
    minStockLevel: number;
  }[] = [];

  for (const p of products) {
    const sum = stockSummaries.get(String(p._id));
    const avail = sum?.availableQty ?? 0;
    const val = sum?.stockValue ?? 0;
    totalStockQty = roundQty(totalStockQty + avail);
    totalStockValue = roundMoney(totalStockValue + val);

    if (avail <= 0) {
      outOfStockProducts.push({
        id: String(p._id),
        name: p.name,
        sku: p.sku,
        minStockLevel: p.minStockLevel,
      });
    } else if (avail <= p.minStockLevel) {
      lowStockProducts.push({
        id: String(p._id),
        name: p.name,
        sku: p.sku,
        availableQty: avail,
        minStockLevel: p.minStockLevel,
      });
    }
  }

  const todaysSales = roundMoney(
    invoicesToday.reduce((s, i) => s + i.grandTotal, 0)
  );
  const monthlySales = roundMoney(
    invoicesMonth.reduce((s, i) => s + i.grandTotal, 0)
  );
  const todaysPurchases = roundMoney(
    purchasesToday.reduce((s, p) => s + p.totalAmount, 0)
  );
  const customerReceivables = roundMoney(
    customers.reduce((s, c) => s + Math.max(0, c.currentBalance), 0)
  );
  const supplierPayables = roundMoney(
    suppliers.reduce((s, sup) => s + Math.max(0, sup.currentPayable), 0)
  );

  const rangeSales = roundMoney(
    invoicesRange.reduce((s, i) => s + i.grandTotal, 0)
  );
  const rangeCogs = roundMoney(
    invoicesRange.reduce((s, i) => s + (i.totalCogs ?? 0), 0)
  );
  const rangeReturnAmt = roundMoney(
    returnsApprovedRange.reduce((s, r) => s + r.totalReturnAmount, 0)
  );
  const rangeReturnCogs = roundMoney(
    returnsApprovedRange.reduce((s, r) => s + (r.totalCogsReversed ?? 0), 0)
  );
  const netSalesRange = roundMoney(rangeSales - rangeReturnAmt);
  const netCogsRange = roundMoney(rangeCogs - rangeReturnCogs);
  const grossProfit = roundMoney(netSalesRange - netCogsRange);
  const totalExpenses = roundMoney(
    expensesRange.reduce((s, e) => s + e.amount, 0)
  );

  // Daily chart buckets for Sales & Purchases inside selected range
  const salesBucket = new Map<string, number>();
  const purchaseBucket = new Map<string, number>();
  for (const inv of invoicesRange) {
    const key = new Date(inv.invoiceDate).toISOString().slice(0, 10);
    salesBucket.set(key, roundMoney((salesBucket.get(key) ?? 0) + inv.grandTotal));
  }
  for (const pur of purchasesRange) {
    const key = new Date(pur.purchaseDate).toISOString().slice(0, 10);
    purchaseBucket.set(key, roundMoney((purchaseBucket.get(key) ?? 0) + pur.totalAmount));
  }

  const allDates = Array.from(
    new Set([...salesBucket.keys(), ...purchaseBucket.keys()])
  )
    .sort()
    .slice(-14);

  const salesChart = allDates.map((d) => ({
    date: d,
    amount: salesBucket.get(d) ?? 0,
  }));
  const purchaseChart = allDates.map((d) => ({
    date: d,
    amount: purchaseBucket.get(d) ?? 0,
  }));

  // Top selling products & Salesman performance
  const topProdMap = new Map<
    string,
    { productId: string; name: string; sku: string; qty: number; revenue: number }
  >();
  const salesmanMap = new Map<
    string,
    { salesmanId: string; name: string; ordersCount: number; salesTotal: number }
  >();

  for (const inv of invoicesRange) {
    for (const item of inv.items) {
      const pid = String(item.productId);
      const prev = topProdMap.get(pid) ?? {
        productId: pid,
        name: item.productName,
        sku: item.sku,
        qty: 0,
        revenue: 0,
      };
      prev.qty = roundQty(prev.qty + item.quantity);
      prev.revenue = roundMoney(prev.revenue + item.lineTotal);
      topProdMap.set(pid, prev);
    }
    if (inv.salesmanId) {
      const sid = String(inv.salesmanId);
      const prev = salesmanMap.get(sid) ?? {
        salesmanId: sid,
        name: "Salesman",
        ordersCount: 0,
        salesTotal: 0,
      };
      prev.ordersCount += 1;
      prev.salesTotal = roundMoney(prev.salesTotal + inv.grandTotal);
      salesmanMap.set(sid, prev);
    }
  }

  // Enrich salesman names from recent orders if available
  const allOrdersForNames = await SalesOrder.find({
    businessId: bId,
    salesmanId: { $in: Array.from(salesmanMap.keys()) },
  })
    .select("salesmanId salesmanName")
    .lean();
  for (const o of allOrdersForNames) {
    if (o.salesmanId && o.salesmanName) {
      const entry = salesmanMap.get(String(o.salesmanId));
      if (entry) entry.name = o.salesmanName;
    }
  }

  const recentPayments = [
    ...recentCustPayments.map((p) => ({
      id: String(p._id),
      kind: "Customer Receipt",
      party:
        (p.customerId as unknown as { shopName?: string } | null)?.shopName ??
        "Customer",
      reference: p.receiptNumber,
      amount: p.amount,
      method: p.paymentMethod,
      date: p.paymentDate,
    })),
    ...recentSuppPayments.map((p) => ({
      id: String(p._id),
      kind: "Supplier Payment",
      party:
        (p.supplierId as unknown as { name?: string } | null)?.name ??
        "Supplier",
      reference: p.receiptNumber,
      amount: p.amount,
      method: p.paymentMethod,
      date: p.paymentDate,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  return NextResponse.json({
    currency: ctx.business.defaultCurrency,
    range: { start: start.toISOString(), end: end.toISOString() },
    kpis: {
      totalProducts: products.length,
      totalStockQty,
      totalStockValue,
      todaysSales,
      monthlySales,
      todaysPurchases,
      totalCustomers: customers.length,
      totalSuppliers: suppliers.length,
      customerReceivables,
      supplierPayables,
      grossProfit,
      totalExpenses,
    },
    salesChart,
    purchaseChart,
    lowStockProducts: lowStockProducts.slice(0, 10),
    outOfStockProducts: outOfStockProducts.slice(0, 10),
    recentOrders: recentOrders.map((o) => ({
      id: String(o._id),
      orderNumber: o.orderNumber,
      customerName:
        (o.customerId as unknown as { shopName?: string } | null)?.shopName ??
        "Customer",
      grandTotal: o.grandTotal,
      status: o.status,
      orderDate: o.orderDate,
    })),
    recentPurchases: recentPurchases.map((p) => ({
      id: String(p._id),
      invoiceNumber: p.invoiceNumber,
      supplierName:
        (p.supplierId as unknown as { name?: string } | null)?.name ??
        "Supplier",
      totalAmount: p.totalAmount,
      status: p.status,
      purchaseDate: p.purchaseDate,
    })),
    pendingApprovals: pendingApprovals.map((o) => ({
      id: String(o._id),
      orderNumber: o.orderNumber,
      customerName:
        (o.customerId as unknown as { shopName?: string } | null)?.shopName ??
        "Customer",
      grandTotal: o.grandTotal,
      orderDate: o.orderDate,
    })),
    pendingReturns: pendingReturns.map((r) => ({
      id: String(r._id),
      returnNumber: r.returnNumber,
      customerName:
        (r.customerId as unknown as { shopName?: string } | null)?.shopName ??
        "Customer",
      totalReturnAmount: r.totalReturnAmount,
      status: r.status,
    })),
    recentPayments,
    recentTransactions: recentTransactions.map((t) => ({
      id: String(t._id),
      transactionNumber: t.transactionNumber,
      entryType: t.entryType,
      direction: t.direction,
      amount: t.amount,
      description: t.description,
      date: t.transactionDate,
    })),
    topProducts: Array.from(topProdMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6),
    salesmanPerformance: Array.from(salesmanMap.values())
      .sort((a, b) => b.salesTotal - a.salesTotal)
      .slice(0, 6),
    notifications: notifications.map((n) => ({
      id: String(n._id),
      title: n.title,
      message: n.message,
      type: n.type,
      linkHref: n.linkHref,
    })),
  });
}
