import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISalesOrderItem {
  productId: mongoose.Types.ObjectId;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  taxAmount: number;
  lineTotal: number;
  fifoOverride?: boolean;
  overrideBatchId?: mongoose.Types.ObjectId;
  overrideReason?: string;
}

export interface ISalesOrder extends Document {
  businessId: mongoose.Types.ObjectId;
  orderNumber: string;
  customerId: mongoose.Types.ObjectId;
  salesmanId?: mongoose.Types.ObjectId;
  salesmanName?: string;
  source: "order" | "pos";
  orderDate: Date;
  dueDate?: Date;
  status:
    | "draft"
    | "pending_approval"
    | "confirmed"
    | "dispatched"
    | "completed"
    | "cancelled"
    | "rejected";
  paymentTerms: "cash" | "credit";
  items: ISalesOrderItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  verificationRequired: boolean;
  stockDeducted: boolean;
  stockDeductedAt?: Date;
  invoiceId?: mongoose.Types.ObjectId;
  invoiceNumber?: string;
  notes?: string;
  statusHistory: {
    status: string;
    changedBy?: mongoose.Types.ObjectId;
    changedByName: string;
    note?: string;
    changedAt: Date;
  }[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SalesOrderSchema = new Schema<ISalesOrder>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    salesmanId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    salesmanName: { type: String, trim: true },
    source: {
      type: String,
      enum: ["order", "pos"],
      default: "order",
    },
    orderDate: { type: Date, required: true, default: Date.now, index: true },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: [
        "draft",
        "pending_approval",
        "confirmed",
        "dispatched",
        "completed",
        "cancelled",
        "rejected",
      ],
      default: "draft",
      index: true,
    },
    paymentTerms: {
      type: String,
      enum: ["cash", "credit"],
      default: "credit",
    },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        productName: { type: String, required: true },
        sku: { type: String, required: true },
        quantity: { type: Number, required: true, min: 0.0001 },
        unitPrice: { type: Number, required: true, min: 0 },
        discountPercent: { type: Number, default: 0, min: 0, max: 100 },
        discountAmount: { type: Number, default: 0, min: 0 },
        taxAmount: { type: Number, default: 0, min: 0 },
        lineTotal: { type: Number, required: true, min: 0 },
        fifoOverride: { type: Boolean, default: false },
        overrideBatchId: { type: Schema.Types.ObjectId, ref: "InventoryBatch" },
        overrideReason: { type: String, trim: true, maxlength: 300 },
      },
    ],
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    taxTotal: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    outstandingAmount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "partial", "paid"],
      default: "unpaid",
      index: true,
    },
    verificationRequired: { type: Boolean, default: false },
    stockDeducted: { type: Boolean, default: false },
    stockDeductedAt: { type: Date },
    invoiceId: { type: Schema.Types.ObjectId, ref: "SalesInvoice" },
    invoiceNumber: { type: String },
    notes: { type: String, trim: true, maxlength: 1000 },
    statusHistory: [
      {
        status: { type: String, required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: "User" },
        changedByName: { type: String, required: true },
        note: { type: String },
        changedAt: { type: Date, default: Date.now },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

SalesOrderSchema.index({ businessId: 1, orderNumber: 1 }, { unique: true });

export const SalesOrder: Model<ISalesOrder> =
  mongoose.models.SalesOrder ||
  mongoose.model<ISalesOrder>("SalesOrder", SalesOrderSchema);
