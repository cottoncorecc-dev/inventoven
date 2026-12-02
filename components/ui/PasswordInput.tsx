"use client";

import React, { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";

interface PasswordInputProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  autoComplete?: string;
  disabled?: boolean;
}

export function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  placeholder = "Enter password",
  required = true,
  error,
  helperText,
  autoComplete,
  disabled = false,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  const describedBy = [
    helperText ? `${id}-hint` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-slate-800 mb-1.5"
      >
        {label}
        {required ? (
          <span className="ml-1 text-red-600" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="ml-1.5 text-xs font-normal text-slate-500">
            (optional)
          </span>
        )}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className={`h-10.5 w-full rounded-lg border bg-white px-4 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
            error
              ? "border-red-500 focus:border-red-600 focus:ring-red-600/20"
              : "border-slate-300 focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/20"
          } disabled:bg-slate-50 disabled:text-slate-500`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          title={visible ? `Hide ${label}` : `Show ${label}`}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-700 rounded-r-lg transition-colors"
        >
          {visible ? (
            <FiEyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <FiEye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {helperText && !error ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">
          {helperText}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
