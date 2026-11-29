import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICustomerPayment extends Document {
  businessId: mongoose.Types.ObjectId;
  receiptNumber: string;
  customerId: mongoose.Types.ObjectId;
  salesmanId?: mongoose.Types.ObjectId;
  amount: number;
  paymentMethod: "cash" | "bank_transfer" | "card" | "other";
  paymentDate: Date;
  referenceNumber?: string;
  allocations: {
    salesInvoiceId: mongoose.Types.ObjectId;
    invoiceNumber: string;
    amountAllocated: number;
  }[];
  unallocatedAmount: number;
  notes?: string;
  recordedBy: mongoose.Types.ObjectId;
  recordedByName: string;
  createdAt: Date;
}

const CustomerPaymentSchema = new Schema<ICustomerPayment>(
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
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    salesmanId: {
      type: Schema.Types.ObjectId,
      ref: "User",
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
        salesInvoiceId: {
          type: Schema.Types.ObjectId,
          ref: "SalesInvoice",
          required: true,
        },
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

CustomerPaymentSchema.index({ businessId: 1, receiptNumber: 1 }, { unique: true });

export const CustomerPayment: Model<ICustomerPayment> =
  mongoose.models.CustomerPayment ||
  mongoose.model<ICustomerPayment>("CustomerPayment", CustomerPaymentSchema);
