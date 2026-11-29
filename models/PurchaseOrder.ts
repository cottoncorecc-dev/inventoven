import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IPurchaseOrderItem {
  productId: mongoose.Types.ObjectId;
  productName: string;
  sku: string;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
  discount: number;
  tax: number;
  lineTotal: number;
}

export interface IPurchaseOrder extends Document {
  businessId: mongoose.Types.ObjectId;
  poNumber: string;
  supplierId: mongoose.Types.ObjectId;
  orderDate: Date;
  expectedDate?: Date;
  status: "draft" | "confirmed" | "partial" | "completed" | "cancelled";
  items: IPurchaseOrderItem[];
  shippingCost: number;
  otherCosts: number;
  subtotal: number;
  totalAmount: number;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseOrderSchema = new Schema<IPurchaseOrder>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    poNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    orderDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expectedDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ["draft", "confirmed", "partial", "completed", "cancelled"],
      default: "draft",
      index: true,
    },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        productName: { type: String, required: true },
        sku: { type: String, required: true },
        orderedQty: { type: Number, required: true, min: 0.0001 },
        receivedQty: { type: Number, default: 0, min: 0 },
        unitCost: { type: Number, required: true, min: 0 },
        discount: { type: Number, default: 0, min: 0 },
        tax: { type: Number, default: 0, min: 0 },
        lineTotal: { type: Number, required: true, min: 0 },
      },
    ],
    shippingCost: { type: Number, default: 0, min: 0 },
    otherCosts: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

PurchaseOrderSchema.index({ businessId: 1, poNumber: 1 }, { unique: true });

export const PurchaseOrder: Model<IPurchaseOrder> =
  mongoose.models.PurchaseOrder ||
  mongoose.model<IPurchaseOrder>("PurchaseOrder", PurchaseOrderSchema);
