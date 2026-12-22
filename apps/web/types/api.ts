export type UserRole = "USER" | "NAKES" | "ADMIN" | "DATA_SCIENTIST";
export type GenderType = "LAKI_LAKI" | "PEREMPUAN";
export type RiskCategory = "RENDAH" | "SEDANG" | "TINGGI";

export interface User {
  id_user: number;
  nama: string;
  email: string;
  usia: number;
  jenis_kelamin: GenderType;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface SymptomData {
  batuk_dahak: boolean;
  demam: boolean;
  keringat_malam: boolean;
  bb_turun: boolean;
}

export interface RiskFactorData {
  kontak_tbc: boolean;
  merokok: boolean;
  riwayat_tbc: boolean;
  faktor_lingkungan?: string | null;
}

export interface CoughAudioData {
  id_audio: number;
  id_model?: number | null;
  durasi: number;
  format_audio: string;
  audio_url?: string | null;
  created_at: string;
}

export interface ScreeningListItem {
  id_screening: number;
  id_user: number;
  tanggal: string;
  audio_probability: number;
  symptom_score: number;
  risk_factor_score: number;
  final_risk_score: number;
  kategori_risiko: RiskCategory;
  catatan_medis?: string | null;
}

export interface ScreeningDetail extends ScreeningListItem {
  rekomendasi: string[];
  rujukan_faskes: boolean;
  disclaimer: string;
  inference_mode?: string | null;
  model_version?: string | null;
  processing_time_ms?: number | null;
  symptoms?: SymptomData | null;
  risk_factors?: RiskFactorData | null;
  cough_audio?: CoughAudioData | null;
}

export interface AIModelItem {
  id_model: number;
  nama_model: string;
  versi: string;
  akurasi: number;
  model_file_path: string;
  is_active: boolean;
  uploaded_by?: number | null;
  created_at: string;
}

export interface RiskDistribution {
  rendah: number;
  sedang: number;
  tinggi: number;
}

export interface DailyTrendPoint {
  tanggal: string;
  total: number;
  rendah: number;
  sedang: number;
  tinggi: number;
}

export interface AdminStatsResponse {
  total_users: number;
  active_users: number;
  total_screenings: number;
  average_risk_score: number;
  risk_distribution: RiskDistribution;
  daily_trend: DailyTrendPoint[];
  active_model?: AIModelItem | null;
}
