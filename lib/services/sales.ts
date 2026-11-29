import crypto from "crypto";
import mongoose from "mongoose";
import { Business } from "@/models/Business";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Customer } from "@/models/Customer";
import { CustomerLedgerEntry } from "@/models/CustomerLedgerEntry";
import { CustomerPayment } from "@/models/CustomerPayment";
import { FinancialTransaction } from "@/models/FinancialTransaction";
import { InventoryBatch } from "@/models/InventoryBatch";
import { Notification } from "@/models/Notification";
import { OrderVerification } from "@/models/OrderVerification";
import { Product } from "@/models/Product";
import { SalesInvoice } from "@/models/SalesInvoice";
import { SalesOrder } from "@/models/SalesOrder";
import { allocateBatchesForSale } from "./inventory";
import { logBusinessActivity } from "./rbac";
import {
  getNextSequenceNumber,
  roundMoney,
  roundQty,
  withDbTransaction,
} from "./transactions";

export interface SalesLineInput {
  productId: string;
  quantity: number;
  unitPrice?: number;
  discountPercent?: number;
  taxAmount?: number;
  fifoOverride?: boolean;
  overrideBatchId?: string;
  overrideReason?: string;
}

export async function createSalesOrder(params: {
  businessId: mongoose.Types.ObjectId | string;
  customerId: string;
  salesmanId?: string;
  salesmanName?: string;
  source: "order" | "pos";
  orderDate?: Date;
  paymentTerms: "cash" | "credit";
  items: SalesLineInput[];
  initialPaidAmount?: number;
  paymentMethod?: "cash" | "bank_transfer" | "card" | "other";
  notes?: string;
  action: "draft" | "submit_verification" | "confirm_now";
  actorUserId: mongoose.Types.ObjectId | string;
  actorName: string;
  actorEmail: string;
  actorRole: "owner" | "manager" | "salesman";
}) {
  const order = await withDbTransaction(async (session) => {
    const [business, customer, membership] = await Promise.all([
      Business.findById(params.businessId).session(session ?? null).lean(),
      Customer.findOne({
        _id: params.customerId,
        businessId: params.businessId,
      })
        .session(session ?? null)
        .lean(),
      BusinessMembership.findOne({
        businessId: params.businessId,
        userId: params.actorUserId,
        status: "active",
      })
        .session(session ?? null)
        .lean(),
    ]);

    if (!business) throw new Error("Business workspace not found.");
    if (!customer) throw new Error("Selected customer/shop not found.");
    if (!params.items.length) throw new Error("Order must contain at least one item.");

    const maxDiscount =
      params.actorRole === "owner" ? 100 : membership?.maxDiscountPercent ?? 10;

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

    const preparedItems = await Promise.all(
      params.items.map(async (line) => {
        const prod = prodMap.get(String(line.productId));
        if (!prod) throw new Error("Selected product was not found.");
        const qty = roundQty(line.quantity);
        if (qty <= 0) throw new Error(`Quantity for ${prod.name} must be > 0.`);

        const unitPrice = roundMoney(line.unitPrice ?? prod.defaultSellingPrice);
        const discountPct = Number(line.discountPercent ?? 0);
        if (discountPct < 0 || discountPct > maxDiscount) {
          throw new Error(
            `Discount ${discountPct}% on ${prod.name} exceeds your authorized limit (${maxDiscount}%).`
          );
        }

        // Check stock availability when confirming or submitting
        if (params.action !== "draft" && !business.allowNegativeStock) {
          const batches = await InventoryBatch.find({
            businessId: params.businessId,
            productId: prod._id,
            remainingQuantity: { $gt: 0 },
            status: "active",
          })
            .session(session ?? null)
            .lean();
          const avail = roundQty(
            batches.reduce((s, b) => s + b.remainingQuantity, 0)
          );
          if (avail + 0.0001 < qty) {
            throw new Error(
              `Insufficient stock for ${prod.name} (Available: ${avail}, Requested: ${qty}).`
            );
          }
        }

        const gross = roundMoney(qty * unitPrice);
        const discountAmount = roundMoney((gross * discountPct) / 100);
        const taxAmount = roundMoney(line.taxAmount ?? 0);
        const lineTotal = roundMoney(Math.max(0, gross - discountAmount + taxAmount));

        subtotal = roundMoney(subtotal + gross);
        discountTotal = roundMoney(discountTotal + discountAmount);
        taxTotal = roundMoney(taxTotal + taxAmount);

        return {
          productId: prod._id,
          productName: prod.name,
          sku: prod.sku,
          quantity: qty,
          unitPrice,
          discountPercent: discountPct,
          discountAmount,
          taxAmount,
          lineTotal,
          fifoOverride: Boolean(line.fifoOverride),
          overrideBatchId: line.overrideBatchId
            ? new mongoose.Types.ObjectId(line.overrideBatchId)
            : undefined,
          overrideReason: line.overrideReason?.trim(),
        };
      })
    );

    const grandTotal = roundMoney(
      preparedItems.reduce((s, i) => s + i.lineTotal, 0)
    );
    const initialPaid =
      params.action === "confirm_now"
        ? roundMoney(Math.min(params.initialPaidAmount ?? 0, grandTotal))
        : 0;
    const unpaidPortion = roundMoney(Math.max(0, grandTotal - initialPaid));

    if (
      params.paymentTerms === "credit" &&
      customer.creditLimit > 0 &&
      params.action !== "draft" &&
      roundMoney(customer.currentBalance + unpaidPortion) > customer.creditLimit
    ) {
      throw new Error(
        `Credit limit exceeded for ${customer.shopName}. Limit: ${customer.creditLimit}, Projected balance: ${roundMoney(
          customer.currentBalance + unpaidPortion
        )}.`
      );
    }

    const orderNumber = await getNextSequenceNumber(
      params.businessId,
      "sales_order",
      "ORD",
      session
    );

    const initialStatus =
      params.action === "draft"
        ? "draft"
        : params.action === "submit_verification"
        ? "pending_approval"
        : "confirmed";

    const dueDate =
      params.paymentTerms === "credit"
        ? new Date(
            (params.orderDate ?? new Date()).getTime() +
              (customer.paymentTermsDays || 15) * 86400000
          )
        : params.orderDate ?? new Date();

    const [created] = await SalesOrder.create(
      [
        {
          businessId: params.businessId,
          orderNumber,
          customerId: customer._id,
          salesmanId: params.salesmanId ?? params.actorUserId,
          salesmanName: params.salesmanName ?? params.actorName,
          source: params.source,
          orderDate: params.orderDate ?? new Date(),
          dueDate,
          status: initialStatus,
          paymentTerms: params.paymentTerms,
          items: preparedItems,
          subtotal,
          discountTotal,
          taxTotal,
          grandTotal,
          paidAmount: 0,
          outstandingAmount: grandTotal,
          paymentStatus: "unpaid",
          verificationRequired: params.action === "submit_verification",
          stockDeducted: false,
          notes: params.notes,
          statusHistory: [
            {
              status: initialStatus,
              changedBy: params.actorUserId,
              changedByName: params.actorName,
              note:
                params.action === "draft"
                  ? "Order saved as draft"
                  : params.action === "submit_verification"
                  ? "Submitted for shop owner verification"
                  : "Order created and confirmed",
              changedAt: new Date(),
            },
          ],
          createdBy: params.actorUserId,
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
      action: `sales_order.${initialStatus}`,
      resourceType: "SalesOrder",
      resourceId: String(created._id),
      details: {
        orderNumber,
        customer: customer.shopName,
        grandTotal,
        source: params.source,
      },
      session,
    });

    return created;
  });

  let verificationUrl: string | null = null;
  if (params.action === "submit_verification") {
    const ver = await generateOrderVerificationLink({
      businessId: params.businessId,
      salesOrderId: String(order._id),
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });
    verificationUrl = ver.publicLinkPath;
  }

  let invoice = null;
  if (params.action === "confirm_now") {
    invoice = await fulfillAndInvoiceSalesOrder({
      businessId: params.businessId,
      salesOrderId: String(order._id),
      initialPaidAmount: params.initialPaidAmount ?? 0,
      paymentMethod: params.paymentMethod ?? "cash",
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorEmail: params.actorEmail,
      markCompleted: params.source === "pos",
    });
  }

  return { order, verificationUrl, invoice };
}

export async function generateOrderVerificationLink(params: {
  businessId: mongoose.Types.ObjectId | string;
  salesOrderId: string;
  actorUserId: mongoose.Types.ObjectId | string;
  actorEmail: string;
}) {
  const order = await SalesOrder.findOne({
    _id: params.salesOrderId,
    businessId: params.businessId,
  });
  if (!order) throw new Error("Sales order not found.");
  if (["cancelled", "completed", "dispatched"].includes(order.status)) {
    throw new Error(`Cannot create verification link for a ${order.status} order.`);
  }

  const customer = await Customer.findOne({
    _id: order.customerId,
    businessId: params.businessId,
  }).lean();
  if (!customer) throw new Error("Customer not found.");

  // Expire previous pending verification links for this order
  await OrderVerification.updateMany(
    {
      businessId: params.businessId,
      salesOrderId: order._id,
      status: "pending",
    },
    { $set: { status: "expired" } }
  );

  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const publicLinkPath = `/verify-order/${rawToken}`;

  const previousBalanceSnapshot = roundMoney(customer.currentBalance);
  const orderAmountSnapshot = roundMoney(order.grandTotal);
  const projectedBalanceSnapshot = roundMoney(
    previousBalanceSnapshot + orderAmountSnapshot
  );

  const verification = await OrderVerification.create({
    businessId: params.businessId,
    salesOrderId: order._id,
    orderNumber: order.orderNumber,
    customerId: customer._id,
    tokenHash,
    publicLinkPath,
    expiresAt,
    status: "pending",
    termsAccepted: false,
    previousBalanceSnapshot,
    orderAmountSnapshot,
    projectedBalanceSnapshot,
    createdBy: params.actorUserId,
  });

  if (order.status === "draft") {
    order.status = "pending_approval";
    order.verificationRequired = true;
    order.statusHistory.push({
      status: "pending_approval",
      changedBy: new mongoose.Types.ObjectId(String(params.actorUserId)),
      changedByName: params.actorEmail,
      note: "Verification link generated for shop owner",
      changedAt: new Date(),
    });
    await order.save();
  }

  await logBusinessActivity({
    businessId: params.businessId,
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
    action: "order_verification.link_generated",
    resourceType: "OrderVerification",
    resourceId: String(verification._id),
    details: { orderNumber: order.orderNumber, expiresAt: expiresAt.toISOString() },
  });

  return { verification, publicLinkPath, rawToken };
}

export async function fulfillAndInvoiceSalesOrder(params: {
  businessId: mongoose.Types.ObjectId | string;
  salesOrderId: string;
  initialPaidAmount?: number;
  paymentMethod?: "cash" | "bank_transfer" | "card" | "other";
  actorUserId: mongoose.Types.ObjectId | string;
  actorName: string;
  actorEmail: string;
  markCompleted?: boolean;
}) {
  return withDbTransaction(async (session) => {
    // Atomic lock prevents duplicate stock deduction on concurrent/repeated fulfillment calls
    const lockedOrder = await SalesOrder.findOneAndUpdate(
      {
        _id: params.salesOrderId,
        businessId: params.businessId,
        stockDeducted: { $ne: true },
        status: { $nin: ["cancelled", "rejected"] },
      },
      {
        $set: {
          stockDeducted: true,
          stockDeductedAt: new Date(),
        },
      },
      { new: true, session }
    );

    if (!lockedOrder) {
      const existing = await SalesOrder.findOne({
        _id: params.salesOrderId,
        businessId: params.businessId,
      })
        .session(session ?? null)
        .lean();
      if (!existing) throw new Error("Sales order not found.");
      if (existing.stockDeducted && existing.invoiceId) {
        const existingInv = await SalesInvoice.findById(existing.invoiceId)
          .session(session ?? null)
          .lean();
        return existingInv;
      }
      throw new Error(`Order ${existing.orderNumber} cannot be fulfilled in status ${existing.status}.`);
    }

    const [business, customer, verification] = await Promise.all([
      Business.findById(params.businessId).session(session ?? null).lean(),
      Customer.findOne({
        _id: lockedOrder.customerId,
        businessId: params.businessId,
      }).session(session ?? null),
      OrderVerification.findOne({
        businessId: params.businessId,
        salesOrderId: lockedOrder._id,
        status: "approved",
      })
        .sort({ usedAt: -1 })
        .session(session ?? null)
        .lean(),
    ]);

    if (!business) throw new Error("Business not found.");
    if (!customer) throw new Error("Customer not found.");

    const invoicePrefix = business.invoicePrefix || "INV";
    const invoiceNumber = await getNextSequenceNumber(
      params.businessId,
      "sales_invoice",
      invoicePrefix,
      session
    );

    const invoiceId = new mongoose.Types.ObjectId();
    let totalCogs = 0;
    const invoiceItems = [];

    for (const item of lockedOrder.items) {
      const unitSellingEffective = roundMoney(item.lineTotal / item.quantity);
      const allocResult = await allocateBatchesForSale({
        businessId: params.businessId,
        salesOrderId: lockedOrder._id,
        salesInvoiceId: invoiceId,
        invoiceNumber,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitSellingPrice: unitSellingEffective,
        allowNegativeStock: business.allowNegativeStock,
        allowFifoOverride: business.allowFifoOverride,
        fifoOverride: item.fifoOverride,
        overrideBatchId: item.overrideBatchId,
        overrideReason: item.overrideReason,
        userId: params.actorUserId,
        userName: params.actorName,
        session,
      });

      totalCogs = roundMoney(totalCogs + allocResult.totalCogs);
      invoiceItems.push({
        productId: item.productId,
        productName: item.productName,
        sku: item.sku,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountAmount: item.discountAmount,
        taxAmount: item.taxAmount,
        lineTotal: item.lineTotal,
        cogsTotal: allocResult.totalCogs,
      });
    }

    const grossProfit = roundMoney(lockedOrder.grandTotal - totalCogs);
    const paidNow = roundMoney(
      Math.min(params.initialPaidAmount ?? 0, lockedOrder.grandTotal)
    );
    const outstandingAmount = roundMoney(
      Math.max(0, lockedOrder.grandTotal - paidNow)
    );
    const paymentStatus: "unpaid" | "partial" | "paid" =
      outstandingAmount <= 0 ? "paid" : paidNow > 0 ? "partial" : "unpaid";

    const [invoice] = await SalesInvoice.create(
      [
        {
          _id: invoiceId,
          businessId: params.businessId,
          invoiceNumber,
          salesOrderId: lockedOrder._id,
          customerId: customer._id,
          salesmanId: lockedOrder.salesmanId,
          invoiceDate: new Date(),
          dueDate: lockedOrder.dueDate,
          items: invoiceItems,
          subtotal: lockedOrder.subtotal,
          discountTotal: lockedOrder.discountTotal,
          taxTotal: lockedOrder.taxTotal,
          grandTotal: lockedOrder.grandTotal,
          totalCogs,
          grossProfit,
          paidAmount: paidNow,
          outstandingAmount,
          paymentStatus,
          verificationStatus: verification ? "verified" : "not_required",
          verifiedByName: verification?.shopOwnerName,
          verifiedAt: verification?.usedAt,
          verificationSignature: verification?.signatureData,
          termsSnapshot: business.termsAndConditions,
          createdBy: params.actorUserId,
        },
      ],
      session ? { session } : undefined
    );

    // Update customer balance + ledger for the sales invoice
    const balanceAfterSale = roundMoney(customer.currentBalance + lockedOrder.grandTotal);
    customer.currentBalance = balanceAfterSale;

    await CustomerLedgerEntry.create(
      [
        {
          businessId: params.businessId,
          customerId: customer._id,
          entryType: "sale_invoice",
          debit: lockedOrder.grandTotal,
          credit: 0,
          runningBalance: balanceAfterSale,
          referenceType: "SalesInvoice",
          referenceId: String(invoice._id),
          referenceNumber: invoiceNumber,
          description: `Sales invoice ${invoiceNumber} (Order ${lockedOrder.orderNumber})`,
          entryDate: new Date(),
          createdBy: params.actorUserId,
        },
      ],
      session ? { session } : undefined
    );

    const txSaleNum = await getNextSequenceNumber(
      params.businessId,
      "fin_tx",
      "FTX",
      session
    );
    await FinancialTransaction.create(
      [
        {
          businessId: params.businessId,
          transactionNumber: txSaleNum,
          entryType: "sale_invoice",
          direction: "debit",
          amount: lockedOrder.grandTotal,
          accountScope: "revenue",
          partyType: "customer",
          partyId: customer._id,
          partyName: customer.shopName,
          referenceType: "SalesInvoice",
          referenceId: String(invoice._id),
          referenceNumber: invoiceNumber,
          description: `Invoice ${invoiceNumber} revenue (${customer.shopName})`,
          transactionDate: new Date(),
          createdBy: params.actorUserId,
          createdByName: params.actorName,
        },
      ],
      session ? { session } : undefined
    );

    if (paidNow > 0) {
      const receiptNumber = await getNextSequenceNumber(
        params.businessId,
        "customer_payment",
        "CPY",
        session
      );
      const balanceAfterPay = roundMoney(balanceAfterSale - paidNow);
      customer.currentBalance = balanceAfterPay;

      const [cpay] = await CustomerPayment.create(
        [
          {
            businessId: params.businessId,
            receiptNumber,
            customerId: customer._id,
            salesmanId: lockedOrder.salesmanId,
            amount: paidNow,
            paymentMethod: params.paymentMethod ?? "cash",
            paymentDate: new Date(),
            allocations: [
              {
                salesInvoiceId: invoice._id,
                invoiceNumber,
                amountAllocated: paidNow,
              },
            ],
            unallocatedAmount: 0,
            notes: `Payment on invoice ${invoiceNumber}`,
            recordedBy: params.actorUserId,
            recordedByName: params.actorName,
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
            credit: paidNow,
            runningBalance: balanceAfterPay,
            referenceType: "CustomerPayment",
            referenceId: String(cpay._id),
            referenceNumber: receiptNumber,
            description: `Payment receipt ${receiptNumber} for ${invoiceNumber}`,
            entryDate: new Date(),
            createdBy: params.actorUserId,
          },
        ],
        session ? { session } : undefined
      );

      const txPayNum = await getNextSequenceNumber(
        params.businessId,
        "fin_tx",
        "FTX",
        session
      );
      await FinancialTransaction.create(
        [
          {
            businessId: params.businessId,
            transactionNumber: txPayNum,
            entryType: "customer_payment",
            direction: "credit",
            amount: paidNow,
            accountScope: "cash_bank",
            partyType: "customer",
            partyId: customer._id,
            partyName: customer.shopName,
            referenceType: "CustomerPayment",
            referenceId: String(cpay._id),
            referenceNumber: receiptNumber,
            description: `Customer payment ${receiptNumber} from ${customer.shopName}`,
            transactionDate: new Date(),
            createdBy: params.actorUserId,
            createdByName: params.actorName,
          },
        ],
        session ? { session } : undefined
      );
    }

    await customer.save({ session });

    const finalOrderStatus = params.markCompleted
      ? "completed"
      : lockedOrder.status === "pending_approval" || lockedOrder.status === "draft"
      ? "dispatched"
      : lockedOrder.status === "confirmed"
      ? "dispatched"
      : lockedOrder.status;

    lockedOrder.invoiceId = invoice._id;
    lockedOrder.invoiceNumber = invoiceNumber;
    lockedOrder.paidAmount = paidNow;
    lockedOrder.outstandingAmount = outstandingAmount;
    lockedOrder.paymentStatus = paymentStatus;
    lockedOrder.status = finalOrderStatus;
    lockedOrder.statusHistory.push({
      status: finalOrderStatus,
      changedBy: new mongoose.Types.ObjectId(String(params.actorUserId)),
      changedByName: params.actorName,
      note: `Invoiced (${invoiceNumber}) & FIFO stock deducted`,
      changedAt: new Date(),
    });
    await lockedOrder.save({ session });

    await logBusinessActivity({
      businessId: params.businessId,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
      action: "sales.invoice_generated",
      resourceType: "SalesInvoice",
      resourceId: String(invoice._id),
      details: {
        invoiceNumber,
        orderNumber: lockedOrder.orderNumber,
        grandTotal: lockedOrder.grandTotal,
        totalCogs,
        grossProfit,
      },
      session,
    });

    return invoice;
  });
}

export async function processPublicOrderVerification(params: {
  rawToken: string;
  decision: "approved" | "rejected";
  shopOwnerName: string;
  termsAccepted: boolean;
  signatureData?: string;
  comments?: string;
}) {
  const tokenHash = crypto
    .createHash("sha256")
    .update(params.rawToken)
    .digest("hex");

  return withDbTransaction(async (session) => {
    const verification = await OrderVerification.findOne({ tokenHash }).session(
      session ?? null
    );
    if (!verification) {
      throw new Error("Invalid verification link.");
    }
    if (verification.status !== "pending") {
      throw new Error(
        `This verification link has already been ${verification.status}.`
      );
    }
    if (verification.expiresAt.getTime() < Date.now()) {
      verification.status = "expired";
      await verification.save({ session });
      throw new Error("This verification link has expired.");
    }

    if (params.decision === "approved") {
      if (!params.termsAccepted) {
        throw new Error("You must accept Terms and Conditions to approve.");
      }
      if (!params.shopOwnerName.trim()) {
        throw new Error("Shop owner name is required.");
      }
      if (!params.signatureData?.trim()) {
        throw new Error("Digital signature is required to approve the order.");
      }
    }

    const order = await SalesOrder.findOne({
      _id: verification.salesOrderId,
      businessId: verification.businessId,
    }).session(session ?? null);

    if (!order) throw new Error("Associated sales order not found.");
    if (order.status !== "pending_approval") {
      throw new Error(
        `Order ${order.orderNumber} is currently ${order.status} and cannot be modified.`
      );
    }

    verification.status = params.decision;
    verification.usedAt = new Date();
    verification.shopOwnerName = params.shopOwnerName.trim();
    verification.termsAccepted = params.termsAccepted;
    verification.signatureData = params.signatureData;
    verification.comments = params.comments?.trim();
    await verification.save({ session });

    order.status = params.decision === "approved" ? "confirmed" : "rejected";
    order.statusHistory.push({
      status: order.status,
      changedByName: `${params.shopOwnerName.trim()} (Shop Owner)`,
      note:
        params.decision === "approved"
          ? "Digitally signed & approved via public verification link"
          : `Rejected by shop owner: ${params.comments?.trim() || "No reason stated"}`,
      changedAt: new Date(),
    });
    await order.save({ session });

    await Notification.create(
      [
        {
          businessId: verification.businessId,
          targetRole: "owner",
          type:
            params.decision === "approved" ? "order_verified" : "order_rejected",
          title:
            params.decision === "approved"
              ? `Order ${order.orderNumber} Approved`
              : `Order ${order.orderNumber} Rejected`,
          message:
            params.decision === "approved"
              ? `${params.shopOwnerName.trim()} signed and approved order ${order.orderNumber}. Ready for dispatch & invoicing.`
              : `${params.shopOwnerName.trim()} rejected order ${order.orderNumber}.`,
          linkHref:
            params.decision === "approved"
              ? "/app/verification/approved"
              : "/app/verification/rejected",
        },
      ],
      session ? { session } : undefined
    );

    await logBusinessActivity({
      businessId: verification.businessId,
      actorEmail: `shop-owner:${params.shopOwnerName.trim()}`,
      action: `order_verification.${params.decision}`,
      resourceType: "SalesOrder",
      resourceId: String(order._id),
      details: {
        orderNumber: order.orderNumber,
        shopOwnerName: params.shopOwnerName.trim(),
        comments: params.comments?.trim() ?? "",
      },
      session,
    });

    return { verification, order };
  });
}
