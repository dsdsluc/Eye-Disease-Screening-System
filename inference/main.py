"""FastAPI wrapper around InferenceEngine -- pure model service.

Synchronous request/response, no persistence: this process only ever knows
"here's a photo, here's a grade" -- accounts, storage, Cloudinary, and the
LLM report all live in web/ now (see plans/archetechture.txt section 8's
successor). Async job-queue polling made sense back when a cold predict()
took ~30s; warm-cache inference is ~1.3-1.9s (section 2.3), so a plain
request/response fits the current numbers better.

InferenceEngine is created once in the lifespan startup (~77s warmup) and
reused for every request -- creating a new one per request would throw away
the whole point of the warm-cache optimization.
"""
import asyncio
import logging
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Callable, Literal

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel

logger = logging.getLogger("fundas.inference")

from inference.models.amd.engine import AmdEngine
from inference.models.cataract.engine import CataractEngine
from inference.models.dr.engine import InferenceEngine
from inference.models.glaucoma.engine import GlaucomaEngine
from inference.gates.modality_gate import ModalityGate
from inference.models.multidisease.engine import MultiDiseaseEngine
from inference.gates.quality.engine import GATE_MODES, QualityEngine
from inference.llm import explain as llm
from inference.llm import conclusion as llm_conclusion

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
# plans/archetechture.txt audit finding #3 (2026-09-04): _save_upload_to_temp
# used to buffer an unbounded upload fully into memory/disk with no cap at
# all. 20MB comfortably covers real photos (the largest sample image in this
# repo is ~5.6MB) while still rejecting anything egregious early instead of
# reading it all first.
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
_UPLOAD_CHUNK_BYTES = 1024 * 1024

engine: InferenceEngine | None = None
quality_engine: QualityEngine | None = None
multidisease_engine: MultiDiseaseEngine | None = None
glaucoma_engine: GlaucomaEngine | None = None
amd_engine: AmdEngine | None = None
cataract_engine: CataractEngine | None = None
modality_gate: ModalityGate | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global engine, quality_engine, multidisease_engine, glaucoma_engine, amd_engine, cataract_engine, modality_gate
    # Independent models (DR ensemble, quality gatekeeper, multi-disease
    # screening, glaucoma specialist screening, AMD specialist screening,
    # cataract specialist screening, CLIP modality gatekeeper) -- load
    # concurrently so total startup time is max(), not sum(), of the seven.
    (
        engine,
        quality_engine,
        multidisease_engine,
        glaucoma_engine,
        amd_engine,
        cataract_engine,
        modality_gate,
    ) = await asyncio.gather(
        asyncio.to_thread(InferenceEngine),
        asyncio.to_thread(QualityEngine),
        asyncio.to_thread(MultiDiseaseEngine),
        asyncio.to_thread(GlaucomaEngine),
        asyncio.to_thread(AmdEngine),
        asyncio.to_thread(CataractEngine),
        asyncio.to_thread(ModalityGate),
    )
    yield


app = FastAPI(title="Fundas Inference Service", lifespan=lifespan)


@app.middleware("http")
async def reject_oversized_uploads(request, call_next):
    """Rejects a request based on its Content-Length header ALONE, before
    Starlette's multipart parser (triggered by FastAPI's `UploadFile =
    File(...)` binding) ever touches the body -- plans/archetechture.txt
    audit finding #3 refinement (2026-09-06).

    The chunked-read-with-cap in _save_upload_to_temp below was the FIRST
    fix for this finding, but turned out to be incomplete: Starlette's
    MultiPartParser fully receives and spools an upload of ANY size to a
    SpooledTemporaryFile as part of parsing `UploadFile` itself, BEFORE the
    endpoint function (and thus _save_upload_to_temp) ever runs --
    confirmed by reading MultiPartParser.on_part_data() directly, which
    only enforces `max_part_size` for non-file form fields, never for file
    parts. So a middleware check here, ahead of any parsing, is the only
    way to actually avoid paying that cost for an oversized upload.

    Known gap: a client that omits Content-Length (e.g. deliberately using
    chunked transfer-encoding) bypasses this entirely -- _save_upload_to_
    temp's own check remains as a second layer for that case, capping how
    much of that unbounded parse gets copied a second time even though it
    can't prevent Starlette's own initial spool.
    """
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > MAX_UPLOAD_BYTES:
        return JSONResponse(
            {"detail": f"File quá lớn (giới hạn {MAX_UPLOAD_BYTES // (1024 * 1024)}MB)."},
            status_code=413,
        )
    return await call_next(request)


