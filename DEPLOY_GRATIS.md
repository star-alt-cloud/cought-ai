# Panduan Deploy 100% Gratis (Tanpa Kartu Debit/Kredit) — TBCough AI

Panduan ini menggunakan kombinasi **Supabase (Database + Storage S3)** + **Render Free (Backend FastAPI Docker)** + **Vercel Hobby (Frontend Next.js)**.  
Semua layanan **gratis 100%, tidak meminta kartu debit/kredit**, dan **otomatis HTTPS** sehingga fitur perekam mikrofon (`CoughRecorder`) langsung berjalan di browser.

---

## Langkah 0 — Upload Project ke GitHub
1. Buat repository baru di https://github.com (mis. `tbcough-ai`).
2. Dari folder root `TBCought_AI`, push seluruh kode ke GitHub:
   ```powershell
   git init
   git add .
   git commit -m "feat: TBCough AI full-stack initial release"
   git branch -M main
   git remote add origin https://github.com/USERNAME/tbcough-ai.git
   git push -u origin main
   ```

---

## Langkah 1 — Buat Database PostgreSQL & Storage Gratis di Supabase
1. Buka https://supabase.com → **Login dengan GitHub** → **New Project**.
2. Pilih region **Southeast Asia (Singapore)** agar cepat dari Indonesia.
3. Simpan **Database Password** yang Anda buat.
4. Ambil **`DATABASE_URL`**:
   - Klik **Connect** (atau *Project Settings → Database*) → pilih **Connection String (URI)**.
   - Gunakan **Session Pooler** (port `5432`) atau **Direct** (jika IPv6 tersedia).
   - Ubah awalan `postgresql://` menjadi **`postgresql+asyncpg://`**.
   - Contoh:
     ```text
     postgresql+asyncpg://postgres.xxxxx:PASSWORD_ANDA@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
     ```
5. *(Opsional tapi disarankan untuk simpan audio permanen)* Buat Storage S3:
   - Buka menu **Storage** → buat 2 bucket **private**: `tbcough-audios` dan `tbcough-models`.
   - Buka **Project Settings → Storage → S3 Connection** → buat **Access Key** & salin `Endpoint`, `Region`, `Access Key ID`, `Secret Access Key`.

---

## Langkah 2 — Deploy Backend FastAPI ke Render (Gratis, Pakai `render.yaml`)
1. Buka https://render.com → **Login dengan GitHub**.
2. Klik **New + → Blueprint** → pilih repository `tbcough-ai`.
3. Render otomatis membaca [render.yaml](render.yaml) (menggunakan [apps/api/Dockerfile.render](apps/api/Dockerfile.render) yang ringan untuk RAM 512 MB + sudah terpasang **FFmpeg**).
4. Isi Environment Variables yang diminta:
   - `DATABASE_URL` → tempel URL `postgresql+asyncpg://...` dari Supabase.
   - `CORS_ORIGINS` → sementara isi `http://localhost:3000` (nanti diperbarui dengan URL Vercel setelah Langkah 3).
   - `S3_ENDPOINT_URL`, `S3_PUBLIC_ENDPOINT_URL`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` → isi dari Supabase S3 (atau kosongkan dulu jika ingin pakai fallback lokal sementara untuk demo).
5. Klik **Apply** → tunggu build selesai (±3–5 menit).
6. Cek URL backend Anda (contoh: `https://tbcough-ai-api.onrender.com/health`). Jika muncul `{"status":"ok", ...}`, backend berhasil online!

> **Catatan Free Tier Render:** Jika tidak diakses selama 15 menit, server akan *sleep*. Sebelum demo/presentasi, buka URL `/health` sekali agar server bangun (±30–50 detik).

---

## Langkah 3 — Deploy Frontend Next.js ke Vercel (Gratis)
1. Buka https://vercel.com → **Login dengan GitHub**.
2. Klik **Add New → Project** → pilih repository `tbcough-ai`.
3. **PENTING:** Pada bagian **Root Directory**, klik **Edit** lalu pilih **`apps/web`**.
4. Pada **Environment Variables**, tambahkan:
   - Name: `NEXT_PUBLIC_API_URL`
   - Value: `https://URL-RENDER-ANDA.onrender.com/api/v1` *(ganti dengan URL Render dari Langkah 2, wajib ada `/api/v1` di belakangnya)*
5. Klik **Deploy** → tunggu ±1–2 menit.
6. Anda akan mendapatkan URL publik HTTPS seperti `https://tbcough-ai.vercel.app`.

---

## Langkah 4 — Sambungkan CORS di Render
1. Kembali ke dashboard **Render** → service `tbcough-ai-api` → **Environment**.
2. Ubah **`CORS_ORIGINS`** menjadi URL Vercel Anda (tanpa garis miring di akhir):
   ```text
   https://tbcough-ai.vercel.app
   ```
3. Simpan perubahan (Render otomatis redeploy singkat).

---

## Langkah 5 — Uji Coba Live!
Buka URL Vercel Anda → masuk dengan akun demo:
- **User:** `user@tbcough.ai` / `UserPassword123!`
- **Admin:** `admin@tbcough.ai` / `AdminPassword123!`
- **Data Scientist:** `ds@tbcough.ai` / `ScientistPassword123!`

*(Setelah pengujian selesai, disarankan ubah `SEED_DEMO_DATA=false` atau ganti kata sandi akun demo.)*
