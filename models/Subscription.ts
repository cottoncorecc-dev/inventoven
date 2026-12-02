import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { SubscriptionStatus } from "@/types";

export interface ISubscription extends Document {
  businessId: mongoose.Types.ObjectId;
  planId?: mongoose.Types.ObjectId;
  planCode?: string;
  billingType?: "monthly" | "yearly" | "lifetime";
  provider?: "stripe" | "gopayfast" | "manual_bank_transfer";
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  status: SubscriptionStatus;
  trialStartAt?: Date;
  trialEndAt?: Date;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  cancelledAt?: Date;
  cancelAtPeriodEnd?: boolean;
  autoRenew: boolean;
  reminderFlags?: {
    threeDaySent?: boolean;
    oneDaySent?: boolean;
    expiredSent?: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      unique: true,
      index: true,
    },
    planId: {
      type: Schema.Types.ObjectId,
      ref: "Plan",
    },
    planCode: {
      type: String,
      trim: true,
    },
    billingType: {
      type: String,
      enum: ["monthly", "yearly", "lifetime"],
    },
    provider: {
      type: String,
      enum: ["stripe", "gopayfast", "manual_bank_transfer"],
    },
    stripeCustomerId: {
      type: String,
      trim: true,
      index: true,
    },
    stripeSubscriptionId: {
      type: String,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: [
        "Trial",
        "Pending Payment",
        "Pending Approval",
        "Payment Failed",
        "Active",
        "Expired",
        "Cancelled",
        "Suspended",
        "Lifetime",
      ],
      required: true,
      default: "Trial",
      index: true,
    },
    trialStartAt: {
      type: Date,
    },
    trialEndAt: {
      type: Date,
      index: true,
    },
    currentPeriodStart: {
      type: Date,
    },
    currentPeriodEnd: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
    autoRenew: {
      type: Boolean,
      default: false,
    },
    reminderFlags: {
      threeDaySent: { type: Boolean, default: false },
      oneDaySent: { type: Boolean, default: false },
      expiredSent: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

export const Subscription: Model<ISubscription> =
  mongoose.models.Subscription ||
  mongoose.model<ISubscription>("Subscription", SubscriptionSchema);
