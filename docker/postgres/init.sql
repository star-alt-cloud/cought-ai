-- TBCough AI — PostgreSQL Bootstrap Script
-- Skema tabel & enum dikelola penuh oleh Alembic migrations (apps/api/alembic).
-- File ini hanya mengaktifkan ekstensi utilitas bila diperlukan.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
