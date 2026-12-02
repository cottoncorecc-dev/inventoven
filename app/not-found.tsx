import Link from "next/link";
import { FiArrowLeft, FiCompass, FiHome } from "react-icons/fi";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F9] px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F294A]/10 text-[#0F294A]">
          <FiCompass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#1D4ED8]">
          Error 404
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#0F294A]">Page not found</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          The page or workspace route you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E3A5F]"
          >
            <FiHome className="h-4 w-4" aria-hidden="true" />
            Go to Home
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F294A] transition hover:bg-slate-50"
          >
            <FiArrowLeft className="h-4 w-4" aria-hidden="true" />
            Workspace Login
          </Link>
        </div>
      </div>
    </main>
  );
}
