import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISupplierLedgerEntry extends Document {
  businessId: mongoose.Types.ObjectId;
  supplierId: mongoose.Types.ObjectId;
  entryType:
    | "opening_balance"
    | "purchase_bill"
    | "payment"
    | "debit_note"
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

const SupplierLedgerEntrySchema = new Schema<ISupplierLedgerEntry>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    entryType: {
      type: String,
      enum: [
        "opening_balance",
        "purchase_bill",
        "payment",
        "debit_note",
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

SupplierLedgerEntrySchema.index({ businessId: 1, supplierId: 1, entryDate: 1 });

export const SupplierLedgerEntry: Model<ISupplierLedgerEntry> =
  mongoose.models.SupplierLedgerEntry ||
  mongoose.model<ISupplierLedgerEntry>(
    "SupplierLedgerEntry",
    SupplierLedgerEntrySchema
  );
