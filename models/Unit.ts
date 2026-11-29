import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IUnit extends Document {
  businessId: mongoose.Types.ObjectId;
  name: string;
  shortName: string;
  allowDecimals: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UnitSchema = new Schema<IUnit>(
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
      maxlength: 60,
    },
    shortName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    allowDecimals: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

UnitSchema.index({ businessId: 1, name: 1 }, { unique: true });

export const Unit: Model<IUnit> =
  mongoose.models.Unit || mongoose.model<IUnit>("Unit", UnitSchema);
