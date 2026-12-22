# Panduan Arsitektur Frontend — TBCough AI (Capsule Medical Theme)

Dokumen ini menjadi standar teknis dan visual pengembangan antarmuka pengguna untuk **Website (Next.js App Router)** dan **Mobile App (Flutter 3.x)**. Desain mengadopsi gaya **Clean Clinical Capsule Design** agar terasa modern, bersih, menenangkan, dan ramah bagi pengguna saat melakukan *pre-screening* mandiri.

---

## 1. Design System & Token Visual (Tailwind CSS)

### A. Palet Warna
* **Outer Canvas Background:** Mesh gradient lembut dari Mint Frost (`#B8FFE4` / `#A7F3D0`) menuju Putih Bersih (`#FFFFFF`) dan aksen Cyan Pudar (`#ECFEFF`).
* **Surface Card (Main Shell):** `#FFFFFF` dengan `backdrop-blur-md` dan border halus `1px solid rgba(255, 255, 255, 0.8)`.
* **Primary Brand (Capsule CTA):** Teal Cyan (`#14B8A6` / `#17C3B2`) — hover `#0D9488`.
* **Deep Clinical Accent:** Dark Teal (`#0F4C5C`) untuk aksen judul/ikon, Charcoal (`#1F2937`) untuk *heading* utama.
* **Muted Text:** Slate Gray (`#4B5563`) untuk deskripsi dan label sekunder.
* **Indikator Kategori Risiko:**
  * **Rendah ($< 40$):** Mint Green (`#10B981`, background `#ECFDF5`) — edukasi jaga kebugaran.
  * **Sedang ($40 - 70$):** Amber Soft (`#F59E0B`, background `#FFFBEB`) — pemantauan gejala.
  * **Tinggi ($> 70$):** Coral Red (`#EF4444`, background `#FEF2F2`) — peringatan & rujukan ke Puskesmas/RS terdekat.

### B. Tipografi
* **Display / Heading:** `Plus Jakarta Sans` atau `Montserrat` (Bold/ExtraBold, *tracking* rapat `-0.03em`, gaya uppercase untuk hero).
* **Body & UI:** `Inter` (Regular/Medium) untuk keterbacaan formulir gejala dan hasil analisis.

### C. Radius & Elevasi (Ciri Khas Capsule)
* **Outer App Shell:** `rounded-[2rem]` (`32px`) dengan bayangan difus lembut (`shadow-[0_20px_60px_-15px_rgba(15,76,92,0.08)]`).
* **Inner Cards & Floating Badges:** `rounded-2xl` (`16px`) atau `rounded-3xl` (`24px`).
* **Buttons, Inputs, & Pills:** `rounded-full` (bentuk kapsul penuh).
* **Glassmorphism Floating Chips:** `bg-white/85 backdrop-blur-md border border-white/60 shadow-lg rounded-2xl`.

---

## 2. Tech Stack Web (Utama)
* **Framework:** Next.js (App Router) + React + TypeScript
* **Styling & Komponen:** Tailwind CSS + `shadcn/ui` (di-override ke `rounded-full` / `rounded-3xl`)
* **Form & Validasi:** React Hook Form + Zod
* **State Management:** Zustand (draft multi-step *screening*) + TanStack Query (server state)
* **Audio Recording & Visualizer:** `MediaRecorder API` / `Web Audio API` + `WaveSurfer.js`
* **Visualisasi Data:** Recharts (Ring Gauge Score & grafik statistik Admin)
* **Ikon:** `lucide-react`

---

## 3. Struktur Folder Web (`apps/web`)
```text
apps/web/
├── app/
│   ├── globals.css                 # Mesh gradient mint-white & utility capsule
│   ├── layout.tsx                  # Font Plus Jakarta Sans & Inter, Providers
│   ├── (public)/
│   │   ├── page.tsx                # Hero Landing Page (Capsule layout) + Disclaimer
│   │   ├── login/page.tsx          # Capsule Card Auth Login
│   │   └── register/page.tsx       # Capsule Card Auth Register
│   ├── (user)/
│   │   ├── dashboard/page.tsx      # Beranda Pasien (Floating stats + CTA Screening)
│   │   ├── screening/
│   │   │   ├── page.tsx            # Step 1: Form Gejala & Faktor Risiko (Pill chips)
│   │   │   ├── record/page.tsx     # Step 2: Rekam Audio Batuk (2-5 detik + Waveform)
│   │   │   └── result/[id]/page.tsx # Step 3: Hasil Risk Score & Rekomendasi
│   │   ├── history/page.tsx        # Daftar Histori Screening (Capsule list cards)
│   │   └── profile/page.tsx        # Pengelolaan Profil
│   ├── (admin)/
│   │   ├── admin/page.tsx          # Dashboard Statistik Screening
│   │   ├── admin/users/page.tsx    # CRUD & Blokir Pengguna
│   │   └── admin/models/page.tsx   # Kelola Dataset & Versi Model AI
├── components/
│   ├── ui/                         # Komponen dasar shadcn/ui
│   ├── capsule/
│   │   ├── CapsuleShell.tsx        # Container utama rounded-[2rem]
│   │   ├── CapsuleNavbar.tsx       # Logo kiri, menu tengah, CTA underline kanan
│   │   ├── FloatingBadge.tsx       # Glassmorphism floating chip
│   │   └── CapsuleButton.tsx       # Tombol pil Teal Cyan (#14B8A6)
│   ├── audio/
│   │   └── CoughRecorder.tsx       # Modul perekam + WaveSurfer.js + validasi durasi
│   ├── charts/
│   │   └── RiskGaugeChart.tsx      # Ring gauge 0-100 dengan warna kategori
│   └── layout/
│       └── MedicalDisclaimer.tsx   # Banner disclaimer wajib (NFR-11)
├── lib/
│   ├── api-client.ts               # HTTP client + auto-attach JWT + error handler
│   ├── validators/
│   │   └── screening.schema.ts     # Skema Zod untuk form gejala & audio
│   └── constants.ts
├── stores/
│   └── useScreeningStore.ts        # Zustand store untuk draft multi-step
└── types/
    └── api.ts                      # Interface TypeScript selaras dengan FastAPI
```

