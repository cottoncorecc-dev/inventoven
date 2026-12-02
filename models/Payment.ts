import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { CurrencyCode, PaymentProvider, PaymentStatus } from "@/types";

export interface IPayment extends Document {
  businessId: mongoose.Types.ObjectId;
  subscriptionId?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  planCode: string;
  planName: string;
  billingType?: "monthly" | "yearly" | "lifetime";
  provider: PaymentProvider;
  manualChannel?: "bank" | "wallet";
  displayCurrency: CurrencyCode;
  displayAmount: number;
  paymentCurrency: CurrencyCode;
  paymentAmount: number;
  paymentAmountMinor: number;
  discountAmount?: number;
  taxAmount?: number;
  paymentStatus: PaymentStatus;
  providerTransactionId?: string;
  providerSessionId?: string;
  manualReference?: string;
  senderName?: string;
  paymentDate?: Date;
  receiptFilePath?: string;
  receiptOriginalName?: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    subscriptionId: {
      type: Schema.Types.ObjectId,
      ref: "Subscription",
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    planCode: {
      type: String,
      required: true,
      trim: true,
    },
    planName: {
      type: String,
      required: true,
      trim: true,
    },
    billingType: {
      type: String,
      enum: ["monthly", "yearly", "lifetime"],
    },
    provider: {
      type: String,
      enum: ["stripe", "gopayfast", "manual_bank_transfer"],
      required: true,
      index: true,
    },
    manualChannel: {
      type: String,
      enum: ["bank", "wallet"],
    },
    displayCurrency: {
      type: String,
      enum: ["PKR", "USD", "EUR", "GBP", "AED", "SAR"],
      required: true,
    },
    displayAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentCurrency: {
      type: String,
      enum: ["PKR", "USD", "EUR", "GBP", "AED", "SAR"],
      required: true,
    },
    paymentAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentAmountMinor: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: [
        "pending",
        "pending_approval",
        "approved",
        "paid",
        "rejected",
        "failed",
        "cancelled",
        "refunded",
      ],
      required: true,
      default: "pending",
      index: true,
    },
    providerTransactionId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    providerSessionId: {
      type: String,
      trim: true,
      index: true,
    },
    manualReference: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    senderName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    paymentDate: {
      type: Date,
    },
    receiptFilePath: {
      type: String,
      trim: true,
    },
    receiptOriginalName: {
      type: String,
      trim: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: {
      type: Date,
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

export const Payment: Model<IPayment> =
  mongoose.models.Payment || mongoose.model<IPayment>("Payment", PaymentSchema);
