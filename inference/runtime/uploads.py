"""Upload handling: size limit before parsing, streamed save to a temp file,
cleanup after the request."""
import tempfile
from pathlib import Path
from typing import AsyncIterator

from fastapi import File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
# plans/archetechture.txt audit finding #3 (2026-09-04): 20MB comfortably
# covers real photos (largest sample in this repo ~5.6MB) while rejecting
# anything egregious early.
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
_UPLOAD_CHUNK_BYTES = 1024 * 1024

_TOO_LARGE = f"File quá lớn (giới hạn {MAX_UPLOAD_BYTES // (1024 * 1024)}MB)."


async def reject_oversized_uploads(request: Request, call_next):
    """HTTP middleware: rejects on the Content-Length header ALONE, before
    Starlette's multipart parser touches the body (audit finding #3
    refinement, 2026-09-06). Starlette's MultiPartParser spools a file part
    of ANY size before the endpoint runs (it only enforces max_part_size for
    non-file fields), so this is the only place to avoid paying for an
    oversized upload.

    Known gap: a client that omits Content-Length (chunked transfer-encoding)
    bypasses this -- save_upload_to_temp's own cap is the second layer.
    """
    content_length = request.headers.get("content-length")
    try:
        declared = int(content_length) if content_length else 0
    except ValueError:
        return JSONResponse({"detail": "Content-Length không hợp lệ."}, status_code=400)
    if declared > MAX_UPLOAD_BYTES:
        return JSONResponse({"detail": _TOO_LARGE}, status_code=413)
    return await call_next(request)


async def save_upload_to_temp(file: UploadFile) -> Path:
    # filename is Optional per the multipart spec (audit section 2.3).
    if not file.filename:
        raise HTTPException(400, "Thiếu tên file trong request.")
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, f"Unsupported file type: {ext}")

    # Streamed in chunks with a running total, aborting as soon as it
    # crosses MAX_UPLOAD_BYTES; a partial temp file is unlinked here since
    # the caller never gets its path.
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp_path = Path(tmp.name)
        total = 0
        try:
            while chunk := await file.read(_UPLOAD_CHUNK_BYTES):
                total += len(chunk)
                if total > MAX_UPLOAD_BYTES:
                    raise HTTPException(413, _TOO_LARGE)
                tmp.write(chunk)
        except Exception:
            tmp.close()
            tmp_path.unlink(missing_ok=True)
            raise
    return tmp_path


async def uploaded_image(file: UploadFile = File(...)) -> AsyncIterator[Path]:
    """FastAPI dependency: the upload saved to a temp file, deleted once the
    request is done (whatever the outcome)."""
    tmp_path = await save_upload_to_temp(file)
    try:
        yield tmp_path
    finally:
        tmp_path.unlink(missing_ok=True)
