"""Input gates every image endpoint runs before its disease model."""
import logging
from pathlib import Path
from typing import Literal

from fastapi import HTTPException

from inference.runtime.engines import engines, get_engine, run_engine

logger = logging.getLogger("fundas.inference")

_MODALITY_REJECTIONS = {
    "fundus": (
        "Ảnh không giống ảnh chụp đáy mắt (fundus) -- có vẻ giống: {predicted}. "
        "Vui lòng dùng ảnh chụp bởi máy fundus chuyên dụng."
    ),
    "external_eye": (
        "Ảnh không giống ảnh mắt ngoài (external eye) -- có vẻ giống: {predicted}. "
        "Vui lòng dùng ảnh chụp cận mắt bằng máy ảnh thường."
    ),
}


async def require_modality(tmp_path: Path, expected: Literal["fundus", "external_eye"]) -> None:
    """CLIP modality gate (plans/archetechture.txt "Van de B"): 422 when the
    photo isn't the expected kind. A missing gate engine is a 503, never a
    silent skip -- the gate is what keeps selfies out of the disease models."""
    gate_result = await run_engine(get_engine("modality_gate").check, tmp_path, expected)
    if not gate_result["passed"]:
        raise HTTPException(422, _MODALITY_REJECTIONS[expected].format(predicted=gate_result["predicted"]))


async def check_fundus(tmp_path: Path, skip_quality: bool = False) -> dict | None:
    """Modality gate, then QuickQual quality -- which only WARNS, never
    blocks (explicit user decision 2026-09-06: whether a photo is good
    enough is the reviewing doctor's call; the old fail_closed gate rejected
    usable DR photos).

    Returns the quality result for the response, or None when skip_quality
    is set (the caller already scored this photo, e.g. web's lượt khám flow
    scores once at upload) or the quality engine isn't loaded -- quality is
    advisory, so its absence must not fail the screening.
    """
    await require_modality(tmp_path, "fundus")
    if skip_quality:
        return None
    quality_engine = engines.get("quality")
    if quality_engine is None:
        logger.warning("Quality engine unavailable -- returning quality=null for %s", tmp_path)
        return None
    quality_result = await run_engine(quality_engine.check, tmp_path, "fail_open")
    if quality_result["level"] != "good":
        logger.warning(
            "Quality check flagged %s: level=%s label=%s probs=%s (not blocking)",
            tmp_path, quality_result["level"], quality_result["label"], quality_result["probs"],
        )
    return quality_result


async def check_external_eye(tmp_path: Path) -> None:
    """Modality gate for cataract (external eye photo). No quality check:
    QuickQual was trained on fundus photos only."""
    await require_modality(tmp_path, "external_eye")
