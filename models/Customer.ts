import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICustomer extends Document {
  businessId: mongoose.Types.ObjectId;
  shopName: string;
  ownerName?: string;
  phone: string;
  whatsappNumber?: string;
  email?: string;
  address?: string;
  area?: string;
  openingBalance: number;
  currentBalance: number;
  creditLimit: number;
  paymentTermsDays: number;
  assignedSalesmanId?: mongoose.Types.ObjectId;
  notes?: string;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    shopName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    ownerName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    whatsappNumber: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    area: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    openingBalance: {
      type: Number,
      default: 0,
    },
    currentBalance: {
      type: Number,
      default: 0,
    },
    creditLimit: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentTermsDays: {
      type: Number,
      default: 15,
      min: 0,
    },
    assignedSalesmanId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
  },
  { timestamps: true }
);

CustomerSchema.index({ businessId: 1, shopName: 1 });

export const Customer: Model<ICustomer> =
  mongoose.models.Customer || mongoose.model<ICustomer>("Customer", CustomerSchema);
