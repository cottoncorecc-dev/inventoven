import type { Metadata } from "next";
import Link from "next/link";
import { FiCheckCircle, FiClock, FiShield } from "react-icons/fi";
import { getServerSession } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { formatDateTime } from "@/lib/utils/format";
import { Payment } from "@/models/Payment";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment Verification",
  description: "Track payment verification status for your INVENTOVEN subscription.",
};

export default async function PaymentVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ paymentId?: string }>;
}) {
  const params = await searchParams;
  const session = await getServerSession();

  let payment: {
    id: string;
    planName: string;
    provider: string;
    paymentCurrency: string;
    paymentAmount: number;
    paymentStatus: string;
    manualReference?: string;
    reviewNotes?: string;
    createdAt: string;
  } | null = null;

  if (params.paymentId && session?.systemRole === "customer" && isDatabaseConfigured()) {
    try {
      await connectDB();
      const doc = await Payment.findOne({
        _id: params.paymentId,
        userId: session.userId,
      }).lean();
      if (doc) {
        payment = {
          id: String(doc._id),
          planName: doc.planName,
          provider: doc.provider,
          paymentCurrency: doc.paymentCurrency,
          paymentAmount: doc.paymentAmount,
          paymentStatus: doc.paymentStatus,
          manualReference: doc.manualReference,
          reviewNotes: doc.reviewNotes,
          createdAt: doc.createdAt.toISOString(),
        };
      }
    } catch {
      payment = null;
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10 space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white">
            <FiShield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F294A]">
              Payment Verification Status
            </h1>
            <p className="text-xs text-slate-500">
              Server-side payment verification &amp; manual approval tracking
            </p>
          </div>
        </div>

        {payment ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F294A]">
                {payment.paymentStatus === "approved" ||
                payment.paymentStatus === "paid" ? (
                  <FiCheckCircle className="h-4 w-4 text-green-700" />
                ) : (
                  <FiClock className="h-4 w-4 text-amber-700" />
                )}
                <span className="uppercase text-xs">{payment.paymentStatus}</span>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Plan</span>
              <span className="font-medium text-slate-900">{payment.planName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Provider</span>
              <span className="font-medium text-slate-900">{payment.provider}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Settlement Amount</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {payment.paymentCurrency} {payment.paymentAmount.toLocaleString()}
              </span>
            </div>
            {payment.manualReference ? (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Reference</span>
                <span className="font-mono text-slate-800">{payment.manualReference}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Submitted At</span>
              <span className="text-slate-700">{formatDateTime(payment.createdAt)}</span>
            </div>
            {payment.paymentStatus === "rejected" ? (
              <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 space-y-1">
                <p className="font-semibold">Payment Rejected</p>
                <p>
                  {payment.reviewNotes ||
                    "Your manual payment transfer could not be verified. Please submit a new payment receipt."}
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 leading-relaxed">
            <p>
              Online payments are verified strictly through server-side webhook
              confirmation, and manual bank transfers are reviewed by authorized
              Devntom Solutions administrators. Your subscription will update
              automatically once verified.
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/app/dashboard"
            className="rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F]"
          >
            Go to Business Workspace
          </Link>
          {payment?.paymentStatus === "rejected" ? (
            <Link
              href="/checkout"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Submit New Payment
            </Link>
          ) : null}
          <Link
            href="/pricing"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Back to Pricing
          </Link>
        </div>
      </div>
    </div>
  );
}
