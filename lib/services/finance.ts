import mongoose from "mongoose";
import { Customer } from "@/models/Customer";
import { CustomerLedgerEntry } from "@/models/CustomerLedgerEntry";
import { CustomerPayment } from "@/models/CustomerPayment";
import { Expense } from "@/models/Expense";
import { ExpenseCategory } from "@/models/ExpenseCategory";
import { FinancialTransaction } from "@/models/FinancialTransaction";
import { Notification } from "@/models/Notification";
import { Purchase } from "@/models/Purchase";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesOrder } from "@/models/SalesOrder";
import { SalesmanHandover } from "@/models/SalesmanHandover";
import { Supplier } from "@/models/Supplier";
import { SupplierLedgerEntry } from "@/models/SupplierLedgerEntry";
import { SupplierPayment } from "@/models/SupplierPayment";
import { logBusinessActivity } from "./rbac";
import {
  getNextSequenceNumber,
  roundMoney,
  withDbTransaction,
} from "./transactions";

export async function recordCustomerPayment(params: {
  businessId: mongoose.Types.ObjectId | string;
  customerId: string;
  amount: number;
  paymentMethod: "cash" | "bank_transfer" | "card" | "other";
  paymentDate?: Date;
  referenceNumber?: string;
  allocations?: { salesInvoiceId: string; amountAllocated: number }[];
  notes?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
  salesmanId?: string;
}) {
  return withDbTransaction(async (session) => {
    const amount = roundMoney(params.amount);
    if (amount <= 0) throw new Error("Payment amount must be greater than zero.");

    const customer = await Customer.findOne({
      _id: params.customerId,
      businessId: params.businessId,
    }).session(session ?? null);
    if (!customer) throw new Error("Customer not found.");

    const requestedAllocs = params.allocations ?? [];
    const totalAllocatedInput = roundMoney(
      requestedAllocs.reduce((sum, a) => sum + a.amountAllocated, 0)
    );
    if (totalAllocatedInput > amount + 0.01) {
      throw new Error("Allocated invoice total exceeds payment amount.");
    }

    const appliedAllocs: {
      salesInvoiceId: mongoose.Types.ObjectId;
      invoiceNumber: string;
      amountAllocated: number;
    }[] = [];

    let allocatedSum = 0;

    if (requestedAllocs.length > 0) {
      for (const reqAlloc of requestedAllocs) {
        const allocAmt = roundMoney(reqAlloc.amountAllocated);
        if (allocAmt <= 0) continue;

        const inv = await SalesInvoice.findOne({
          _id: reqAlloc.salesInvoiceId,
          businessId: params.businessId,
          customerId: customer._id,
        }).session(session ?? null);
        if (!inv) throw new Error("Selected sales invoice not found.");

        const apply = roundMoney(Math.min(allocAmt, inv.outstandingAmount));
        if (apply <= 0) continue;

        inv.paidAmount = roundMoney(inv.paidAmount + apply);
        inv.outstandingAmount = roundMoney(Math.max(0, inv.outstandingAmount - apply));
        inv.paymentStatus =
          inv.outstandingAmount <= 0 ? "paid" : inv.paidAmount > 0 ? "partial" : "unpaid";
        await inv.save({ session });

        await SalesOrder.updateOne(
          { _id: inv.salesOrderId, businessId: params.businessId },
          {
            $set: {
              paidAmount: inv.paidAmount,
              outstandingAmount: inv.outstandingAmount,
              paymentStatus: inv.paymentStatus,
            },
          },
          session ? { session } : undefined
        );

        appliedAllocs.push({
          salesInvoiceId: inv._id,
          invoiceNumber: inv.invoiceNumber,
          amountAllocated: apply,
        });
        allocatedSum = roundMoney(allocatedSum + apply);
      }
    } else {
      // Auto-FIFO allocate to oldest outstanding invoices when no manual selection is passed
      let remaining = amount;
      const openInvoices = await SalesInvoice.find({
        businessId: params.businessId,
        customerId: customer._id,
        outstandingAmount: { $gt: 0 },
      })
        .sort({ invoiceDate: 1, createdAt: 1 })
        .session(session ?? null);

      for (const inv of openInvoices) {
        if (remaining <= 0) break;
        const apply = roundMoney(Math.min(remaining, inv.outstandingAmount));
        if (apply <= 0) continue;

        inv.paidAmount = roundMoney(inv.paidAmount + apply);
        inv.outstandingAmount = roundMoney(Math.max(0, inv.outstandingAmount - apply));
        inv.paymentStatus =
          inv.outstandingAmount <= 0 ? "paid" : inv.paidAmount > 0 ? "partial" : "unpaid";
        await inv.save({ session });

        await SalesOrder.updateOne(
          { _id: inv.salesOrderId, businessId: params.businessId },
          {
            $set: {
              paidAmount: inv.paidAmount,
              outstandingAmount: inv.outstandingAmount,
              paymentStatus: inv.paymentStatus,
            },
          },
          session ? { session } : undefined
        );

        appliedAllocs.push({
          salesInvoiceId: inv._id,
          invoiceNumber: inv.invoiceNumber,
          amountAllocated: apply,
        });
        allocatedSum = roundMoney(allocatedSum + apply);
        remaining = roundMoney(remaining - apply);
      }
    }

    const receiptNumber = await getNextSequenceNumber(
      params.businessId,
      "customer_payment",
      "CPY",
      session
    );

    const newBalance = roundMoney(customer.currentBalance - amount);
    customer.currentBalance = newBalance;
    await customer.save({ session });

    const payDate = params.paymentDate ?? new Date();
    const unallocatedAmount = roundMoney(Math.max(0, amount - allocatedSum));

    const [payment] = await CustomerPayment.create(
      [
        {
          businessId: params.businessId,
          receiptNumber,
          customerId: customer._id,
          salesmanId: params.salesmanId ?? params.userId,
          amount,
          paymentMethod: params.paymentMethod,
          paymentDate: payDate,
          referenceNumber: params.referenceNumber,
          allocations: appliedAllocs,
          unallocatedAmount,
          notes: params.notes,
          recordedBy: params.userId,
          recordedByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await CustomerLedgerEntry.create(
      [
        {
          businessId: params.businessId,
          customerId: customer._id,
          entryType: "payment",
          debit: 0,
          credit: amount,
          runningBalance: newBalance,
          referenceType: "CustomerPayment",
          referenceId: String(payment._id),
          referenceNumber: receiptNumber,
          description: `Customer payment ${receiptNumber} (${params.paymentMethod})`,
          entryDate: payDate,
          createdBy: params.userId,
        },
      ],
      session ? { session } : undefined
    );

    const txNum = await getNextSequenceNumber(
      params.businessId,
      "fin_tx",
      "FTX",
      session
    );
    await FinancialTransaction.create(
      [
        {
          businessId: params.businessId,
          transactionNumber: txNum,
          entryType: "customer_payment",
          direction: "credit",
          amount,
          accountScope: "cash_bank",
          partyType: "customer",
          partyId: customer._id,
          partyName: customer.shopName,
          referenceType: "CustomerPayment",
          referenceId: String(payment._id),
          referenceNumber: receiptNumber,
          description: `Payment ${receiptNumber} from ${customer.shopName}`,
          transactionDate: payDate,
          createdBy: params.userId,
          createdByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: "customer_payment.recorded",
      resourceType: "CustomerPayment",
      resourceId: String(payment._id),
      details: { receiptNumber, customer: customer.shopName, amount },
      session,
    });

    return payment;
  });
}

export async function recordSupplierPayment(params: {
  businessId: mongoose.Types.ObjectId | string;
  supplierId: string;
  amount: number;
  paymentMethod: "cash" | "bank_transfer" | "card" | "other";
  paymentDate?: Date;
  referenceNumber?: string;
  allocations?: { purchaseId: string; amountAllocated: number }[];
  notes?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const amount = roundMoney(params.amount);
    if (amount <= 0) throw new Error("Payment amount must be greater than zero.");

    const supplier = await Supplier.findOne({
      _id: params.supplierId,
      businessId: params.businessId,
    }).session(session ?? null);
    if (!supplier) throw new Error("Supplier not found.");

    const requestedAllocs = params.allocations ?? [];
    const totalAlloc = roundMoney(
      requestedAllocs.reduce((sum, a) => sum + a.amountAllocated, 0)
    );
    if (totalAlloc > amount + 0.01) {
      throw new Error("Allocated purchase total exceeds payment amount.");
    }

    const appliedAllocs: {
      purchaseId: mongoose.Types.ObjectId;
      invoiceNumber: string;
      amountAllocated: number;
    }[] = [];

    let allocatedSum = 0;

    if (requestedAllocs.length > 0) {
      for (const reqAlloc of requestedAllocs) {
        const allocAmt = roundMoney(reqAlloc.amountAllocated);
        if (allocAmt <= 0) continue;

        const pur = await Purchase.findOne({
          _id: reqAlloc.purchaseId,
          businessId: params.businessId,
          supplierId: supplier._id,
          status: "confirmed",
        }).session(session ?? null);
        if (!pur) throw new Error("Confirmed purchase invoice not found.");

        const apply = roundMoney(Math.min(allocAmt, pur.remainingPayable));
        if (apply <= 0) continue;

        pur.paidAmount = roundMoney(pur.paidAmount + apply);
        pur.remainingPayable = roundMoney(Math.max(0, pur.remainingPayable - apply));
        pur.paymentStatus =
          pur.remainingPayable <= 0
            ? "paid"
            : pur.paidAmount > 0
            ? "partial"
            : "unpaid";
        await pur.save({ session });

        appliedAllocs.push({
          purchaseId: pur._id,
          invoiceNumber: pur.invoiceNumber,
          amountAllocated: apply,
        });
        allocatedSum = roundMoney(allocatedSum + apply);
      }
    } else {
      let remaining = amount;
      const openPurchases = await Purchase.find({
        businessId: params.businessId,
        supplierId: supplier._id,
        status: "confirmed",
        remainingPayable: { $gt: 0 },
      })
        .sort({ purchaseDate: 1, createdAt: 1 })
        .session(session ?? null);

      for (const pur of openPurchases) {
        if (remaining <= 0) break;
        const apply = roundMoney(Math.min(remaining, pur.remainingPayable));
        if (apply <= 0) continue;

        pur.paidAmount = roundMoney(pur.paidAmount + apply);
        pur.remainingPayable = roundMoney(Math.max(0, pur.remainingPayable - apply));
        pur.paymentStatus =
          pur.remainingPayable <= 0
            ? "paid"
            : pur.paidAmount > 0
            ? "partial"
            : "unpaid";
        await pur.save({ session });

        appliedAllocs.push({
          purchaseId: pur._id,
          invoiceNumber: pur.invoiceNumber,
          amountAllocated: apply,
        });
        allocatedSum = roundMoney(allocatedSum + apply);
        remaining = roundMoney(remaining - apply);
      }
    }

    const receiptNumber = await getNextSequenceNumber(
      params.businessId,
      "supplier_payment",
      "SPY",
      session
    );

    const newPayable = roundMoney(supplier.currentPayable - amount);
    supplier.currentPayable = newPayable;
    await supplier.save({ session });

    const payDate = params.paymentDate ?? new Date();
    const unallocatedAmount = roundMoney(Math.max(0, amount - allocatedSum));

    const [payment] = await SupplierPayment.create(
      [
        {
          businessId: params.businessId,
          receiptNumber,
          supplierId: supplier._id,
          amount,
          paymentMethod: params.paymentMethod,
          paymentDate: payDate,
          referenceNumber: params.referenceNumber,
          allocations: appliedAllocs,
          unallocatedAmount,
          notes: params.notes,
          recordedBy: params.userId,
          recordedByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await SupplierLedgerEntry.create(
      [
        {
          businessId: params.businessId,
          supplierId: supplier._id,
          entryType: "payment",
          debit: amount,
          credit: 0,
          runningBalance: newPayable,
          referenceType: "SupplierPayment",
          referenceId: String(payment._id),
          referenceNumber: receiptNumber,
          description: `Supplier payment ${receiptNumber} (${params.paymentMethod})`,
          entryDate: payDate,
          createdBy: params.userId,
        },
      ],
      session ? { session } : undefined
    );

    const txNum = await getNextSequenceNumber(
      params.businessId,
      "fin_tx",
      "FTX",
      session
    );
    await FinancialTransaction.create(
      [
        {
          businessId: params.businessId,
          transactionNumber: txNum,
          entryType: "supplier_payment",
          direction: "debit",
          amount,
          accountScope: "cash_bank",
          partyType: "supplier",
          partyId: supplier._id,
          partyName: supplier.name,
          referenceType: "SupplierPayment",
          referenceId: String(payment._id),
          referenceNumber: receiptNumber,
          description: `Payment ${receiptNumber} to ${supplier.name}`,
          transactionDate: payDate,
          createdBy: params.userId,
          createdByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: "supplier_payment.recorded",
      resourceType: "SupplierPayment",
      resourceId: String(payment._id),
      details: { receiptNumber, supplier: supplier.name, amount },
      session,
    });

    return payment;
  });
}

export async function recordBusinessExpense(params: {
  businessId: mongoose.Types.ObjectId | string;
  categoryId?: string;
  categoryName?: string;
  amount: number;
  expenseDate?: Date;
  paymentMethod: "cash" | "bank_transfer" | "card" | "other";
  description: string;
  referenceNumber?: string;
  receiptUrl?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const amount = roundMoney(params.amount);
    if (amount <= 0) throw new Error("Expense amount must be > 0.");

    let catName = params.categoryName?.trim() || "General";
    let catId: mongoose.Types.ObjectId | undefined;
    if (params.categoryId) {
      const cat = await ExpenseCategory.findOne({
        _id: params.categoryId,
        businessId: params.businessId,
      })
        .session(session ?? null)
        .lean();
      if (cat) {
        catName = cat.name;
        catId = cat._id;
      }
    }

    const expenseNumber = await getNextSequenceNumber(
      params.businessId,
      "expense",
      "EXP",
      session
    );
    const expDate = params.expenseDate ?? new Date();

    const [expense] = await Expense.create(
      [
        {
          businessId: params.businessId,
          expenseNumber,
          categoryId: catId,
          categoryName: catName,
          amount,
          expenseDate: expDate,
          paymentMethod: params.paymentMethod,
          description: params.description.trim(),
          referenceNumber: params.referenceNumber,
          receiptUrl: params.receiptUrl,
          status: "posted",
          recordedBy: params.userId,
          recordedByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    const txNum = await getNextSequenceNumber(
      params.businessId,
      "fin_tx",
      "FTX",
      session
    );
    await FinancialTransaction.create(
      [
        {
          businessId: params.businessId,
          transactionNumber: txNum,
          entryType: "expense",
          direction: "debit",
          amount,
          accountScope: "expense",
          referenceType: "Expense",
          referenceId: String(expense._id),
          referenceNumber: expenseNumber,
          description: `Expense ${expenseNumber}: ${catName} — ${params.description.trim()}`,
          transactionDate: expDate,
          createdBy: params.userId,
          createdByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: "expense.posted",
      resourceType: "Expense",
      resourceId: String(expense._id),
      details: { expenseNumber, category: catName, amount },
      session,
    });

    return expense;
  });
}

export async function reverseBusinessExpense(params: {
  businessId: mongoose.Types.ObjectId | string;
  expenseId: string;
  reason: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const expense = await Expense.findOne({
      _id: params.expenseId,
      businessId: params.businessId,
    }).session(session ?? null);

    if (!expense) throw new Error("Expense not found.");
    if (expense.status === "reversed") {
      throw new Error("This expense has already been reversed.");
    }

    expense.status = "reversed";
    expense.reversedReason = params.reason.trim();
    expense.reversedBy = new mongoose.Types.ObjectId(String(params.userId));
    expense.reversedAt = new Date();
    await expense.save({ session });

    const txNum = await getNextSequenceNumber(
      params.businessId,
      "fin_tx",
      "FTX",
      session
    );
    await FinancialTransaction.create(
      [
        {
          businessId: params.businessId,
          transactionNumber: txNum,
          entryType: "expense_reversal",
          direction: "credit",
          amount: expense.amount,
          accountScope: "expense",
          referenceType: "Expense",
          referenceId: String(expense._id),
          referenceNumber: expense.expenseNumber,
          description: `Reversal of ${expense.expenseNumber}: ${params.reason.trim()}`,
          transactionDate: new Date(),
          createdBy: params.userId,
          createdByName: params.userName,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: "expense.reversed",
      resourceType: "Expense",
      resourceId: String(expense._id),
      details: {
        expenseNumber: expense.expenseNumber,
        amount: expense.amount,
        reason: params.reason.trim(),
      },
      session,
    });

    return expense;
  });
}

export async function recordSalesmanHandover(params: {
  businessId: mongoose.Types.ObjectId | string;
  salesmanId: string;
  salesmanName: string;
  amount: number;
  paymentMethod: "cash" | "bank_transfer";
  referenceNumber?: string;
  notes?: string;
  userId: mongoose.Types.ObjectId | string;
  userEmail: string;
}) {
  const handoverNumber = await getNextSequenceNumber(
    params.businessId,
    "handover",
    "HND"
  );
  const handover = await SalesmanHandover.create({
    businessId: params.businessId,
    handoverNumber,
    salesmanId: params.salesmanId,
    salesmanName: params.salesmanName,
    amount: roundMoney(params.amount),
    handoverDate: new Date(),
    paymentMethod: params.paymentMethod,
    referenceNumber: params.referenceNumber,
    notes: params.notes,
    status: "pending",
    createdBy: params.userId,
  });

  await Notification.create({
    businessId: params.businessId,
    targetRole: "owner",
    type: "handover_submitted",
    title: `Cash Handover ${handoverNumber} Submitted`,
    message: `${params.salesmanName} submitted a ${params.paymentMethod.replace("_", " ")} handover of ${handover.amount}.`,
    linkHref: "/app/salesmen/payments",
  });

  await logBusinessActivity({
    businessId: params.businessId,
    actorUserId: params.userId,
    actorEmail: params.userEmail,
    action: "salesman_handover.submitted",
    resourceType: "SalesmanHandover",
    resourceId: String(handover._id),
    details: { handoverNumber, amount: handover.amount },
  });

  return handover;
}

export async function reviewSalesmanHandover(params: {
  businessId: mongoose.Types.ObjectId | string;
  handoverId: string;
  decision: "approved" | "rejected";
  reviewNotes?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const handover = await SalesmanHandover.findOneAndUpdate(
      {
        _id: params.handoverId,
        businessId: params.businessId,
        status: "pending",
      },
      {
        $set: {
          status: params.decision,
          reviewedBy: new mongoose.Types.ObjectId(String(params.userId)),
          reviewedByName: params.userName,
          reviewNotes: params.reviewNotes?.trim(),
          reviewedAt: new Date(),
        },
      },
      { new: true, session }
    );

    if (!handover) {
      const existing = await SalesmanHandover.findOne({
        _id: params.handoverId,
        businessId: params.businessId,
      })
        .session(session ?? null)
        .lean();
      if (!existing) throw new Error("Handover record not found.");
      throw new Error(`Handover ${existing.handoverNumber} is already ${existing.status}.`);
    }

    if (params.decision === "approved") {
      const txNum = await getNextSequenceNumber(
        params.businessId,
        "fin_tx",
        "FTX",
        session
      );
      await FinancialTransaction.create(
        [
          {
            businessId: params.businessId,
            transactionNumber: txNum,
            entryType: "salesman_handover",
            direction: "credit",
            amount: handover.amount,
            accountScope: "cash_bank",
            partyType: "salesman",
            partyId: handover.salesmanId,
            partyName: handover.salesmanName,
            referenceType: "SalesmanHandover",
            referenceId: String(handover._id),
            referenceNumber: handover.handoverNumber,
            description: `Approved salesman cash handover ${handover.handoverNumber} (${handover.salesmanName})`,
            transactionDate: new Date(),
            createdBy: params.userId,
            createdByName: params.userName,
          },
        ],
        session ? { session } : undefined
      );
    }

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: `salesman_handover.${params.decision}`,
      resourceType: "SalesmanHandover",
      resourceId: String(handover._id),
      details: { handoverNumber: handover.handoverNumber, amount: handover.amount },
      session,
    });

    return handover;
  });
}
