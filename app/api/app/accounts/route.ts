import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeBusinessApi } from "@/lib/services/api-auth";
import { roundMoney } from "@/lib/services/transactions";
import { Customer } from "@/models/Customer";
import { CustomerPayment } from "@/models/CustomerPayment";
import { Expense } from "@/models/Expense";
import { ExpenseCategory } from "@/models/ExpenseCategory";
import { FinancialTransaction } from "@/models/FinancialTransaction";
import { Purchase } from "@/models/Purchase";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesmanHandover } from "@/models/SalesmanHandover";
import { SalesReturn } from "@/models/SalesReturn";
import { Supplier } from "@/models/Supplier";
import { SupplierPayment } from "@/models/SupplierPayment";

const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "accounts.read");
  if (auth.error) return auth.error;
  const { ctx } = auth;
  const bId = ctx.business._id;

  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");

  const dateFilter: Record<string, unknown> = {};
  if (fromParam || toParam) {
    const range: Record<string, Date> = {};
    if (fromParam) {
      const f = new Date(fromParam);
      if (!Number.isNaN(f.getTime())) {
        f.setHours(0, 0, 0, 0);
        range.$gte = f;
      }
    }
    if (toParam) {
      const t = new Date(toParam);
      if (!Number.isNaN(t.getTime())) {
        t.setHours(23, 59, 59, 999);
        range.$lte = t;
      }
    }
    if (Object.keys(range).length > 0) Object.assign(dateFilter, range);
  }

  const invQuery: Record<string, unknown> = { businessId: bId };
  const retQuery: Record<string, unknown> = {
    businessId: bId,
    status: { $in: ["approved", "completed"] },
  };
  const expQuery: Record<string, unknown> = { businessId: bId, status: "posted" };
  const purQuery: Record<string, unknown> = { businessId: bId, status: "confirmed" };
  const txQuery: Record<string, unknown> = { businessId: bId };

  if (Object.keys(dateFilter).length > 0) {
    invQuery.invoiceDate = dateFilter;
    retQuery.returnDate = dateFilter;
    expQuery.expenseDate = dateFilter;
    purQuery.purchaseDate = dateFilter;
    txQuery.transactionDate = dateFilter;
  }

  const [
    invoices,
    returns,
    expenses,
    purchases,
    customers,
    suppliers,
    custPayments,
    suppPayments,
    handovers,
    expenseCategories,
    transactions,
  ] = await Promise.all([
    SalesInvoice.find(invQuery).lean(),
    SalesReturn.find(retQuery).lean(),
    Expense.find(expQuery).lean(),
    Purchase.find(purQuery).lean(),
    Customer.find({ businessId: bId }).sort({ currentBalance: -1 }).lean(),
    Supplier.find({ businessId: bId }).sort({ currentPayable: -1 }).lean(),
    CustomerPayment.find({ businessId: bId })
      .sort({ paymentDate: -1 })
      .limit(100)
      .populate("customerId", "shopName")
      .lean(),
    SupplierPayment.find({ businessId: bId })
      .sort({ paymentDate: -1 })
      .limit(100)
      .populate("supplierId", "name")
      .lean(),
    SalesmanHandover.find({ businessId: bId })
      .sort({ handoverDate: -1 })
      .limit(50)
      .lean(),
    ExpenseCategory.find({ businessId: bId }).sort({ name: 1 }).lean(),
    FinancialTransaction.find(txQuery)
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(200)
      .lean(),
  ]);

  const grossSales = roundMoney(invoices.reduce((s, i) => s + i.grandTotal, 0));
  const totalReturns = roundMoney(
    returns.reduce((s, r) => s + r.totalReturnAmount, 0)
  );
  const netSales = roundMoney(grossSales - totalReturns);
  const grossCogs = roundMoney(invoices.reduce((s, i) => s + (i.totalCogs ?? 0), 0));
  const reversedCogs = roundMoney(
    returns.reduce((s, r) => s + (r.totalCogsReversed ?? 0), 0)
  );
  const netCogs = roundMoney(grossCogs - reversedCogs);
  const grossProfit = roundMoney(netSales - netCogs);
  const totalExpenses = roundMoney(expenses.reduce((s, e) => s + e.amount, 0));
  const netProfit = roundMoney(grossProfit - totalExpenses);
  const totalPurchases = roundMoney(purchases.reduce((s, p) => s + p.totalAmount, 0));

  const totalReceivables = roundMoney(
    customers.reduce((s, c) => s + Math.max(0, c.currentBalance), 0)
  );
  const totalPayables = roundMoney(
    suppliers.reduce((s, sup) => s + Math.max(0, sup.currentPayable), 0)
  );

  const totalCashInflow = roundMoney(custPayments.reduce((s, p) => s + p.amount, 0));
  const totalCashOutflow = roundMoney(
    suppPayments.reduce((s, p) => s + p.amount, 0) + totalExpenses
  );

  // Payment Register unified rows
  const paymentRegister = [
    ...custPayments.map((p) => ({
      id: String(p._id),
      kind: "Customer Receipt" as const,
      direction: "inflow" as const,
      referenceNumber: p.receiptNumber,
      partyName:
        (p.customerId as unknown as { shopName?: string } | null)?.shopName ??
        "Customer",
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      date: p.paymentDate,
      recordedByName: p.recordedByName,
      notes: p.notes ?? "",
    })),
    ...suppPayments.map((p) => ({
      id: String(p._id),
      kind: "Supplier Payment" as const,
      direction: "outflow" as const,
      referenceNumber: p.receiptNumber,
      partyName:
        (p.supplierId as unknown as { name?: string } | null)?.name ?? "Supplier",
      amount: p.amount,
      paymentMethod: p.paymentMethod,
      date: p.paymentDate,
      recordedByName: p.recordedByName,
      notes: p.notes ?? "",
    })),
    ...handovers
      .filter((h) => h.status === "approved")
      .map((h) => ({
        id: String(h._id),
        kind: "Salesman Handover" as const,
        direction: "inflow" as const,
        referenceNumber: h.handoverNumber,
        partyName: h.salesmanName,
        amount: h.amount,
        paymentMethod: h.paymentMethod,
        date: h.handoverDate,
        recordedByName: h.reviewedByName ?? h.salesmanName,
        notes: h.notes ?? "",
      })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Receivables aging
  const now = Date.now();
  const openCustInvs = await SalesInvoice.find({
    businessId: bId,
    outstandingAmount: { $gt: 0 },
  })
    .populate("customerId", "shopName phone area")
    .lean();

  const receivablesList = customers
    .filter((c) => c.currentBalance > 0)
    .map((c) => {
      const custInvs = openCustInvs.filter(
        (inv) => String((inv.customerId as { _id?: unknown })?._id ?? inv.customerId) === String(c._id)
      );
      let current = 0;
      let overdue = 0;
      for (const inv of custInvs) {
        const ref = inv.dueDate ? new Date(inv.dueDate).getTime() : new Date(inv.invoiceDate).getTime();
        if (now > ref) overdue = roundMoney(overdue + inv.outstandingAmount);
        else current = roundMoney(current + inv.outstandingAmount);
      }
      return {
        id: String(c._id),
        shopName: c.shopName,
        phone: c.phone,
        area: c.area ?? "—",
        creditLimit: c.creditLimit,
        currentBalance: c.currentBalance,
        currentDue: current,
        overdueAmount: overdue,
        openInvoicesCount: custInvs.length,
      };
    });

  const payablesList = suppliers
    .filter((s) => s.currentPayable > 0)
    .map((s) => ({
      id: String(s._id),
      name: s.name,
      contactPerson: s.contactPerson ?? "—",
      phone: s.phone,
      currentPayable: s.currentPayable,
    }));

  return NextResponse.json({
    overview: {
      grossSales,
      totalReturns,
      netSales,
      netCogs,
      grossProfit,
      totalExpenses,
      netProfit,
      totalPurchases,
      totalReceivables,
      totalPayables,
      totalCashInflow,
      totalCashOutflow,
    },
    receivables: receivablesList,
    payables: payablesList,
    paymentRegister,
    expenseCategories: expenseCategories.map((c) => ({ ...c, id: String(c._id) })),
    transactions: transactions.map((t) => ({ ...t, id: String(t._id) })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeBusinessApi(req, "accounts.write");
  if (auth.error) return auth.error;
  const { ctx } = auth;

  try {
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category." },
        { status: 400 }
      );
    }

    const category = await ExpenseCategory.create({
      businessId: ctx.business._id,
      name: parsed.data.name,
      description: parsed.data.description,
      isActive: true,
    });

    return NextResponse.json(
      {
        message: "Expense category created.",
        category: { ...category.toObject(), id: String(category._id) },
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create category.";
    return NextResponse.json(
      { error: msg.includes("E11000") ? "Expense category already exists." : msg },
      { status: 400 }
    );
  }
}
