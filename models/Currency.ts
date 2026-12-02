import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { CurrencyCode, PaymentProvider } from "@/types";

export interface ICurrency extends Document {
  code: CurrencyCode;
  name: string;
  symbol: string;
  exchangeRateFromPKR: number;
  isDefault: boolean;
  isActive: boolean;
  supportedProviders: PaymentProvider[];
  createdAt: Date;
  updatedAt: Date;
}

const CurrencySchema = new Schema<ICurrency>(
  {
    code: {
      type: String,
      enum: ["PKR", "USD", "EUR", "GBP", "AED", "SAR"],
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    symbol: {
      type: String,
      required: true,
      trim: true,
    },
    exchangeRateFromPKR: {
      type: Number,
      required: true,
      min: 0.000001,
    },
    isDefault: {
      type: Boolean,
      default: false,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    supportedProviders: {
      type: [String],
      enum: ["stripe", "gopayfast", "manual_bank_transfer"],
      default: ["manual_bank_transfer"],
    },
  },
  {
    timestamps: true,
  }
);

export const Currency: Model<ICurrency> =
  mongoose.models.Currency || mongoose.model<ICurrency>("Currency", CurrencySchema);
