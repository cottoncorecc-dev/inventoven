import mongoose from "mongoose";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { PurchaseOrder } from "@/models/PurchaseOrder";
import { PurchaseReceipt } from "@/models/PurchaseReceipt";
import { Supplier } from "@/models/Supplier";
import { SupplierLedgerEntry } from "@/models/SupplierLedgerEntry";
import { SupplierPayment } from "@/models/SupplierPayment";
import { FinancialTransaction } from "@/models/FinancialTransaction";
import { createInventoryBatch } from "./inventory";
import { logBusinessActivity } from "./rbac";
import {
  getNextSequenceNumber,
  roundMoney,
  roundQty,
  withDbTransaction,
} from "./transactions";

export interface PurchaseLineInput {
  productId: string;
  quantity: number;
  unitCost: number;
  discount?: number;
  tax?: number;
}

export async function createOrConfirmPurchase(params: {
  businessId: mongoose.Types.ObjectId | string;
  supplierId: string;
  invoiceNumber?: string;
  purchaseDate?: Date;
  dueDate?: Date;
  items: PurchaseLineInput[];
  shippingCost?: number;
  otherCosts?: number;
  paidAmount?: number;
  paymentMethod?: "cash" | "bank_transfer" | "card" | "credit" | "other";
  notes?: string;
  attachmentUrl?: string;
  status: "draft" | "confirmed";
  purchaseOrderId?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  return withDbTransaction(async (session) => {
    const supplier = await Supplier.findOne({
      _id: params.supplierId,
      businessId: params.businessId,
    }).session(session ?? null);
    if (!supplier) throw new Error("Supplier not found.");

    if (!params.items.length) {
      throw new Error("At least one product line is required.");
    }

    const productIds = params.items.map((i) => i.productId);
    const products = await Product.find({
      _id: { $in: productIds },
      businessId: params.businessId,
    })
      .session(session ?? null)
      .lean();

    const prodMap = new Map(products.map((p) => [String(p._id), p]));

    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;

    const preparedLines = params.items.map((line) => {
      const prod = prodMap.get(String(line.productId));
      if (!prod) throw new Error("One or more selected products were not found.");
      const qty = roundQty(line.quantity);
      const unitCost = roundMoney(line.unitCost);
      const discount = roundMoney(line.discount ?? 0);
      const tax = roundMoney(line.tax ?? 0);
      if (qty <= 0) throw new Error(`Quantity for ${prod.name} must be > 0.`);
      const baseAmount = roundMoney(qty * unitCost);
      const lineTotal = roundMoney(Math.max(0, baseAmount - discount + tax));

      subtotal = roundMoney(subtotal + baseAmount);
      discountTotal = roundMoney(discountTotal + discount);
      taxTotal = roundMoney(taxTotal + tax);

      return {
        prod,
        qty,
        unitCost,
        discount,
        tax,
        lineTotal,
      };
    });

    const shippingCost = roundMoney(params.shippingCost ?? 0);
    const otherCosts = roundMoney(params.otherCosts ?? 0);
    const totalExtraCost = roundMoney(shippingCost + otherCosts);
    const linesSum = roundMoney(
      preparedLines.reduce((acc, l) => acc + l.lineTotal, 0)
    );
    const totalAmount = roundMoney(linesSum + totalExtraCost);
    const paidAmount = roundMoney(Math.min(params.paidAmount ?? 0, totalAmount));
    const remainingPayable = roundMoney(Math.max(0, totalAmount - paidAmount));
    const paymentStatus: "unpaid" | "partial" | "paid" =
      remainingPayable <= 0 ? "paid" : paidAmount > 0 ? "partial" : "unpaid";

    const invoiceNumber =
      params.invoiceNumber?.trim().toUpperCase() ||
      (await getNextSequenceNumber(params.businessId, "purchase", "PUR", session));

    const existingInv = await Purchase.findOne({
      businessId: params.businessId,
      invoiceNumber,
    })
      .session(session ?? null)
      .lean();
    if (existingInv) {
      throw new Error(`Purchase invoice ${invoiceNumber} already exists.`);
    }

    // Allocate freight/additional costs proportionally by lineTotal (or quantity if lineTotal is 0)
    const totalQty = preparedLines.reduce((acc, l) => acc + l.qty, 0);
    let distributedSoFar = 0;
    const computedItems = preparedLines.map((line, idx) => {
      let allocatedExtra = 0;
      if (totalExtraCost > 0) {
        if (idx === preparedLines.length - 1) {
          allocatedExtra = roundMoney(totalExtraCost - distributedSoFar);
        } else {
          const share =
            linesSum > 0 ? line.lineTotal / linesSum : line.qty / Math.max(totalQty, 1);
          allocatedExtra = roundMoney(totalExtraCost * share);
          distributedSoFar = roundMoney(distributedSoFar + allocatedExtra);
        }
      }
      const effectiveUnitBase = roundMoney(line.lineTotal / line.qty);
      const landedUnitCost = roundMoney(effectiveUnitBase + allocatedExtra / line.qty);
      return {
        productId: line.prod._id,
        productName: line.prod.name,
        sku: line.prod.sku,
        quantity: line.qty,
        unitCost: line.unitCost,
        discount: line.discount,
        tax: line.tax,
        allocatedExtraCost: allocatedExtra,
        landedUnitCost,
        lineTotal: line.lineTotal,
        sellingPriceRef: line.prod.defaultSellingPrice,
      };
    });

    const purchaseDate = params.purchaseDate ?? new Date();

    const [purchase] = await Purchase.create(
      [
        {
          businessId: params.businessId,
          purchaseOrderId: params.purchaseOrderId,
          supplierId: supplier._id,
          invoiceNumber,
          purchaseDate,
          dueDate: params.dueDate,
          status: params.status,
          items: computedItems.map((c) => ({
            productId: c.productId,
            productName: c.productName,
            sku: c.sku,
            quantity: c.quantity,
            unitCost: c.unitCost,
            discount: c.discount,
            tax: c.tax,
            allocatedExtraCost: c.allocatedExtraCost,
            landedUnitCost: c.landedUnitCost,
            lineTotal: c.lineTotal,
          })),
          shippingCost,
          otherCosts,
          subtotal,
          discountTotal,
          taxTotal,
          totalAmount,
          paidAmount: params.status === "confirmed" ? paidAmount : 0,
          remainingPayable: params.status === "confirmed" ? remainingPayable : totalAmount,
          paymentMethod: params.paymentMethod ?? "credit",
          paymentStatus: params.status === "confirmed" ? paymentStatus : "unpaid",
          notes: params.notes,
          attachmentUrl: params.attachmentUrl,
          createdBy: params.userId,
          confirmedBy: params.status === "confirmed" ? params.userId : undefined,
          confirmedAt: params.status === "confirmed" ? new Date() : undefined,
        },
      ],
      session ? { session } : undefined
    );

    if (params.status === "confirmed") {
      const receiptNumber = await getNextSequenceNumber(
        params.businessId,
        "purchase_receipt",
        "GRN",
        session
      );

      const receiptItems: {
        productId: mongoose.Types.ObjectId;
        productName: string;
        qtyReceived: number;
        batchId: mongoose.Types.ObjectId;
        batchNumber: string;
        landedUnitCost: number;
      }[] = [];

      for (let i = 0; i < computedItems.length; i++) {
        const line = computedItems[i];
        const batch = await createInventoryBatch({
          businessId: params.businessId,
          productId: line.productId,
          supplierId: supplier._id,
          purchaseId: purchase._id,
          purchaseInvoiceNumber: invoiceNumber,
          sourceType: "purchase",
          receivedAt: purchaseDate,
          quantity: line.quantity,
          unitPurchaseCost: roundMoney(line.lineTotal / line.quantity),
          allocatedAdditionalCost: line.allocatedExtraCost,
          sellingPriceReference: line.sellingPriceRef,
          referenceType: "Purchase",
          referenceId: String(purchase._id),
          referenceNumber: invoiceNumber,
          reason: `Purchase receipt ${receiptNumber}`,
          performedBy: params.userId,
          performedByName: params.userName,
          session,
        });

        purchase.items[i].batchId = batch._id;
        purchase.items[i].batchNumber = batch.batchNumber;

        receiptItems.push({
          productId: line.productId,
          productName: line.productName,
          qtyReceived: line.quantity,
          batchId: batch._id,
          batchNumber: batch.batchNumber,
          landedUnitCost: batch.landedUnitCost,
        });
      }

      const [receipt] = await PurchaseReceipt.create(
        [
          {
            businessId: params.businessId,
            receiptNumber,
            purchaseId: purchase._id,
            purchaseOrderId: params.purchaseOrderId,
            supplierId: supplier._id,
            receivedAt: purchaseDate,
            receivedBy: params.userId,
            receivedByName: params.userName,
            items: receiptItems,
            notes: params.notes,
          },
        ],
        session ? { session } : undefined
      );

      // Link receipt back to created batches
      await Promise.all(
        receiptItems.map((ri) =>
          mongoose
            .model("InventoryBatch")
            .updateOne(
              { _id: ri.batchId },
              { $set: { purchaseReceiptId: receipt._id } },
              session ? { session } : undefined
            )
        )
      );

      await purchase.save({ session });

      // Update supplier payable + ledger
      const balanceAfterBill = roundMoney(supplier.currentPayable + totalAmount);
      supplier.currentPayable = balanceAfterBill;

      await SupplierLedgerEntry.create(
        [
          {
            businessId: params.businessId,
            supplierId: supplier._id,
            entryType: "purchase_bill",
            debit: 0,
            credit: totalAmount,
            runningBalance: balanceAfterBill,
            referenceType: "Purchase",
            referenceId: String(purchase._id),
            referenceNumber: invoiceNumber,
            description: `Purchase invoice ${invoiceNumber}`,
            entryDate: purchaseDate,
            createdBy: params.userId,
          },
        ],
        session ? { session } : undefined
      );

      const txNumberBill = await getNextSequenceNumber(
        params.businessId,
        "fin_tx",
        "FTX",
        session
      );
      await FinancialTransaction.create(
        [
          {
            businessId: params.businessId,
            transactionNumber: txNumberBill,
            entryType: "purchase_bill",
            direction: "credit",
            amount: totalAmount,
            accountScope: "payable",
            partyType: "supplier",
            partyId: supplier._id,
            partyName: supplier.name,
            referenceType: "Purchase",
            referenceId: String(purchase._id),
            referenceNumber: invoiceNumber,
            description: `Confirmed purchase ${invoiceNumber} from ${supplier.name}`,
            transactionDate: purchaseDate,
            createdBy: params.userId,
            createdByName: params.userName,
          },
        ],
        session ? { session } : undefined
      );

      if (paidAmount > 0) {
        const payReceiptNum = await getNextSequenceNumber(
          params.businessId,
          "supplier_payment",
          "SPY",
          session
        );
        const balanceAfterPayment = roundMoney(balanceAfterBill - paidAmount);
        supplier.currentPayable = balanceAfterPayment;

        const [spay] = await SupplierPayment.create(
          [
            {
              businessId: params.businessId,
              receiptNumber: payReceiptNum,
              supplierId: supplier._id,
              amount: paidAmount,
              paymentMethod:
                params.paymentMethod === "credit"
                  ? "cash"
                  : params.paymentMethod ?? "cash",
              paymentDate: purchaseDate,
              allocations: [
                {
                  purchaseId: purchase._id,
                  invoiceNumber,
                  amountAllocated: paidAmount,
                },
              ],
              unallocatedAmount: 0,
              notes: `Initial payment with purchase ${invoiceNumber}`,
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
              debit: paidAmount,
              credit: 0,
              runningBalance: balanceAfterPayment,
              referenceType: "SupplierPayment",
              referenceId: String(spay._id),
              referenceNumber: payReceiptNum,
              description: `Payment for ${invoiceNumber}`,
              entryDate: purchaseDate,
              createdBy: params.userId,
            },
          ],
          session ? { session } : undefined
        );

        const txNumberPay = await getNextSequenceNumber(
          params.businessId,
          "fin_tx",
          "FTX",
          session
        );
        await FinancialTransaction.create(
          [
            {
              businessId: params.businessId,
              transactionNumber: txNumberPay,
              entryType: "supplier_payment",
              direction: "debit",
              amount: paidAmount,
              accountScope: "cash_bank",
              partyType: "supplier",
              partyId: supplier._id,
              partyName: supplier.name,
              referenceType: "SupplierPayment",
              referenceId: String(spay._id),
              referenceNumber: payReceiptNum,
              description: `Supplier payment ${payReceiptNum} to ${supplier.name}`,
              transactionDate: purchaseDate,
              createdBy: params.userId,
              createdByName: params.userName,
            },
          ],
          session ? { session } : undefined
        );
      }

      await supplier.save({ session });
    }

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.userId,
      actorEmail: params.userEmail,
      action:
        params.status === "confirmed" ? "purchase.confirmed" : "purchase.draft_saved",
      resourceType: "Purchase",
      resourceId: String(purchase._id),
      details: {
        invoiceNumber,
        supplier: supplier.name,
        totalAmount,
        status: params.status,
      },
      session,
    });

    return purchase;
  });
}

