"use client";

import React, { useRef } from "react";

interface OtpInputProps {
  id?: string;
  length?: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string | null;
  label?: string;
}

export function OtpInput({
  id = "otp-code",
  length = 6,
  value,
  onChange,
  disabled = false,
  error,
  label = "6-digit verification code",
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? "");

  const focusIndex = (idx: number) => {
    const target = inputsRef.current[Math.max(0, Math.min(length - 1, idx))];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const updateAt = (index: number, char: string) => {
    const clean = char.replace(/\D/g, "");
    if (!clean) {
      const nextArr = [...digits];
      nextArr[index] = "";
      onChange(nextArr.join(""));
      return;
    }

    // Handle multi-character input / paste cleanly
    if (clean.length > 1) {
      const nextArr = Array.from({ length }, (_, i) => {
        if (i >= index && i - index < clean.length) {
          return clean[i - index] ?? "";
        }
        return digits[i] ?? "";
      });
      onChange(nextArr.join("").slice(0, length));
      focusIndex(Math.min(length - 1, index + clean.length));
      return;
    }

    const nextArr = [...digits];
    nextArr[index] = clean;
    onChange(nextArr.join(""));
    if (index < length - 1) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (digits[index]) {
        const nextArr = [...digits];
        nextArr[index] = "";
        onChange(nextArr.join(""));
      } else if (index > 0) {
        const nextArr = [...digits];
        nextArr[index - 1] = "";
        onChange(nextArr.join(""));
        focusIndex(index - 1);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      focusIndex(index - 1);
    } else if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      focusIndex(index + 1);
    }
  };

  const handlePaste = (
    index: number,
    e: React.ClipboardEvent<HTMLInputElement>
  ) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    if (pasted.length >= length) {
      onChange(pasted.slice(0, length));
      focusIndex(length - 1);
      return;
    }
    const nextArr = [...digits];
    for (let i = 0; i < pasted.length && index + i < length; i++) {
      nextArr[index + i] = pasted[i];
    }
    onChange(nextArr.join(""));
    focusIndex(Math.min(length - 1, index + pasted.length));
  };

  return (
    <div className="space-y-1.5">
      <div
        role="group"
        aria-label={label}
        className="flex items-center gap-1.5 sm:gap-2"
      >
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputsRef.current[idx] = el;
            }}
            id={idx === 0 ? id : `${id}-${idx}`}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={length}
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            aria-label={`${label} digit ${idx + 1} of ${length}`}
            aria-invalid={Boolean(error)}
            value={digit}
            disabled={disabled}
            onChange={(e) => updateAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={(e) => handlePaste(idx, e)}
            onFocus={(e) => e.currentTarget.select()}
            className={`h-10 w-9 sm:h-11 sm:w-10 rounded-lg border text-center font-mono text-sm font-bold text-slate-900 transition-all focus:outline-none focus:ring-2 ${
              error
                ? "border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-red-600/20"
                : digit
                ? "border-[#0F294A] bg-white focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/25"
                : "border-slate-300 bg-white focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/25"
            } disabled:bg-slate-100 disabled:text-slate-500`}
          />
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
