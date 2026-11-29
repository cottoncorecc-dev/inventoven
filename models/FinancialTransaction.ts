import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IFinancialTransaction extends Document {
  businessId: mongoose.Types.ObjectId;
  transactionNumber: string;
  entryType:
    | "sale_invoice"
    | "purchase_bill"
    | "customer_payment"
    | "supplier_payment"
    | "sales_return"
    | "expense"
    | "expense_reversal"
    | "salesman_handover"
    | "opening_balance"
    | "adjustment";
  direction: "debit" | "credit";
  amount: number;
  accountScope:
    | "receivable"
    | "payable"
    | "cash_bank"
    | "revenue"
    | "cogs"
    | "expense";
  partyType?: "customer" | "supplier" | "salesman";
  partyId?: mongoose.Types.ObjectId;
  partyName?: string;
  referenceType: string;
  referenceId: string;
  referenceNumber: string;
  description: string;
  transactionDate: Date;
  createdBy?: mongoose.Types.ObjectId;
  createdByName?: string;
  createdAt: Date;
}

const FinancialTransactionSchema = new Schema<IFinancialTransaction>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    transactionNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    entryType: {
      type: String,
      enum: [
        "sale_invoice",
        "purchase_bill",
        "customer_payment",
        "supplier_payment",
        "sales_return",
        "expense",
        "expense_reversal",
        "salesman_handover",
        "opening_balance",
        "adjustment",
      ],
      required: true,
      index: true,
    },
    direction: {
      type: String,
      enum: ["debit", "credit"],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
    accountScope: {
      type: String,
      enum: ["receivable", "payable", "cash_bank", "revenue", "cogs", "expense"],
      required: true,
    },
    partyType: { type: String, enum: ["customer", "supplier", "salesman"] },
    partyId: { type: Schema.Types.ObjectId },
    partyName: { type: String },
    referenceType: { type: String, required: true },
    referenceId: { type: String, required: true, index: true },
    referenceNumber: { type: String, required: true },
    description: { type: String, required: true, maxlength: 500 },
    transactionDate: { type: Date, required: true, default: Date.now, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String },
  },
  { timestamps: true }
);

FinancialTransactionSchema.index(
  { businessId: 1, transactionNumber: 1 },
  { unique: true }
);
FinancialTransactionSchema.index({ businessId: 1, transactionDate: -1 });

export const FinancialTransaction: Model<IFinancialTransaction> =
  mongoose.models.FinancialTransaction ||
  mongoose.model<IFinancialTransaction>(
    "FinancialTransaction",
    FinancialTransactionSchema
  );
