"""Image endpoints. Each one: (1) engine dependency -- 503 if that model
isn't loaded, before touching the upload; (2) upload saved to a temp file,
deleted after the request; (3) modality gate (+ advisory quality for fundus
photos); (4) the model itself via run_engine (GPU slot + timeout).

Every disease response carries model_version/is_experimental from the
task's config/<task>/config.json so callers can't drop the disclaimer.
"""
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query

from inference.runtime.engines import engine_dependency, run_engine
from inference.runtime.gates import check_external_eye, check_fundus, require_modality
from inference.runtime.uploads import uploaded_image
from inference.schemas.screening import (
    AmdResponse,
    CataractCropPreviewResponse,
    CataractResponse,
    ExplainResponse,
    GateMode,
    GlaucomaResponse,
    MultiDiseaseResponse,
    PredictResponse,
    QualityResponse,
)

router = APIRouter(tags=["screening"])

SKIP_QUALITY_QUERY = Query(
    False,
    description="Skip the QuickQual quality check (the CLIP modality gate still runs) -- "
    "for callers that already scored this photo.",
)


@router.post("/predict", response_model=PredictResponse)
async def predict(
    eng: Any = Depends(engine_dependency("dr")),
    tmp_path: Path = Depends(uploaded_image),
    skip_quality: bool = SKIP_QUALITY_QUERY,
):
    """Diabetic retinopathy grade 0-4 (20-model ensemble)."""
    quality = await check_fundus(tmp_path, skip_quality)
    result = await run_engine(eng.predict, tmp_path)
    return PredictResponse(**result, quality=quality)


@router.post("/explain", response_model=ExplainResponse)
async def explain(
    eng: Any = Depends(engine_dependency("dr")),
    tmp_path: Path = Depends(uploaded_image),
):
    """Grad-CAM overlay of the DR ensemble (masked to the fundus circle)."""
    await check_fundus(tmp_path, skip_quality=True)
    return ExplainResponse(**await run_engine(eng.explain, tmp_path))


@router.post("/quality-check", response_model=QualityResponse)
async def quality_check(
    eng: Any = Depends(engine_dependency("quality")),
    tmp_path: Path = Depends(uploaded_image),
    gate_mode: GateMode | None = Query(
        None, description="Overrides the configured default gate mode for this call."
    ),
):
    """Standalone QuickQual check (plans/prep.txt section 4.2): only REPORTS
    `blocked`, callers decide what to do. The modality gate still 422s."""
    await require_modality(tmp_path, "fundus")
    return QualityResponse(**await run_engine(eng.check, tmp_path, gate_mode))


@router.post("/multidisease-screen", response_model=MultiDiseaseResponse)
async def multidisease_screen(
    eng: Any = Depends(engine_dependency("multidisease")),
    tmp_path: Path = Depends(uploaded_image),
    skip_quality: bool = SKIP_QUALITY_QUERY,
):
    """8-class ODIR-5K screen (plans/plan_multidisease.txt) -- experimental."""
    quality = await check_fundus(tmp_path, skip_quality)
    result = await run_engine(eng.predict, tmp_path)
    return MultiDiseaseResponse(**result, quality=quality)


@router.post("/glaucoma-screen", response_model=GlaucomaResponse)
async def glaucoma_screen(
    eng: Any = Depends(engine_dependency("glaucoma")),
    tmp_path: Path = Depends(uploaded_image),
    skip_quality: bool = SKIP_QUALITY_QUERY,
):
    """Glaucoma (plans/plan_glaucoma.txt). Auto-crops the optic disc first:
    the model was trained on disc-cropped images, not full fundus photos."""
    quality = await check_fundus(tmp_path, skip_quality)
    result = await run_engine(eng.predict, tmp_path)
    return GlaucomaResponse(**result, quality=quality)


@router.post("/amd-screen", response_model=AmdResponse)
async def amd_screen(
    eng: Any = Depends(engine_dependency("amd")),
    tmp_path: Path = Depends(uploaded_image),
    skip_quality: bool = SKIP_QUALITY_QUERY,
):
    """AMD (plans/plan_AMD.txt), gamma + CLAHE preprocessing. NOT end-to-end
    validated -- see config/amd/config.json "notes"."""
    quality = await check_fundus(tmp_path, skip_quality)
    result = await run_engine(eng.predict, tmp_path)
    return AmdResponse(**result, quality=quality)


@router.post("/cataract-crop-preview", response_model=CataractCropPreviewResponse)
async def cataract_crop_preview(
    eng: Any = Depends(engine_dependency("cataract")),
    tmp_path: Path = Depends(uploaded_image),
):
    """First half of confirm-before-classify: modality gate + YuNet eye crop
    only, so the user can confirm or retake before any prediction."""
    await check_external_eye(tmp_path)
    return CataractCropPreviewResponse(**await run_engine(eng.detect_crop, tmp_path))


@router.post("/cataract-screen", response_model=CataractResponse)
async def cataract_screen(
    eng: Any = Depends(engine_dependency("cataract")),
    tmp_path: Path = Depends(uploaded_image),
    already_cropped: bool = Query(
        False,
        description="True when `file` is exactly the crop returned by /cataract-crop-preview -- "
        "skips auto-crop and classifies the image as-is instead of re-running YuNet.",
    ),
    eye_crop_applied: bool = Query(
        True,
        description="Only used when already_cropped=True: echoes the eye_crop_applied value from "
        "the earlier /cataract-crop-preview call through into this response.",
    ),
    side: Literal["image_left", "image_right", "both", "whole"] = Query(
        "both",
        description="Which eye to classify when auto-cropping a face photo: image_left / image_right "
        "(position in the image) or both (one result each). With already_cropped=True it just labels "
        "the single result (the crop's side from /cataract-crop-preview).",
    ),
):
    """Cataract from an external eye photo (plans/plan_cataract.txt) -- the
    only non-fundus task. NOT validated on real-world photos (config/
    cataract/config.json "known_caveats"). The modality gate runs even with
    already_cropped=true, so a direct caller can't bypass it."""
    await check_external_eye(tmp_path)
    if already_cropped:
        label_side = side if side in ("image_left", "image_right") else "whole"
        result = await run_engine(eng.predict_precropped, tmp_path, eye_crop_applied, label_side)
    else:
        result = await run_engine(eng.predict, tmp_path, "both" if side == "whole" else side)
    return CataractResponse(**result)
