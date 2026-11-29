import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IProduct extends Document {
  businessId: mongoose.Types.ObjectId;
  name: string;
  productCode: string;
  sku: string;
  barcode?: string;
  categoryId?: mongoose.Types.ObjectId;
  brandId?: mongoose.Types.ObjectId;
  unitId?: mongoose.Types.ObjectId;
  description?: string;
  defaultPurchaseCost: number;
  defaultSellingPrice: number;
  minStockLevel: number;
  imageUrl?: string;
  status: "active" | "inactive" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    productCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 60,
    },
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 60,
    },
    barcode: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      index: true,
    },
    brandId: {
      type: Schema.Types.ObjectId,
      ref: "Brand",
      index: true,
    },
    unitId: {
      type: Schema.Types.ObjectId,
      ref: "Unit",
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    defaultPurchaseCost: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    defaultSellingPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    minStockLevel: {
      type: Number,
      required: true,
      min: 0,
      default: 10,
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ["active", "inactive", "archived"],
      default: "active",
      index: true,
    },
  },
  { timestamps: true }
);

ProductSchema.index({ businessId: 1, productCode: 1 }, { unique: true });
ProductSchema.index({ businessId: 1, sku: 1 }, { unique: true });
ProductSchema.index(
  { businessId: 1, barcode: 1 },
  { unique: true, partialFilterExpression: { barcode: { $type: "string", $gt: "" } } }
);

export const Product: Model<IProduct> =
  mongoose.models.Product || mongoose.model<IProduct>("Product", ProductSchema);
