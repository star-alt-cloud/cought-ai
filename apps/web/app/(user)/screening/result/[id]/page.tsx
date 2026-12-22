"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Hospital,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { ScreeningStepper } from "@/components/capsule/ScreeningStepper";
import { RiskGaugeChart } from "@/components/charts/RiskGaugeChart";
import { Badge } from "@/components/ui/badge";
import { MedicalDisclaimer } from "@/components/layout/MedicalDisclaimer";
import { apiClient, ApiError } from "@/lib/api-client";
import { RISK_META } from "@/lib/constants";
import { formatTanggal } from "@/lib/utils";
import type { ScreeningDetail } from "@/types/api";

function ResultContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const { data, isLoading, error } = useQuery({
    queryKey: ["screening", id],
    queryFn: () => apiClient.get<ScreeningDetail>(`/screenings/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center">
        <div className="glass-badge flex items-center gap-3 px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-clinical-teal" />
          <span className="text-sm font-medium text-clinical-deep">
            Memuat hasil analisis...
          </span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <CapsuleShell className="text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-red-500" />
          <h1 className="mt-3 font-display text-xl font-bold text-clinical-charcoal">
            Hasil Tidak Ditemukan
          </h1>
          <p className="mt-1 text-sm text-clinical-muted">
            {error instanceof ApiError
              ? error.detail
              : "Data pre-screening tidak dapat diakses."}
          </p>
          <Link href="/dashboard" className="mt-5 inline-block">
            <CapsuleButton>Kembali ke Dashboard</CapsuleButton>
          </Link>
        </CapsuleShell>
      </div>
    );
  }

  const meta = RISK_META[data.kategori_risiko];
  const badgeVariant =
    data.kategori_risiko === "RENDAH"
      ? "low"
      : data.kategori_risiko === "SEDANG"
      ? "medium"
      : "high";

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 pt-8 sm:px-6">
      <CapsuleShell padding="md">
        <ScreeningStepper currentStep={3} />

        <div className="grid items-center gap-8 md:grid-cols-12">
          {/* Gauge */}
          <div className="text-center md:col-span-5">
            <RiskGaugeChart
              score={data.final_risk_score}
              category={data.kategori_risiko}
              size="lg"
            />
            <Badge variant={badgeVariant} className="mt-2 px-4 py-1.5 text-xs">
              {meta.label}
            </Badge>
            <p className="mt-2 text-xs text-clinical-muted">
              <Calendar className="mr-1 inline h-3.5 w-3.5" />
              {formatTanggal(data.tanggal)}
            </p>
          </div>

          {/* Summary & Breakdown */}
          <div className="space-y-5 md:col-span-7">
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal sm:text-3xl">
                Hasil Pre-Screening Multimodal
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-clinical-muted">
                {data.catatan_medis}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Audio AI (50%)
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-clinical-deep">
                  {(data.audio_probability * 100).toFixed(0)}%
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Gejala (30%)
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-clinical-teal">
                  {data.symptom_score.toFixed(0)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Faktor Risiko (20%)
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-amber-600">
                  {data.risk_factor_score.toFixed(0)}
                </p>
              </div>
            </div>

            {/* Metadata strip */}
            <div className="flex flex-wrap gap-2 text-xs text-clinical-muted">
              {data.cough_audio && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 border border-slate-200">
                  <Activity className="h-3.5 w-3.5 text-clinical-teal" />
                  Audio {data.cough_audio.durasi.toFixed(2)}s ({data.cough_audio.format_audio})
                </span>
              )}
              {data.model_version && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 border border-slate-200">
                  <Cpu className="h-3.5 w-3.5 text-clinical-teal" />
                  Model: {data.model_version}
                </span>
              )}
              {data.processing_time_ms !== undefined && data.processing_time_ms !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 border border-slate-200">
                  <Clock className="h-3.5 w-3.5 text-clinical-teal" />
                  {(data.processing_time_ms / 1000).toFixed(2)}s
                </span>
              )}
            </div>
          </div>
        </div>

        {/* High Risk Urgent Alert Card */}
        {(data.rujukan_faskes || data.kategori_risiko === "TINGGI") && (
          <div className="mt-8 flex items-start gap-4 rounded-3xl border border-red-200 bg-[#FEF2F2] p-5 text-red-800">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600">
              <Hospital className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-base font-extrabold">
                Rekomendasi Rujukan Segera ke Fasilitas Kesehatan
              </p>
              <p className="mt-1 text-sm leading-relaxed text-red-700">
                Skor risiko Anda berada di atas ambang batas <strong>70 (RISIKO TINGGI)</strong>.
                Segera jadwalkan pemeriksaan dokter di <strong>Puskesmas atau Rumah Sakit terdekat</strong>{" "}
                untuk evaluasi medis definitif (Tes Cepat Molekuler / TCM atau pemeriksaan dahak
                BTA).
              </p>
            </div>
          </div>
        )}

        {/* Rekomendasi List */}
        {data.rekomendasi.length > 0 && (
          <div className="mt-7 rounded-3xl border border-slate-100 bg-slate-50/70 p-5">
            <h2 className="font-display text-base font-bold text-clinical-deep">
              Rekomendasi Tindak Lanjut
            </h2>
            <ul className="mt-3 space-y-2.5">
              {data.rekomendasi.map((rec, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-clinical-charcoal">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-clinical-teal" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Optional Audio Replay via Pre-Signed URL */}
        {data.cough_audio?.audio_url && (
          <div className="mt-5 rounded-2xl border border-teal-100 bg-teal-50/40 p-4">
            <p className="mb-2 text-xs font-semibold text-clinical-deep">
              Putar Ulang Rekaman Batuk (Tautan Privat Sementara):
            </p>
            <audio controls src={data.cough_audio.audio_url} className="w-full" />
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <Link href="/history">
            <CapsuleButton variant="outline">
              <ArrowLeft className="h-4 w-4" />
              Lihat Histori Screening
            </CapsuleButton>
          </Link>
          <Link href="/screening">
            <CapsuleButton>
              <RotateCcw className="h-4 w-4" />
              Screening Ulang
            </CapsuleButton>
          </Link>
        </div>
      </CapsuleShell>

      {/* Mandatory Medical Disclaimer (NFR-11) */}
      <MedicalDisclaimer />
    </div>
  );
}

export default function ScreeningResultPage() {
  return (
    <AuthGuard>
      <ResultContent />
    </AuthGuard>
  );
}
