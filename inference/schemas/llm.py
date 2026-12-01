"""Request/response models of the /llm/* endpoints (text only, no images
except the Grad-CAM overlay, and never patient identity)."""
from typing import Literal

from pydantic import BaseModel


class LlmReportRequest(BaseModel):
    grade: int
    score: float
    backbone_scores: dict[str, float]


class LlmReportResponse(BaseModel):
    grade: int
    label: str
    follow_up: str
    summary: str
    attention_points: list[str]
    disclaimer: str


class LlmClinicalRequest(LlmReportRequest):
    # the Grad-CAM overlay /explain returned (data:image/png;base64,...)
    heatmap_data_uri: str


class LlmClinicalResponse(BaseModel):
    findings: list[str]
    reasoning: str
    disclaimer: str


class DraftPatient(BaseModel):
    # age band + sex only -- never a name or code
    age: int | None = None
    sex: str | None = None


class DraftClinical(BaseModel):
    chief_complaint: str | None = None
    diabetes_years: float | None = None
    hba1c: float | None = None
    blood_pressure: str | None = None
    iop_right: float | None = None
    iop_left: float | None = None
    va_right: str | None = None
    va_left: str | None = None
    medical_history: str | None = None
    allergies: str | None = None


class DraftFinding(BaseModel):
    service: str
    eye: str
    result: str
    source: Literal["doctor", "ai"]
    quality: str | None = None


class EncounterDraftRequest(BaseModel):
    patient: DraftPatient
    clinical: DraftClinical
    findings: list[DraftFinding]


class EncounterDraftResponse(BaseModel):
    diagnosis: str
    conclusion: str
    advice: list[str]
    follow_up: str
    follow_up_reason: str
    cautions: list[str]
