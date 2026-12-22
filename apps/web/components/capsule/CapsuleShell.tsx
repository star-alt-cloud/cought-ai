import * as React from "react";
import { cn } from "@/lib/utils";

interface CapsuleShellProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  padding?: "none" | "sm" | "md" | "lg";
}

export function CapsuleShell({
  children,
  className,
  padding = "md",
  ...props
}: CapsuleShellProps) {
  const paddings = {
    none: "",
    sm: "p-5 sm:p-6",
    md: "p-6 sm:p-10",
    lg: "p-7 sm:p-12 lg:p-14",
  };
  return (
    <div className={cn("capsule-shell relative overflow-hidden", paddings[padding], className)} {...props}>
      {children}
    </div>
  );
}
