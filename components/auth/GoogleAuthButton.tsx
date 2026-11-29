"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FcGoogle } from "react-icons/fc";
import { useToast } from "@/components/ui/ToastProvider";

interface GoogleAuthButtonProps {
  mode: "login" | "register";
  businessName?: string;
  disabled?: boolean;
  onError?: (message: string) => void;
}

export function GoogleAuthButton({
  mode,
  businessName,
  disabled = false,
  onError,
}: GoogleAuthButtonProps) {
  const router = useRouter();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || "";
      if (
        !origin.endsWith(".run.app") &&
        !origin.includes("localhost") &&
        !origin.includes("127.0.0.1")
      ) {
        return;
      }

      if (event.data?.type === "INVENTOVEN_OAUTH_SUCCESS") {
        setLoading(false);
        addToast({
          type: "success",
          title: "Google authentication complete",
          message: event.data.message || "Redirecting to your workspace...",
        });
        router.push(event.data.redirectTo || "/app/dashboard");
        router.refresh();
      } else if (event.data?.type === "INVENTOVEN_OAUTH_ERROR") {
        setLoading(false);
        const msg =
          event.data.message || "Google authentication was cancelled or failed.";
        onError?.(msg);
        addToast({
          type: "error",
          title: "Google sign-in incomplete",
          message: msg,
        });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [addToast, onError, router]);

  const handleClick = async () => {
    if (loading || disabled) return;
    setLoading(true);
    onError?.("");

    try {
      const query = new URLSearchParams({ mode });
      if (businessName?.trim()) {
        query.set("businessName", businessName.trim());
      }

      const res = await fetch(`/api/auth/google/url?${query.toString()}`);
      const data = await res.json();

      if (!res.ok || !data.url) {
        const msg = data.error || "Unable to start Google authentication.";
        onError?.(msg);
        addToast({
          type: "error",
          title: "Google OAuth unavailable",
          message: msg,
        });
        setLoading(false);
        return;
      }

      const popup = window.open(
        data.url,
        "inventoven_google_oauth",
        "width=540,height=660"
      );

      if (!popup) {
        const msg =
          "Popup was blocked by your browser. Please allow popups for this site and try again.";
        onError?.(msg);
        setLoading(false);
        return;
      }

      const timer = setInterval(() => {
        if (popup.closed) {
          clearInterval(timer);
          setLoading(false);
        }
      }, 600);
    } catch {
      const msg = "Network error while initiating Google sign-in.";
      onError?.(msg);
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading || disabled}
      className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:opacity-60 transition-colors"
    >
      <FcGoogle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{loading ? "Waiting for Google..." : "Continue with Google"}</span>
    </button>
  );
}
