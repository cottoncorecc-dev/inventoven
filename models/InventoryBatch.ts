import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IInventoryBatch extends Document {
  businessId: mongoose.Types.ObjectId;
  batchNumber: string;
  productId: mongoose.Types.ObjectId;
  supplierId?: mongoose.Types.ObjectId;
  purchaseId?: mongoose.Types.ObjectId;
  purchaseInvoiceNumber?: string;
  purchaseReceiptId?: mongoose.Types.ObjectId;
  sourceType: "purchase" | "opening_stock" | "adjustment" | "return";
  receivedAt: Date;
  quantityReceived: number;
  remainingQuantity: number;
  reservedQuantity: number;
  damagedQuantity: number;
  inspectionQuantity: number;
  unitPurchaseCost: number;
  allocatedAdditionalCost: number;
  landedUnitCost: number;
  totalBatchCost: number;
  sellingPriceReference: number;
  status: "active" | "depleted" | "closed";
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryBatchSchema = new Schema<IInventoryBatch>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      index: true,
    },
    purchaseId: {
      type: Schema.Types.ObjectId,
      ref: "Purchase",
      index: true,
    },
    purchaseInvoiceNumber: {
      type: String,
      trim: true,
    },
    purchaseReceiptId: {
      type: Schema.Types.ObjectId,
      ref: "PurchaseReceipt",
    },
    sourceType: {
      type: String,
      enum: ["purchase", "opening_stock", "adjustment", "return"],
      required: true,
      default: "purchase",
    },
    receivedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    quantityReceived: {
      type: Number,
      required: true,
      min: 0,
    },
    remainingQuantity: {
      type: Number,
      required: true,
      default: 0,
    },
    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    damagedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    inspectionQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    unitPurchaseCost: {
      type: Number,
      required: true,
      min: 0,
    },
    allocatedAdditionalCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    landedUnitCost: {
      type: Number,
      required: true,
      min: 0,
    },
    totalBatchCost: {
      type: Number,
      required: true,
      min: 0,
    },
    sellingPriceReference: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ["active", "depleted", "closed"],
      default: "active",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

InventoryBatchSchema.index({ businessId: 1, batchNumber: 1 }, { unique: true });
InventoryBatchSchema.index({ businessId: 1, productId: 1, receivedAt: 1 });

export const InventoryBatch: Model<IInventoryBatch> =
  mongoose.models.InventoryBatch ||
  mongoose.model<IInventoryBatch>("InventoryBatch", InventoryBatchSchema);
