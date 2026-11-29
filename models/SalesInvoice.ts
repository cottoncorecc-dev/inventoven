import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISalesInvoice extends Document {
  businessId: mongoose.Types.ObjectId;
  invoiceNumber: string;
  salesOrderId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  salesmanId?: mongoose.Types.ObjectId;
  invoiceDate: Date;
  dueDate?: Date;
  items: {
    productId: mongoose.Types.ObjectId;
    productName: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    taxAmount: number;
    lineTotal: number;
    cogsTotal: number;
  }[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  totalCogs: number;
  grossProfit: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  verificationStatus: "not_required" | "verified";
  verifiedByName?: string;
  verifiedAt?: Date;
  verificationSignature?: string;
  termsSnapshot?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SalesInvoiceSchema = new Schema<ISalesInvoice>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
      unique: true,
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
    invoiceDate: { type: Date, required: true, default: Date.now, index: true },
    dueDate: { type: Date },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        productName: { type: String, required: true },
        sku: { type: String, required: true },
        quantity: { type: Number, required: true },
        unitPrice: { type: Number, required: true },
        discountAmount: { type: Number, default: 0 },
        taxAmount: { type: Number, default: 0 },
        lineTotal: { type: Number, required: true },
        cogsTotal: { type: Number, default: 0 },
      },
    ],
    subtotal: { type: Number, required: true },
    discountTotal: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    totalCogs: { type: Number, default: 0 },
    grossProfit: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    outstandingAmount: { type: Number, required: true },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "partial", "paid"],
      default: "unpaid",
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ["not_required", "verified"],
      default: "not_required",
    },
    verifiedByName: { type: String },
    verifiedAt: { type: Date },
    verificationSignature: { type: String },
    termsSnapshot: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

SalesInvoiceSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });

export const SalesInvoice: Model<ISalesInvoice> =
  mongoose.models.SalesInvoice ||
  mongoose.model<ISalesInvoice>("SalesInvoice", SalesInvoiceSchema);
