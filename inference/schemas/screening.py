"""Response models of the image endpoints. Field names are the wire contract
with web/src/lib/server/integrations/inference-client.ts -- change both."""
from typing import Literal

from pydantic import BaseModel


class QualityInfo(BaseModel):
    """QuickQual result attached to every fundus endpoint's response (null
    with ?skip_quality=true). `level` is what to show (thresholded, see
    gates/quality/engine.quality_level); `label` is the raw argmax."""
    label: str
    level: str
    probs: dict[str, float]


class PredictResponse(BaseModel):
    grade: int
    score: float
    backbone_scores: dict[str, float]
    per_fold_scores: dict[str, list[float]]
    quality: QualityInfo | None = None


class ExplainResponse(BaseModel):
    heatmap_png: str


GateMode = Literal["fail_open", "fail_closed"]


class QualityResponse(BaseModel):
    label: str
    level: str
    probs: dict[str, float]
    gate_mode: str
    blocked: bool


class DiseaseProb(BaseModel):
    label: str
    prob: float


class MultiDiseaseResponse(BaseModel):
    top_label: str
    top_prob: float
    top3: list[DiseaseProb]
    probs: dict[str, float]
    model_version: str
    is_experimental: bool
    quality: QualityInfo | None = None


class OpticDiscCenter(BaseModel):
    x: float
    y: float


class GlaucomaResponse(BaseModel):
    label: str
    prob_glaucoma: float
    optic_disc_center: OpticDiscCenter
    model_version: str
    is_experimental: bool
    quality: QualityInfo | None = None


class AmdResponse(BaseModel):
    label: str
    prob_amd: float
    model_version: str
    is_experimental: bool
    quality: QualityInfo | None = None


CataractSide = Literal["image_left", "image_right", "whole"]


class CataractEyeResult(BaseModel):
    """One classified region. `side` is the position IN THE IMAGE, or
    "whole" when no face was found -- NOT the anatomical eye (a mirrored
    selfie swaps them; see models/cataract/engine.py)."""
    side: CataractSide
    label: str
    prob_cataract: float
    eye_crop_applied: bool


class CataractResponse(BaseModel):
    # Top-level fields = results[0], kept for older callers.
    side: CataractSide
    label: str
    prob_cataract: float
    eye_crop_applied: bool
    model_version: str
    is_experimental: bool
    results: list[CataractEyeResult]


class CataractCrop(BaseModel):
    side: CataractSide
    cropped_png: str


class CataractCropPreviewResponse(BaseModel):
    # cropped_png = crops[0], kept for older callers.
    cropped_png: str
    eye_crop_applied: bool
    crops: list[CataractCrop]
