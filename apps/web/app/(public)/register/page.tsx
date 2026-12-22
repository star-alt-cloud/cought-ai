"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, UserPlus } from "lucide-react";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiClient, ApiError } from "@/lib/api-client";
import { registerSchema, type RegisterFormValues } from "@/lib/validators/screening.schema";
import type { TokenResponse } from "@/types/api";

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      nama: "",
      email: "",
      password: "",
      usia: 25,
      jenis_kelamin: "LAKI_LAKI",
    },
  });

  const selectedGender = watch("jenis_kelamin");

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const res = await apiClient.post<TokenResponse>("/auth/register", values, false);
      setSession(res);
      router.push("/dashboard");
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.detail : "Gagal mendaftar. Coba beberapa saat lagi."
      );
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 pt-10 sm:pt-14">
      <CapsuleShell padding="md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-clinical-teal">
            <UserPlus className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal">
            Daftar Akun Baru
          </h1>
          <p className="mt-1 text-sm text-clinical-muted">
            Simpan riwayat pre-screening dan pantau skor risiko paru Anda dengan aman.
          </p>
        </div>

        {serverError && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-[#FEF2F2] p-3.5 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="nama">Nama Lengkap</Label>
            <Input id="nama" placeholder="Contoh: Raka Pratama" {...register("nama")} />
            {errors.nama && <p className="mt-1 text-xs text-red-600">{errors.nama.message}</p>}
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="nama@email.com"
              {...register("email")}
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="usia">Usia (tahun)</Label>
              <Input id="usia" type="number" min={0} max={120} {...register("usia")} />
              {errors.usia && <p className="mt-1 text-xs text-red-600">{errors.usia.message}</p>}
            </div>

            <div>
              <Label>Jenis Kelamin</Label>
              <div className="flex gap-2">
                {[
                  { value: "LAKI_LAKI" as const, label: "Laki-laki" },
                  { value: "PEREMPUAN" as const, label: "Perempuan" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setValue("jenis_kelamin", opt.value)}
                    className={`flex-1 rounded-full border py-2.5 text-xs font-semibold transition ${
                      selectedGender === opt.value
                        ? "border-clinical-teal bg-teal-50 text-clinical-deep ring-2 ring-teal-500/20"
                        : "border-slate-200 bg-white text-slate-500 hover:border-teal-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {errors.jenis_kelamin && (
                <p className="mt-1 text-xs text-red-600">{errors.jenis_kelamin.message}</p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="password">Kata Sandi (min. 8 karakter)</Label>
            <Input
              id="password"
              type="password"
              placeholder="Minimal 8 karakter"
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <CapsuleButton type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
            Buat Akun
            <ArrowRight className="h-4 w-4" />
          </CapsuleButton>
        </form>

        <p className="mt-6 text-center text-sm text-clinical-muted">
          Sudah memiliki akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-clinical-teal underline-offset-4 hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </CapsuleShell>
    </div>
  );
}
