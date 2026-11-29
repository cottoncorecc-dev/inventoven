import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { CurrencyCode, PaymentProvider, PaymentStatus } from "@/types";

export interface IPayment extends Document {
  businessId: mongoose.Types.ObjectId;
  subscriptionId?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  planCode: string;
  planName: string;
  provider: PaymentProvider;
  displayCurrency: CurrencyCode;
  displayAmount: number;
  paymentCurrency: CurrencyCode;
  paymentAmount: number;
  paymentStatus: PaymentStatus;
  providerTransactionId?: string;
  providerSessionId?: string;
  manualReference?: string;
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
    provider: {
      type: String,
      enum: ["stripe", "gopayfast", "manual_bank_transfer"],
      required: true,
      index: true,
    },
    displayCurrency: {
      type: String,
      enum: ["PKR", "USD", "GBP", "SAR", "AED"],
      required: true,
    },
    displayAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentCurrency: {
      type: String,
      enum: ["PKR", "USD", "GBP", "SAR", "AED"],
      required: true,
    },
    paymentAmount: {
      type: Number,
      required: true,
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
        "refunded",
      ],
      required: true,
      default: "pending",
      index: true,
    },
    providerTransactionId: {
      type: String,
      trim: true,
      index: true,
    },
    providerSessionId: {
      type: String,
      trim: true,
    },
    manualReference: {
      type: String,
      trim: true,
      maxlength: 120,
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
