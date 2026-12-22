#!/bin/sh
set -e

echo "Configuring MinIO alias..."
mc alias set local http://minio:9000 "${MINIO_ROOT_USER}" "${MINIO_ROOT_PASSWORD}"

echo "Ensuring private bucket: ${S3_BUCKET_AUDIOS}..."
mc mb --ignore-existing "local/${S3_BUCKET_AUDIOS}"
mc anonymous set none "local/${S3_BUCKET_AUDIOS}"

echo "Ensuring private bucket: ${S3_BUCKET_MODELS}..."
mc mb --ignore-existing "local/${S3_BUCKET_MODELS}"
mc anonymous set none "local/${S3_BUCKET_MODELS}"

echo "MinIO buckets initialized (private access only)."
