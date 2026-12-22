# Product Requirements Document (PRD) — TBCough AI

| Metadata | Detail |
| :--- | :--- |
| **Nama Produk** | TBCough AI (Sistem Pre-Screening Risiko Tuberkulosis Berbasis AI) |
| **Versi Dokumen** | 2.0 (Updated with Capsule Medical Design System) |
| **Referensi Utama** | SKPL TBCough AI V4 (D3 Teknik Informatika UNS Madiun) |
| **Target Platform** | Web Application (Next.js App Router) & Mobile Application (Flutter 3.x) |
| **Gaya Visual** | Clean Clinical Capsule Design (Mint-White Mesh, Rounded-Full CTA, Glassmorphism Badges) |
| **Status** | Ready for Development (Antigravity) |

---

## 1. Visi & Latar Belakang Produk
Tuberkulosis (TBC) membutuhkan deteksi dini (*early detection*) agar penanganan medis tidak terlambat. **TBCough AI** hadir sebagai platform **pre-screening awal mandiri** yang menggabungkan analisis akustik suara batuk berbasis *Convolutional Neural Network* (CNN) dengan data gejala klinis serta faktor risiko lingkungan untuk menghasilkan **Multimodal Risk Score**.

Secara visual dan pengalaman pengguna (UX), produk mengadopsi tema **Clean Clinical Capsule Design**—tampilan bersih dengan sudut membulat besar, warna *mint-teal* yang menenangkan, dan alur *wizard* sederhana—agar pasien tidak merasa terintimidasi saat melakukan pemeriksaan awal.

> **Disclaimer Medis (Wajib / NFR-11):** TBCough AI adalah alat bantu penapisan risiko awal (*pre-screening*) dan **bukan alat diagnosis medis definitif** maupun pengganti konsultasi dokter spesialis paru.

---

## 2. Tujuan Produk & Metrik Keberhasilan (KPI)
* **Performa Pemrosesan (NFR-03):** Waktu respons dari unggah audio hingga hasil *risk score* keluar **$\le 5$ detik** pada koneksi internet normal.
* **Akurasi Model AI (NFR-10):** Model CNN produksi memiliki akurasi evaluasi minimal **$80\%$** pada data uji.
* **Usability (NFR-04):** Skor pengujian *System Usability Scale* (SUS) **$> 75$** (*Good to Excellent*).
* **Keandalan & Skalabilitas (NFR-06, NFR-08):** Uptime minimal **$99\%$** dan mampu menangani hingga **100 *concurrent requests*** tanpa degradasi fungsi.

---

## 3. Target Pengguna (Personas) & Hak Akses (RBAC)
1. **Pengguna / Masyarakat (`USER`):** Registrasi/login, mengelola profil, mengisi *pill-chip* gejala & faktor risiko, merekam suara batuk (2–5 detik), melihat *Ring Gauge Risk Score* & rekomendasi, serta memantau histori *screening*.
2. **Tenaga Kesehatan (`NAKES`):** Mengakses rujukan hasil *screening* pengguna (atas izin pengguna) dan memberikan catatan edukasi medis lanjutan.
3. **Administrator (`ADMIN`):** Mengelola data akun pengguna (CRUD, verifikasi, blokir), memantau statistik penggunaan & distribusi risiko, serta melihat log aktivitas sistem.
4. **AI / Data Scientist (`DATA_SCIENTIST`):** Mengunggah dataset audio baru, memperbarui versi file model AI (`.pt`/`.onnx`), dan memantau metrik akurasi evaluasi.

---

## 4. Kebutuhan Fungsional (Functional Requirements)

