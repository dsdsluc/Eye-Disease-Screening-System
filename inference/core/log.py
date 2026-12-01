"""Structured logging for the inference service.

    LOG_FORMAT   json (default) | text
    LOG_LEVEL    INFO (default) | DEBUG | WARNING | ...

Every record carries the current request's id (X-Request-ID, generated when
the caller doesn't send one). The id lives in a ContextVar, and
asyncio.to_thread copies the context, so logs written inside an engine's
worker thread carry it too -- one id ties together the access line, gate
results and any engine traceback of one request.

Privacy: log paths/query strings, timings and model outputs -- never the
upload's filename (web/ may name files after patients) or its content.
"""
import contextvars
import json
import logging
import os
import sys
import time
import uuid
from typing import Any

from starlette.types import ASGIApp, Message, Receive, Scope, Send

request_id_var: contextvars.ContextVar[str | None] = contextvars.ContextVar("request_id", default=None)

# Attributes every LogRecord has; anything else came from `extra=` and is
# emitted as a structured field. color_message: uvicorn's ANSI-coloured
# duplicate of msg.
_STANDARD_ATTRS = set(vars(logging.makeLogRecord({}))) | {"message", "asctime", "taskName", "color_message"}

access_logger = logging.getLogger("fundas.access")


class RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get()
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry: dict[str, Any] = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(record.created)) + f".{int(record.msecs):03d}Z",
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
        }
        if getattr(record, "request_id", None):
            entry["request_id"] = record.request_id
        for key, value in vars(record).items():
            if key not in _STANDARD_ATTRS and key != "request_id" and not key.startswith("_"):
                entry[key] = value
        if record.exc_info:
            entry["exc"] = self.formatException(record.exc_info)
        return json.dumps(entry, ensure_ascii=False, default=str)


class TextFormatter(logging.Formatter):
    def __init__(self):
        super().__init__("%(asctime)s %(levelname)-7s %(name)s [%(request_id)s] %(message)s")

    def format(self, record: logging.LogRecord) -> str:
        if not hasattr(record, "request_id"):
            record.request_id = None
        line = super().format(record)
        extras = {k: v for k, v in vars(record).items()
                  if k not in _STANDARD_ATTRS and k != "request_id" and not k.startswith("_")}
        return f"{line} {extras}" if extras else line


def setup_logging(fmt: str | None = None, level: str | None = None) -> None:
    """Routes the root logger AND uvicorn's loggers through one handler, so
    the whole process emits a single format. Safe to call more than once."""
    fmt = (fmt or os.environ.get("LOG_FORMAT", "json")).lower()
    level = (level or os.environ.get("LOG_LEVEL", "INFO")).upper()

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(TextFormatter() if fmt == "text" else JsonFormatter())
    handler.addFilter(RequestIdFilter())

    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(level)
    # warnings.warn(...) from libraries (open_clip, timm) -> same JSON stream
    logging.captureWarnings(True)

    for name in ("uvicorn", "uvicorn.error"):
        lg = logging.getLogger(name)
        lg.handlers.clear()
        lg.propagate = True
    # Replaced by RequestContextMiddleware's own access line (adds the
    # request id and the duration).
    logging.getLogger("uvicorn.access").disabled = True


class RequestContextMiddleware:
    """Pure ASGI middleware (no BaseHTTPMiddleware, so streaming and
    contextvars behave): assigns the request id, echoes it in the
    X-Request-ID response header and writes one access line per request."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = dict(scope.get("headers") or [])
        incoming = headers.get(b"x-request-id", b"").decode("latin-1").strip()
        # Accept a caller's id only if it's short and printable (it ends up in logs).
        request_id = incoming if incoming and len(incoming) <= 128 and incoming.isprintable() else uuid.uuid4().hex
        token = request_id_var.set(request_id)
        started = time.perf_counter()
        status = 500

        async def send_with_id(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                message.setdefault("headers", [])
                message["headers"] = [*message["headers"], (b"x-request-id", request_id.encode("latin-1"))]
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        finally:
            path = scope.get("path", "")
            if path not in ("/health", "/ready"):  # probes would drown everything else
                access_logger.info(
                    "%s %s %s", scope.get("method"), path, status,
                    extra={
                        "method": scope.get("method"),
                        "path": path,
                        "query": scope.get("query_string", b"").decode("latin-1") or None,
                        "status": status,
                        "duration_ms": round((time.perf_counter() - started) * 1000, 1),
                    },
                )
            request_id_var.reset(token)
