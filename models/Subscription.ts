import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { SubscriptionStatus } from "@/types";

export interface ISubscription extends Document {
  businessId: mongoose.Types.ObjectId;
  planId?: mongoose.Types.ObjectId;
  planCode?: string;
  status: SubscriptionStatus;
  trialStartAt?: Date;
  trialEndAt?: Date;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  cancelledAt?: Date;
  autoRenew: boolean;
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
    status: {
      type: String,
      enum: [
        "Trial",
        "Pending Payment",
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
    autoRenew: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const Subscription: Model<ISubscription> =
  mongoose.models.Subscription ||
  mongoose.model<ISubscription>("Subscription", SubscriptionSchema);
