import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { SystemRole } from "@/types";

export interface IUser extends Document {
  fullName: string;
  email: string;
  phone?: string;
  passwordHash?: string;
  googleId?: string;
  authProvider: "credentials" | "google" | "both";
  emailVerified: boolean;
  systemRole: SystemRole;
  adminRoleId?: mongoose.Types.ObjectId;
  isActive: boolean;
  resetPasswordTokenHash?: string;
  resetPasswordExpiresAt?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },
    authProvider: {
      type: String,
      enum: ["credentials", "google", "both"],
      default: "credentials",
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    systemRole: {
      type: String,
      enum: ["customer", "saas_admin"],
      default: "customer",
      index: true,
    },
    adminRoleId: {
      type: Schema.Types.ObjectId,
      ref: "AdminRole",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      select: false,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
