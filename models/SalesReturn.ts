import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISalesReturnItem {
  productId: mongoose.Types.ObjectId;
  productName: string;
  sku: string;
  quantityReturned: number;
  unitPrice: number;
  lineReturnAmount: number;
  reason:
    | "damaged"
    | "expired"
    | "wrong_product"
    | "excess_quantity"
    | "defective"
    | "other";
  condition: "resalable" | "damaged" | "expired" | "inspection_required";
  batchAllocationsReversed: {
    batchId: mongoose.Types.ObjectId;
    batchNumber: string;
    quantity: number;
    unitCost: number;
    cogsReversed: number;
  }[];
}

export interface ISalesReturn extends Document {
  businessId: mongoose.Types.ObjectId;
  returnNumber: string;
  customerId: mongoose.Types.ObjectId;
  salesInvoiceId: mongoose.Types.ObjectId;
  invoiceNumber: string;
  salesOrderId: mongoose.Types.ObjectId;
  returnDate: Date;
  status: "requested" | "pending_review" | "approved" | "rejected" | "completed";
  items: ISalesReturnItem[];
  totalReturnAmount: number;
  totalCogsReversed: number;
  settlementType: "credit_note" | "refund" | "outstanding_adjustment";
  notes?: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedByName?: string;
  reviewDecisionNote?: string;
  reviewedAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SalesReturnSchema = new Schema<ISalesReturn>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    returnNumber: {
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
    salesInvoiceId: {
      type: Schema.Types.ObjectId,
      ref: "SalesInvoice",
      required: true,
      index: true,
    },
    invoiceNumber: { type: String, required: true },
    salesOrderId: {
      type: Schema.Types.ObjectId,
      ref: "SalesOrder",
      required: true,
    },
    returnDate: { type: Date, required: true, default: Date.now },
    status: {
      type: String,
      enum: ["requested", "pending_review", "approved", "rejected", "completed"],
      default: "pending_review",
      index: true,
    },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        productName: { type: String, required: true },
        sku: { type: String, required: true },
        quantityReturned: { type: Number, required: true, min: 0.0001 },
        unitPrice: { type: Number, required: true, min: 0 },
        lineReturnAmount: { type: Number, required: true, min: 0 },
        reason: {
          type: String,
          enum: [
            "damaged",
            "expired",
            "wrong_product",
            "excess_quantity",
            "defective",
            "other",
          ],
          required: true,
        },
        condition: {
          type: String,
          enum: ["resalable", "damaged", "expired", "inspection_required"],
          required: true,
        },
        batchAllocationsReversed: [
          {
            batchId: { type: Schema.Types.ObjectId, ref: "InventoryBatch" },
            batchNumber: { type: String },
            quantity: { type: Number },
            unitCost: { type: Number },
            cogsReversed: { type: Number },
          },
        ],
      },
    ],
    totalReturnAmount: { type: Number, required: true, min: 0 },
    totalCogsReversed: { type: Number, default: 0, min: 0 },
    settlementType: {
      type: String,
      enum: ["credit_note", "refund", "outstanding_adjustment"],
      default: "outstanding_adjustment",
    },
    notes: { type: String, trim: true, maxlength: 1000 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedByName: { type: String },
    reviewDecisionNote: { type: String, trim: true, maxlength: 500 },
    reviewedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

SalesReturnSchema.index({ businessId: 1, returnNumber: 1 }, { unique: true });

export const SalesReturn: Model<ISalesReturn> =
  mongoose.models.SalesReturn ||
  mongoose.model<ISalesReturn>("SalesReturn", SalesReturnSchema);
