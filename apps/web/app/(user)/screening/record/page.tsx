"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { ScreeningStepper } from "@/components/capsule/ScreeningStepper";
import { CoughRecorder } from "@/components/audio/CoughRecorder";
import { Badge } from "@/components/ui/badge";
import { apiClient, ApiError } from "@/lib/api-client";
import { useScreeningStore } from "@/stores/useScreeningStore";
import type { ScreeningDetail } from "@/types/api";

function RecordContent() {
  const router = useRouter();
  const store = useScreeningStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const selectedChips: string[] = [];
  if (store.batuk_dahak) selectedChips.push("Batuk Berdahak");
  if (store.demam) selectedChips.push("Demam");
  if (store.keringat_malam) selectedChips.push("Keringat Malam");
  if (store.bb_turun) selectedChips.push("BB Turun");
  if (store.kontak_tbc) selectedChips.push("Kontak TBC");
  if (store.merokok) selectedChips.push("Merokok");
  if (store.riwayat_tbc) selectedChips.push("Riwayat TBC");

  const handleSubmitAudio = async (blob: Blob, filename: string) => {
    setIsSubmitting(true);
    setServerError(null);
    try {
      const formData = new FormData();
      formData.append("audio", blob, filename);
      formData.append("batuk_dahak", String(store.batuk_dahak));
      formData.append("demam", String(store.demam));
      formData.append("keringat_malam", String(store.keringat_malam));
      formData.append("bb_turun", String(store.bb_turun));
      formData.append("kontak_tbc", String(store.kontak_tbc));
      formData.append("merokok", String(store.merokok));
      formData.append("riwayat_tbc", String(store.riwayat_tbc));
      if (store.faktor_lingkungan) {
        formData.append("faktor_lingkungan", store.faktor_lingkungan);
      }

      const result = await apiClient.postForm<ScreeningDetail>("/screenings", formData);
      store.reset();
      router.push(`/screening/result/${result.id_screening}`);
    } catch (err) {
      // Preserve Step 1 draft state so user can simply retry recording!
      setServerError(
        err instanceof ApiError
          ? err.detail
          : "Gagal memproses audio di server. Silakan rekam ulang."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6">
      <CapsuleShell padding="md">
        <ScreeningStepper currentStep={2} />

        <div className="mb-6 text-center">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal sm:text-3xl">
            Rekam Suara Batuk
          </h1>
          <p className="mt-2 text-sm text-clinical-muted">
            Rekam batuk selama <strong>2–5 detik</strong> agar model AI dapat mengekstrak fitur
            akustik dengan optimal.
          </p>
        </div>

        {/* Summary of Step 1 draft */}
        <div className="mb-6 rounded-2xl border border-teal-100 bg-teal-50/40 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-clinical-deep">
              Ringkasan Step 1 (Tersimpan):
            </span>
            <Link
              href="/screening"
              className="inline-flex items-center gap-1 text-xs font-semibold text-clinical-teal hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Ubah Gejala
            </Link>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {selectedChips.length > 0 ? (
              selectedChips.map((chip) => (
                <Badge key={chip} variant="teal">
                  {chip}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-clinical-muted">
                Tidak ada gejala atau faktor risiko dipilih.
              </span>
            )}
            {store.faktor_lingkungan && (
              <Badge variant="outline">{store.faktor_lingkungan}</Badge>
            )}
          </div>
        </div>

        {isSubmitting && (
          <div className="mb-6 flex items-center justify-center gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm font-semibold text-clinical-deep animate-pulse">
            <Loader2 className="h-5 w-5 animate-spin text-clinical-teal" />
            Memproses audio & menjalankan inferensi AI CNN...
          </div>
        )}

        <CoughRecorder
          onSubmitAudio={handleSubmitAudio}
          isSubmitting={isSubmitting}
          serverError={serverError}
          onClearServerError={() => setServerError(null)}
        />
      </CapsuleShell>
    </div>
  );
}

export default function ScreeningRecordPage() {
  return (
    <AuthGuard>
      <RecordContent />
    </AuthGuard>
  );
}
