import secrets

from fastapi import Header, HTTPException

from inference.core import settings


async def require_api_key(x_api_key: str | None = Header(None)) -> None:
    """Shared-secret check (INFERENCE_API_KEY). Unset = auth disabled."""
    expected = settings.API_KEY
    if expected is None:
        return
    if x_api_key is None or not secrets.compare_digest(x_api_key.encode(), expected.encode()):
        raise HTTPException(401, "Thiếu hoặc sai X-API-Key.")
