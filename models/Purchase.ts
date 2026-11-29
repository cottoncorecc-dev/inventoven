import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IPurchaseItem {
  productId: mongoose.Types.ObjectId;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  discount: number;
  tax: number;
  allocatedExtraCost: number;
  landedUnitCost: number;
  lineTotal: number;
  batchId?: mongoose.Types.ObjectId;
  batchNumber?: string;
}

export interface IPurchase extends Document {
  businessId: mongoose.Types.ObjectId;
  purchaseOrderId?: mongoose.Types.ObjectId;
  supplierId: mongoose.Types.ObjectId;
  invoiceNumber: string;
  purchaseDate: Date;
  dueDate?: Date;
  status: "draft" | "confirmed" | "cancelled";
  items: IPurchaseItem[];
  shippingCost: number;
  otherCosts: number;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  totalAmount: number;
  paidAmount: number;
  remainingPayable: number;
  paymentMethod: "cash" | "bank_transfer" | "card" | "credit" | "other";
  paymentStatus: "unpaid" | "partial" | "paid";
  notes?: string;
  attachmentUrl?: string;
  createdBy: mongoose.Types.ObjectId;
  confirmedBy?: mongoose.Types.ObjectId;
  confirmedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseSchema = new Schema<IPurchase>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    purchaseOrderId: {
      type: Schema.Types.ObjectId,
      ref: "PurchaseOrder",
      index: true,
    },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    purchaseDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    dueDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ["draft", "confirmed", "cancelled"],
      default: "draft",
      index: true,
    },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        productName: { type: String, required: true },
        sku: { type: String, required: true },
        quantity: { type: Number, required: true, min: 0.0001 },
        unitCost: { type: Number, required: true, min: 0 },
        discount: { type: Number, default: 0, min: 0 },
        tax: { type: Number, default: 0, min: 0 },
        allocatedExtraCost: { type: Number, default: 0, min: 0 },
        landedUnitCost: { type: Number, default: 0, min: 0 },
        lineTotal: { type: Number, required: true, min: 0 },
        batchId: { type: Schema.Types.ObjectId, ref: "InventoryBatch" },
        batchNumber: { type: String },
      },
    ],
    shippingCost: { type: Number, default: 0, min: 0 },
    otherCosts: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    taxTotal: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    remainingPayable: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["cash", "bank_transfer", "card", "credit", "other"],
      default: "credit",
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "partial", "paid"],
      default: "unpaid",
      index: true,
    },
    notes: { type: String, trim: true, maxlength: 1000 },
    attachmentUrl: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User" },
    confirmedAt: { type: Date },
  },
  { timestamps: true }
);

PurchaseSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });

export const Purchase: Model<IPurchase> =
  mongoose.models.Purchase || mongoose.model<IPurchase>("Purchase", PurchaseSchema);
