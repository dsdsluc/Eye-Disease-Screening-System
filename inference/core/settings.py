"""Runtime settings for the inference service, read from the environment
(the repo-root .env is loaded by inference.core.config; a real environment
variable still wins).

    INFERENCE_API_KEY            shared secret; callers send it as X-API-Key.
                                 Unset = auth disabled (local dev only).
    INFERENCE_ENGINES            comma-separated subset of ENGINE_NAMES to load
                                 (default: all). Lets a low-VRAM dev machine
                                 skip e.g. the 20-model DR ensemble.
    INFERENCE_MAX_CONCURRENCY    model calls allowed on the GPU at once (default 2).
    INFERENCE_TIMEOUT_SECONDS    per model call (default 60).
    LLM_TIMEOUT_SECONDS          per OpenAI request (default 60).
"""
import os

import inference.core.config  # noqa: F401 -- loads the repo-root .env

ENGINE_NAMES = ("dr", "quality", "multidisease", "glaucoma", "amd", "cataract", "modality_gate")


def _int_env(name: str, default: int, minimum: int = 1) -> int:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be an integer, got {raw!r}") from exc
    if value < minimum:
        raise RuntimeError(f"{name} must be >= {minimum}, got {value}")
    return value


def _enabled_engines() -> tuple[str, ...]:
    raw = os.environ.get("INFERENCE_ENGINES", "").strip()
    if not raw:
        return ENGINE_NAMES
    names = tuple(n.strip() for n in raw.split(",") if n.strip())
    unknown = sorted(set(names) - set(ENGINE_NAMES))
    if unknown:
        raise RuntimeError(f"INFERENCE_ENGINES has unknown engine(s) {unknown}; valid: {list(ENGINE_NAMES)}")
    return names


API_KEY: str | None = os.environ.get("INFERENCE_API_KEY") or None
ENABLED_ENGINES: tuple[str, ...] = _enabled_engines()
MAX_CONCURRENCY: int = _int_env("INFERENCE_MAX_CONCURRENCY", 2)
TIMEOUT_SECONDS: int = _int_env("INFERENCE_TIMEOUT_SECONDS", 60)
LLM_TIMEOUT_SECONDS: int = _int_env("LLM_TIMEOUT_SECONDS", 60)
