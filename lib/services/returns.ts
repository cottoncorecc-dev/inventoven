import mongoose from "mongoose";
import { BatchAllocation } from "@/models/BatchAllocation";
import { Customer } from "@/models/Customer";
import { CustomerLedgerEntry } from "@/models/CustomerLedgerEntry";
import { DamagedStock } from "@/models/DamagedStock";
import { FinancialTransaction } from "@/models/FinancialTransaction";
import { InventoryBatch } from "@/models/InventoryBatch";
import { Notification } from "@/models/Notification";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesReturn } from "@/models/SalesReturn";
import { StockMovement } from "@/models/StockMovement";
import { createInventoryBatch } from "./inventory";
import { logBusinessActivity } from "./rbac";
import {
  getNextSequenceNumber,
  roundMoney,
  roundQty,
  withDbTransaction,
} from "./transactions";

export interface ReturnLineInput {
  productId: string;
  quantityReturned: number;
  reason:
    | "damaged"
    | "expired"
    | "wrong_product"
    | "excess_quantity"
    | "defective"
    | "other";
  condition: "resalable" | "damaged" | "expired" | "inspection_required";
}

export async function submitSalesReturn(params: {
  businessId: mongoose.Types.ObjectId | string;
  customerId: string;
  salesInvoiceId: string;
  items: ReturnLineInput[];
  settlementType: "credit_note" | "refund" | "outstanding_adjustment";
  notes?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const invoice = await SalesInvoice.findOne({
      _id: params.salesInvoiceId,
      businessId: params.businessId,
      customerId: params.customerId,
    })
      .session(session ?? null)
      .lean();

    if (!invoice) {
      throw new Error("Sales invoice not found for selected customer.");
    }

    const priorReturns = await SalesReturn.find({
      businessId: params.businessId,
      salesInvoiceId: invoice._id,
      status: { $in: ["requested", "pending_review", "approved", "completed"] },
    })
      .session(session ?? null)
      .lean();

    const alreadyReturnedByProduct = new Map<string, number>();
    for (const pr of priorReturns) {
      for (const item of pr.items) {
        const pid = String(item.productId);
        alreadyReturnedByProduct.set(
          pid,
          roundQty((alreadyReturnedByProduct.get(pid) ?? 0) + item.quantityReturned)
        );
      }
    }

    let totalReturnAmount = 0;
    const preparedItems = params.items.map((line) => {
      const invLine = invoice.items.find(
        (i) => String(i.productId) === String(line.productId)
      );
      if (!invLine) {
        throw new Error("Returned product does not belong to selected invoice.");
      }

      const qtyRet = roundQty(line.quantityReturned);
      if (qtyRet <= 0) {
        throw new Error(`Return quantity for ${invLine.productName} must be > 0.`);
      }

      const prevRet = alreadyReturnedByProduct.get(String(invLine.productId)) ?? 0;
      const eligible = roundQty(invLine.quantity - prevRet);
      if (qtyRet > eligible + 0.0001) {
        throw new Error(
          `Return qty (${qtyRet}) exceeds eligible remaining qty (${eligible}) for ${invLine.productName}.`
        );
      }

      const unitPriceEffective = roundMoney(invLine.lineTotal / invLine.quantity);
      const lineReturnAmount = roundMoney(qtyRet * unitPriceEffective);
      totalReturnAmount = roundMoney(totalReturnAmount + lineReturnAmount);

      return {
        productId: invLine.productId,
        productName: invLine.productName,
        sku: invLine.sku,
        quantityReturned: qtyRet,
        unitPrice: unitPriceEffective,
        lineReturnAmount,
        reason: line.reason,
        condition: line.condition,
        batchAllocationsReversed: [],
      };
    });

    if (preparedItems.length === 0) {
      throw new Error("Select at least one item to return.");
    }

    const returnNumber = await getNextSequenceNumber(
      params.businessId,
      "sales_return",
      "RET",
      session
    );

    const [ret] = await SalesReturn.create(
      [
        {
          businessId: params.businessId,
          returnNumber,
          customerId: invoice.customerId,
          salesInvoiceId: invoice._id,
          invoiceNumber: invoice.invoiceNumber,
          salesOrderId: invoice.salesOrderId,
          returnDate: new Date(),
          status: "pending_review",
          items: preparedItems,
          totalReturnAmount,
          totalCogsReversed: 0,
          settlementType: params.settlementType,
          notes: params.notes,
          createdBy: params.userId,
        },
      ],
      session ? { session } : undefined
    );

    await Notification.create(
      [
        {
          businessId: params.businessId,
          targetRole: "owner",
          type: "return_requested",
          title: `Sales Return ${returnNumber} Pending`,
          message: `Return request of ${totalReturnAmount} against invoice ${invoice.invoiceNumber} awaits approval.`,
          linkHref: "/app/returns/pending",
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action: "sales_return.submitted",
      resourceType: "SalesReturn",
      resourceId: String(ret._id),
      details: {
        returnNumber,
        invoiceNumber: invoice.invoiceNumber,
        totalReturnAmount,
      },
      session,
    });

    return ret;
  });
}

