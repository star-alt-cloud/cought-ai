"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const capsuleButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-500/25 disabled:pointer-events-none disabled:opacity-55 active:scale-[0.98]",
  {
    variants: {
      variant: {
        primary:
          "bg-clinical-teal text-white shadow-teal-glow hover:bg-clinical-teal-hover",
        deep: "bg-clinical-deep text-white shadow-capsule-soft hover:bg-[#0b3c49]",
        outline:
          "border border-slate-200 bg-white text-clinical-deep hover:border-clinical-teal hover:bg-teal-50/50",
        soft: "bg-teal-50 text-clinical-deep hover:bg-teal-100/80",
        danger: "bg-red-500 text-white hover:bg-red-600 shadow-sm",
        ghost: "text-clinical-muted hover:bg-slate-100 hover:text-clinical-deep",
      },
      size: {
        sm: "px-4 py-2 text-xs",
        md: "px-6 py-3 text-sm",
        lg: "px-8 py-3.5 text-base",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface CapsuleButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof capsuleButtonVariants> {
  isLoading?: boolean;
}

export const CapsuleButton = React.forwardRef<HTMLButtonElement, CapsuleButtonProps>(
  ({ className, variant, size, isLoading = false, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || isLoading}
      className={cn(capsuleButtonVariants({ variant, size }), className)}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
);
CapsuleButton.displayName = "CapsuleButton";
