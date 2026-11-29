import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IBackupRecord extends Document {
  businessId: mongoose.Types.ObjectId;
  backupCode: string;
  snapshotJson: string;
  counts: Record<string, number>;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  createdByEmail: string;
  restoredAt?: Date;
  restoredBy?: mongoose.Types.ObjectId;
  createdAt: Date;
}

const BackupRecordSchema = new Schema<IBackupRecord>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    backupCode: { type: String, required: true, trim: true, uppercase: true },
    snapshotJson: { type: String, required: true },
    counts: { type: Schema.Types.Mixed, default: {} },
    notes: { type: String, trim: true, maxlength: 300 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdByEmail: { type: String, required: true },
    restoredAt: { type: Date },
    restoredBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

BackupRecordSchema.index({ businessId: 1, backupCode: 1 }, { unique: true });

export const BackupRecord: Model<IBackupRecord> =
  mongoose.models.BackupRecord ||
  mongoose.model<IBackupRecord>("BackupRecord", BackupRecordSchema);
