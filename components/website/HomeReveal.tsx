"use client";

import React from "react";

export function HomeReveal({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  direction?: "up" | "left" | "right" | "scale";
}) {
  return <div className={className}>{children}</div>;
}

export function HomeTextReveal({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  return <div className={className}>{children}</div>;
}
