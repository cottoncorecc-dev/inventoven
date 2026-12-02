import React from "react";
import { FiLoader } from "react-icons/fi";

export default function SaasAdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
        <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Loading portal view...</span>
      </div>
      <div className="h-64 rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
