"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Cpu, Loader2, TrendingUp, Users } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { Badge } from "@/components/ui/badge";
import { apiClient } from "@/lib/api-client";
import { formatShortDate } from "@/lib/utils";
import type { AdminStatsResponse } from "@/types/api";

function AdminDashboardContent() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => apiClient.get<AdminStatsResponse>("/admin/stats"),
  });

  const pieData = stats
    ? [
        { name: "Rendah (<40)", value: stats.risk_distribution.rendah, color: "#10B981" },
        { name: "Sedang (40-70)", value: stats.risk_distribution.sedang, color: "#F59E0B" },
        { name: "Tinggi (>70)", value: stats.risk_distribution.tinggi, color: "#EF4444" },
      ]
    : [];

  const trendData =
    stats?.daily_trend.map((d) => ({
      ...d,
      label: formatShortDate(d.tanggal),
    })) || [];

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <AdminTabs />

      {isLoading || !stats ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-clinical-teal" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Floating Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-badge p-5">
              <div className="flex items-center justify-between text-clinical-muted">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Pengguna</span>
                <Users className="h-4 w-4 text-clinical-teal" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-clinical-deep">
                {stats.total_users}
              </p>
              <p className="mt-1 text-xs text-emerald-600">
                {stats.active_users} akun aktif
              </p>
            </div>

            <div className="glass-badge p-5">
              <div className="flex items-center justify-between text-clinical-muted">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Screening</span>
                <Activity className="h-4 w-4 text-clinical-teal" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-clinical-deep">
                {stats.total_screenings}
              </p>
              <p className="mt-1 text-xs text-clinical-muted">
                {stats.risk_distribution.tinggi} berisiko tinggi
              </p>
            </div>

            <div className="glass-badge p-5">
              <div className="flex items-center justify-between text-clinical-muted">
                <span className="text-xs font-semibold uppercase tracking-wider">Rata-rata Skor</span>
                <TrendingUp className="h-4 w-4 text-clinical-teal" />
              </div>
              <p className="mt-2 font-display text-3xl font-extrabold text-clinical-teal">
                {stats.average_risk_score.toFixed(1)}
              </p>
              <p className="mt-1 text-xs text-clinical-muted">skala multimodal 0–100</p>
            </div>

            <div className="glass-badge p-5">
              <div className="flex items-center justify-between text-clinical-muted">
                <span className="text-xs font-semibold uppercase tracking-wider">Model Aktif</span>
                <Cpu className="h-4 w-4 text-clinical-teal" />
              </div>
              <p className="mt-2 font-display text-lg font-extrabold text-clinical-deep truncate">
                {stats.active_model?.versi || "Fallback Mock"}
              </p>
              <div className="mt-1">
                <Badge variant="teal">
                  Akurasi {stats.active_model ? `${stats.active_model.akurasi.toFixed(1)}%` : "~80%+"}
                </Badge>
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-12">
            <CapsuleShell padding="md" className="lg:col-span-7">
              <h2 className="mb-4 font-display text-lg font-bold text-clinical-charcoal">
                Tren Pre-Screening 7 Hari Terakhir
              </h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748B" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "16px",
                        border: "1px solid #E2E8F0",
                        boxShadow: "0 12px 30px -12px rgba(15,76,92,0.18)",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="rendah" name="Rendah" stackId="a" fill="#10B981" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="sedang" name="Sedang" stackId="a" fill="#F59E0B" />
                    <Bar dataKey="tinggi" name="Tinggi" stackId="a" fill="#EF4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CapsuleShell>

            <CapsuleShell padding="md" className="lg:col-span-5">
              <h2 className="mb-4 font-display text-lg font-bold text-clinical-charcoal">
                Distribusi Kategori Risiko
              </h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={4}
                    >
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CapsuleShell>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AuthGuard allowedRoles={["ADMIN", "DATA_SCIENTIST", "NAKES"]}>
      <AdminDashboardContent />
    </AuthGuard>
  );
}
