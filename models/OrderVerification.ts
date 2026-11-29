import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IOrderVerification extends Document {
  businessId: mongoose.Types.ObjectId;
  salesOrderId: mongoose.Types.ObjectId;
  orderNumber: string;
  customerId: mongoose.Types.ObjectId;
  tokenHash: string;
  publicLinkPath: string;
  expiresAt: Date;
  status: "pending" | "approved" | "rejected" | "expired";
  usedAt?: Date;
  shopOwnerName?: string;
  signatureData?: string;
  comments?: string;
  termsAccepted: boolean;
  previousBalanceSnapshot: number;
  orderAmountSnapshot: number;
  projectedBalanceSnapshot: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OrderVerificationSchema = new Schema<IOrderVerification>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
      index: true,
    },
    orderNumber: { type: String, required: true },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    publicLinkPath: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "expired"],
      default: "pending",
      index: true,
    },
    usedAt: { type: Date },
    shopOwnerName: { type: String, trim: true, maxlength: 140 },
    signatureData: { type: String, maxlength: 250000 },
    comments: { type: String, trim: true, maxlength: 1000 },
    termsAccepted: { type: Boolean, default: false },
    previousBalanceSnapshot: { type: Number, required: true },
    orderAmountSnapshot: { type: Number, required: true },
    projectedBalanceSnapshot: { type: Number, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const OrderVerification: Model<IOrderVerification> =
  mongoose.models.OrderVerification ||
  mongoose.model<IOrderVerification>("OrderVerification", OrderVerificationSchema);