export async function receivePurchaseOrderDelivery(params: {
  businessId: mongoose.Types.ObjectId | string;
  purchaseOrderId: string;
  deliveries: { productId: string; qtyReceivedNow: number }[];
  shippingCost?: number;
  otherCosts?: number;
  paidAmount?: number;
  paymentMethod?: "cash" | "bank_transfer" | "card" | "credit" | "other";
  notes?: string;
  userId: mongoose.Types.ObjectId | string;
  userName: string;
  userEmail: string;
}) {
  const po = await PurchaseOrder.findOne({
    _id: params.purchaseOrderId,
    businessId: params.businessId,
  }).lean();
  if (!po) throw new Error("Purchase order not found.");
  if (po.status === "cancelled" || po.status === "completed") {
    throw new Error(`Cannot receive goods for a ${po.status} purchase order.`);
  }

  const purchaseLines: PurchaseLineInput[] = [];
  for (const d of params.deliveries) {
    const qtyNow = roundQty(d.qtyReceivedNow);
    if (qtyNow <= 0) continue;
    const poItem = po.items.find((i) => String(i.productId) === String(d.productId));
    if (!poItem) throw new Error("Product not in purchase order.");
    const remaining = roundQty(poItem.orderedQty - poItem.receivedQty);
    if (qtyNow > remaining + 0.0001) {
      throw new Error(
        `Delivery qty (${qtyNow}) exceeds outstanding PO qty (${remaining}) for ${poItem.productName}.`
      );
    }
    const ratio = qtyNow / poItem.orderedQty;
    purchaseLines.push({
      productId: String(poItem.productId),
      quantity: qtyNow,
      unitCost: poItem.unitCost,
      discount: roundMoney(poItem.discount * ratio),
      tax: roundMoney(poItem.tax * ratio),
    });
  }

  if (purchaseLines.length === 0) {
    throw new Error("Enter a received quantity greater than 0 for at least one item.");
  }

  const purchase = await createOrConfirmPurchase({
    businessId: params.businessId,
    supplierId: String(po.supplierId),
    purchaseOrderId: String(po._id),
    items: purchaseLines,
    shippingCost: params.shippingCost ?? 0,
    otherCosts: params.otherCosts ?? 0,
    paidAmount: params.paidAmount ?? 0,
    paymentMethod: params.paymentMethod ?? "credit",
    notes: params.notes ?? `Goods receipt against PO ${po.poNumber}`,
    status: "confirmed",
    userId: params.userId,
    userName: params.userName,
    userEmail: params.userEmail,
  });

  // Update PO received quantities & status
  const poDoc = await PurchaseOrder.findById(po._id);
  if (poDoc) {
    for (const d of params.deliveries) {
      const qtyNow = roundQty(d.qtyReceivedNow);
      if (qtyNow <= 0) continue;
      const item = poDoc.items.find(
        (i) => String(i.productId) === String(d.productId)
      );
      if (item) {
        item.receivedQty = roundQty(item.receivedQty + qtyNow);
      }
    }
    const allDone = poDoc.items.every(
      (i) => i.receivedQty + 0.0001 >= i.orderedQty
    );
    poDoc.status = allDone ? "completed" : "partial";
    await poDoc.save();
  }

  return purchase;
}
