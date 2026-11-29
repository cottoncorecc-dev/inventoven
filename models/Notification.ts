import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface INotification extends Document {
  businessId: mongoose.Types.ObjectId;
  targetRole?: string;
  targetUserId?: mongoose.Types.ObjectId;
  type:
    | "low_stock"
    | "order_verified"
    | "order_rejected"
    | "return_requested"
    | "handover_submitted"
    | "system";
  title: string;
  message: string;
  linkHref?: string;
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    targetRole: { type: String },
    targetUserId: { type: Schema.Types.ObjectId, ref: "User" },
    type: {
      type: String,
      enum: [
        "low_stock",
        "order_verified",
        "order_rejected",
        "return_requested",
        "handover_submitted",
        "system",
      ],
      default: "system",
    },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, required: true, maxlength: 500 },
    linkHref: { type: String, maxlength: 200 },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

NotificationSchema.index({ businessId: 1, createdAt: -1 });

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", NotificationSchema);
