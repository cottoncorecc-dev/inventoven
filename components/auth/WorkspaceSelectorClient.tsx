"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiArrowRight, FiBriefcase } from "react-icons/fi";
import { useToast } from "@/components/ui/ToastProvider";

interface WorkspaceOption {
  businessId: string;
  businessName: string;
  status: string;
  role: string;
}

export function WorkspaceSelectorClient({
  workspaces,
  activeBusinessId,
}: {
  workspaces: WorkspaceOption[];
  activeBusinessId?: string;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSelect = async (businessId: string) => {
    setLoadingId(businessId);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/switch-workspace", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "INVENTOVEN",
        },
        body: JSON.stringify({ businessId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to open workspace.");
        return;
      }
      addToast({
        type: "success",
        title: "Workspace selected",
        message: data.message,
      });
      router.push(data.redirectTo || "/app/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Network error while switching workspace.");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 shadow-xs">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          Multi-Workspace Account
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0F294A]">
          Select Business Workspace
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Choose which INVENTOVEN business workspace you want to open.
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <FiAlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <div className="space-y-3">
        {workspaces.map((ws) => {
          const isSuspended = ws.status === "suspended";
          const isCurrent = ws.businessId === activeBusinessId;
          return (
            <button
              key={ws.businessId}
              type="button"
              disabled={isSuspended || Boolean(loadingId)}
              onClick={() => handleSelect(ws.businessId)}
              className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#1D4ED8] hover:bg-slate-50 disabled:opacity-60 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0F294A] text-white">
                  <FiBriefcase className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {ws.businessName}
                  </p>
                  <p className="text-xs text-slate-500 capitalize">
                    Role: {ws.role}
                    {isCurrent ? " · Current" : ""}
                    {isSuspended ? " · Suspended" : ""}
                  </p>
                </div>
              </div>
              <FiArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
