import logging
from pathlib import Path
from typing import Optional

try:
    import boto3
    from botocore.client import Config
    from botocore.exceptions import BotoCoreError, ClientError
except ImportError:
    boto3 = None  # type: ignore[assignment]
    Config = None  # type: ignore[assignment]
    BotoCoreError = Exception  # type: ignore[assignment,misc]
    ClientError = Exception  # type: ignore[assignment,misc]

from app.core.config import settings

logger = logging.getLogger(__name__)


class ObjectStorageService:
    """
    S3/MinIO object storage wrapper for private audio recordings and AI model weights.
    Supports AES-256 server-side encryption when enabled on S3-compatible backends,
    short-lived pre-signed URLs, and a local filesystem fallback for offline development.
    """

    def __init__(self) -> None:
        self._client = None
        self._public_client = None
        self._local_root = Path(settings.LOCAL_STORAGE_DIR)
        self._available = False

    def _build_client(self, endpoint_url: str):
        if boto3 is None or Config is None:
            raise RuntimeError("boto3 tidak terpasang (menggunakan penyimpanan lokal fallback).")
        return boto3.client(
            "s3",
            endpoint_url=endpoint_url,
            aws_access_key_id=settings.S3_ACCESS_KEY,
            aws_secret_access_key=settings.S3_SECRET_KEY,
            region_name=settings.S3_REGION,
            use_ssl=settings.S3_USE_SSL,
            config=Config(
                signature_version="s3v4",
                s3={"addressing_style": "path"},
                connect_timeout=2,
                read_timeout=5,
                retries={"max_attempts": 1},
            ),
        )

    def _get_client(self):
        if self._client is None:
            self._client = self._build_client(settings.S3_ENDPOINT_URL)
        return self._client

    def _get_public_client(self):
        if self._public_client is None:
            endpoint = settings.S3_PUBLIC_ENDPOINT_URL or settings.S3_ENDPOINT_URL
            self._public_client = self._build_client(endpoint)
        return self._public_client

    def ensure_buckets(self) -> None:
        """Ensure private buckets exist on MinIO/S3 at startup."""
        try:
            client = self._get_client()
            for bucket in (settings.S3_BUCKET_AUDIOS, settings.S3_BUCKET_MODELS):
                try:
                    client.head_bucket(Bucket=bucket)
                except ClientError:
                    client.create_bucket(Bucket=bucket)
                    logger.info("Created private S3 bucket: %s", bucket)
            self._available = True
        except (BotoCoreError, ClientError, Exception) as exc:
            self._available = False
            if settings.ALLOW_LOCAL_STORAGE_FALLBACK:
                self._local_root.mkdir(parents=True, exist_ok=True)
                logger.warning(
                    "MinIO/S3 unreachable (%s). Using local storage fallback at %s.",
                    exc,
                    self._local_root.resolve(),
                )
            else:
                logger.error("MinIO/S3 unavailable and local fallback disabled: %s", exc)

    def upload_bytes(
        self,
        bucket: str,
        object_key: str,
        data: bytes,
        content_type: str = "application/octet-stream",
    ) -> str:
        """Upload binary payload to private MinIO/S3 bucket (or local fallback in dev)."""
        try:
            client = self._get_client()
            put_kwargs = {
                "Bucket": bucket,
                "Key": object_key,
                "Body": data,
                "ContentType": content_type,
            }
            # Try AES-256 server-side encryption when supported
            try:
                client.put_object(**put_kwargs, ServerSideEncryption="AES256")
            except ClientError as sse_err:
                # MinIO standalone without KMS may reject SSE-AES256 header
                err_code = str(sse_err.response.get("Error", {}).get("Code", ""))
                if err_code in {"NotImplemented", "InvalidArgument", "KMSNotConfigured"}:
                    client.put_object(**put_kwargs)
                else:
                    raise
            self._available = True
            return object_key
        except (BotoCoreError, ClientError, Exception) as exc:
            if not settings.ALLOW_LOCAL_STORAGE_FALLBACK:
                raise RuntimeError(f"Gagal mengunggah file ke object storage: {exc}") from exc
            local_path = self._local_root / bucket / object_key
            local_path.parent.mkdir(parents=True, exist_ok=True)
            local_path.write_bytes(data)
            logger.warning("Stored %s/%s locally due to S3 error: %s", bucket, object_key, exc)
            return f"local://{bucket}/{object_key}"

    def generate_presigned_url(
        self,
        bucket: str,
        object_key: str,
        expires_in: Optional[int] = None,
    ) -> Optional[str]:
        """Generate a short-lived pre-signed GET URL for private object access."""
        if not object_key or object_key.startswith("local://"):
            return None
        try:
            client = self._get_public_client()
            return client.generate_presigned_url(
                ClientMethod="get_object",
                Params={"Bucket": bucket, "Key": object_key},
                ExpiresIn=expires_in or settings.S3_PRESIGNED_EXPIRE_SECONDS,
            )
        except (BotoCoreError, ClientError, Exception) as exc:
            logger.warning("Failed to generate presigned URL for %s/%s: %s", bucket, object_key, exc)
            return None

    def delete_object(self, bucket: str, object_key: str) -> None:
        """Delete object from MinIO/S3 or local fallback storage."""
        if not object_key:
            return
        if object_key.startswith("local://"):
            rel = object_key.replace("local://", "", 1)
            local_path = self._local_root / rel
            if local_path.exists():
                local_path.unlink(missing_ok=True)
            return
        try:
            self._get_client().delete_object(Bucket=bucket, Key=object_key)
        except (BotoCoreError, ClientError, Exception) as exc:
            logger.warning("Failed deleting %s/%s: %s", bucket, object_key, exc)

    def download_bytes(self, bucket: str, object_key: str) -> Optional[bytes]:
        """Download binary object for server-side audio playback or model loading."""
        if object_key.startswith("local://"):
            rel = object_key.replace("local://", "", 1)
            local_path = self._local_root / rel
            return local_path.read_bytes() if local_path.exists() else None
        try:
            resp = self._get_client().get_object(Bucket=bucket, Key=object_key)
            return resp["Body"].read()
        except (BotoCoreError, ClientError, Exception) as exc:
            logger.warning("Failed downloading %s/%s: %s", bucket, object_key, exc)
            return None


storage_service = ObjectStorageService()
