import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.storage import storage_service
from app.services.ai_inference import ai_engine

logging.basicConfig(
    level=logging.INFO if settings.DEBUG else logging.WARNING,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Startup: ensure S3/MinIO buckets & preload CNN model ONCE into memory."""
    logger.info("Starting %s (%s)...", settings.APP_NAME, settings.APP_ENV)
    storage_service.ensure_buckets()
    ai_engine.load_model()
    yield
    logger.info("Shutting down %s.", settings.APP_NAME)


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "REST API terpadu TBCough AI untuk autentikasi RBAC, pemrosesan audio batuk "
        "(FFmpeg + Librosa), inferensi CNN, dan perhitungan Multimodal Risk Score. "
        "Disclaimer: Sistem ini adalah alat pre-screening awal, bukan diagnosis dokter."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def custom_http_exception_handler(_request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers=exc.headers,
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled server exception: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Terjadi kesalahan internal pada server. Silakan coba kembali."},
    )


@app.get("/health", tags=["Health"])
async def health_check() -> dict:
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "inference_mode": ai_engine.inference_mode,
        "model_version": ai_engine.model_version,
    }


app.include_router(api_router, prefix=settings.API_V1_PREFIX)
