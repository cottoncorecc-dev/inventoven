import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IDamagedStock extends Document {
  businessId: mongoose.Types.ObjectId;
  recordNumber: string;
  productId: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  batchNumber?: string;
  quantity: number;
  sourceType:
    | "warehouse_damage"
    | "sales_return_damaged"
    | "sales_return_expired"
    | "inspection";
  condition: "damaged" | "expired" | "inspection";
  status: "pending" | "approved" | "rejected" | "released";
  reason: string;
  evidenceNote?: string;
  recordedBy: mongoose.Types.ObjectId;
  recordedByName: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  releasedTo?: "saleable" | "damaged";
  releasedAt?: Date;
  createdAt: Date;
}

const DamagedStockSchema = new Schema<IDamagedStock>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    recordNumber: {
      type: String,
      required: true,
      trim: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    batchId: {
      type: Schema.Types.ObjectId,
      ref: "InventoryBatch",
      index: true,
    },
    batchNumber: {
      type: String,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.0001,
    },
    sourceType: {
      type: String,
      enum: [
        "warehouse_damage",
        "sales_return_damaged",
        "sales_return_expired",
        "inspection",
      ],
      required: true,
    },
    condition: {
      type: String,
      enum: ["damaged", "expired", "inspection"],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "released"],
      default: "pending",
      index: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    evidenceNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    recordedByName: {
      type: String,
      required: true,
      trim: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: {
      type: Date,
    },
    releasedTo: {
      type: String,
      enum: ["saleable", "damaged"],
    },
    releasedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

DamagedStockSchema.index({ businessId: 1, recordNumber: 1 }, { unique: true });

export const DamagedStock: Model<IDamagedStock> =
  mongoose.models.DamagedStock ||
  mongoose.model<IDamagedStock>("DamagedStock", DamagedStockSchema);
