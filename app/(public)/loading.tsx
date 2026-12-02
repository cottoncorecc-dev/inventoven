import React from "react";
import { FiLoader } from "react-icons/fi";

export default function PublicLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-8 animate-pulse">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
        <FiLoader className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Loading page...</span>
      </div>
      <div className="space-y-3 max-w-2xl">
        <div className="h-8 w-3/4 rounded-lg bg-slate-200" />
        <div className="h-4 w-full rounded bg-slate-200" />
        <div className="h-4 w-2/3 rounded bg-slate-200" />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-48 rounded-xl border border-slate-200 bg-white p-6" />
        ))}
      </div>
    </div>
  );
}
