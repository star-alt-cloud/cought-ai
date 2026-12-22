"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "low" | "medium" | "high" | "outline" | "teal";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-slate-100 text-slate-700 border-slate-200",
    teal: "bg-teal-50 text-clinical-deep border-teal-200",
    low: "bg-[#ECFDF5] text-emerald-700 border-emerald-200",
    medium: "bg-[#FFFBEB] text-amber-700 border-amber-200",
    high: "bg-[#FEF2F2] text-red-700 border-red-200",
    outline: "bg-white text-slate-600 border-slate-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