class QualityInfo(BaseModel):
    """QuickQual result attached to every fundus endpoint's response
    (null when the caller passed ?skip_quality=true). `level` is what to
    show (thresholded, see quality_engine.quality_level); `label` is the
    raw argmax."""
    label: str
    level: str
    probs: dict[str, float]


SKIP_QUALITY_QUERY = Query(
    False,
    description="Skip the QuickQual quality check (the CLIP modality gate still runs) -- for callers that already scored this photo.",
)


class PredictResponse(BaseModel):
    grade: int
    score: float
    backbone_scores: dict[str, float]
    per_fold_scores: dict[str, list[float]]
    quality: QualityInfo | None = None


class ExplainResponse(BaseModel):
    heatmap_png: str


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
    """One classified region. `side` is the position IN THE IMAGE
    (image_left / image_right), or "whole" when no face was found -- NOT
    the anatomical eye (a mirrored selfie swaps them; see
    cataract_engine.SIDES)."""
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


async def _save_upload_to_temp(file: UploadFile) -> Path:
    # file.filename is Optional per the multipart spec -- a client that
    # omits it used to crash Path(None).suffix before this check existed
    # (plans/archetechture.txt section 2.3, 2026-09-02 audit).
    if not file.filename:
        raise HTTPException(400, "Thiếu tên file trong request.")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, f"Unsupported file type: {ext}")

    # Streamed in chunks with a running total instead of a single
    # `await file.read()` (plans/archetechture.txt audit finding #3) -- the
    # old version buffered the ENTIRE upload before ever checking its size,
    # so a multi-GB upload would already have exhausted memory/disk by the
    # time anything could reject it. This aborts as soon as the total
    # crosses MAX_UPLOAD_BYTES, without ever holding more than one chunk
    # beyond the limit at once.
    #
    # Also closes a small pre-existing leak: if writing failed partway
    # through (a client disconnecting mid-upload, or the size check below),
    # the temp file created by NamedTemporaryFile never got unlinked because
    # the exception propagated before this function could return `tmp_path`
    # for the caller's own `finally: tmp_path.unlink()` to clean up. The
    # try/except here unlinks it directly instead.
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp_path = Path(tmp.name)
        total = 0
        try:
            while chunk := await file.read(_UPLOAD_CHUNK_BYTES):
                total += len(chunk)
                if total > MAX_UPLOAD_BYTES:
                    raise HTTPException(
                        413, f"File quá lớn (giới hạn {MAX_UPLOAD_BYTES // (1024 * 1024)}MB)."
                    )
                tmp.write(chunk)
        except Exception:
            tmp.close()
            tmp_path.unlink(missing_ok=True)
            raise

    return tmp_path


async def _run_engine(fn: Callable[..., dict], *args: Any) -> dict:
    """Runs a blocking engine call off the event loop and turns ANY failure
    (corrupt/unreadable image, decode error, or any other exception raised
    while processing it) into a clean 400 instead of FastAPI's bare 500.

    Before this wrapper existed, NONE of the endpoints below caught
    exceptions from engine.predict()/explain()/check() at all -- a file
    that fails to decode (cv2.imread() returning None, which load_and_crop
    turns into a ValueError) fell all the way through to an uninformative,
    bodiless 500, and callers (web/) had no way to distinguish "your photo
    is unreadable" from "the service is actually broken" (plans/
    archetechture.txt section 2.2, 2026-09-02 audit finding -- confirmed
    reproducible on all 6 model endpoints).

    This does NOT address the audit's OTHER finding, a single unreproduced
    full-process crash with no Python traceback (section 2.1) -- that
    looked like a native-level (C/CUDA/ONNX) crash, which a Python
    try/except cannot catch by definition. Logging the exception here
    (instead of only 4xx-ing silently) at least gives that failure mode a
    trail to investigate if it recurs.
    """
    try:
        return await asyncio.to_thread(fn, *args)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Engine call failed for %s", getattr(fn, "__qualname__", fn))
        raise HTTPException(400, "Không thể xử lý ảnh này, vui lòng kiểm tra định dạng/nội dung file.") from exc


