import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IPurchaseReceipt extends Document {
  businessId: mongoose.Types.ObjectId;
  receiptNumber: string;
  purchaseId?: mongoose.Types.ObjectId;
  purchaseOrderId?: mongoose.Types.ObjectId;
  supplierId: mongoose.Types.ObjectId;
  receivedAt: Date;
  receivedBy: mongoose.Types.ObjectId;
  receivedByName: string;
  items: {
    productId: mongoose.Types.ObjectId;
    productName: string;
    qtyReceived: number;
    batchId: mongoose.Types.ObjectId;
    batchNumber: string;
    landedUnitCost: number;
  }[];
  notes?: string;
  createdAt: Date;
}

const PurchaseReceiptSchema = new Schema<IPurchaseReceipt>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    receiptNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    purchaseId: { type: Schema.Types.ObjectId, ref: "Purchase", index: true },
    purchaseOrderId: { type: Schema.Types.ObjectId, ref: "PurchaseOrder", index: true },
    supplierId: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    receivedAt: { type: Date, required: true, default: Date.now },
    receivedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    receivedByName: { type: String, required: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        productName: { type: String, required: true },
        qtyReceived: { type: Number, required: true, min: 0.0001 },
        batchId: { type: Schema.Types.ObjectId, ref: "InventoryBatch", required: true },
        batchNumber: { type: String, required: true },
        landedUnitCost: { type: Number, required: true, min: 0 },
      },
    ],
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

PurchaseReceiptSchema.index({ businessId: 1, receiptNumber: 1 }, { unique: true });

export const PurchaseReceipt: Model<IPurchaseReceipt> =
  mongoose.models.PurchaseReceipt ||
  mongoose.model<IPurchaseReceipt>("PurchaseReceipt", PurchaseReceiptSchema);