| ID | Fitur | Prioritas | Deskripsi & Spesifikasi UX |
| :--- | :--- | :--- | :--- |
| **FR-01** | Registrasi Akun | P0 | Form *Capsule Card*: nama, email unik, password ($\ge 8$ karakter), usia, dan jenis kelamin. |
| **FR-02** | Login & Autentikasi | P0 | Verifikasi kredensial (Bcrypt) dan penerbitan JWT *access/refresh token*. |
| **FR-03** | Kelola Profil | P1 | Pembaruan data nama, usia, dan penggantian kata sandi. |
| **FR-04** | Input Gejala Klinis | P0 | Menggunakan **selectable pill chips** (batuk berdahak, demam, keringat malam, penurunan BB). |
| **FR-05** | Input Faktor Risiko | P0 | Menggunakan **selectable pill chips** (kontak erat TBC, status merokok, riwayat TBC, lingkungan). |
| **FR-06** | Perekaman Audio | P0 | Mikrofon perangkat dengan *live waveform* Teal-Cyan (`WaveSurfer.js`), auto-stop 5 detik, min 2 detik, maks 5 MB. |
| **FR-07** | Preprocessing Audio | P0 | Konversi `.wav` 16kHz mono via FFmpeg, validasi durasi & *noise*, *trimming silence*. |
| **FR-08** | Ekstraksi Fitur | P0 | Konversi sinyal audio menjadi matriks fitur **Mel-Spectrogram / MFCC**. |
| **FR-09** | Inferensi AI/CNN | P0 | Eksekusi model CNN (*loaded in-memory* saat startup) untuk menghasilkan probabilitas akustik TBC. |
| **FR-10** | Multimodal Scoring | P0 | Menggabungkan probabilitas audio, skor gejala, dan skor faktor risiko. |
| **FR-11** | Penyajian Risk Score | P0 | **Ring Gauge Score** (0–100) dengan kategori kapsul: **Rendah ($< 40$)**, **Sedang ($40 - 70$)**, **Tinggi ($> 70$)**. |
| **FR-12** | Rekomendasi Medis | P0 | Saran edukatif; untuk risiko **Tinggi** tampilkan *alert card* coral & arahan rujukan ke Faskes. |
| **FR-13** | Histori Screening | P1 | Daftar kartu kapsul riwayat pemeriksaan beserta detail hasil sebelumnya. |
| **FR-14** | Manajemen Pengguna | P1 | Panel web Admin (borderless rounded table) untuk melihat, mengedit, atau memblokir akun. |
| **FR-15** | Kelola Dataset & Model | P1 | Panel Data Scientist untuk upload file model baru dan melihat metrik akurasi. |
| **FR-16** | Logout | P0 | Mengakhiri sesi autentikasi dan membersihkan token pada klien. |

---

## 5. Arsitektur Pengalaman Pengguna (UX & UI Requirements)

### A. Landing Page (`/`)
* **Navbar Minimalis:** Logo teks **TBCough AI** (kiri), menu navigasi bersih (`Beranda`, `Cara Kerja`, `Tentang`, `Kontak` di tengah), dan tautan bergaris bawah **`Mulai Skrining`** (kanan).
* **Hero Section (2 Kolom dalam `CapsuleShell` `rounded-[2rem]`):**
  * *Kiri:* Judul besar uppercase (`Plus Jakarta Sans`), subteks ringkas 2 baris, dan tombol kapsul Teal (`#14B8A6`) **`Mulai Pre-Screening`**.
  * *Kanan:* Ilustrasi medis minimalis dikelilingi **Glassmorphism Floating Badges** (`Akurasi AI ~80%+`, `Hasil < 5 Detik`, dan ikon waveform).
* **Strip Disclaimer:** Banner kapsul tipis di bagian bawah yang menegaskan status *pre-screening* awal.

### B. Alur Wizard Pre-Screening (`/screening`)
Satu wadah `CapsuleShell` dengan *pill step indicator* di atas (`1. Gejala` $\rightarrow$ `2. Audio Batuk` $\rightarrow$ `3. Hasil`):
1. **Step 1:** Pengguna memilih gejala & faktor risiko menggunakan *toggle pill chips*. Draft tersimpan sementara di *client state* (Zustand).
2. **Step 2:** Pengguna merekam suara batuk selama **2–5 detik**. Jika audio terlalu pendek ($< 2$ detik) atau terlalu bising (HTTP `400`), tampilkan pesan ramah dan tombol **`Rekam Ulang`** tanpa menghapus isian Step 1.
3. **Step 3:** Tampilkan indikator *loading pulse* ($< 5$ detik), dilanjutkan **Ring Gauge Score**, badge kategori risiko, rekomendasi tindak lanjut, dan *disclaimer* medis.

---

## 6. Kebutuhan Non-Fungsional & Keamanan
* **Privasi Audio (NFR-02):** Berkas rekaman disimpan privat di Object Storage (MinIO/S3) dengan enkripsi **AES-256** dan diakses hanya melalui **Pre-Signed URL** berdurasi singkat.
* **Keamanan API (NFR-01):** Password di-hash dengan **Bcrypt** (salt factor $= 10$), proteksi SQL Injection via ORM, dan HTTPS (TLS 1.3) wajib di produksi.
* **Kompatibilitas (NFR-07):** Web responsif di desktop/mobile browser modern; Mobile app mendukung minimum **Android 8.0 (API 26)** dan **iOS 13+**.

---

## 7. Batasan & Non-Goals (Out-of-Scope)
* Tidak mengeluarkan diagnosis medis definitif, resep obat, atau terapi komersial.
* Tidak menggantikan pemeriksaan laboratorium (Sputum BTA/TCM) atau dokter spesialis paru.
* Tidak mencakup fitur *marketplace* kesehatan, pemesanan ambulans, atau integrasi penuh RME rumah sakit pada fase v1.0.
* Format audio dibatasi pada `.wav`, `.m4a` (mobile), atau `.webm`/`.ogg` (web yang dikonversi ke `.wav` di server).