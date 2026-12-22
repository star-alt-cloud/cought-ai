"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Check, Wind } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { ScreeningStepper } from "@/components/capsule/ScreeningStepper";
import { Input, Label } from "@/components/ui/input";
import {
  ENVIRONMENT_PRESETS,
  RISK_FACTOR_OPTIONS,
  SYMPTOM_OPTIONS,
} from "@/lib/constants";
import {
  screeningStepOneSchema,
  type ScreeningStepOneValues,
} from "@/lib/validators/screening.schema";
import { useScreeningStore } from "@/stores/useScreeningStore";
import { cn } from "@/lib/utils";

function StepOneContent() {
  const router = useRouter();
  const store = useScreeningStore();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ScreeningStepOneValues>({
    resolver: zodResolver(screeningStepOneSchema),
    defaultValues: {
      batuk_dahak: store.batuk_dahak,
      demam: store.demam,
      keringat_malam: store.keringat_malam,
      bb_turun: store.bb_turun,
      kontak_tbc: store.kontak_tbc,
      merokok: store.merokok,
      riwayat_tbc: store.riwayat_tbc,
      faktor_lingkungan: store.faktor_lingkungan,
    },
  });

  const values = watch();

  const onSubmit = (data: ScreeningStepOneValues) => {
    store.setStepOne(data);
    router.push("/screening/record");
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6">
      <CapsuleShell padding="md">
        <ScreeningStepper currentStep={1} />

        <div className="mb-8 text-center">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal sm:text-3xl">
            Gejala Klinis & Faktor Risiko
          </h1>
          <p className="mt-2 text-sm text-clinical-muted">
            Pilih seluruh keluhan atau kondisi yang Anda alami saat ini (boleh kosong jika tidak
            ada).
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Symptoms selectable pill chips */}
          <div>
            <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-clinical-deep">
              Gejala Klinis
            </h2>
            <div className="flex flex-wrap gap-3">
              {SYMPTOM_OPTIONS.map((opt) => {
                const active = Boolean(values[opt.key]);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setValue(opt.key, !active)}
                    className={cn("pill-chip", active ? "pill-chip-active" : "pill-chip-idle")}
                    title={opt.hint}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full border transition",
                        active
                          ? "border-clinical-teal bg-clinical-teal text-white"
                          : "border-slate-300 bg-white"
                      )}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <span className="flex flex-col text-left leading-tight">
                      <span>{opt.label}</span>
                      <span className="text-[11px] font-normal text-slate-400">{opt.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Risk Factors selectable pill chips */}
          <div>
            <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-clinical-deep">
              Faktor Risiko
            </h2>
            <div className="flex flex-wrap gap-3">
              {RISK_FACTOR_OPTIONS.map((opt) => {
                const active = Boolean(values[opt.key]);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setValue(opt.key, !active)}
                    className={cn("pill-chip", active ? "pill-chip-active" : "pill-chip-idle")}
                    title={opt.hint}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full border transition",
                        active
                          ? "border-clinical-teal bg-clinical-teal text-white"
                          : "border-slate-300 bg-white"
                      )}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <span className="flex flex-col text-left leading-tight">
                      <span>{opt.label}</span>
                      <span className="text-[11px] font-normal text-slate-400">{opt.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Environment factor */}
          <div>
            <Label htmlFor="faktor_lingkungan">
              <Wind className="mr-1.5 inline h-4 w-4 text-clinical-teal" />
              Kondisi Lingkungan Tempat Tinggal (Opsional)
            </Label>
            <Input
              id="faktor_lingkungan"
              placeholder="Contoh: Kamar kurang pencahayaan / ventilasi baik"
              {...register("faktor_lingkungan")}
            />
            {errors.faktor_lingkungan && (
              <p className="mt-1 text-xs text-red-600">{errors.faktor_lingkungan.message}</p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-2">
              {ENVIRONMENT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setValue("faktor_lingkungan", preset)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs transition",
                    values.faktor_lingkungan === preset
                      ? "border-clinical-teal bg-teal-50 font-semibold text-clinical-deep"
                      : "border-slate-200 bg-white text-slate-500 hover:border-teal-200"
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <CapsuleButton type="submit" size="lg">
              Lanjut ke Rekam Audio
              <ArrowRight className="h-5 w-5" />
            </CapsuleButton>
          </div>
        </form>
      </CapsuleShell>
    </div>
  );
}

export default function ScreeningStepOnePage() {
  return (
    <AuthGuard>
      <StepOneContent />
    </AuthGuard>
  );
}
