"use client";

import React from "react";
import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";
import { RISK_META } from "@/lib/constants";
import type { RiskCategory } from "@/types/api";

interface RiskGaugeChartProps {
  score: number;
  category: RiskCategory;
  size?: "sm" | "md" | "lg";
}

export function RiskGaugeChart({ score, category, size = "lg" }: RiskGaugeChartProps) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const meta = RISK_META[category];

  const data = [{ name: "Risk", value: clamped, fill: meta.color }];

  const dims =
    size === "sm"
      ? "h-40 w-40"
      : size === "md"
      ? "h-52 w-52"
      : "h-64 w-64";

  const scoreText =
    size === "sm" ? "text-3xl" : size === "md" ? "text-4xl" : "text-5xl";

  return (
    <div className={`relative mx-auto ${dims}`}>
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          cx="50%"
          cy="50%"
          innerRadius="72%"
          outerRadius="96%"
          barSize={size === "sm" ? 12 : 18}
          data={data}
          startAngle={225}
          endAngle={-45}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
          <RadialBar
            background={{ fill: "#E6F4F1" }}
            dataKey="value"
            cornerRadius={999}
          />
        </RadialBarChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`font-display font-extrabold tracking-tight text-clinical-charcoal ${scoreText}`}>
          {clamped.toFixed(0)}
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-widest text-clinical-muted">
          dari 100
        </span>
        <span
          className={`mt-2 rounded-full border px-3 py-0.5 text-[10px] font-bold tracking-wider ${meta.bg} ${meta.border} ${meta.text}`}
        >
          {meta.shortLabel.toUpperCase()}
        </span>
      </div>
    </div>
  );
}
