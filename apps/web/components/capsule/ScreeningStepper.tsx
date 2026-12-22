"use client";

import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface ScreeningStepperProps {
  currentStep: 1 | 2 | 3;
}

const STEPS = [
  { step: 1, label: "Gejala & Risiko" },
  { step: 2, label: "Audio Batuk" },
  { step: 3, label: "Hasil Analisis" },
] as const;

export function ScreeningStepper({ currentStep }: ScreeningStepperProps) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
      {STEPS.map((item, idx) => {
        const isDone = item.step < currentStep;
        const isActive = item.step === currentStep;
        return (
          <React.Fragment key={item.step}>
            <div
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all sm:text-sm",
                isActive &&
                  "border-clinical-teal bg-clinical-teal text-white shadow-teal-glow",
                isDone && "border-teal-200 bg-teal-50 text-clinical-deep",
                !isActive && !isDone && "border-slate-200 bg-white text-slate-400"
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold",
                  isActive && "bg-white/25 text-white",
                  isDone && "bg-clinical-teal text-white",
                  !isActive && !isDone && "bg-slate-100 text-slate-400"
                )}
              >
                {isDone ? <Check className="h-3 w-3" /> : item.step}
              </span>
              <span>{item.label}</span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={cn(
                  "hidden h-0.5 w-8 rounded-full sm:block",
                  item.step < currentStep ? "bg-clinical-teal" : "bg-slate-200"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
