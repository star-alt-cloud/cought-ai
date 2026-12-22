# Panduan Arsitektur Backend & AI Engine — TBCough AI

Backend dibangun secara terpadu menggunakan **Python FastAPI** agar logika bisnis REST API, *audio preprocessing*, dan *AI model inference* berada dalam satu ekosistem Python yang cepat, ringan, dan mudah dipelihara.

---

## 1. Tech Stack Backend
* **Framework API:** FastAPI + Uvicorn (ASGI Async)
* **Validasi & Konfigurasi:** Pydantic v2 + `pydantic-settings`
* **Database ORM & Migrasi:** SQLAlchemy 2.0 (Async) + `asyncpg` + Alembic
* **Audio Processing:** `FFmpeg` (CLI wrapper) + `Librosa` + `NumPy` + `SciPy`
* **AI Inference:** `PyTorch` atau `ONNX Runtime` (disarankan ONNX di CPU agar latensi $< 5$ detik)
* **Storage Client:** `boto3` atau `minio` (kompatibel dengan S3 API & enkripsi AES-256)
* **Keamanan:** `bcrypt` (salt factor $10$) + `PyJWT` (access & refresh token)

---

## 2. Struktur Folder Backend (`apps/api`)
```text
apps/api/
├── app/
│   ├── main.py                     # Inisialisasi FastAPI, CORS, Exception Handler
│   ├── core/
│   │   ├── config.py               # Env vars (DB_URL, JWT_SECRET, S3_*, MODEL_PATH)
│   │   ├── security.py             # Bcrypt hashing, JWT encode/decode, RBAC deps
│   │   └── storage.py              # Upload/download audio & model ke MinIO/S3
│   ├── db/
│   │   ├── session.py              # AsyncEngine & SessionLocal SQLAlchemy
│   │   └── base.py                 # Import seluruh model ORM
│   ├── models/                     # Entitas database (users, screenings, dll.)
│   ├── schemas/                    # Pydantic request/response DTO
│   ├── api/v1/
│   │   ├── router.py               # Aggregator router v1
│   │   └── endpoints/
│   │       ├── auth.py             # Register, Login, Logout, Refresh
│   │       ├── users.py            # Profile & Admin User CRUD
│   │       ├── screenings.py       # Pre-screening multimodal & histori
│   │       └── admin_models.py     # Upload model AI & metrik evaluasi
│   └── services/
│       ├── audio_processor.py      # Konversi FFmpeg, validasi noise, ekstraksi MFCC/Spectrogram
│       ├── ai_inference.py         # Load model CNN di startup & fungsi predict()
│       └── risk_scorer.py          # Formula pembobotan Multimodal Risk Score
├── alembic/                        # Riwayat migrasi skema DB
├── tests/                          # Unit & integration test (pytest)
├── Dockerfile
└── requirements.txt
```

---

## 3. Pipeline Pemrosesan Audio & Inferensi AI
1. **Validasi Upload:** Cek ekstensi MIME (`audio/wav`, `audio/mpeg`, `audio/mp4`, `audio/webm`, `audio/ogg`) dan ukuran maksimal **$5$ MB**.
2. **Normalisasi via FFmpeg:** Konversi file input ke `.wav` standar **mono, sample rate $16\text{ kHz}$**.
3. **Validasi Durasi & Noise (`audio_processor.py`):**
   * Pastikan durasi akhir berada di rentang **$2.0 - 5.0$ detik**.
   * Hitung rasio energi/SNR (*Signal-to-Noise Ratio*). Jika sinyal terlalu sunyi atau terlalu bising, lempar error `400 Bad Request` agar pengguna merekam ulang.
4. **Preprocessing & Ekstraksi Fitur:** Lakukan *trimming silence* dan konversi sinyal menjadi matriks **Mel-Spectrogram / MFCC** berdimensi tetap sesuai input CNN.
5. **Inferensi (`ai_inference.py`):**
   * Model CNN dimuat **satu kali saat aplikasi startup** (*singleton in-memory*) melalui event `lifespan` FastAPI agar setiap request tidak mengalami *cold-start*.
   * Kembalikan probabilitas audio $P_{\text{audio}} \in [0, 1]$.
6. **Kalkulasi Multimodal Risk Score (`risk_scorer.py`):**
   $$S_{\text{final}} = \left( w_a \cdot P_{\text{audio}} + w_s \cdot S_{\text{symptom}} + w_r \cdot S_{\text{risk}} \right) \times 100$$
   *(Contoh bobot awal yang dapat dikonfigurasi: $w_a = 0.5$, $w_s = 0.3$, $w_r = 0.2$)*
   * **Rendah:** $S_{\text{final}} < 40$
   * **Sedang:** $40 \le S_{\text{final}} \le 70$
   * **Tinggi:** $S_{\text{final}} > 70$

---

## 4. Kontrak REST API Utama (`/api/v1`)

| Method | Endpoint | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Registrasi akun pengguna baru. |
| `POST` | `/auth/login` | Public | Login & mengembalikan JWT `access_token`. |
| `GET/PUT` | `/users/me` | All Auth | Melihat atau memperbarui profil sendiri. |
| `POST` | `/screenings` | `USER` | Kirim `multipart/form-data` (gejala, risiko, audio) $\rightarrow$ hasil *risk score*. |
| `GET` | `/screenings/history` | `USER` | Daftar riwayat *screening* milik pengguna login. |
| `GET` | `/screenings/{id}` | `USER`/`ADMIN` | Detail satu transaksi *screening*. |
| `GET/PATCH` | `/admin/users` | `ADMIN` | List, filter, verifikasi, atau blokir akun pengguna. |
| `GET` | `/admin/stats` | `ADMIN` | Ringkasan statistik total pengguna & distribusi kategori risiko. |
| `POST` | `/admin/models` | `DATA_SCIENTIST` | Upload bobot model CNN baru & perbarui model aktif. |

---

## 5. Mekanisme Keamanan Backend
* **SQL Injection Prevention:** Gunakan query ORM SQLAlchemy / *parameterized queries* 100%.
* **Password Security:** Hashing menggunakan **Bcrypt** dengan salt factor $= 10$.
* **RBAC Dependency:** Buat *FastAPI dependency* `require_roles(["ADMIN"])` untuk setiap endpoint sensitif.
* **Transport & Headers:** Wajibkan HTTPS (TLS 1.3) di Nginx reverse proxy dan konfigurasikan CORS hanya untuk domain web resmi.