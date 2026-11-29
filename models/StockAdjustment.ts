import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IStockAdjustment extends Document {
  businessId: mongoose.Types.ObjectId;
  adjustmentNumber: string;
  productId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId;
  batchNumber: string;
  adjustmentType: "increase" | "decrease" | "recount";
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string;
  performedBy: mongoose.Types.ObjectId;
  performedByName: string;
  createdAt: Date;
}

const StockAdjustmentSchema = new Schema<IStockAdjustment>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    adjustmentNumber: {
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
      required: true,
      index: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
    },
    adjustmentType: {
      type: String,
      enum: ["increase", "decrease", "recount"],
      required: true,
    },
    quantityChange: {
      type: Number,
      required: true,
    },
    quantityBefore: {
      type: Number,
      required: true,
    },
    quantityAfter: {
      type: Number,
      required: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    performedByName: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

StockAdjustmentSchema.index({ businessId: 1, adjustmentNumber: 1 }, { unique: true });

export const StockAdjustment: Model<IStockAdjustment> =
  mongoose.models.StockAdjustment ||
  mongoose.model<IStockAdjustment>("StockAdjustment", StockAdjustmentSchema);
