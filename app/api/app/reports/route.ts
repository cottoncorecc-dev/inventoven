import { NextRequest, NextResponse } from "next/server";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { roundMoney, roundQty } from "@/lib/services/transactions";
import { BatchAllocation } from "@/models/BatchAllocation";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Customer } from "@/models/Customer";
import { CustomerPayment } from "@/models/CustomerPayment";
import { Expense } from "@/models/Expense";
import { InventoryBatch } from "@/models/InventoryBatch";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesReturn } from "@/models/SalesReturn";
import { Supplier } from "@/models/Supplier";
import { SupplierPayment } from "@/models/SupplierPayment";

function parseDateBounds(req: NextRequest) {
  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");
  const now = new Date();
  const parsedFrom = fromParam ? new Date(fromParam) : null;
  const parsedTo = toParam ? new Date(toParam) : null;
  const from =
    parsedFrom && !Number.isNaN(parsedFrom.getTime())
      ? parsedFrom
      : new Date(now.getFullYear(), now.getMonth(), 1);
  const to =
    parsedTo && !Number.isNaN(parsedTo.getTime()) ? parsedTo : new Date(now);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from, to };
}

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "reports.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;
  const type = req.nextUrl.searchParams.get("type") || "sales";
  const { from, to } = parseDateBounds(req);

  if (type === "sales") {
    const [invoices, returns] = await Promise.all([
      SalesInvoice.find({
        businessId: bId,
        invoiceDate: { $gte: from, $lte: to },
      })
        .sort({ invoiceDate: -1 })
        .populate("customerId", "shopName area")
        .lean(),
      SalesReturn.find({
        businessId: bId,
        status: { $in: ["approved", "completed"] },
        returnDate: { $gte: from, $lte: to },
      }).lean(),
    ]);

    const returnByInv = new Map<string, { amount: number; cogs: number }>();
    for (const r of returns) {
      const iid = String(r.salesInvoiceId);
      const prev = returnByInv.get(iid) ?? { amount: 0, cogs: 0 };
      prev.amount = roundMoney(prev.amount + r.totalReturnAmount);
      prev.cogs = roundMoney(prev.cogs + (r.totalCogsReversed ?? 0));
      returnByInv.set(iid, prev);
    }

    const rows = invoices.map((inv) => {
      const ret = returnByInv.get(String(inv._id)) ?? { amount: 0, cogs: 0 };
      const netTotal = roundMoney(inv.grandTotal - ret.amount);
      const netCogs = roundMoney((inv.totalCogs ?? 0) - ret.cogs);
      const netProfit = roundMoney(netTotal - netCogs);
      return {
        id: String(inv._id),
        invoiceNumber: inv.invoiceNumber,
        date: inv.invoiceDate,
        customerName:
          (inv.customerId as unknown as { shopName?: string } | null)?.shopName ??
          "Customer",
        grossTotal: inv.grandTotal,
        returnsDeducted: ret.amount,
        netTotal,
        netCogs,
        netProfit,
        paidAmount: inv.paidAmount,
        outstandingAmount: inv.outstandingAmount,
        paymentStatus: inv.paymentStatus,
      };
    });

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        invoiceCount: rows.length,
        grossSales: roundMoney(rows.reduce((s, r) => s + r.grossTotal, 0)),
        totalReturns: roundMoney(rows.reduce((s, r) => s + r.returnsDeducted, 0)),
        netSales: roundMoney(rows.reduce((s, r) => s + r.netTotal, 0)),
        netProfit: roundMoney(rows.reduce((s, r) => s + r.netProfit, 0)),
      },
      rows,
    });
  }

  if (type === "purchases") {
    const purchases = await Purchase.find({
      businessId: bId,
      status: "confirmed",
      purchaseDate: { $gte: from, $lte: to },
    })
      .sort({ purchaseDate: -1 })
      .populate("supplierId", "name")
      .lean();

    const rows = purchases.map((p) => ({
      id: String(p._id),
      invoiceNumber: p.invoiceNumber,
      date: p.purchaseDate,
      supplierName:
        (p.supplierId as unknown as { name?: string } | null)?.name ?? "Supplier",
      itemsCount: p.items.length,
      shippingAndExtra: roundMoney(p.shippingCost + p.otherCosts),
      totalAmount: p.totalAmount,
      paidAmount: p.paidAmount,
      remainingPayable: p.remainingPayable,
      paymentStatus: p.paymentStatus,
    }));

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        purchaseCount: rows.length,
        totalPurchased: roundMoney(rows.reduce((s, r) => s + r.totalAmount, 0)),
        totalPaid: roundMoney(rows.reduce((s, r) => s + r.paidAmount, 0)),
        totalPayable: roundMoney(rows.reduce((s, r) => s + r.remainingPayable, 0)),
      },
      rows,
    });
  }

  if (type === "batch-profit") {
    const [batches, allocs] = await Promise.all([
      InventoryBatch.find({ businessId: bId })
        .sort({ receivedAt: -1 })
        .populate("productId", "name sku")
        .lean(),
      BatchAllocation.find({
        businessId: bId,
        allocatedAt: { $gte: from, $lte: to },
      }).lean(),
    ]);

    const allocByBatch = new Map<
      string,
      { soldQty: number; returnedQty: number; revenue: number; cogs: number }
    >();
    for (const a of allocs) {
      const bid = String(a.batchId);
      const netQty = roundQty(a.quantityAllocated - (a.quantityReturned ?? 0));
      const netRev = roundMoney(netQty * a.unitSellingPrice);
      const netCogs = roundMoney(netQty * a.unitLandedCost);
      const prev = allocByBatch.get(bid) ?? {
        soldQty: 0,
        returnedQty: 0,
        revenue: 0,
        cogs: 0,
      };
      prev.soldQty = roundQty(prev.soldQty + netQty);
      prev.returnedQty = roundQty(prev.returnedQty + (a.quantityReturned ?? 0));
      prev.revenue = roundMoney(prev.revenue + netRev);
      prev.cogs = roundMoney(prev.cogs + netCogs);
      allocByBatch.set(bid, prev);
    }

    const rows = batches.map((b) => {
      const prod = b.productId as unknown as { name?: string; sku?: string } | null;
      const stats = allocByBatch.get(String(b._id)) ?? {
        soldQty: 0,
        returnedQty: 0,
        revenue: 0,
        cogs: 0,
      };
      const profit = roundMoney(stats.revenue - stats.cogs);
      const marginPct =
        stats.revenue > 0 ? Number(((profit / stats.revenue) * 100).toFixed(1)) : 0;
      return {
        id: String(b._id),
        batchNumber: b.batchNumber,
        productName: prod?.name ?? "Product",
        sku: prod?.sku ?? "",
        receivedAt: b.receivedAt,
        landedUnitCost: b.landedUnitCost,
        initialQuantity: b.quantityReceived,
        remainingQuantity: b.remainingQuantity,
        netSoldQty: stats.soldQty,
        revenue: stats.revenue,
        cogs: stats.cogs,
        profit,
        marginPct,
      };
    });

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        batchCount: rows.length,
        totalRevenue: roundMoney(rows.reduce((s, r) => s + r.revenue, 0)),
        totalCogs: roundMoney(rows.reduce((s, r) => s + r.cogs, 0)),
        totalProfit: roundMoney(rows.reduce((s, r) => s + r.profit, 0)),
      },
      rows,
    });
  }

  if (type === "product-profit") {
    const [products, allocs] = await Promise.all([
      Product.find({ businessId: bId }).lean(),
      BatchAllocation.find({
        businessId: bId,
        allocatedAt: { $gte: from, $lte: to },
      }).lean(),
    ]);

    const statsByProd = new Map<
      string,
      { soldQty: number; returnedQty: number; revenue: number; cogs: number }
    >();
    for (const a of allocs) {
      const pid = String(a.productId);
      const netQty = roundQty(a.quantityAllocated - (a.quantityReturned ?? 0));
      const prev = statsByProd.get(pid) ?? {
        soldQty: 0,
        returnedQty: 0,
        revenue: 0,
        cogs: 0,
      };
      prev.soldQty = roundQty(prev.soldQty + netQty);
      prev.returnedQty = roundQty(prev.returnedQty + (a.quantityReturned ?? 0));
      prev.revenue = roundMoney(prev.revenue + netQty * a.unitSellingPrice);
      prev.cogs = roundMoney(prev.cogs + netQty * a.unitLandedCost);
      statsByProd.set(pid, prev);
    }

    const rows = products.map((p) => {
      const st = statsByProd.get(String(p._id)) ?? {
        soldQty: 0,
        returnedQty: 0,
        revenue: 0,
        cogs: 0,
      };
      const profit = roundMoney(st.revenue - st.cogs);
      const marginPct =
        st.revenue > 0 ? Number(((profit / st.revenue) * 100).toFixed(1)) : 0;
      return {
        id: String(p._id),
        name: p.name,
        sku: p.sku,
        soldQty: st.soldQty,
        returnedQty: st.returnedQty,
        revenue: st.revenue,
        cogs: st.cogs,
        profit,
        marginPct,
      };
    });

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        totalRevenue: roundMoney(rows.reduce((s, r) => s + r.revenue, 0)),
        totalCogs: roundMoney(rows.reduce((s, r) => s + r.cogs, 0)),
        totalProfit: roundMoney(rows.reduce((s, r) => s + r.profit, 0)),
      },
      rows: rows.sort((a, b) => b.profit - a.profit),
    });
  }

  if (type === "stock-valuation") {
    const [products, batches] = await Promise.all([
      Product.find({ businessId: bId, status: { $ne: "archived" } }).lean(),
      InventoryBatch.find({ businessId: bId, remainingQuantity: { $gt: 0 } }).lean(),
    ]);

    const byProd = new Map<
      string,
      { qty: number; value: number; batches: number; potentialRev: number }
    >();
    const prodMap = new Map(products.map((p) => [String(p._id), p]));

    for (const b of batches) {
      const pid = String(b.productId);
      const prod = prodMap.get(pid);
      const prev = byProd.get(pid) ?? {
        qty: 0,
        value: 0,
        batches: 0,
        potentialRev: 0,
      };
      prev.qty = roundQty(prev.qty + b.remainingQuantity);
      prev.value = roundMoney(prev.value + b.remainingQuantity * b.landedUnitCost);
      prev.potentialRev = roundMoney(
        prev.potentialRev +
          b.remainingQuantity * (prod?.defaultSellingPrice ?? b.sellingPriceReference)
      );
      prev.batches += 1;
      byProd.set(pid, prev);
    }

    const rows = products.map((p) => {
      const st = byProd.get(String(p._id)) ?? {
        qty: 0,
        value: 0,
        batches: 0,
        potentialRev: 0,
      };
      return {
        id: String(p._id),
        name: p.name,
        sku: p.sku,
        availableQty: st.qty,
        activeBatches: st.batches,
        avgUnitCost: st.qty > 0 ? roundMoney(st.value / st.qty) : p.defaultPurchaseCost,
        stockValue: st.value,
        potentialSellingValue: st.potentialRev,
        potentialProfit: roundMoney(st.potentialRev - st.value),
      };
    });

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        totalUnits: roundQty(rows.reduce((s, r) => s + r.availableQty, 0)),
        totalCostValuation: roundMoney(rows.reduce((s, r) => s + r.stockValue, 0)),
        totalRetailValuation: roundMoney(
          rows.reduce((s, r) => s + r.potentialSellingValue, 0)
        ),
      },
      rows,
    });
  }

  if (type === "returns") {
    const returns = await SalesReturn.find({
      businessId: bId,
      returnDate: { $gte: from, $lte: to },
    })
      .sort({ returnDate: -1 })
      .populate("customerId", "shopName")
      .lean();

    const rows = returns.map((r) => ({
      id: String(r._id),
      returnNumber: r.returnNumber,
      invoiceNumber: r.invoiceNumber,
      customerName:
        (r.customerId as unknown as { shopName?: string } | null)?.shopName ??
        "Customer",
      returnDate: r.returnDate,
      status: r.status,
      settlementType: r.settlementType,
      itemsCount: r.items.length,
      totalReturnAmount: r.totalReturnAmount,
      totalCogsReversed: r.totalCogsReversed,
    }));

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        count: rows.length,
        approvedValue: roundMoney(
          rows
            .filter((r) => r.status === "approved" || r.status === "completed")
            .reduce((s, r) => s + r.totalReturnAmount, 0)
        ),
        cogsReversed: roundMoney(
          rows.reduce((s, r) => s + (r.totalCogsReversed ?? 0), 0)
        ),
      },
      rows,
    });
  }

  if (type === "customers") {
    const [customers, invoices, payments, returns] = await Promise.all([
      Customer.find({ businessId: bId }).sort({ shopName: 1 }).lean(),
      SalesInvoice.find({
        businessId: bId,
        invoiceDate: { $gte: from, $lte: to },
      }).lean(),
      CustomerPayment.find({
        businessId: bId,
        paymentDate: { $gte: from, $lte: to },
      }).lean(),
      SalesReturn.find({
        businessId: bId,
        status: { $in: ["approved", "completed"] },
        returnDate: { $gte: from, $lte: to },
      }).lean(),
    ]);

    const rows = customers.map((c) => {
      const cid = String(c._id);
      const salesTotal = roundMoney(
        invoices.filter((i) => String(i.customerId) === cid).reduce((s, i) => s + i.grandTotal, 0)
      );
      const paidTotal = roundMoney(
        payments.filter((p) => String(p.customerId) === cid).reduce((s, p) => s + p.amount, 0)
      );
      const returnTotal = roundMoney(
        returns.filter((r) => String(r.customerId) === cid).reduce((s, r) => s + r.totalReturnAmount, 0)
      );
      return {
        id: cid,
        shopName: c.shopName,
        phone: c.phone,
        area: c.area ?? "—",
        salesTotal,
        paidTotal,
        returnTotal,
        currentBalance: c.currentBalance,
        creditLimit: c.creditLimit,
      };
    });

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        customerCount: rows.length,
        totalSales: roundMoney(rows.reduce((s, r) => s + r.salesTotal, 0)),
        totalCollected: roundMoney(rows.reduce((s, r) => s + r.paidTotal, 0)),
        totalReceivable: roundMoney(
          rows.reduce((s, r) => s + Math.max(0, r.currentBalance), 0)
        ),
      },
      rows,
    });
  }

  if (type === "suppliers") {
    const [suppliers, purchases, payments] = await Promise.all([
      Supplier.find({ businessId: bId }).sort({ name: 1 }).lean(),
      Purchase.find({
        businessId: bId,
        status: "confirmed",
        purchaseDate: { $gte: from, $lte: to },
      }).lean(),
      SupplierPayment.find({
        businessId: bId,
        paymentDate: { $gte: from, $lte: to },
      }).lean(),
    ]);

    const rows = suppliers.map((sup) => {
      const sid = String(sup._id);
      const purchasedTotal = roundMoney(
        purchases.filter((p) => String(p.supplierId) === sid).reduce((s, p) => s + p.totalAmount, 0)
      );
      const paidTotal = roundMoney(
        payments.filter((p) => String(p.supplierId) === sid).reduce((s, p) => s + p.amount, 0)
      );
      return {
        id: sid,
        name: sup.name,
        phone: sup.phone,
        purchasedTotal,
        paidTotal,
        currentPayable: sup.currentPayable,
      };
    });

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        supplierCount: rows.length,
        totalPurchased: roundMoney(rows.reduce((s, r) => s + r.purchasedTotal, 0)),
        totalPaid: roundMoney(rows.reduce((s, r) => s + r.paidTotal, 0)),
        totalPayable: roundMoney(
          rows.reduce((s, r) => s + Math.max(0, r.currentPayable), 0)
        ),
      },
      rows,
    });
  }

  if (type === "salesmen") {
    const [memberships, invoices, payments] = await Promise.all([
      BusinessMembership.find({ businessId: bId, status: "active" })
        .populate("userId", "fullName email")
        .lean(),
      SalesInvoice.find({
        businessId: bId,
        invoiceDate: { $gte: from, $lte: to },
      }).lean(),
      CustomerPayment.find({
        businessId: bId,
        paymentDate: { $gte: from, $lte: to },
      }).lean(),
    ]);

    const rows = memberships.map((m) => {
      const u = m.userId as unknown as {
        _id?: unknown;
        fullName?: string;
        email?: string;
      } | null;
      const uid = u?._id ? String(u._id) : String(m.userId);
      const uInvs = invoices.filter((i) => String(i.salesmanId || "") === uid);
      const uPays = payments.filter((p) => String(p.salesmanId || "") === uid);
      const totalSales = roundMoney(uInvs.reduce((s, i) => s + i.grandTotal, 0));
      const grossProfit = roundMoney(uInvs.reduce((s, i) => s + (i.grossProfit ?? 0), 0));
      const collected = roundMoney(uPays.reduce((s, p) => s + p.amount, 0));
      return {
        id: uid,
        name: u?.fullName ?? "Member",
        role: m.role,
        invoiceCount: uInvs.length,
        totalSales,
        grossProfit,
        collected,
        salesTarget: m.salesTarget ?? 0,
      };
    });

    return NextResponse.json({
      type,
      from,
      to,
      summary: {
        totalSales: roundMoney(rows.reduce((s, r) => s + r.totalSales, 0)),
        totalCollected: roundMoney(rows.reduce((s, r) => s + r.collected, 0)),
        totalProfit: roundMoney(rows.reduce((s, r) => s + r.grossProfit, 0)),
      },
      rows,
    });
  }

  // expenses report
  const expenses = await Expense.find({
    businessId: bId,
    status: "posted",
    expenseDate: { $gte: from, $lte: to },
  })
    .sort({ expenseDate: -1 })
    .lean();

  const rows = expenses.map((e) => ({
    id: String(e._id),
    expenseNumber: e.expenseNumber,
    categoryName: e.categoryName,
    description: e.description,
    paymentMethod: e.paymentMethod,
    expenseDate: e.expenseDate,
    amount: e.amount,
    recordedByName: e.recordedByName,
  }));

  return NextResponse.json({
    type: "expenses",
    from,
    to,
    summary: {
      expenseCount: rows.length,
      totalExpenses: roundMoney(rows.reduce((s, r) => s + r.amount, 0)),
    },
    rows,
  });
}
