import React from "react";
import { FiLoader } from "react-icons/fi";

export default function AppWorkspaceLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
        <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Loading workspace...</span>
      </div>
      <div className="h-24 rounded-xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
    </div>
  );
}
