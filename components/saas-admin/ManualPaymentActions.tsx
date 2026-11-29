"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FiCheck, FiExternalLink, FiX } from "react-icons/fi";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export function ManualPaymentActions({
  paymentId,
  hasReceipt,
}: {
  paymentId: string;
  hasReceipt: boolean;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [decision, setDecision] = useState<"approved" | "rejected" | null>(null);
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!decision) return;
    if (decision === "rejected" && !rejectionNotes.trim()) {
      addToast({
        type: "error",
        title: "Reason required",
        message: "Please provide a clear rejection reason for the customer.",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/saas-admin/payments/${paymentId}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({
          decision,
          notes: rejectionNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast({
          type: "error",
          title: "Review failed",
          message: data.error || "Unable to review payment.",
        });
        return;
      }
      addToast({
        type: "success",
        title: `Payment ${decision}`,
        message: data.message,
      });
      setDecision(null);
      setRejectionNotes("");
      router.refresh();
    } catch {
      addToast({
        type: "error",
        title: "Network error",
        message: "Could not submit review decision.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {hasReceipt ? (
        <a
          href={`/api/saas-admin/payments/${paymentId}/receipt`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <span>Receipt</span>
          <FiExternalLink className="h-3 w-3" />
        </a>
      ) : null}
      <button
        type="button"
        onClick={() => setDecision("approved")}
        className="inline-flex items-center gap-1 rounded-md bg-green-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-800 whitespace-nowrap"
      >
        <FiCheck className="h-3.5 w-3.5" />
        <span>Approve</span>
      </button>
      <button
        type="button"
        onClick={() => setDecision("rejected")}
        className="inline-flex items-center gap-1 rounded-md bg-red-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-800 whitespace-nowrap"
      >
        <FiX className="h-3.5 w-3.5" />
        <span>Reject</span>
      </button>

      <ConfirmDialog
        open={Boolean(decision)}
        title={
          decision === "approved"
            ? "Approve Manual Payment"
            : "Reject Manual Payment"
        }
        description={
          decision === "approved"
            ? "Approving this payment activates the business subscription entitlement immediately."
            : "Rejecting this payment keeps the business subscription unactivated."
        }
        confirmLabel={decision === "approved" ? "Approve Payment" : "Reject Payment"}
        variant={decision === "rejected" ? "danger" : "primary"}
        loading={submitting}
        onConfirm={handleConfirm}
        onCancel={() => {
          setDecision(null);
          setRejectionNotes("");
        }}
      >
        {decision === "rejected" ? (
          <div>
            <label
              htmlFor={`reject-reason-${paymentId}`}
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Rejection Reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id={`reject-reason-${paymentId}`}
              rows={3}
              value={rejectionNotes}
              onChange={(e) => setRejectionNotes(e.target.value)}
              placeholder="Explain why the bank transfer receipt could not be verified..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