async def _check_fundus(tmp_path: Path, skip_quality: bool = False) -> dict | None:
    """Outermost gate (plans/archetechture.txt "Van de B") for every
    endpoint that expects a fundus photo: CLIP modality check only. Still
    hard-rejects with a 422 for wrong modality -- no change there.

    QuickQual's own quality classification USED TO also hard-block here
    (fail_closed) -- removed per explicit user decision (2026-09-06): it
    was too strict in practice (a real, usable DR photo from this repo's
    own test_images/ was flagged "reject" with 68% confidence during
    testing), and the actual call on whether a photo is good enough belongs
    to the doctor reviewing the case, not an automated gate ("ảnh chất
    lượng hay không vẫn cần thiết để đi vào bác sĩ, chỉ cảnh báo thôi là
    hợp lý"). Quality is still computed and logged as a warning -- same "no
    soft-warning response field, just notify me" precedent as the CLIP
    gate's own no-soft-warning decision -- it just never blocks the
    request anymore.

    Returns the quality result ({label, level, probs, ...}) so endpoints can
    include it in their response, or None when `skip_quality` is set -- the
    caller already has a quality result for this exact photo (e.g. web's
    lượt khám flow scores each photo once at upload, then runs several
    services on it). The CLIP gate above always runs regardless.
    """
    gate_result = await _run_engine(modality_gate.check, tmp_path, "fundus")
    if not gate_result["passed"]:
        raise HTTPException(
            422,
            f"Ảnh không giống ảnh chụp đáy mắt (fundus) -- có vẻ giống: "
            f"{gate_result['predicted']}. Vui lòng dùng ảnh chụp bởi máy fundus chuyên dụng.",
        )
    if skip_quality:
        return None
    quality_result = await _run_engine(quality_engine.check, tmp_path, "fail_open")
    if quality_result["level"] != "good":
        logger.warning(
            "Quality check flagged %s: level=%s label=%s probs=%s (not blocking)",
            tmp_path, quality_result["level"], quality_result["label"], quality_result["probs"],
        )
    return quality_result


async def _check_external_eye(tmp_path: Path) -> None:
    """Same outermost CLIP gate as _check_fundus, but for cataract-screen --
    the one endpoint that expects an external/anterior eye photo instead of
    a fundus photo. No quality-check chained here: QuickQual was trained on
    fundus photos (plans/archetechture.txt "Van de A"'s companion note), it
    has nothing to say about an external eye shot."""
    gate_result = await _run_engine(modality_gate.check, tmp_path, "external_eye")
    if not gate_result["passed"]:
        raise HTTPException(
            422,
            f"Ảnh không giống ảnh mắt ngoài (external eye) -- có vẻ giống: "
            f"{gate_result['predicted']}. Vui lòng dùng ảnh chụp cận mắt bằng máy ảnh thường.",
        )


# --- LLM (inference/llm/explain.py) -------------------------------------------
# Input = the models' structured OUTPUTS (not a raw photo); the LLM only
# rephrases them. JSON bodies, no file upload.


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


async def _run_llm(fn: Callable[..., dict], *args: Any) -> dict:
    try:
        return await asyncio.to_thread(fn, *args)
    except llm.LlmUnavailable as e:
        raise HTTPException(503, str(e))
    except Exception as e:  # network / API errors -> 502, never a raw 500
        logger.exception("LLM call failed")
        raise HTTPException(502, f"Không gọi được dịch vụ LLM: {e}")


@app.post("/llm/dr-report", response_model=LlmReportResponse)
async def llm_dr_report(body: LlmReportRequest):
    """Plain-language summary of a DR result (numbers only, no image)."""
    if body.grade not in llm.CLINICAL_GUIDANCE:
        raise HTTPException(422, "grade phải trong khoảng 0-4")
    return LlmReportResponse(**await _run_llm(llm.generate_report, body.grade, body.score, body.backbone_scores))


