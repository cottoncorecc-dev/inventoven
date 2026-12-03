import type { Metadata } from "next";
import Link from "next/link";
import mongoose from "mongoose";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import { getServerSession } from "@/lib/auth/session";
import { connectDB, isDatabaseConfigured } from "@/lib/db/mongodb";
import { formatDateTime } from "@/lib/utils/format";
import { NOINDEX_ROBOTS } from "@/lib/website/seo";
import { BusinessMembership } from "@/models/BusinessMembership";
import { Payment } from "@/models/Payment";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment Verification",
  description:
    "Track real-time server verification and approval status for your INVENTOVEN plan payment.",
  robots: NOINDEX_ROBOTS,
};

export default async function PaymentVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ paymentId?: string; gateway?: string }>;
}) {
  const params = await searchParams;
  const session = await getServerSession();

  let payment: {
    id: string;
    planCode: string;
    planName: string;
    billingType?: string;
    provider: string;
    manualChannel?: string;
    paymentCurrency: string;
    paymentAmount: number;
    paymentStatus: string;
    manualReference?: string;
    senderName?: string;
    reviewNotes?: string;
    createdAt: string;
  } | null = null;

  if (
    params.paymentId &&
    mongoose.Types.ObjectId.isValid(params.paymentId) &&
    session?.systemRole === "customer" &&
    isDatabaseConfigured()
  ) {
    try {
      await connectDB();
      const doc = await Payment.findById(params.paymentId).lean();
      if (doc) {
        const isOwnerUser = String(doc.userId) === session.userId;
        const hasBizAccess =
          isOwnerUser ||
          Boolean(
            await BusinessMembership.exists({
              userId: session.userId,
              businessId: doc.businessId,
              status: "active",
            })
          );

        if (hasBizAccess) {
          payment = {
            id: String(doc._id),
            planCode: doc.planCode,
            planName: doc.planName,
            billingType: doc.billingType,
            provider: doc.provider,
            manualChannel: doc.manualChannel,
            paymentCurrency: doc.paymentCurrency,
            paymentAmount: doc.paymentAmount,
            paymentStatus: doc.paymentStatus,
            manualReference: doc.manualReference,
            senderName: doc.senderName,
            reviewNotes: doc.reviewNotes,
            createdAt: doc.createdAt.toISOString(),
          };
        }
      }
    } catch {
      payment = null;
    }
  }

  const isSuccess =
    payment?.paymentStatus === "approved" || payment?.paymentStatus === "paid";
  const isError =
    payment?.paymentStatus === "rejected" ||
    payment?.paymentStatus === "failed" ||
    payment?.paymentStatus === "cancelled";

  return (
    <div className="bg-[#F8FAFC] text-[#111827] py-14 lg:py-20">
      <div className="mx-auto max-w-3xl px-6 lg:px-8">
        <div className="animate-home-reveal rounded-[24px] border border-[#E2E8F0] bg-white p-7 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0E1216] text-white shrink-0">
                <FiShield className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#1D4ED8]">/Billing Verification</p>
                <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.03em] text-[#111827]">
                  Payment Verification Status
                </h1>
                <p className="mt-0.5 text-xs text-[#525C66]">
                  Server-verified payment confirmation &amp; manual approval tracker
                </p>
              </div>
            </div>

            {payment ? (
              <Link
                href={`/payment-verification?paymentId=${encodeURIComponent(payment.id)}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-xs font-medium text-[#111827] hover:bg-white hover:border-slate-300 transition-colors"
              >
                <FiRefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </Link>
            ) : null}
          </div>

          {payment ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#525C66]">Verification Status</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#111827]">
                  {isSuccess ? (
                    <FiCheckCircle className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  ) : isError ? (
                    <FiAlertTriangle className="h-4 w-4 text-red-700" aria-hidden="true" />
                  ) : (
                    <FiClock className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  )}
                  <span className="uppercase text-xs font-semibold">
                    {payment.paymentStatus.replace(/_/g, " ")}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[#525C66]">Plan</span>
                <span className="font-medium text-[#111827]">
                  {payment.planName}
                  {payment.billingType ? ` (${payment.billingType})` : ""}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[#525C66]">Payment Method</span>
                <span className="font-medium text-[#111827]">
                  {payment.provider === "manual_bank_transfer"
                    ? payment.manualChannel === "wallet"
                      ? "Manual Mobile Wallet"
                      : "Manual Bank Transfer"
                    : payment.provider === "gopayfast"
                    ? "GoPayFast"
                    : "Stripe"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-[#525C66]">Settlement Amount</span>
                <span className="font-mono font-semibold text-[#111827] tabular-nums">
                  {payment.paymentCurrency} {payment.paymentAmount.toLocaleString()}
                </span>
              </div>

              {payment.senderName ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#525C66]">Sender Name</span>
                  <span className="text-[#111827]">{payment.senderName}</span>
                </div>
              ) : null}

              {payment.manualReference ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#525C66]">Reference / TID</span>
                  <span className="font-mono text-[#111827] tabular-nums">
                    {payment.manualReference}
                  </span>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-3">
                <span className="text-[#525C66]">Submitted At</span>
                <span className="text-[#334155] tabular-nums">
                  {formatDateTime(payment.createdAt)}
                </span>
              </div>

              {isSuccess ? (
                <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  Your payment has been verified on our server and your INVENTOVEN plan is now active.
                </div>
              ) : isError ? (
                <div className="mt-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 space-y-1">
                  <p className="font-semibold">
                    Payment {payment.paymentStatus.replace(/_/g, " ")}
                  </p>
                  <p>
                    {payment.reviewNotes ||
                      "This payment attempt could not be completed. Please retry checkout or submit a manual transfer receipt."}
                  </p>
                </div>
              ) : (
                <div className="mt-2 rounded-xl border border-[#1D4ED8]/25 bg-[#EFF6FF] p-3.5 text-xs text-[#1E3A8A]">
                  {payment.provider === "manual_bank_transfer"
                    ? "Your manual receipt is currently in the verification queue for Devntom Solutions administrators. Your workspace subscription activates as soon as it is approved."
                    : "Waiting for final webhook confirmation from the payment gateway. Click Refresh in a few moments if you just completed checkout."}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 sm:p-6 text-sm text-[#525C66] leading-relaxed">
              <p>
                Online payments are verified strictly through server-side webhook
                confirmation, and manual bank or wallet transfers are reviewed by
                authorized Devntom Solutions administrators. Sign in to view
                specific payment details or check your billing dashboard.
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/app/dashboard"
              className="inline-flex items-center justify-center rounded-full bg-[#0E1216] hover:bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white transition-colors"
            >
              Go to Business Workspace
            </Link>
            <Link
              href="/app/settings/subscription"
              className="inline-flex items-center justify-center rounded-full border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#F8FAFC] transition-colors"
            >
              View Subscription &amp; Billing
            </Link>
            {isError ? (
              <Link
                href={`/checkout?plan=${encodeURIComponent(payment?.planCode || "")}`}
                className="inline-flex items-center justify-center rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white transition-colors"
              >
                Retry Payment
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
