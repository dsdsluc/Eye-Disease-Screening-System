"""Engine registry: loads every model engine once at startup, hands them to
endpoints, and runs their blocking calls under a GPU-concurrency cap and a
timeout.

Engine classes are imported lazily from ENGINE_FACTORIES (dotted paths), so
importing this module -- or the whole app, e.g. in tests -- never pulls in
torch/timm/open_clip by itself; only actually loading an engine does.
"""
import asyncio
import importlib
import logging
import time
from typing import Any, Callable

from fastapi import HTTPException

from inference.core import settings

logger = logging.getLogger("fundas.inference")

# name -> "module:Class" (or any zero-arg callable, which tests use).
ENGINE_FACTORIES: dict[str, str | Callable[[], Any]] = {
    "dr": "inference.models.dr.engine:InferenceEngine",
    "quality": "inference.gates.quality.engine:QualityEngine",
    "multidisease": "inference.models.multidisease.engine:MultiDiseaseEngine",
    "glaucoma": "inference.models.glaucoma.engine:GlaucomaEngine",
    "amd": "inference.models.amd.engine:AmdEngine",
    "cataract": "inference.models.cataract.engine:CataractEngine",
    "modality_gate": "inference.gates.modality_gate:ModalityGate",
}
assert set(ENGINE_FACTORIES) == set(settings.ENGINE_NAMES)

# Loaded engines by name. An engine that failed to load (or was left out of
# INFERENCE_ENGINES) is simply absent: its endpoints answer 503 while the
# rest of the service keeps working, instead of one bad checkpoint taking
# the whole process down at startup.
engines: dict[str, Any] = {}
engine_errors: dict[str, str] = {}
started_at: float | None = None

# Caps how many model calls run on the GPU at once (INFERENCE_MAX_CONCURRENCY)
# so a burst of uploads queues instead of running out of VRAM. Created in
# load_all() so it binds to the serving event loop.
_gpu_slots: asyncio.Semaphore | None = None


def _resolve(factory: str | Callable[[], Any]) -> Callable[[], Any]:
    if callable(factory):
        return factory
    module_name, _, attr = factory.partition(":")
    return getattr(importlib.import_module(module_name), attr)


async def _load_engine(name: str) -> None:
    t0 = time.perf_counter()
    try:
        engines[name] = await asyncio.to_thread(lambda: _resolve(ENGINE_FACTORIES[name])())
    except Exception as exc:
        engine_errors[name] = f"{type(exc).__name__}: {exc}"
        logger.exception("Engine %r failed to load -- its endpoints will return 503", name, extra={"engine": name})
    else:
        load_s = round(time.perf_counter() - t0, 1)
        logger.info("Engine %r loaded in %.1fs", name, load_s, extra={"engine": name, "load_seconds": load_s})


async def load_all() -> None:
    """Loads every enabled engine concurrently, so startup time is max(),
    not sum(), of them."""
    global _gpu_slots, started_at
    engines.clear()
    engine_errors.clear()
    started_at = None
    _gpu_slots = asyncio.Semaphore(settings.MAX_CONCURRENCY)
    await asyncio.gather(*(_load_engine(name) for name in settings.ENABLED_ENGINES))
    started_at = time.time()


def unload_all() -> None:
    engines.clear()


def get_engine(name: str) -> Any:
    """The loaded engine, or a 503 saying why it isn't there."""
    eng = engines.get(name)
    if eng is None:
        if name not in settings.ENABLED_ENGINES:
            reason = "không được bật (INFERENCE_ENGINES)"
        elif started_at is None:
            reason = "đang khởi động"
        else:
            reason = "không tải được, xem log của dịch vụ"
        raise HTTPException(503, f"Model '{name}' hiện không khả dụng ({reason}).")
    return eng


def engine_dependency(name: str) -> Callable[[], Any]:
    """FastAPI dependency form of get_engine. Declare it BEFORE the upload
    dependency so a missing engine 503s before the file is written to disk."""
    def dependency() -> Any:
        return get_engine(name)
    dependency.__name__ = f"engine_{name}"
    return dependency


def readiness() -> dict:
    missing = [n for n in settings.ENABLED_ENGINES if n not in engines]
    return {
        "ready": started_at is not None and not missing,
        "loaded": sorted(engines),
        "failed": sorted(engine_errors),
        "disabled": sorted(set(settings.ENGINE_NAMES) - set(settings.ENABLED_ENGINES)),
    }


async def run_engine(fn: Callable[..., dict], *args: Any) -> dict:
    """Runs a blocking engine call off the event loop, under a GPU slot and
    a timeout, and turns ANY failure while processing the image (corrupt
    file, decode error, ...) into a clean 400 instead of a bodiless 500
    (plans/archetechture.txt section 2.2, 2026-09-02 audit).

    The slot is released when the worker THREAD ends, not when this request
    gives up: a thread can't be killed, so a timed-out call keeps occupying
    the GPU until it really finishes, and letting the next request in early
    would defeat the cap.

    A native-level crash (C/CUDA/ONNX, audit section 2.1) can't be caught
    here by definition; logging the exception at least leaves a trail for
    everything else.
    """
    if _gpu_slots is None:
        raise HTTPException(503, "Dịch vụ đang khởi động.")
    slots = _gpu_slots
    await slots.acquire()
    try:
        task = asyncio.ensure_future(asyncio.to_thread(fn, *args))
    except BaseException:
        slots.release()
        raise
    task.add_done_callback(lambda t: _on_engine_call_done(slots, t))
    name = getattr(fn, "__qualname__", repr(fn))
    t0 = time.perf_counter()
    try:
        result = await asyncio.wait_for(asyncio.shield(task), settings.TIMEOUT_SECONDS)
        logger.info("engine call %s", name, extra={"engine_call": name, "duration_ms": round((time.perf_counter() - t0) * 1000, 1)})
        return result
    except asyncio.TimeoutError as exc:
        logger.error("Engine call %s exceeded %ss", name, settings.TIMEOUT_SECONDS)
        raise HTTPException(504, "Model xử lý quá lâu, vui lòng thử lại sau.") from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Engine call failed for %s", name)
        raise HTTPException(400, "Không thể xử lý ảnh này, vui lòng kiểm tra định dạng/nội dung file.") from exc


def _on_engine_call_done(slots: asyncio.Semaphore, task: asyncio.Future) -> None:
    slots.release()
    # Mark the exception as retrieved when nobody awaited it (timeout /
    # client disconnect), so asyncio doesn't log "never retrieved".
    if not task.cancelled():
        task.exception()
