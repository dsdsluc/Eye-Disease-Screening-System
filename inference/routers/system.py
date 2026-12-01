"""Probes and metadata. /health and /ready are mounted WITHOUT the API key so
process supervisors can call them; /version is behind it."""
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from inference.core.config import AMD_CONFIG, CATARACT_CONFIG, GLAUCOMA_CONFIG, MODEL_CONFIG, MULTIDISEASE_CONFIG
from inference.runtime import engines as registry

probes = APIRouter(tags=["system"])
meta = APIRouter(tags=["system"])


@probes.get("/health")
async def health():
    """Liveness: the process is up and serving HTTP (models may still be loading)."""
    return {"status": "ok"}


@probes.get("/ready")
async def ready():
    """Readiness: 200 once startup finished AND every enabled engine loaded;
    503 while loading or when one failed (details go to the log only)."""
    body = registry.readiness()
    return JSONResponse(body, status_code=200 if body["ready"] else 503)


def _task_info(cfg: dict) -> dict:
    return {
        "version": cfg.get("trained_on", "unknown"),
        "backbone": cfg.get("backbone"),
        "is_experimental": cfg.get("is_experimental", False),
    }


@meta.get("/version")
async def version(request: Request):
    """Which model version each task serves -- for audit trails on the web side."""
    return {
        "service": request.app.version,
        "started_at": registry.started_at,
        "models": {
            "dr": {
                "version": MODEL_CONFIG.get("version", "unknown"),
                "backbones": MODEL_CONFIG.get("backbones"),
                "is_experimental": False,
            },
            "multidisease": _task_info(MULTIDISEASE_CONFIG),
            "glaucoma": _task_info(GLAUCOMA_CONFIG),
            "amd": _task_info(AMD_CONFIG),
            "cataract": _task_info(CATARACT_CONFIG),
        },
        "loaded": sorted(registry.engines),
    }
