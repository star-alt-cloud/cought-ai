import * as React from "react";
import { cn } from "@/lib/utils";

interface FloatingBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  label: string;
  sublabel?: string;
  animate?: "normal" | "delayed" | "none";
}

export function FloatingBadge({
  icon,
  label,
  sublabel,
  animate = "normal",
  className,
  ...props
}: FloatingBadgeProps) {
  const animClass =
    animate === "normal"
      ? "animate-float"
      : animate === "delayed"
      ? "animate-float-delayed"
      : "";

  return (
    <div
      className={cn(
        "glass-badge flex items-center gap-3 px-4 py-3 text-left transition-transform duration-300 hover:scale-[1.03]",
        animClass,
        className
      )}
      {...props}
    >
      {icon && (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-clinical-teal">
          {icon}
        </div>
      )}
      <div className="leading-tight">
        <p className="text-sm font-bold text-clinical-deep">{label}</p>
        {sublabel && <p className="mt-0.5 text-xs text-clinical-muted">{sublabel}</p>}
      </div>
    </div>
  );
}
