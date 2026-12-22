# Panduan Arsitektur Database & Storage — TBCough AI

Sistem menerapkan pemisahan penyimpanan (*separation of storage*):
1. **PostgreSQL** untuk data terstruktur, relasi, profil, gejala, dan skor risiko.
2. **Object Storage (MinIO / AWS S3)** untuk file biner berukuran besar seperti rekaman audio batuk dan file bobot model AI (`.pt` / `.onnx`).

---

## 1. Skema Tabel Fisik (PostgreSQL)

```sql
-- Enum Types
CREATE TYPE user_role AS ENUM ('USER', 'NAKES', 'ADMIN', 'DATA_SCIENTIST');
CREATE TYPE gender_type AS ENUM ('LAKI_LAKI', 'PEREMPUAN');
CREATE TYPE risk_category AS ENUM ('RENDAH', 'SEDANG', 'TINGGI');

-- 1. Tabel Users
CREATE TABLE users (
    id_user         SERIAL PRIMARY KEY,
    nama            VARCHAR(100) NOT NULL,
    email           VARCHAR(150) NOT NULL UNIQUE,
    password        VARCHAR(255) NOT NULL,
    usia            SMALLINT NOT NULL CHECK (usia >= 0 AND usia <= 120),
    jenis_kelamin   gender_type NOT NULL,
    role            user_role NOT NULL DEFAULT 'USER',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel AI Models
CREATE TABLE ai_models (
    id_model        SERIAL PRIMARY KEY,
    nama_model      VARCHAR(100) NOT NULL,
    versi           VARCHAR(30) NOT NULL UNIQUE,
    akurasi         DECIMAL(5,2) NOT NULL CHECK (akurasi >= 0 AND akurasi <= 100),
    model_file_path VARCHAR(500) NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT FALSE,
    uploaded_by     INT REFERENCES users(id_user) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Screenings (Transaksi Utama)
CREATE TABLE screenings (
    id_screening        SERIAL PRIMARY KEY,
    id_user             INT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
    tanggal             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    audio_probability   DECIMAL(5,4) NOT NULL,
    symptom_score       DECIMAL(5,2) NOT NULL,
    risk_factor_score   DECIMAL(5,2) NOT NULL,
    final_risk_score    DECIMAL(5,2) NOT NULL CHECK (final_risk_score >= 0 AND final_risk_score <= 100),
    kategori_risiko     risk_category NOT NULL,
    catatan_medis       TEXT
);

-- 4. Tabel Symptoms (1:1 dengan Screenings)
CREATE TABLE symptoms (
    id_symptom      SERIAL PRIMARY KEY,
    id_screening    INT NOT NULL UNIQUE REFERENCES screenings(id_screening) ON DELETE CASCADE,
    batuk_dahak     BOOLEAN NOT NULL DEFAULT FALSE,
    demam           BOOLEAN NOT NULL DEFAULT FALSE,
    keringat_malam  BOOLEAN NOT NULL DEFAULT FALSE,
    bb_turun        BOOLEAN NOT NULL DEFAULT FALSE
);

-- 5. Tabel Risk Factors (1:1 dengan Screenings)
CREATE TABLE risk_factors (
    id_risk             SERIAL PRIMARY KEY,
    id_screening        INT NOT NULL UNIQUE REFERENCES screenings(id_screening) ON DELETE CASCADE,
    kontak_tbc          BOOLEAN NOT NULL DEFAULT FALSE,
    merokok             BOOLEAN NOT NULL DEFAULT FALSE,
    riwayat_tbc         BOOLEAN NOT NULL DEFAULT FALSE,
    faktor_lingkungan   VARCHAR(255)
);

-- 6. Tabel Cough Audios (1:1 dengan Screenings)
CREATE TABLE cough_audios (
    id_audio        SERIAL PRIMARY KEY,
    id_screening    INT NOT NULL UNIQUE REFERENCES screenings(id_screening) ON DELETE CASCADE,
    id_model        INT REFERENCES ai_models(id_model) ON DELETE SET NULL,
    file_path       VARCHAR(500) NOT NULL,
    durasi          DECIMAL(4,2) NOT NULL,
    format_audio    VARCHAR(20) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexing untuk Performa Query Histori & Dashboard Admin
CREATE INDEX idx_screenings_user_tanggal ON screenings(id_user, tanggal DESC);
CREATE INDEX idx_screenings_kategori ON screenings(kategori_risiko);
CREATE INDEX idx_users_email ON users(email);
```

---

## 2. Tata Kelola Object Storage (MinIO / S3)
Buat dua *private bucket* terpisah dengan enkripsi **AES-256** (*server-side encryption*):

1. **Bucket `tbcough-audios`:**
   * Struktur path: `audios/{yyyy}/{mm}/{id_user}/{uuid}.wav`
   * **Akses:** Privat. Tidak boleh dibuka secara publik; jika Admin atau Data Scientist perlu memutar ulang audio, backend menerbitkan **Pre-Signed URL** dengan waktu kedaluwarsa singkat (misal 15 menit).
2. **Bucket `tbcough-models`:**
   * Struktur path: `models/{versi}/{nama_model}.onnx` (atau `.pt`)
   * **Akses:** Hanya dapat diakses oleh service Backend dan aktor `DATA_SCIENTIST`.

---

## 3. Strategi Backup & Privasi Data
* **Backup Harian:** `pg_dump` otomatis terenkripsi ke storage terpisah dengan retensi minimal 30 hari.
* **Penghapusan Data:** Relasi `ON DELETE CASCADE` memastikan apabila pengguna meminta penghapusan akun, seluruh riwayat gejala dan metadata terhapus bersih (diikuti *background job* penghapusan file audio di S3/MinIO).