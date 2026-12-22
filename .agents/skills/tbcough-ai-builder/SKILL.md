---
name: tbcough-ai-builder
description: Panduan eksekusi (skill) untuk membangun aplikasi Web (Next.js), Mobile (Flutter), Backend (FastAPI + AI/Audio), dan Database (PostgreSQL + MinIO/S3) untuk sistem pre-screening TBCough AI.
---

# Skill: TBCough AI Full-Stack & Mobile Builder

Gunakan instruksi dalam file ini sebagai standar wajib saat menulis kode, membuat API, merancang UI, atau men-deploy **TBCough AI**.

## 1. Prinsip Utama (Guardrails)
1. **Satu Backend Terpadu:** Gunakan **Python FastAPI** untuk seluruh kebutuhan REST API, autentikasi, pemrosesan audio, dan inferensi AI. Jangan membuat layanan backend duplikat di framework lain.
2. **Pemisahan Data Biner:** Simpan metadata di **PostgreSQL**, dan simpan file audio/model AI di **MinIO/S3** (akses privat + pre-signed URL).
3. **Kepatuhan Medis (Wajib):** Setiap halaman hasil *risk score* di Web maupun Mobile wajib menampilkan *disclaimer* bahwa hasil adalah **pre-screening awal, bukan diagnosis dokter**.
4. **Target Performa:** Model CNN wajib di-*load* saat server startup (bukan per request) agar waktu respons end-to-end tetap **$\le 5$ detik**.

---

## 2. Alur Eksekusi Bertahap (Implementation Checklist)

### Tahap A — Infrastruktur & Database
1. Buat `docker-compose.yml` berisi layanan:
   * `postgres` (port `5432`)
   * `minio` (port `9000` API, `9001` Console)
   * `api` (FastAPI + FFmpeg terpasang di Dockerfile)
   * `web` (Next.js)
2. Terapkan migrasi Alembic untuk 6 tabel: `users`, `ai_models`, `screenings`, `symptoms`, `risk_factors`, dan `cough_audios`.

### Tahap B — Backend FastAPI (`apps/api`)
1. Implementasikan `app/core/security.py` (Bcrypt + JWT + `require_roles`).
2. Buat endpoint autentikasi: `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/users/me`.
3. Implementasikan `audio_processor.py`:
   * Validasi MIME & ukuran file $\le 5$ MB.
   * Konversi ke `.wav` 16kHz mono via FFmpeg.
   * Validasi durasi $2.0 - 5.0$ detik & tolak audio terlalu bising dengan HTTP `400`.
   * Ekstraksi Mel-Spectrogram / MFCC via Librosa.
4. Implementasikan `ai_inference.py` & `risk_scorer.py` dengan kategori:
   * `< 40`: `RENDAH`
   * `40 - 70`: `SEDANG`
   * `> 70`: `TINGGI`
5. Buat endpoint `POST /api/v1/screenings` yang menerima `multipart/form-data` dan mengembalikan JSON lengkap.

### Tahap C — Website Next.js (`apps/web`)
1. Siapkan `api-client.ts` dengan injeksi header `Authorization: Bearer <token>`.
2. Bangun halaman `/login`, `/register`, `/dashboard`, `/history`, dan `/profile`.
3. Bangun alur multi-step `/screening`:
   * Step 1: Form gejala & faktor risiko (validasi Zod + simpan di Zustand).
   * Step 2: `CoughRecorder.tsx` (`MediaRecorder` + `WaveSurfer.js`, auto-stop 5 detik, min 2 detik).
   * Step 3: Halaman hasil dengan `RiskGaugeChart.tsx`, rekomendasi faskes, dan *MedicalDisclaimer*.
4. Bangun area Admin (`/admin`, `/admin/users`, `/admin/models`) yang diproteksi role.

### Tahap D — Mobile App Flutter (`apps/mobile`)
1. Inisialisasi project Flutter dengan minimum Android API 26 (8.0) & iOS 13+.
2. Gunakan `flutter_secure_storage` untuk menyimpan JWT token dan `dio` dengan *AuthInterceptor*.
3. Gunakan package `record` untuk merekam suara batuk 2–5 detik langsung dalam format `.m4a` atau `.wav` 16kHz mono.
4. Implementasikan alur layar yang identik dengan versi web:
   * Splash $\rightarrow$ Login/Register $\rightarrow$ Beranda $\rightarrow$ Form Gejala $\rightarrow$ Perekam Audio + Waveform $\rightarrow$ Layar Hasil Risk Score $\rightarrow$ Histori.

---

## 3. Checklist Pengujian Wajib Sebelum Rilis
* [ ] **TC-01 / TC-02:** Registrasi & Login berhasil menerbitkan JWT valid.
* [ ] **TC-04:** Audio durasi $< 2$ detik ditolak di klien maupun server dengan pesan jelas.
* [ ] **TC-05 / TC-06:** Audio valid 3 detik (`.wav`/`.webm`) sukses diproses $\le 5$ detik dan menghasilkan JSON *risk score*.
* [ ] **TC-07:** Skor $> 70$ menampilkan kategori **RISIKO TINGGI** + peringatan rujukan Faskes + *disclaimer*.
* [ ] **TC-08:** Riwayat *screening* tersimpan rapi dan dapat dibuka kembali oleh pemilik akun.
* [ ] **RBAC Check:** Pengguna biasa (`USER`) tidak bisa mengakses endpoint `/admin/*` (wajib return HTTP `403`).