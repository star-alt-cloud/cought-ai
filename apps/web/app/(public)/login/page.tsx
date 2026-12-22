"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, Lock, Mail } from "lucide-react";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/components/providers/AuthProvider";
import { apiClient, ApiError } from "@/lib/api-client";
import { loginSchema, type LoginFormValues } from "@/lib/validators/screening.schema";
import type { TokenResponse } from "@/types/api";

const DEMO_ACCOUNTS = [
  { label: "User Demo", email: "user@tbcough.ai", password: "UserPassword123!" },
  { label: "Admin", email: "admin@tbcough.ai", password: "AdminPassword123!" },
  { label: "Data Scientist", email: "ds@tbcough.ai", password: "ScientistPassword123!" },
];

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const res = await apiClient.post<TokenResponse>("/auth/login", values, false);
      setSession(res);
      if (res.user.role === "ADMIN" || res.user.role === "DATA_SCIENTIST") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.detail : "Gagal masuk. Periksa koneksi server."
      );
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-6 sm:pt-10">
      <CapsuleShell padding="sm" className="sm:p-8">
        <div className="mb-5 text-center">
          <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-clinical-teal">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-clinical-charcoal">
            Masuk ke TBCough AI
          </h1>
          <p className="mt-1 text-sm text-clinical-muted">
            Lanjutkan pemantauan dan riwayat pre-screening Anda.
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
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="email"
                type="email"
                placeholder="nama@email.com"
                className="pl-11"
                {...register("email")}
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="password">Kata Sandi</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                className="pl-11"
                {...register("password")}
              />
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <CapsuleButton type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
            Masuk
            <ArrowRight className="h-4 w-4" />
          </CapsuleButton>
        </form>

        {/* Demo quick fill pills */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="mb-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Akun Demo Cepat
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setValue("email", acc.email);
                  setValue("password", acc.password);
                }}
                className="rounded-full border border-teal-200 bg-teal-50/70 px-3 py-1 text-xs font-medium text-clinical-deep transition hover:bg-teal-100"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-clinical-muted">
          Belum punya akun?{" "}
          <Link
            href="/register"
            className="font-semibold text-clinical-teal underline-offset-4 hover:underline"
          >
            Daftar sekarang
          </Link>
        </p>
      </CapsuleShell>
    </div>
  );
}
