import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IExpense extends Document {
  businessId: mongoose.Types.ObjectId;
  expenseNumber: string;
  categoryId?: mongoose.Types.ObjectId;
  categoryName: string;
  amount: number;
  expenseDate: Date;
  paymentMethod: "cash" | "bank_transfer" | "card" | "other";
  description: string;
  referenceNumber?: string;
  receiptUrl?: string;
  status: "posted" | "reversed";
  reversedReason?: string;
  reversedBy?: mongoose.Types.ObjectId;
  reversedAt?: Date;
  recordedBy: mongoose.Types.ObjectId;
  recordedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    expenseNumber: { type: String, required: true, trim: true, uppercase: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "ExpenseCategory" },
    categoryName: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    expenseDate: { type: Date, required: true, default: Date.now, index: true },
    paymentMethod: {
      type: String,
      enum: ["cash", "bank_transfer", "card", "other"],
      default: "cash",
    },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    referenceNumber: { type: String, trim: true, maxlength: 120 },
    receiptUrl: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["posted", "reversed"],
      default: "posted",
      index: true,
    },
    reversedReason: { type: String, trim: true, maxlength: 500 },
    reversedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reversedAt: { type: Date },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recordedByName: { type: String, required: true },
  },
  { timestamps: true }
);

ExpenseSchema.index({ businessId: 1, expenseNumber: 1 }, { unique: true });

export const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>("Expense", ExpenseSchema);
