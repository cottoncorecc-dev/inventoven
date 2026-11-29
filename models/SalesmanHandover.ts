import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISalesmanHandover extends Document {
  businessId: mongoose.Types.ObjectId;
  handoverNumber: string;
  salesmanId: mongoose.Types.ObjectId;
  salesmanName: string;
  amount: number;
  handoverDate: Date;
  paymentMethod: "cash" | "bank_transfer";
  referenceNumber?: string;
  notes?: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedByName?: string;
  reviewNotes?: string;
  reviewedAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const SalesmanHandoverSchema = new Schema<ISalesmanHandover>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    handoverNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    salesmanId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    salesmanName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    handoverDate: { type: Date, required: true, default: Date.now },
    paymentMethod: {
      type: String,
      enum: ["cash", "bank_transfer"],
      default: "cash",
    },
    referenceNumber: { type: String, trim: true, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedByName: { type: String },
    reviewNotes: { type: String, trim: true, maxlength: 500 },
    reviewedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

SalesmanHandoverSchema.index({ businessId: 1, handoverNumber: 1 }, { unique: true });

export const SalesmanHandover: Model<ISalesmanHandover> =
  mongoose.models.SalesmanHandover ||
  mongoose.model<ISalesmanHandover>("SalesmanHandover", SalesmanHandoverSchema);
