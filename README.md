# TBCough AI — Sistem Pre-Screening Risiko Tuberkulosis Berbasis AI

Platform *pre-screening* awal mandiri Tuberkulosis (TBC) yang menggabungkan analisis akustik suara batuk berbasis *Convolutional Neural Network* (CNN) dengan gejala klinis dan faktor risiko untuk menghasilkan **Multimodal Risk Score** (0–100).

> **Disclaimer Medis (Wajib):** TBCough AI adalah alat bantu **pre-screening awal**, **bukan alat diagnosis medis definitif** maupun pengganti konsultasi dokter / pemeriksaan laboratorium (TCM/Sputum BTA).

---

## 1. Struktur Monorepo

```text
TBCought_AI/
├── docker-compose.yml              # PostgreSQL, MinIO, FastAPI, Next.js, Nginx
├── .env.example                    # Template environment root
├── docker/
│   ├── nginx/default.conf          # Reverse proxy config (port 8080 -> web & api)
│   ├── minio/init-buckets.sh       # Auto-create private buckets tbcough-audios & tbcough-models
│   └── postgres/init.sql           # PostgreSQL bootstrap
├── apps/
│   ├── api/                        # Backend FastAPI + Audio Pipeline + AI Engine
│   │   ├── app/
│   │   │   ├── core/               # Config, Bcrypt/JWT/RBAC, MinIO/S3 Storage
│   │   │   ├── db/                 # Async SQLAlchemy 2.0 session & demo seed script
│   │   │   ├── models/             # 6 tabel ORM: users, ai_models, screenings, symptoms, risk_factors, cough_audios
│   │   │   ├── schemas/            # Pydantic v2 DTO
│   │   │   ├── services/           # AudioProcessor, AIInferenceEngine, RiskScoringService
│   │   │   └── api/v1/endpoints/   # Auth, Users, Screenings, Admin & Data Scientist
│   │   ├── alembic/                # Migrasi database awal
│   │   └── tests/                  # Unit tests (pytest)
│   └── web/                        # Frontend Next.js (App Router + Clean Clinical Capsule Theme)
│       ├── app/(public)/           # /, /login, /register
│       ├── app/(user)/             # /dashboard, /screening, /screening/record, /screening/result/[id], /history, /profile
│       ├── app/(admin)/            # /admin, /admin/users, /admin/models
│       ├── components/             # CapsuleShell, CapsuleNavbar, FloatingBadge, CoughRecorder, RiskGaugeChart, MedicalDisclaimer
│       ├── lib/                    # api-client, constants, Zod schemas
│       └── stores/                 # Zustand multi-step screening store
```

---

## 2. Akun Demo Default (Seeded)

| Role | Email | Kata Sandi |
| :--- | :--- | :--- |
| **User** | `user@tbcough.ai` | `UserPassword123!` |
| **Admin** | `admin@tbcough.ai` | `AdminPassword123!` |
| **Data Scientist** | `ds@tbcough.ai` | `ScientistPassword123!` |
| **Tenaga Kesehatan** | `nakes@tbcough.ai` | `NakesPassword123!` |

*(Ganti seluruh kata sandi dan `JWT_SECRET_KEY` pada produksi!)*

---

## 3. Cara Menjalankan di Lokal — Docker Compose (Direkomendasikan)

Di Windows PowerShell, dari root folder proyek:

```powershell
Copy-Item .env.example .env
docker compose up --build -d
```

Layanan yang aktif:
- **Website (Next.js):** http://localhost:3000 (atau via Nginx: http://localhost:8080)
- **Backend API (FastAPI Swagger):** http://localhost:8000/docs
- **Health Check API:** http://localhost:8000/health
- **MinIO Console:** http://localhost:9001 (`minioadmin` / `minioadmin_change_me`)
- **PostgreSQL:** `localhost:5432` (`tbcough_ai`)

Menghentikan stack:
```powershell
docker compose down
```

---

## 4. Cara Menjalankan Terpisah di Lokal (Windows / PowerShell)

### A. Backend FastAPI (`apps/api`)
```powershell
cd apps/api
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Jalankan migrasi & seed (pastikan PostgreSQL aktif, atau ubah DATABASE_URL ke SQLite lokal untuk uji cepat)
alembic upgrade head
python -m app.db.seed

# Jalankan server API
uvicorn app.main:app --reload --port 8000
```

Menjalankan unit test backend:
```powershell
pytest -v
```

> **Catatan Model AI:** Jika belum ada file bobot `.onnx`/`.pt` di `apps/api/models_store/`, `AIInferenceEngine` otomatis menggunakan mode `mock-cnn-fallback` yang realistis sehingga alur *end-to-end* langsung dapat diuji. Untuk mengaktifkan model nyata, letakkan file `.onnx` di folder tersebut atau unggah melalui halaman `/admin/models`.

### B. Frontend Web (`apps/web`)
```powershell
cd apps/web
Copy-Item .env.example .env.local
npm install
npm run dev
```

Buka http://localhost:3000 di browser.

Build & verifikasi produksi frontend:
```powershell
npm run typecheck
npm run lint
npm run build
```

---

## 5. Ringkasan Endpoint Utama (`/api/v1`)

| Method | Endpoint | Role | Fungsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Registrasi akun baru |
| `POST` | `/auth/login` | Public | Login & terbitkan JWT |
| `GET` | `/auth/me` & `/users/me` | Auth | Profil pengguna aktif |
| `PUT` | `/users/me` | Auth | Perbarui profil |
| `POST` | `/screenings` | Auth | Upload audio batuk (2–5s, ≤ 5MB) + gejala/risiko → skor risiko |
| `GET` | `/screenings/history` | Auth | Histori pemeriksaan milik sendiri |
| `GET` | `/screenings/{id}` | Owner/Nakes/Admin | Detail pemeriksaan & pre-signed URL audio |
| `GET` | `/admin/stats` | Admin/DS/Nakes | Statistik & tren 7 hari terakhir |
| `GET/POST/PATCH/DELETE` | `/admin/users` | Admin | CRUD & blokir pengguna |
| `GET/POST/PATCH` | `/admin/models` | Admin/DS | Kelola & aktifkan versi model AI |
| `POST` | `/admin/datasets` | Admin/DS | Upload dataset audio pelatihan |

---

## 6. Roadmap Selanjutnya
- **Tahap Mobile (`apps/mobile` — Flutter 3.x):** Implementasi aplikasi Android/iOS dengan `dio`, `flutter_secure_storage`, dan package `record` setelah seluruh tahap Web + Backend terverifikasi.
