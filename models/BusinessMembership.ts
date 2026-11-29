import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { BusinessRole } from "@/types";

export interface IBusinessMembership extends Document {
  businessId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: BusinessRole;
  permissions: string[];
  maxDiscountPercent: number;
  salesTarget: number;
  status: "active" | "invited" | "suspended";
  invitedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BusinessMembershipSchema = new Schema<IBusinessMembership>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["owner", "manager", "salesman"],
      required: true,
      default: "owner",
    },
    permissions: {
      type: [String],
      default: [],
    },
    maxDiscountPercent: {
      type: Number,
      default: 10,
      min: 0,
      max: 100,
    },
    salesTarget: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ["active", "invited", "suspended"],
      default: "active",
      index: true,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

BusinessMembershipSchema.index({ businessId: 1, userId: 1 }, { unique: true });

export const BusinessMembership: Model<IBusinessMembership> =
  mongoose.models.BusinessMembership ||
  mongoose.model<IBusinessMembership>("BusinessMembership", BusinessMembershipSchema);

