import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IStockMovement extends Document {
  businessId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  batchId?: mongoose.Types.ObjectId;
  batchNumber?: string;
  movementType:
    | "opening_stock"
    | "purchase_receipt"
    | "sale_dispatch"
    | "sale_reserve"
    | "sale_release"
    | "adjustment_in"
    | "adjustment_out"
    | "damage"
    | "inspection_in"
    | "inspection_release"
    | "return_resalable"
    | "return_damaged"
    | "return_expired"
    | "return_inspection";
  direction: "in" | "out" | "neutral";
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  unitCost: number;
  referenceType: string;
  referenceId?: string;
  referenceNumber?: string;
  reason?: string;
  performedBy?: mongoose.Types.ObjectId;
  performedByName?: string;
  createdAt: Date;
}

const StockMovementSchema = new Schema<IStockMovement>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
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
    movementType: {
      type: String,
      enum: [
        "opening_stock",
        "purchase_receipt",
        "sale_dispatch",
        "sale_reserve",
        "sale_release",
        "adjustment_in",
        "adjustment_out",
        "damage",
        "inspection_in",
        "inspection_release",
        "return_resalable",
        "return_damaged",
        "return_expired",
        "return_inspection",
      ],
      required: true,
      index: true,
    },
    direction: {
      type: String,
      enum: ["in", "out", "neutral"],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    quantityBefore: {
      type: Number,
      required: true,
    },
    quantityAfter: {
      type: Number,
      required: true,
    },
    unitCost: {
      type: Number,
      default: 0,
    },
    referenceType: {
      type: String,
      required: true,
      trim: true,
    },
    referenceId: {
      type: String,
      trim: true,
    },
    referenceNumber: {
      type: String,
      trim: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    performedByName: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

StockMovementSchema.index({ businessId: 1, productId: 1, createdAt: -1 });
StockMovementSchema.index({ businessId: 1, batchId: 1, createdAt: -1 });

export const StockMovement: Model<IStockMovement> =
  mongoose.models.StockMovement ||
  mongoose.model<IStockMovement>("StockMovement", StockMovementSchema);
