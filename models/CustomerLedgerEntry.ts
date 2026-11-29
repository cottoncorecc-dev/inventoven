import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICustomerLedgerEntry extends Document {
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  entryType:
    | "opening_balance"
    | "sale_invoice"
    | "payment"
    | "sales_return"
    | "credit_note"
    | "adjustment";
  debit: number;
  credit: number;
  runningBalance: number;
  referenceType: string;
  referenceId: string;
  referenceNumber: string;
  description: string;
  entryDate: Date;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
}

const CustomerLedgerEntrySchema = new Schema<ICustomerLedgerEntry>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    entryType: {
      type: String,
      enum: [
        "opening_balance",
        "sale_invoice",
        "payment",
        "sales_return",
        "credit_note",
        "adjustment",
      ],
      required: true,
    },
    debit: { type: Number, default: 0, min: 0 },
    credit: { type: Number, default: 0, min: 0 },
    runningBalance: { type: Number, required: true },
    referenceType: { type: String, required: true },
    referenceId: { type: String, required: true },
    referenceNumber: { type: String, required: true },
    description: { type: String, required: true, maxlength: 500 },
    entryDate: { type: Date, required: true, default: Date.now, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

CustomerLedgerEntrySchema.index({ businessId: 1, customerId: 1, entryDate: 1 });

export const CustomerLedgerEntry: Model<ICustomerLedgerEntry> =
  mongoose.models.CustomerLedgerEntry ||
  mongoose.model<ICustomerLedgerEntry>(
    "CustomerLedgerEntry",
    CustomerLedgerEntrySchema
  );
