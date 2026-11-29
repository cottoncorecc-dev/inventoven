import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IUnitConversion extends Document {
  businessId: mongoose.Types.ObjectId;
  fromUnitId: mongoose.Types.ObjectId;
  toUnitId: mongoose.Types.ObjectId;
  factor: number;
  createdAt: Date;
  updatedAt: Date;
}

const UnitConversionSchema = new Schema<IUnitConversion>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    fromUnitId: {
      type: Schema.Types.ObjectId,
      ref: "Unit",
      required: true,
    },
    toUnitId: {
      type: Schema.Types.ObjectId,
      ref: "Unit",
      required: true,
    },
    factor: {
      type: Number,
      required: true,
      min: 0.0001,
    },
  },
  { timestamps: true }
);

UnitConversionSchema.index(
  { businessId: 1, fromUnitId: 1, toUnitId: 1 },
  { unique: true }
);

export const UnitConversion: Model<IUnitConversion> =
  mongoose.models.UnitConversion ||
  mongoose.model<IUnitConversion>("UnitConversion", UnitConversionSchema);
