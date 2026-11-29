import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IInvoiceSequence extends Document {
  businessId: mongoose.Types.ObjectId;
  key: string;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceSequenceSchema = new Schema<IInvoiceSequence>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
    },
    seq: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

InvoiceSequenceSchema.index({ businessId: 1, key: 1 }, { unique: true });

export const InvoiceSequence: Model<IInvoiceSequence> =
  mongoose.models.InvoiceSequence ||
  mongoose.model<IInvoiceSequence>("InvoiceSequence", InvoiceSequenceSchema);
