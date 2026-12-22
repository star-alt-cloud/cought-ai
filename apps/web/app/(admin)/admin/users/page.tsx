"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  Loader2,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { apiClient, ApiError } from "@/lib/api-client";
import type { GenderType, User, UserRole } from "@/types/api";

function AdminUsersContent() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [showCreate, setShowCreate] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [newUser, setNewUser] = useState({
    nama: "",
    email: "",
    password: "",
    usia: 25,
    jenis_kelamin: "LAKI_LAKI" as GenderType,
    role: "USER" as UserRole,
  });

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin", "users", search, roleFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (roleFilter !== "ALL") qs.set("role", roleFilter);
      const q = qs.toString();
      return apiClient.get<User[]>(`/admin/users${q ? `?${q}` : ""}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<User> }) =>
      apiClient.patch<User>(`/admin/users/${id}`, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/admin/users/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.post<User>("/admin/users", newUser),
    onSuccess: () => {
      setShowCreate(false);
      setFormErr(null);
      setNewUser({
        nama: "",
        email: "",
        password: "",
        usia: 25,
        jenis_kelamin: "LAKI_LAKI",
        role: "USER",
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err) => {
      setFormErr(err instanceof ApiError ? err.detail : "Gagal menambah pengguna.");
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <AdminTabs />

      <CapsuleShell padding="md">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-clinical-charcoal">
              Manajemen Pengguna
            </h1>
            <p className="text-sm text-clinical-muted">
              Kelola peran (RBAC), tambah akun, dan aktifkan/blokir pengguna.
            </p>
          </div>
          <CapsuleButton onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {showCreate ? "Tutup Form" : "Tambah Pengguna"}
          </CapsuleButton>
        </div>

        {/* Inline Create User Capsule Card */}
        {showCreate && (
          <div className="mb-6 rounded-3xl border border-teal-100 bg-teal-50/40 p-5">
            <h2 className="mb-4 font-display text-base font-bold text-clinical-deep">
              Tambah Akun Pengguna Baru
            </h2>
            {formErr && (
              <p className="mb-3 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
                {formErr}
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <Label>Nama</Label>
                <Input
                  value={newUser.nama}
                  onChange={(e) => setNewUser((p) => ({ ...p, nama: e.target.value }))}
                  placeholder="Nama lengkap"
                />
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                  placeholder="email@domain.com"
                />
              </div>
              <div>
                <Label>Kata Sandi</Label>
                <Input
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Minimal 8 karakter"
                />
              </div>
              <div>
                <Label>Usia</Label>
                <Input
                  type="number"
                  value={newUser.usia}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, usia: Number(e.target.value) || 0 }))
                  }
                />
              </div>
              <div>
                <Label>Jenis Kelamin</Label>
                <select
                  className="capsule-input"
                  value={newUser.jenis_kelamin}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, jenis_kelamin: e.target.value as GenderType }))
                  }
                >
                  <option value="LAKI_LAKI">Laki-laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </div>
              <div>
                <Label>Peran (Role)</Label>
                <select
                  className="capsule-input"
                  value={newUser.role}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, role: e.target.value as UserRole }))
                  }
                >
                  <option value="USER">USER</option>
                  <option value="NAKES">NAKES</option>
                  <option value="DATA_SCIENTIST">DATA_SCIENTIST</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <CapsuleButton
                size="sm"
                isLoading={createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                Simpan Pengguna
              </CapsuleButton>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau email pengguna..."
              className="pl-11"
            />
          </div>
          <select
            className="capsule-input sm:w-52"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="ALL">Semua Role</option>
            <option value="USER">USER</option>
            <option value="NAKES">NAKES</option>
            <option value="DATA_SCIENTIST">DATA_SCIENTIST</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>

        {/* Borderless Rounded Table */}
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-clinical-teal" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-separate border-spacing-y-2 text-left text-sm">
              <thead>
                <tr className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2">Pengguna</th>
                  <th className="px-4 py-2">Usia / JK</th>
                  <th className="px-4 py-2">Role</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr
                    key={u.id_user}
                    className="rounded-2xl bg-slate-50/75 transition hover:bg-teal-50/40"
                  >
                    <td className="rounded-l-2xl px-4 py-3.5">
                      <p className="font-semibold text-clinical-charcoal">{u.nama}</p>
                      <p className="text-xs text-clinical-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-clinical-muted">
                      {u.usia} th • {u.jenis_kelamin === "LAKI_LAKI" ? "L" : "P"}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          updateMutation.mutate({
                            id: u.id_user,
                            payload: { role: e.target.value as UserRole },
                          })
                        }
                        className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-clinical-deep outline-none focus:border-clinical-teal"
                      >
                        <option value="USER">USER</option>
                        <option value="NAKES">NAKES</option>
                        <option value="DATA_SCIENTIST">DATA_SCIENTIST</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={u.is_active ? "low" : "high"}>
                        {u.is_active ? "Aktif" : "Diblokir"}
                      </Badge>
                    </td>
                    <td className="rounded-r-2xl px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateMutation.mutate({
                              id: u.id_user,
                              payload: { is_active: !u.is_active },
                            })
                          }
                          title={u.is_active ? "Blokir akun" : "Aktifkan akun"}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:border-amber-300 hover:text-amber-700"
                        >
                          {u.is_active ? (
                            <>
                              <Ban className="h-3.5 w-3.5" /> Blokir
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Aktifkan
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Hapus pengguna ${u.email}?`)) {
                              deleteMutation.mutate(u.id_user);
                            }
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CapsuleShell>
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <AuthGuard allowedRoles={["ADMIN"]}>
      <AdminUsersContent />
    </AuthGuard>
  );
}
