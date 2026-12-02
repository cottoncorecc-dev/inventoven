import React from "react";
import { FiLoader } from "react-icons/fi";

export default function AuthLoading() {
  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 flex items-center justify-center gap-2.5 text-sm text-slate-600">
      <FiLoader className="h-4 w-4 animate-spin text-[#1D4ED8]" aria-hidden="true" />
      <span>Loading...</span>
    </div>
  );
}
