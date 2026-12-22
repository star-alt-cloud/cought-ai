"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, KeyRound, User as UserIcon } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { useAuth } from "@/components/providers/AuthProvider";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { apiClient, ApiError } from "@/lib/api-client";
import {
  passwordChangeSchema,
  profileUpdateSchema,
  type PasswordChangeValues,
  type ProfileUpdateValues,
} from "@/lib/validators/screening.schema";
import type { User } from "@/types/api";

function ProfileContent() {
  const { user, updateUserCache } = useAuth();
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [passMsg, setPassMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const profileForm = useForm<ProfileUpdateValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      nama: user?.nama || "",
      usia: user?.usia || 20,
      jenis_kelamin: user?.jenis_kelamin || "LAKI_LAKI",
    },
  });

  const passwordForm = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { current_password: "", new_password: "", confirm_password: "" },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        nama: user.nama,
        usia: user.usia,
        jenis_kelamin: user.jenis_kelamin,
      });
    }
  }, [user, profileForm]);

  const onSaveProfile = async (values: ProfileUpdateValues) => {
    setProfileMsg(null);
    try {
      const updated = await apiClient.put<User>("/users/me", values);
      updateUserCache(updated);
      setProfileMsg({ type: "ok", text: "Profil berhasil diperbarui." });
    } catch (err) {
      setProfileMsg({
        type: "err",
        text: err instanceof ApiError ? err.detail : "Gagal menyimpan profil.",
      });
    }
  };

  const onChangePassword = async (values: PasswordChangeValues) => {
    setPassMsg(null);
    try {
      await apiClient.put("/users/me/password", {
        current_password: values.current_password,
        new_password: values.new_password,
      });
      passwordForm.reset();
      setPassMsg({ type: "ok", text: "Kata sandi berhasil diganti." });
    } catch (err) {
      setPassMsg({
        type: "err",
        text: err instanceof ApiError ? err.detail : "Gagal mengganti kata sandi.",
      });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 pt-8 sm:px-6">
      <CapsuleShell padding="md">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-clinical-teal">
              <UserIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-clinical-charcoal">
                Profil Saya
              </h1>
              <p className="text-xs text-clinical-muted">{user?.email}</p>
            </div>
          </div>
          {user && <Badge variant="teal">{user.role}</Badge>}
        </div>

        {profileMsg && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-2xl border p-3 text-sm ${
              profileMsg.type === "ok"
                ? "border-emerald-200 bg-[#ECFDF5] text-emerald-700"
                : "border-red-200 bg-[#FEF2F2] text-red-700"
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {profileMsg.text}
          </div>
        )}

        <form onSubmit={profileForm.handleSubmit(onSaveProfile)} className="space-y-4">
          <div>
            <Label htmlFor="nama">Nama Lengkap</Label>
            <Input id="nama" {...profileForm.register("nama")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="usia">Usia (tahun)</Label>
              <Input id="usia" type="number" min={0} max={120} {...profileForm.register("usia")} />
            </div>
            <div>
              <Label htmlFor="jenis_kelamin">Jenis Kelamin</Label>
              <select
                id="jenis_kelamin"
                className="capsule-input"
                {...profileForm.register("jenis_kelamin")}
              >
                <option value="LAKI_LAKI">Laki-laki</option>
                <option value="PEREMPUAN">Perempuan</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <CapsuleButton type="submit" isLoading={profileForm.formState.isSubmitting}>
              Simpan Perubahan
            </CapsuleButton>
          </div>
        </form>
      </CapsuleShell>

      <CapsuleShell padding="md">
        <div className="mb-5 flex items-center gap-2.5">
          <KeyRound className="h-5 w-5 text-clinical-teal" />
          <h2 className="font-display text-lg font-bold text-clinical-charcoal">
            Ganti Kata Sandi
          </h2>
        </div>

        {passMsg && (
          <div
            className={`mb-4 rounded-2xl border p-3 text-sm ${
              passMsg.type === "ok"
                ? "border-emerald-200 bg-[#ECFDF5] text-emerald-700"
                : "border-red-200 bg-[#FEF2F2] text-red-700"
            }`}
          >
            {passMsg.text}
          </div>
        )}

        <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
          <div>
            <Label htmlFor="current_password">Kata Sandi Saat Ini</Label>
            <Input
              id="current_password"
              type="password"
              {...passwordForm.register("current_password")}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="new_password">Kata Sandi Baru</Label>
              <Input
                id="new_password"
                type="password"
                {...passwordForm.register("new_password")}
              />
            </div>
            <div>
              <Label htmlFor="confirm_password">Konfirmasi Kata Sandi Baru</Label>
              <Input
                id="confirm_password"
                type="password"
                {...passwordForm.register("confirm_password")}
              />
            </div>
          </div>
          {passwordForm.formState.errors.confirm_password && (
            <p className="text-xs text-red-600">
              {passwordForm.formState.errors.confirm_password.message}
            </p>
          )}
          <div className="flex justify-end">
            <CapsuleButton
              type="submit"
              variant="deep"
              isLoading={passwordForm.formState.isSubmitting}
            >
              Perbarui Kata Sandi
            </CapsuleButton>
          </div>
        </form>
      </CapsuleShell>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AuthGuard>
      <ProfileContent />
    </AuthGuard>
  );
}
