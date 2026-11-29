import React from "react";
import Link from "next/link";
import { FiBox } from "react-icons/fi";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-display text-lg font-bold text-[#0F294A]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F294A] text-white">
              <FiBox className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>INVENTOVEN</span>
          </Link>
          <Link
            href="/"
            className="text-xs font-medium text-slate-600 hover:text-[#0F294A]"
          >
            Back to Website
          </Link>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        {children}
      </main>
    </div>
  );
}
