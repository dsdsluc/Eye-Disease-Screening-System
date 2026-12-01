"""Fundas inference service -- a pure, stateless model service.

Synchronous request/response, no persistence: accounts, storage, Cloudinary
and patient data all live in web/. Every engine is loaded once at startup
and kept warm (creating one per request would throw away the warm-cache
optimization -- the DR ensemble alone takes ~77s to load).

Layout:
    core/      config files, settings (env), shared preprocessing
    gates/     CLIP modality gate, QuickQual image quality
    models/    one engine per disease task
    llm/       OpenAI-backed explanations / drafts
    runtime/   engine registry (GPU slots, timeouts), uploads, gates, auth
    schemas/   pydantic request/response models (the wire contract)
    routers/   the HTTP endpoints

Run: python scripts/run_server.py  (uvicorn inference.main:app)
"""
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI

from inference.core import settings
from inference.core.log import RequestContextMiddleware, setup_logging
from inference.routers import llm, screening, system
from inference.runtime import engines as registry
from inference.runtime.security import require_api_key
from inference.runtime.uploads import reject_oversized_uploads

setup_logging()
logger = logging.getLogger("fundas.inference")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.API_KEY is None:
        logger.warning("INFERENCE_API_KEY is not set -- every endpoint is open to anyone who can reach this port.")
    await registry.load_all()
    yield
    registry.unload_all()


app = FastAPI(title="Fundas Inference Service", version="1.2.0", lifespan=lifespan)
app.middleware("http")(reject_oversized_uploads)
# Added last = outermost: even a 413 from the size check gets a request id
# and an access line.
app.add_middleware(RequestContextMiddleware)

_authenticated = [Depends(require_api_key)]
app.include_router(system.probes)
app.include_router(system.meta, dependencies=_authenticated)
app.include_router(screening.router, dependencies=_authenticated)
app.include_router(llm.router, dependencies=_authenticated)