@app.post("/llm/dr-clinical-explanation", response_model=LlmClinicalResponse)
async def llm_dr_clinical_explanation(body: LlmClinicalRequest):
    """Doctor-only: describes where the Grad-CAM overlay concentrates. Every
    finding is phrased as a possibility to verify, never a diagnosis."""
    if body.grade not in llm.CLINICAL_GUIDANCE:
        raise HTTPException(422, "grade phải trong khoảng 0-4")
    if not body.heatmap_data_uri.startswith("data:image/"):
        raise HTTPException(422, "heatmap_data_uri phải là data:image/... URI")
    return LlmClinicalResponse(
        **await _run_llm(llm.generate_clinical_explanation, body.heatmap_data_uri, body.grade, body.score, body.backbone_scores)
    )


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


@app.post("/llm/encounter-draft", response_model=EncounterDraftResponse)
async def llm_encounter_draft(body: EncounterDraftRequest):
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


@app.post("/predict", response_model=PredictResponse)
async def predict(file: UploadFile = File(...), skip_quality: bool = SKIP_QUALITY_QUERY):
    tmp_path = await _save_upload_to_temp(file)
    try:
        quality = await _check_fundus(tmp_path, skip_quality)
        result = await _run_engine(engine.predict, tmp_path)
        return PredictResponse(**result, quality=quality)
    finally:
        tmp_path.unlink(missing_ok=True)


@app.post("/explain", response_model=ExplainResponse)
async def explain(file: UploadFile = File(...)):
    tmp_path = await _save_upload_to_temp(file)
    try:
        await _check_fundus(tmp_path, skip_quality=True)
        result = await _run_engine(engine.explain, tmp_path)
        return ExplainResponse(**result)
    finally:
        tmp_path.unlink(missing_ok=True)


@app.post("/quality-check", response_model=QualityResponse)
async def quality_check(
    file: UploadFile = File(...),
    gate_mode: Literal["fail_open", "fail_closed"] | None = Query(
        None,
        description=f"Overrides the configured default gate mode for this call. One of {GATE_MODES}.",
    ),
):
    """Standalone endpoint (plans/prep.txt section 4.2): callers decide
    whether/how to act on `blocked` themselves -- the quality check itself
    never raises on a rejected photo, it only reports. Same fail-open/
    fail-closed policy can be picked per call via ?gate_mode=, so both flows
    are usable side by side without redeploying (plans/prep.txt section
    1.1). The CLIP modality gate DOES still raise here, same as every other
    fundus endpoint (plans/archetechture.txt "Van de B") -- quality-check
    is itself a fundus-only model, so it sits right behind the same
    outermost gate as predict/explain/multidisease/glaucoma/amd."""
    tmp_path = await _save_upload_to_temp(file)
    try:
        gate_result = await _run_engine(modality_gate.check, tmp_path, "fundus")
        if not gate_result["passed"]:
            raise HTTPException(
                422,
                f"Ảnh không giống ảnh chụp đáy mắt (fundus) -- có vẻ giống: "
                f"{gate_result['predicted']}. Vui lòng dùng ảnh chụp bởi máy fundus chuyên dụng.",
            )
        result = await _run_engine(quality_engine.check, tmp_path, gate_mode)
        return QualityResponse(**result)
    finally:
        tmp_path.unlink(missing_ok=True)


@app.post("/multidisease-screen", response_model=MultiDiseaseResponse)
async def multidisease_screen(file: UploadFile = File(...), skip_quality: bool = SKIP_QUALITY_QUERY):
    """Standalone endpoint (plans/plan_multidisease.txt section 3.3): a
    separate opt-in feature, not wired into /predict's flow. Always carries
    model_version/is_experimental from config/multidisease/config.json so
    callers can't accidentally drop the experimental-accuracy disclaimer."""
    tmp_path = await _save_upload_to_temp(file)
    try:
        quality = await _check_fundus(tmp_path, skip_quality)
        result = await _run_engine(multidisease_engine.predict, tmp_path)
        return MultiDiseaseResponse(**result, quality=quality)
    finally:
        tmp_path.unlink(missing_ok=True)


