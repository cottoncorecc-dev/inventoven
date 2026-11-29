import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISupplierPayment extends Document {
  businessId: mongoose.Types.ObjectId;
  receiptNumber: string;
  supplierId: mongoose.Types.ObjectId;
  amount: number;
  paymentMethod: "cash" | "bank_transfer" | "card" | "other";
  paymentDate: Date;
  referenceNumber?: string;
  allocations: {
    purchaseId: mongoose.Types.ObjectId;
    invoiceNumber: string;
    amountAllocated: number;
  }[];
  unallocatedAmount: number;
  notes?: string;
  recordedBy: mongoose.Types.ObjectId;
  recordedByName: string;
  createdAt: Date;
}

const SupplierPaymentSchema = new Schema<ISupplierPayment>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    receiptNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: {
      type: String,
      enum: ["cash", "bank_transfer", "card", "other"],
      required: true,
    },
    paymentDate: { type: Date, required: true, default: Date.now, index: true },
    referenceNumber: { type: String, trim: true, maxlength: 120 },
    allocations: [
      {
        purchaseId: { type: Schema.Types.ObjectId, ref: "Purchase", required: true },
        invoiceNumber: { type: String, required: true },
        amountAllocated: { type: Number, required: true, min: 0.01 },
      },
    ],
    unallocatedAmount: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true, maxlength: 500 },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recordedByName: { type: String, required: true },
  },
  { timestamps: true }
);

SupplierPaymentSchema.index({ businessId: 1, receiptNumber: 1 }, { unique: true });

export const SupplierPayment: Model<ISupplierPayment> =
  mongoose.models.SupplierPayment ||
  mongoose.model<ISupplierPayment>("SupplierPayment", SupplierPaymentSchema);