export async function reviewSalesReturn(params: {
  businessId: mongoose.Types.ObjectId | string;
  returnId: string;
  decision: "approved" | "rejected";
  decisionNote?: string;
  reviewerId: mongoose.Types.ObjectId | string;
  reviewerName: string;
  reviewerEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const ret = await SalesReturn.findOneAndUpdate(
      {
        _id: params.returnId,
        businessId: params.businessId,
        status: { $in: ["requested", "pending_review"] },
      },
      {
        $set: {
          status: params.decision === "rejected" ? "rejected" : "approved",
          reviewedBy: new mongoose.Types.ObjectId(String(params.reviewerId)),
          reviewedByName: params.reviewerName,
          reviewDecisionNote: params.decisionNote?.trim(),
          reviewedAt: new Date(),
        },
      },
      { new: true, session }
    );

    if (!ret) {
      const existing = await SalesReturn.findOne({
        _id: params.returnId,
        businessId: params.businessId,
      })
        .session(session ?? null)
        .lean();
      if (!existing) throw new Error("Sales return record not found.");
      throw new Error(`Sales return ${existing.returnNumber} is already ${existing.status}.`);
    }

    if (params.decision === "rejected") {
      await logBusinessActivity({
        businessId: params.businessId,
        actorUserId: params.reviewerId,
        actorEmail: params.reviewerEmail,
        action: "sales_return.rejected",
        resourceType: "SalesReturn",
        resourceId: String(ret._id),
        details: {
          returnNumber: ret.returnNumber,
          reason: params.decisionNote ?? "",
        },
        session,
      });

      return ret;
    }

    const [customer, invoice] = await Promise.all([
      Customer.findOne({
        _id: ret.customerId,
        businessId: params.businessId,
      }).session(session ?? null),
      SalesInvoice.findOne({
        _id: ret.salesInvoiceId,
        businessId: params.businessId,
      }).session(session ?? null),
    ]);

    if (!customer) throw new Error("Customer not found.");
    if (!invoice) throw new Error("Original invoice not found.");

    let totalCogsReversed = 0;

    for (const item of ret.items) {
      let qtyLeft = roundQty(item.quantityReturned);
      const allocations = await BatchAllocation.find({
        businessId: params.businessId,
        salesInvoiceId: invoice._id,
        productId: item.productId,
      })
        .sort({ allocatedAt: -1 })
        .session(session ?? null);

      for (const alloc of allocations) {
        if (qtyLeft <= 0) break;
        const returnableFromAlloc = roundQty(
          alloc.quantityAllocated - alloc.quantityReturned
        );
        if (returnableFromAlloc <= 0) continue;

        const take = roundQty(Math.min(qtyLeft, returnableFromAlloc));
        alloc.quantityReturned = roundQty(alloc.quantityReturned + take);
        await alloc.save({ session });

        const cogsChunk = roundMoney(take * alloc.unitLandedCost);
        totalCogsReversed = roundMoney(totalCogsReversed + cogsChunk);

        item.batchAllocationsReversed.push({
          batchId: alloc.batchId,
          batchNumber: alloc.batchNumber,
          quantity: take,
          unitCost: alloc.unitLandedCost,
          cogsReversed: cogsChunk,
        });

        // Stock treatment based on return condition
        const origBatch = await InventoryBatch.findOne({
          _id: alloc.batchId,
          businessId: params.businessId,
        }).session(session ?? null);

        if (item.condition === "resalable") {
          if (origBatch) {
            const before = origBatch.remainingQuantity;
            origBatch.remainingQuantity = roundQty(before + take);
            origBatch.status = origBatch.remainingQuantity > 0 ? "active" : "depleted";
            await origBatch.save({ session });

            await StockMovement.create(
              [
                {
                  businessId: params.businessId,
                  productId: item.productId,
                  batchId: origBatch._id,
                  batchNumber: origBatch.batchNumber,
                  movementType: "return_resalable",
                  direction: "in",
                  quantity: take,
                  quantityBefore: before,
                  quantityAfter: origBatch.remainingQuantity,
                  unitCost: origBatch.landedUnitCost,
                  referenceType: "SalesReturn",
                  referenceId: String(ret._id),
                  referenceNumber: ret.returnNumber,
                  reason: `Resalable return from ${invoice.invoiceNumber}`,
                  performedBy: params.reviewerId,
                  performedByName: params.reviewerName,
                },
              ],
              session ? { session } : undefined
            );
          } else {
            await createInventoryBatch({
              businessId: params.businessId,
              productId: item.productId,
              sourceType: "return",
              quantity: take,
              unitPurchaseCost: alloc.unitLandedCost,
              referenceType: "SalesReturn",
              referenceId: String(ret._id),
              referenceNumber: ret.returnNumber,
              reason: `Resalable return batch (${ret.returnNumber})`,
              performedBy: params.reviewerId,
              performedByName: params.reviewerName,
              session,
            });
          }
        } else {
          // Damaged, expired, or inspection stock MUST NOT increase saleable stock
          const cond =
            item.condition === "inspection_required"
              ? "inspection"
              : item.condition === "expired"
              ? "expired"
              : "damaged";
          const recNum = await getNextSequenceNumber(
            params.businessId,
            "damaged",
            "DMG",
            session
          );

          if (origBatch) {
            if (cond === "inspection") {
              origBatch.inspectionQuantity = roundQty(origBatch.inspectionQuantity + take);
            } else {
              origBatch.damagedQuantity = roundQty(origBatch.damagedQuantity + take);
            }
            await origBatch.save({ session });
          }

          await DamagedStock.create(
            [
              {
                businessId: params.businessId,
                recordNumber: recNum,
                productId: item.productId,
                batchId: origBatch?._id,
                batchNumber: origBatch?.batchNumber ?? alloc.batchNumber,
                quantity: take,
                sourceType:
                  cond === "expired"
                    ? "sales_return_expired"
                    : cond === "inspection"
                    ? "inspection"
                    : "sales_return_damaged",
                condition: cond,
                status: "approved",
                reason: `Sales return ${ret.returnNumber}: ${item.reason}`,
                recordedBy: params.reviewerId,
                recordedByName: params.reviewerName,
                reviewedBy: params.reviewerId,
                reviewedAt: new Date(),
              },
            ],
            session ? { session } : undefined
          );

          await StockMovement.create(
            [
              {
                businessId: params.businessId,
                productId: item.productId,
                batchId: origBatch?._id,
                batchNumber: alloc.batchNumber,
                movementType:
                  cond === "inspection"
                    ? "return_inspection"
                    : cond === "expired"
                    ? "return_expired"
                    : "return_damaged",
                direction: "neutral",
                quantity: take,
                quantityBefore: origBatch?.remainingQuantity ?? 0,
                quantityAfter: origBatch?.remainingQuantity ?? 0,
                unitCost: alloc.unitLandedCost,
                referenceType: "SalesReturn",
                referenceId: String(ret._id),
                referenceNumber: ret.returnNumber,
                reason: `Non-saleable return (${item.condition})`,
                performedBy: params.reviewerId,
                performedByName: params.reviewerName,
              },
            ],
            session ? { session } : undefined
          );
        }

        qtyLeft = roundQty(qtyLeft - take);
      }
    }

    ret.totalCogsReversed = totalCogsReversed;
    ret.status = "approved";
    await ret.save({ session });

    // Customer ledger & invoice outstanding credit/refund treatment
    const balanceAfterReturn = roundMoney(
      customer.currentBalance - ret.totalReturnAmount
    );
    customer.currentBalance = balanceAfterReturn;
    await customer.save({ session });

    if (invoice.outstandingAmount > 0 && ret.settlementType !== "refund") {
      const creditApplied = Math.min(invoice.outstandingAmount, ret.totalReturnAmount);
      invoice.outstandingAmount = roundMoney(
        Math.max(0, invoice.outstandingAmount - creditApplied)
      );
      if (invoice.outstandingAmount <= 0) {
        invoice.paymentStatus = "paid";
      }
      await invoice.save({ session });
    }

    await CustomerLedgerEntry.create(
      [
        {
          businessId: params.businessId,
          customerId: customer._id,
          entryType:
            ret.settlementType === "credit_note" ? "credit_note" : "sales_return",
          debit: 0,
          credit: ret.totalReturnAmount,
          runningBalance: balanceAfterReturn,
          referenceType: "SalesReturn",
          referenceId: String(ret._id),
          referenceNumber: ret.returnNumber,
          description: `Approved sales return ${ret.returnNumber} (${invoice.invoiceNumber})`,
          entryDate: new Date(),
          createdBy: params.reviewerId,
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
          entryType: "sales_return",
          direction: "credit",
          amount: ret.totalReturnAmount,
          accountScope:
            ret.settlementType === "refund" ? "cash_bank" : "receivable",
          partyType: "customer",
          partyId: customer._id,
          partyName: customer.shopName,
          referenceType: "SalesReturn",
          referenceId: String(ret._id),
          referenceNumber: ret.returnNumber,
          description: `Return ${ret.returnNumber} (COGS reversed: ${totalCogsReversed})`,
          transactionDate: new Date(),
          createdBy: params.reviewerId,
          createdByName: params.reviewerName,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.reviewerId,
      actorEmail: params.reviewerEmail,
      action: "sales_return.approved",
      resourceType: "SalesReturn",
      resourceId: String(ret._id),
      details: {
        returnNumber: ret.returnNumber,
        totalReturnAmount: ret.totalReturnAmount,
        totalCogsReversed,
      },
      session,
    });

    return ret;
  });
}