---

## 4. Pemetaan Visual Halaman Utama

### A. Landing Page (`/`)
* **Navbar (`CapsuleNavbar`):** Logo tegas **TBCough AI** di kiri; menu `Beranda`, `Cara Kerja`, `Tentang`, `Kontak` di tengah; tautan teks bergaris bawah **`Mulai Skrining`** di kanan.
* **Hero 2 Kolom di dalam `CapsuleShell`:**
  * *Kolom Kiri:* Judul besar uppercase **DETEKSI DINI RISIKO TBC**, subteks ringkas 2 baris dengan aksen titik di kiri atas, dan tombol kapsul Teal **`Mulai Pre-Screening`**.
  * *Kolom Kanan:* Ilustrasi medis minimalis dikelilingi `FloatingBadge` kaca melayang (`Akurasi AI ~80%+`, `Hasil < 5 Detik`, dan ikon waveform).
* **Medical Disclaimer:** Strip kapsul tipis di bagian bawah yang menyatakan TBCough AI adalah alat *pre-screening* awal, bukan diagnosis dokter (NFR-11).

### B. Alur Wizard Pre-Screening (`/screening`)
Menggunakan satu `CapsuleShell` dengan *step indicator* berbentuk pil (`1. Gejala` → `2. Audio Batuk` → `3. Hasil`):
1. **Step 1 — Gejala & Faktor Risiko:** Gunakan **selectable pill chips** (`rounded-full`) untuk input batuk berdahak, demam, keringat malam, penurunan BB, kontak TBC, merokok, dan riwayat TBC. Data disimpan sementara di **Zustand** (`useScreeningStore`).
2. **Step 2 — Perekaman Audio (`CoughRecorder.tsx`):**
   * Gunakan `navigator.mediaDevices.getUserMedia({ audio: true })`.
   * Visualisasikan gelombang suara berwarna Teal-Cyan secara *real-time* menggunakan **WaveSurfer.js**.
   * Batasi perekaman otomatis berhenti di **5 detik**; tolak pengiriman jika durasi **$< 2$ detik** dengan pesan *"Durasi audio kurang (minimal 2 detik)"*.
   * Validasi ukuran file **$\le 5$ MB** sebelum mengirim `multipart/form-data` ke `POST /api/v1/screenings`.
   * Jika backend mengembalikan HTTP `400` (audio terlalu bising), tampilkan alert ramah dan tombol **`Rekam Ulang`** tanpa menghapus isian gejala.
3. **Step 3 — Layar Hasil (`RiskGaugeChart.tsx`):**
   * Ring Gauge Score (`RadialBarChart` Recharts) menampilkan `final_risk_score` (0–100) di tengahnya.
   * Badge status kapsul (`RISIKO RENDAH`, `RISIKO SEDANG`, `RISIKO TINGGI`) dan kartu rekomendasi edukatif. Untuk risiko Tinggi ($> 70$), tampilkan peringatan rujukan ke Puskesmas/RS terdekat.

---

## 5. Arsitektur Mobile Companion (`apps/mobile` — Flutter 3.x)
Untuk aplikasi Android/iOS terpisah dengan konsistensi visual yang sama (*rounded capsule theme*):
* **State Management:** Riverpod atau Bloc.
* **Networking:** `dio` dengan `AuthInterceptor` JWT & `MultipartFile` upload.
* **Audio Recording:** Package `record` (format `.m4a` atau `.wav` 16kHz mono untuk efisiensi kuota, NFR-12).
* **Penyimpanan Token:** `flutter_secure_storage`.
* **Kompatibilitas Minimum:** Android 8.0 (API 26) dan iOS 13+ (NFR-07).

---

## 6. Keamanan & Proteksi Akses Frontend
* **Proteksi Rute (RBAC):** Redirect otomatis pengguna belum login ke `/login`; batasi akses `/admin/*` hanya untuk role `ADMIN` dan `DATA_SCIENTIST`.
* **Sanitasi & XSS:** Hindari penggunaan `dangerouslySetInnerHTML` dan validasi seluruh input form dengan Zod.