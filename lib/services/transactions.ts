import mongoose, { type ClientSession } from "mongoose";
import { InvoiceSequence } from "@/models/InvoiceSequence";

export function roundMoney(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function roundQty(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
}

export async function withDbTransaction<T>(
  work: (session: ClientSession | undefined) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Standalone MongoDB instances (without replica set) reject transactions;
    // Atlas clusters support full ACID transactions natively.
    if (
      message.includes("Transaction numbers are only allowed on a replica set") ||
      message.includes("Sessions are not supported")
    ) {
      return work(undefined);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function getNextSequenceNumber(
  businessId: mongoose.Types.ObjectId | string,
  key: string,
  prefix: string,
  session?: ClientSession,
  padLength = 5
): Promise<string> {
  const doc = await InvoiceSequence.findOneAndUpdate(
    { businessId, key },
    { $inc: { seq: 1 } },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      session,
    }
  ).lean();

  const num = String(doc?.seq ?? 1).padStart(padLength, "0");
  return `${prefix}-${num}`;
}
