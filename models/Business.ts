import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { CurrencyCode } from "@/types";

export interface IBusiness extends Document {
  name: string;
  slug: string;
  businessType?: string;
  ownerId: mongoose.Types.ObjectId;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  defaultCurrency: CurrencyCode;
  status: "active" | "suspended";
  trialUsed: boolean;
  trialFingerprint?: string;
  invoicePrefix: string;
  invoiceFooter?: string;
  logoUrl?: string;
  registrationNumber?: string;
  taxNumber?: string;
  timezone: string;
  allowNegativeStock: boolean;
  allowFifoOverride: boolean;
  requireOrderVerification: boolean;
  termsAndConditions?: string;
  orderVerificationTerms?: string;
  emailNotifications: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BusinessSchema = new Schema<IBusiness>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    businessType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "Wholesale Distribution",
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    city: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    country: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "Pakistan",
    },
    defaultCurrency: {
      type: String,
      enum: ["PKR", "USD", "EUR", "GBP", "AED", "SAR"],
      default: "PKR",
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    trialUsed: {
      type: Boolean,
      default: true,
      index: true,
    },
    trialFingerprint: {
      type: String,
      trim: true,
      index: true,
    },
    invoicePrefix: {
      type: String,
      trim: true,
      default: "INV",
      maxlength: 12,
    },
    invoiceFooter: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "Thank you for your wholesale business with us.",
    },
    logoUrl: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    registrationNumber: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    taxNumber: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    timezone: {
      type: String,
      trim: true,
      default: "Asia/Karachi",
      maxlength: 60,
    },
    allowNegativeStock: {
      type: Boolean,
      default: false,
    },
    allowFifoOverride: {
      type: Boolean,
      default: true,
    },
    requireOrderVerification: {
      type: Boolean,
      default: false,
    },
    termsAndConditions: {
      type: String,
      trim: true,
      maxlength: 3000,
      default:
        "Goods once sold and verified are subject to our return policy within 7 days in original condition.",
    },
    orderVerificationTerms: {
      type: String,
      trim: true,
      maxlength: 3000,
      default:
        "By signing below, the shop owner confirms quantities, unit prices, and outstanding balance terms.",
    },
    emailNotifications: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Business: Model<IBusiness> =
  mongoose.models.Business || mongoose.model<IBusiness>("Business", BusinessSchema);