@app.post("/glaucoma-screen", response_model=GlaucomaResponse)
async def glaucoma_screen(file: UploadFile = File(...), skip_quality: bool = SKIP_QUALITY_QUERY):
    """Standalone endpoint (plans/plan_glaucoma.txt): separate opt-in
    feature, not wired into /predict. Internally auto-crops the optic disc
    region before classifying (plans/plan_glaucoma.txt section 2.1) because
    the underlying model was trained on disc-cropped images, not full fundus
    photos -- see inference/models/glaucoma/engine.py docstring. Always carries
    model_version/is_experimental so callers can't drop the disclaimer."""
    tmp_path = await _save_upload_to_temp(file)
    try:
        quality = await _check_fundus(tmp_path, skip_quality)
        result = await _run_engine(glaucoma_engine.predict, tmp_path)
        return GlaucomaResponse(**result, quality=quality)
    finally:
        tmp_path.unlink(missing_ok=True)


@app.post("/amd-screen", response_model=AmdResponse)
async def amd_screen(file: UploadFile = File(...), skip_quality: bool = SKIP_QUALITY_QUERY):
    """Standalone endpoint (plans/plan_AMD.txt): separate opt-in feature,
    not wired into /predict. Internally applies gamma correction + CLAHE
    before classifying (inference/models/amd/engine.py) to match the training
    data's own preprocessing. NOT end-to-end validated -- config/amd/
    config.json's "notes" documents overfitting signs found in the training
    log; deployed anyway per explicit user decision. Always carries
    model_version/is_experimental so callers can't drop the disclaimer."""
    tmp_path = await _save_upload_to_temp(file)
    try:
        quality = await _check_fundus(tmp_path, skip_quality)
        result = await _run_engine(amd_engine.predict, tmp_path)
        return AmdResponse(**result, quality=quality)
    finally:
        tmp_path.unlink(missing_ok=True)


@app.post("/cataract-crop-preview", response_model=CataractCropPreviewResponse)
async def cataract_crop_preview(file: UploadFile = File(...)):
    """First half of the confirm-before-classify flow (plans/
    archetechture.txt): runs the same CLIP modality gate as /cataract-screen,
    then ONLY the YuNet eye-ROI auto-crop -- no classification. web/'s
    /cataract page shows the returned crop to the user and asks them to
    confirm or retake BEFORE any prediction happens, since the crop was
    previously an invisible internal step (see cataract_engine.py's
    detect_crop() docstring)."""
    tmp_path = await _save_upload_to_temp(file)
    try:
        await _check_external_eye(tmp_path)
        result = await _run_engine(cataract_engine.detect_crop, tmp_path)
        return CataractCropPreviewResponse(**result)
    finally:
        tmp_path.unlink(missing_ok=True)


@app.post("/cataract-screen", response_model=CataractResponse)
async def cataract_screen(
    file: UploadFile = File(...),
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
    """Standalone endpoint (plans/plan_cataract.txt) -- the only task in
    this system that does NOT take a fundus photo; expects an external/
    anterior eye photo instead. Internally best-effort auto-crops to the
    eye region (inference/models/cataract/engine.py) since training images are
    already tight single-eye close-ups. NOT end-to-end validated against
    real-world photos -- config/cataract/config.json's "known_caveats"
    documents the confounds investigated (resolution, sharpness, color,
    composition) and the still-open inference-time limitation around the
    training-time label-conditional blur correction. Always carries
    model_version/is_experimental so callers can't drop the disclaimer.

    The CLIP modality gate always runs here regardless of already_cropped --
    even a pre-cropped image goes through it, so a client that calls this
    directly (skipping /cataract-crop-preview) can't bypass the gate by
    passing already_cropped=true."""
    tmp_path = await _save_upload_to_temp(file)
    try:
        await _check_external_eye(tmp_path)
        if already_cropped:
            label_side = side if side in ("image_left", "image_right") else "whole"
            result = await _run_engine(cataract_engine.predict_precropped, tmp_path, eye_crop_applied, label_side)
        else:
            result = await _run_engine(cataract_engine.predict, tmp_path, "both" if side == "whole" else side)
        return CataractResponse(**result)
    finally:
        tmp_path.unlink(missing_ok=True)
