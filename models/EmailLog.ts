import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IEmailLog extends Document {
  businessId?: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  recipientEmail: string;
  eventType:
    | "welcome"
    | "email_otp"
    | "password_reset"
    | "trial_activated"
    | "trial_3days"
    | "trial_1day"
    | "trial_expired"
    | "order_confirmation"
    | "payment_success"
    | "payment_failed"
    | "manual_submitted"
    | "manual_approved"
    | "manual_rejected"
    | "subscription_activated"
    | "subscription_renewed"
    | "renewal_failed"
    | "subscription_cancelled"
    | "subscription_expired"
    | "contact_inquiry";
  subject: string;
  planName?: string;
  businessName?: string;
  amountLabel?: string;
  actionUrl?: string;
  deliveryStatus: "sent" | "queued_no_smtp" | "failed";
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    planName: {
      type: String,
      trim: true,
    },
    businessName: {
      type: String,
      trim: true,
    },
    amountLabel: {
      type: String,
      trim: true,
    },
    actionUrl: {
      type: String,
      trim: true,
    },
    deliveryStatus: {
      type: String,
      enum: ["sent", "queued_no_smtp", "failed"],
      required: true,
      default: "queued_no_smtp",
    },
    errorMessage: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const EmailLog: Model<IEmailLog> =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>("EmailLog", EmailLogSchema);
