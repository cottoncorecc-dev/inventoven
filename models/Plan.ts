import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { CurrencyCode } from "@/types";

export interface IPlan extends Document {
  code: string;
  name: string;
  billingType: "monthly" | "yearly" | "lifetime";
  baseCurrency: CurrencyCode;
  basePrice: number;
  discountPercent?: number;
  discountLabel?: string;
  currencyOverrides: Map<string, number>;
  description: string;
  features: string[];
  limits: {
    businesses: string;
    users: string;
    products?: string;
    branches?: string;
    dataIsolation: string;
    maxUsers?: number | null;
    maxProducts?: number | null;
    maxBranches?: number | null;
  };
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PlanSchema = new Schema<IPlan>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    billingType: {
      type: String,
      enum: ["monthly", "yearly", "lifetime"],
      required: true,
      index: true,
    },
    baseCurrency: {
      type: String,
      enum: ["PKR", "USD", "EUR", "GBP", "AED", "SAR"],
      default: "PKR",
    },
    basePrice: {
      type: Number,
      required: true,
      min: 0,
    },
    discountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 95,
    },
    discountLabel: {
      type: String,
      trim: true,
      default: "",
    },
    currencyOverrides: {
      type: Map,
      of: Number,
      default: {},
    },
    description: {
      type: String,
      default: "",
    },
    features: {
      type: [String],
      default: [],
    },
    limits: {
      businesses: { type: String, default: "1 business" },
      users: { type: String, default: "Up to 5 users" },
      products: { type: String, default: "Unlimited products" },
      branches: { type: String, default: "1 branch" },
      dataIsolation: { type: String, default: "Dedicated tenant scope" },
      maxUsers: { type: Number, default: null },
      maxProducts: { type: Number, default: null },
      maxBranches: { type: Number, default: 1 },
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Plan: Model<IPlan> =
  mongoose.models.Plan || mongoose.model<IPlan>("Plan", PlanSchema);
