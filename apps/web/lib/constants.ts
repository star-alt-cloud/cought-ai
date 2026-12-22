import type { RiskCategory } from "@/types/api";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const AUTH_TOKEN_KEY = "tbcough_access_token";
export const REFRESH_TOKEN_KEY = "tbcough_refresh_token";
export const USER_CACHE_KEY = "tbcough_user";

export const MAX_AUDIO_SIZE_MB = 5;
export const MAX_AUDIO_SIZE_BYTES = MAX_AUDIO_SIZE_MB * 1024 * 1024;
export const MIN_AUDIO_DURATION_SEC = 2.0;
export const MAX_AUDIO_DURATION_SEC = 5.0;

export const RISK_META: Record<
  RiskCategory,
  {
    label: string;
    shortLabel: string;
    color: string;
    bg: string;
    border: string;
    text: string;
    description: string;
  }
> = {
  RENDAH: {
    label: "RISIKO RENDAH",
    shortLabel: "Rendah",
    color: "#10B981",
    bg: "bg-[#ECFDF5]",
    border: "border-emerald-200",
    text: "text-emerald-700",
    description: "Indikasi awal rendah. Tetap jaga kebersihan udara dan kesehatan paru.",
  },
  SEDANG: {
    label: "RISIKO SEDANG",
    shortLabel: "Sedang",
    color: "#F59E0B",
    bg: "bg-[#FFFBEB]",
    border: "border-amber-200",
    text: "text-amber-700",
    description: "Disarankan memantau gejala dan berkonsultasi ke Puskesmas/klinik.",
  },
  TINGGI: {
    label: "RISIKO TINGGI",
    shortLabel: "Tinggi",
    color: "#EF4444",
    bg: "bg-[#FEF2F2]",
    border: "border-red-200",
    text: "text-red-700",
    description: "Segera kunjungi Puskesmas atau Rumah Sakit untuk pemeriksaan medis lanjut.",
  },
};

export const SYMPTOM_OPTIONS = [
  {
    key: "batuk_dahak" as const,
    label: "Batuk Berdahak",
    hint: "Berlangsung ≥ 2 minggu atau terasa produktif",
  },
  {
    key: "demam" as const,
    label: "Demam Ringan / Meriang",
    hint: "Demam hilang-timbul tanpa sebab jelas",
  },
  {
    key: "keringat_malam" as const,
    label: "Keringat Malam",
    hint: "Berkeringat di malam hari tanpa aktivitas berat",
  },
  {
    key: "bb_turun" as const,
    label: "Penurunan Berat Badan",
    hint: "Nafsu makan berkurang atau BB turun drastis",
  },
];

export const RISK_FACTOR_OPTIONS = [
  {
    key: "kontak_tbc" as const,
    label: "Kontak Erat Pasien TBC",
    hint: "Serumah atau sering berinteraksi dengan pasien TBC",
  },
  {
    key: "merokok" as const,
    label: "Aktif Merokok / Terpapar Asap",
    hint: "Perokok aktif atau perokok pasif rutin",
  },
  {
    key: "riwayat_tbc" as const,
    label: "Riwayat TBC Sebelumnya",
    hint: "Pernah terdiagnosis atau menjalani pengobatan TBC",
  },
];

export const ENVIRONMENT_PRESETS = [
  "Ventilasi baik",
  "Kamar kurang pencahayaan",
  "Lingkungan padat & lembap",
  "Sering terpapar debu/polusi",
];
