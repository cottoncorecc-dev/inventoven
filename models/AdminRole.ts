import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IAdminRole extends Document {
  name: string;
  slug: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AdminRoleSchema = new Schema<IAdminRole>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      default: "",
    },
    permissions: {
      type: [String],
      default: [],
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const AdminRole: Model<IAdminRole> =
  mongoose.models.AdminRole || mongoose.model<IAdminRole>("AdminRole", AdminRoleSchema);
