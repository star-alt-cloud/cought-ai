"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Cpu, Database, Loader2, Upload } from "lucide-react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AdminTabs } from "@/components/admin/AdminTabs";
import { CapsuleShell } from "@/components/capsule/CapsuleShell";
import { CapsuleButton } from "@/components/capsule/CapsuleButton";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { apiClient, ApiError } from "@/lib/api-client";
import { formatTanggal } from "@/lib/utils";
import type { AIModelItem } from "@/types/api";

function AdminModelsContent() {
  const queryClient = useQueryClient();

  // Model Upload State
  const [namaModel, setNamaModel] = useState("TBCough-CNN-MelSpec");
  const [versi, setVersi] = useState("");
  const [akurasi, setAkurasi] = useState("85.0");
  const [setActive, setSetActive] = useState(true);
  const [modelFile, setModelFile] = useState<File | null>(null);
  const [modelMsg, setModelMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Dataset Upload State
  const [dsLabel, setDsLabel] = useState("tb_positive");
  const [dsNotes, setDsNotes] = useState("");
  const [dsFile, setDsFile] = useState<File | null>(null);
  const [dsMsg, setDsMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const { data: models = [], isLoading } = useQuery({
    queryKey: ["admin", "models"],
    queryFn: () => apiClient.get<AIModelItem[]>("/admin/models"),
  });

  const uploadModelMutation = useMutation({
    mutationFn: async () => {
      if (!modelFile) throw new Error("Pilih file bobot model (.onnx / .pt).");
      const fd = new FormData();
      fd.append("nama_model", namaModel);
      fd.append("versi", versi);
      fd.append("akurasi", akurasi);
      fd.append("set_active", String(setActive));
      fd.append("model_file", modelFile);
      return apiClient.postForm<AIModelItem>("/admin/models", fd);
    },
    onSuccess: (created) => {
      setModelMsg({ type: "ok", text: `Model ${created.versi} berhasil diunggah.` });
      setVersi("");
      setModelFile(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "models"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
    },
    onError: (err) => {
      setModelMsg({
        type: "err",
        text: err instanceof ApiError ? err.detail : String(err),
      });
    },
  });

  const activateMutation = useMutation({
    mutationFn: (id: number) => apiClient.patch<AIModelItem>(`/admin/models/${id}/activate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "models"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
    },
  });

  const uploadDatasetMutation = useMutation({
    mutationFn: async () => {
      if (!dsFile) throw new Error("Pilih file dataset (.zip / .wav / .m4a / .csv).");
      const fd = new FormData();
      fd.append("label", dsLabel);
      fd.append("notes", dsNotes);
      fd.append("dataset_file", dsFile);
      return apiClient.postForm<{ message: string }>("/admin/datasets", fd);
    },
    onSuccess: (res) => {
      setDsMsg({ type: "ok", text: res.message });
      setDsNotes("");
      setDsFile(null);
    },
    onError: (err) => {
      setDsMsg({
        type: "err",
        text: err instanceof ApiError ? err.detail : String(err),
      });
    },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-8 sm:px-6">
      <AdminTabs />

      {/* Forms grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upload Model */}
        <CapsuleShell padding="md">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-clinical-teal">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-clinical-charcoal">
                Upload Versi Model AI (.onnx / .pt)
              </h1>
              <p className="text-xs text-clinical-muted">
                Disimpan privat di bucket <code>tbcough-models</code>.
              </p>
            </div>
          </div>

          {modelMsg && (
            <div
              className={`mb-4 rounded-2xl border p-3 text-xs ${
                modelMsg.type === "ok"
                  ? "border-emerald-200 bg-[#ECFDF5] text-emerald-700"
                  : "border-red-200 bg-[#FEF2F2] text-red-700"
              }`}
            >
              {modelMsg.text}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <Label>Nama Model</Label>
              <Input value={namaModel} onChange={(e) => setNamaModel(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Versi</Label>
                <Input
                  value={versi}
                  onChange={(e) => setVersi(e.target.value)}
                  placeholder="Contoh: v1.1.0"
                />
              </div>
              <div>
                <Label>Akurasi Evaluasi (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={akurasi}
                  onChange={(e) => setAkurasi(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label>File Model (.onnx / .pt)</Label>
              <input
                type="file"
                accept=".onnx,.pt"
                onChange={(e) => setModelFile(e.target.files?.[0] || null)}
                className="capsule-input py-2 file:mr-3 file:rounded-full file:border-0 file:bg-teal-50 file:px-4 file:py-1 file:text-xs file:font-semibold file:text-clinical-deep"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-clinical-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={setActive}
                onChange={(e) => setSetActive(e.target.checked)}
                className="rounded accent-teal-500"
              />
              Langsung aktifkan model setelah upload
            </label>
            <CapsuleButton
              className="w-full"
              isLoading={uploadModelMutation.isPending}
              onClick={() => uploadModelMutation.mutate()}
            >
              <Upload className="h-4 w-4" />
              Upload Model AI
            </CapsuleButton>
          </div>
        </CapsuleShell>

        {/* Upload Dataset */}
        <CapsuleShell padding="md">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-clinical-deep">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-clinical-charcoal">
                Upload Dataset Audio Pelatihan
              </h2>
              <p className="text-xs text-clinical-muted">
                Format arsip <code>.zip</code>, <code>.wav</code>, <code>.m4a</code>, atau{" "}
                <code>.csv</code>.
              </p>
            </div>
          </div>

          {dsMsg && (
            <div
              className={`mb-4 rounded-2xl border p-3 text-xs ${
                dsMsg.type === "ok"
                  ? "border-emerald-200 bg-[#ECFDF5] text-emerald-700"
                  : "border-red-200 bg-[#FEF2F2] text-red-700"
              }`}
            >
              {dsMsg.text}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <Label>Label Kelas</Label>
              <select
                className="capsule-input"
                value={dsLabel}
                onChange={(e) => setDsLabel(e.target.value)}
              >
                <option value="tb_positive">TB Positif (tb_positive)</option>
                <option value="tb_negative">TB Negatif / Normal (tb_negative)</option>
                <option value="mixed_labeled">Dataset Gabungan Berlabel</option>
              </select>
            </div>
            <div>
              <Label>Catatan Dataset (Opsional)</Label>
              <Input
                value={dsNotes}
                onChange={(e) => setDsNotes(e.target.value)}
                placeholder="Contoh: Batch klinik Q4 2026"
              />
            </div>
            <div>
              <Label>File Dataset</Label>
              <input
                type="file"
                accept=".zip,.wav,.m4a,.csv,.tar.gz"
                onChange={(e) => setDsFile(e.target.files?.[0] || null)}
                className="capsule-input py-2 file:mr-3 file:rounded-full file:border-0 file:bg-teal-50 file:px-4 file:py-1 file:text-xs file:font-semibold file:text-clinical-deep"
              />
            </div>
            <CapsuleButton
              variant="deep"
              className="w-full"
              isLoading={uploadDatasetMutation.isPending}
              onClick={() => uploadDatasetMutation.mutate()}
            >
              <Upload className="h-4 w-4" />
              Upload Dataset
            </CapsuleButton>
          </div>
        </CapsuleShell>
      </div>

      {/* Model Versions List */}
      <CapsuleShell padding="md">
        <h2 className="mb-4 font-display text-lg font-bold text-clinical-charcoal">
          Riwayat Versi Model AI
        </h2>

        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-clinical-teal" />
          </div>
        ) : models.length === 0 ? (
          <p className="text-sm text-clinical-muted">Belum ada model yang terdaftar.</p>
        ) : (
          <div className="space-y-3">
            {models.map((m) => (
              <div
                key={m.id_model}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/75 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-bold text-clinical-charcoal">
                      {m.nama_model}
                    </span>
                    <Badge variant="outline">{m.versi}</Badge>
                    {m.is_active && (
                      <Badge variant="low">
                        <CheckCircle2 className="h-3 w-3" /> Aktif
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-clinical-muted">
                    Akurasi: <strong>{m.akurasi.toFixed(2)}%</strong> • Diunggah{" "}
                    {formatTanggal(m.created_at)}
                  </p>
                </div>

                {!m.is_active && (
                  <CapsuleButton
                    variant="soft"
                    size="sm"
                    isLoading={activateMutation.isPending}
                    onClick={() => activateMutation.mutate(m.id_model)}
                  >
                    Aktifkan Versi Ini
                  </CapsuleButton>
                )}
              </div>
            ))}
          </div>
        )}
      </CapsuleShell>
    </div>
  );
}

export default function AdminModelsPage() {
  return (
    <AuthGuard allowedRoles={["ADMIN", "DATA_SCIENTIST"]}>
      <AdminModelsContent />
    </AuthGuard>
  );
}
