"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { Badge } from "@/components/ui/badge";
import { MedicalDisclaimer } from "@/components/layout/MedicalDisclaimer";
import { apiClient } from "@/lib/api-client";
import { RISK_META } from "@/lib/constants";
import { cn, formatTanggal } from "@/lib/utils";
import type { RiskCategory, ScreeningListItem } from "@/types/api";

const FILTER_OPTIONS: { label: string; value: "ALL" | RiskCategory }[] = [
  { label: "Semua", value: "ALL" },
  { label: "Rendah", value: "RENDAH" },
  { label: "Sedang", value: "SEDANG" },
  { label: "Tinggi", value: "TINGGI" },
];

function HistoryContent() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"ALL" | RiskCategory>("ALL");

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["screenings", "history", filter],
    queryFn: () =>
      apiClient.get<ScreeningListItem[]>(
        filter === "ALL"
          ? "/screenings/history"
          : `/screenings/history?kategori=${filter}`
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/screenings/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["screenings"] });
    },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-8 sm:px-6">
      <CapsuleShell padding="md">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal sm:text-3xl">
              Riwayat Pre-Screening
            </h1>
            <p className="mt-1 text-sm text-clinical-muted">
              Buka kembali detail pemeriksaan atau pantau perubahan skor risiko Anda.
            </p>
          </div>
          <Link href="/screening">
            <CapsuleButton>
              <Plus className="h-4 w-4" />
              Screening Baru
            </CapsuleButton>
          </Link>
        </div>

        {/* Category Filter Pills */}
        <div className="mb-6 flex flex-wrap gap-2">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-xs font-semibold transition",
                filter === opt.value
                  ? "border-clinical-teal bg-clinical-teal text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:border-teal-200"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-clinical-teal" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 p-10 text-center">
            <p className="text-sm text-clinical-muted">
              Belum ada riwayat pemeriksaan untuk filter ini.
            </p>
            <Link href="/screening" className="mt-4 inline-block">
              <CapsuleButton size="sm">Mulai Pre-Screening</CapsuleButton>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const meta = RISK_META[item.kategori_risiko];
              const variant =
                item.kategori_risiko === "RENDAH"
                  ? "low"
                  : item.kategori_risiko === "SEDANG"
                  ? "medium"
                  : "high";

              return (
                <div
                  key={item.id_screening}
                  className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-100 bg-slate-50/70 p-5 transition hover:border-teal-200 hover:bg-white sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-2xl font-extrabold text-clinical-charcoal">
                        {item.final_risk_score.toFixed(1)}
                      </span>
                      <Badge variant={variant}>{meta.label}</Badge>
                      <span className="inline-flex items-center gap-1 text-xs text-clinical-muted">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatTanggal(item.tanggal)}
                      </span>
                    </div>
                    <p className="text-xs text-clinical-muted">
                      Audio AI: <strong>{(item.audio_probability * 100).toFixed(0)}%</strong> •
                      Gejala: <strong>{item.symptom_score.toFixed(0)}</strong> • Faktor Risiko:{" "}
                      <strong>{item.risk_factor_score.toFixed(0)}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Hapus riwayat"
                      onClick={() => {
                        if (confirm("Hapus riwayat pre-screening ini?")) {
                          deleteMutation.mutate(item.id_screening);
                        }
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <Link href={`/screening/result/${item.id_screening}`}>
                      <CapsuleButton variant="soft" size="sm">
                        Detail
                        <ChevronRight className="h-4 w-4" />
                      </CapsuleButton>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CapsuleShell>

      <MedicalDisclaimer compact />
    </div>
  );
}

export default function HistoryPage() {
  return (
    <AuthGuard>
      <HistoryContent />
    </AuthGuard>
  );
}
