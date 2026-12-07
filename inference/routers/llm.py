"""/llm/* endpoints (inference/llm/). Input is the models' structured OUTPUT
and never patient identity; the one image that goes out is the Grad-CAM
overlay for /llm/dr-clinical-explanation (see inference/llm/explain.py for
what each call sends). The LLM only phrases what it is given."""
import asyncio
import logging
from typing import Any, Callable

from fastapi import APIRouter, HTTPException

from inference.llm import conclusion as llm_conclusion
from inference.llm import explain as llm
from inference.schemas.llm import (
    EncounterDraftRequest,
    EncounterDraftResponse,
    LlmClinicalRequest,
    LlmClinicalResponse,
    LlmReportRequest,
    LlmReportResponse,
)

logger = logging.getLogger("fundas.inference")

router = APIRouter(prefix="/llm", tags=["llm"])


async def _run_llm(fn: Callable[..., dict], *args: Any) -> dict:
    try:
        return await asyncio.to_thread(fn, *args)
    except llm.LlmUnavailable as e:
        raise HTTPException(503, str(e))
    except llm.LlmBadOutput as e:  # answered, but unusable -> no draft rather than a bad one
        logger.warning("LLM output rejected: %s", e)
        raise HTTPException(502, str(e))
    except Exception as e:  # network / API errors -> 502, never a raw 500
        logger.exception("LLM call failed")
        raise HTTPException(502, f"Không gọi được dịch vụ LLM: {e}")


def _require_valid_grade(grade: int) -> None:
    if grade not in llm.CLINICAL_GUIDANCE:
        raise HTTPException(422, "grade phải trong khoảng 0-4")


@router.post("/dr-report", response_model=LlmReportResponse)
async def dr_report(body: LlmReportRequest):
    """Plain-language summary of a DR result (numbers only, no image)."""
    _require_valid_grade(body.grade)
    return LlmReportResponse(**await _run_llm(llm.generate_report, body.grade, body.score, body.backbone_scores))


@router.post("/dr-clinical-explanation", response_model=LlmClinicalResponse)
async def dr_clinical_explanation(body: LlmClinicalRequest):
    """Doctor-only: describes where the Grad-CAM overlay concentrates. Every
    finding is phrased as a possibility to verify, never a diagnosis."""
    _require_valid_grade(body.grade)
    if not body.heatmap_data_uri.startswith("data:image/"):
        raise HTTPException(422, "heatmap_data_uri phải là data:image/... URI")
    return LlmClinicalResponse(
        **await _run_llm(
            llm.generate_clinical_explanation, body.heatmap_data_uri, body.grade, body.score, body.backbone_scores
        )
    )


@router.post("/encounter-draft", response_model=EncounterDraftResponse)
async def encounter_draft(body: EncounterDraftRequest):
    """Draft diagnosis / conclusion / advice / follow-up for a lượt khám from
    its structured results (inference/llm/conclusion.py). Text only."""
    return EncounterDraftResponse(
        **await _run_llm(
            llm_conclusion.draft_conclusion,
            body.patient.model_dump(),
            body.clinical.model_dump(),
            [f.model_dump() for f in body.findings],
        )
    )
