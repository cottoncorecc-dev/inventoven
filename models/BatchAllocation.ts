import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IBatchAllocation extends Document {
  businessId: mongoose.Types.ObjectId;
  salesOrderId: mongoose.Types.ObjectId;
  salesInvoiceId?: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId;
  batchNumber: string;
  quantityAllocated: number;
  quantityReturned: number;
  unitLandedCost: number;
  totalCost: number;
  unitSellingPrice: number;
  allocationMode: "fifo" | "manual_override";
  overrideReason?: string;
  allocatedBy: mongoose.Types.ObjectId;
  allocatedByName: string;
  allocatedAt: Date;
}

const BatchAllocationSchema = new Schema<IBatchAllocation>(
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
    salesInvoiceId: {
      type: Schema.Types.ObjectId,
      ref: "SalesInvoice",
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
      required: true,
      index: true,
    },
    batchNumber: { type: String, required: true },
    quantityAllocated: { type: Number, required: true, min: 0.0001 },
    quantityReturned: { type: Number, default: 0, min: 0 },
    unitLandedCost: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    unitSellingPrice: { type: Number, required: true, min: 0 },
    allocationMode: {
      type: String,
      enum: ["fifo", "manual_override"],
      default: "fifo",
    },
    overrideReason: { type: String, trim: true, maxlength: 300 },
    allocatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    allocatedByName: { type: String, required: true },
    allocatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const BatchAllocation: Model<IBatchAllocation> =
  mongoose.models.BatchAllocation ||
  mongoose.model<IBatchAllocation>("BatchAllocation", BatchAllocationSchema);
