"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Calendar,
  ChevronRight,
  History,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { useAuth } from "@/components/providers/AuthProvider";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { Badge } from "@/components/ui/badge";
import { RiskGaugeChart } from "@/components/charts/RiskGaugeChart";
import { MedicalDisclaimer } from "@/components/layout/MedicalDisclaimer";
import { apiClient } from "@/lib/api-client";
import { RISK_META } from "@/lib/constants";
import { formatTanggal } from "@/lib/utils";
import type { ScreeningListItem } from "@/types/api";

function DashboardContent() {
  const { user } = useAuth();
  const { data: history = [], isLoading } = useQuery({
    queryKey: ["screenings", "history"],
    queryFn: () => apiClient.get<ScreeningListItem[]>("/screenings/history"),
  });

  const latest = history[0] || null;
  const avgScore =
    history.length > 0
      ? history.reduce((acc, item) => acc + item.final_risk_score, 0) / history.length
      : 0;
  const highRiskCount = history.filter((h) => h.kategori_risiko === "TINGGI").length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-8 sm:px-6">
      {/* Top welcome hero capsule */}
      <CapsuleShell padding="md">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <Badge variant="teal">
              <ShieldCheck className="h-3.5 w-3.5" />
              Portal Pasien • {user?.role}
            </Badge>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal sm:text-3xl">
              Halo, {user?.nama}
            </h1>
            <p className="text-sm text-clinical-muted">
              Pantau kondisi pernapasan Anda dan lakukan pre-screening mandiri secara berkala.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/screening">
              <CapsuleButton size="lg">
                Mulai Pre-Screening
                <ArrowRight className="h-5 w-5" />
              </CapsuleButton>
            </Link>
          </div>
        </div>
      </CapsuleShell>

      {/* Floating Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-badge p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-clinical-muted">
            Total Pemeriksaan
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-clinical-deep">
            {history.length}
          </p>
        </div>
        <div className="glass-badge p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-clinical-muted">
            Rata-Rata Skor Risiko
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-clinical-teal">
            {avgScore.toFixed(1)}
          </p>
        </div>
        <div className="glass-badge p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-clinical-muted">
            Catatan Risiko Tinggi
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-red-500">
            {highRiskCount}
          </p>
        </div>
      </div>

      {/* Main grid: Latest result gauge + Recent history list */}
      <div className="grid gap-6 lg:grid-cols-12">
        <CapsuleShell padding="md" className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-clinical-charcoal">
              Pemeriksaan Terakhir
            </h2>
            <Activity className="h-5 w-5 text-clinical-teal" />
          </div>

          {isLoading ? (
            <div className="flex h-60 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-clinical-teal" />
            </div>
          ) : latest ? (
            <div className="text-center">
              <RiskGaugeChart
                score={latest.final_risk_score}
                category={latest.kategori_risiko}
                size="md"
              />
              <p className="mt-2 text-xs text-clinical-muted">
                <Calendar className="mr-1 inline h-3.5 w-3.5" />
                {formatTanggal(latest.tanggal)}
              </p>
              <p className="mt-3 text-sm text-clinical-muted">
                {RISK_META[latest.kategori_risiko].description}
              </p>
              <Link href={`/screening/result/${latest.id_screening}`} className="mt-4 inline-block">
                <CapsuleButton variant="soft" size="sm">
                  Lihat Detail Hasil
                  <ChevronRight className="h-4 w-4" />
                </CapsuleButton>
              </Link>
            </div>
          ) : (
            <div className="py-10 text-center">
              <p className="text-sm text-clinical-muted">
                Belum ada riwayat pemeriksaan. Mulai pre-screening pertama Anda sekarang.
              </p>
              <Link href="/screening" className="mt-4 inline-block">
                <CapsuleButton size="sm">Mulai Sekarang</CapsuleButton>
              </Link>
            </div>
          )}
        </CapsuleShell>

        <CapsuleShell padding="md" className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-clinical-charcoal">
              Riwayat Terbaru
            </h2>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-clinical-teal hover:underline"
            >
              <History className="h-3.5 w-3.5" />
              Lihat Semua
            </Link>
          </div>

          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-clinical-teal" />
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-clinical-muted">
              Riwayat pemeriksaan Anda akan muncul di sini setelah menyelesaikan pre-screening.
            </div>
          ) : (
            <div className="space-y-3">
              {history.slice(0, 4).map((item) => {
                const variant =
                  item.kategori_risiko === "RENDAH"
                    ? "low"
                    : item.kategori_risiko === "SEDANG"
                    ? "medium"
                    : "high";
                return (
                  <Link
                    key={item.id_screening}
                    href={`/screening/result/${item.id_screening}`}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 transition hover:border-teal-200 hover:bg-teal-50/40"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-bold text-clinical-charcoal">
                          Skor {item.final_risk_score.toFixed(1)}
                        </span>
                        <Badge variant={variant}>{RISK_META[item.kategori_risiko].label}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-clinical-muted">
                        {formatTanggal(item.tanggal)}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-400" />
                  </Link>
                );
              })}
            </div>
          )}
        </CapsuleShell>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
