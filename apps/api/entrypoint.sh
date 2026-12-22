#!/bin/sh
set -e

echo "[TBCough API] Running Alembic database migrations..."
alembic upgrade head

if [ "${SEED_DEMO_DATA:-true}" = "true" ]; then
  echo "[TBCough API] Ensuring demo seed data exists..."
  python -m app.db.seed
fi

echo "[TBCough API] Starting Uvicorn server on port ${PORT:-8000}..."
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
