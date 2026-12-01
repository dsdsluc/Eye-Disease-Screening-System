import "server-only";

const INFERENCE_URL = process.env.INFERENCE_URL ?? "http://127.0.0.1:8000";
// Shared secret with the inference service (its INFERENCE_API_KEY). Unset on
// both sides = auth disabled (local dev only).
const INFERENCE_API_KEY = process.env.INFERENCE_API_KEY;

function inferenceFetch(input: string | URL, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  if (INFERENCE_API_KEY) headers.set("X-API-Key", INFERENCE_API_KEY);
  return fetch(input, { ...init, headers });
}

export type PredictResult = {
  grade: number;
  score: number;
  backbone_scores: Record<string, number>;
  per_fold_scores: Record<string, number[]>;
  /** null when called with skipQuality */
  quality?: QualityInfo | null;
};

/** QuickQual result attached to every fundus endpoint's response. */
export type QualityInfo = { label: QualityLabel; level: QualityLabel; probs: Record<string, number> };

/** Pass skipQuality when this photo was already quality-scored (e.g. the
 * lượt khám flow scores each photo once at upload). The CLIP modality gate
 * still runs. */
export type FundusCallOptions = { skipQuality?: boolean };

function fundusUrl(path: string, opts?: FundusCallOptions): string {
  return `${INFERENCE_URL}${path}${opts?.skipQuality ? "?skip_quality=true" : ""}`;
}

export type ExplainResult = {
  heatmap_png: string;
};

export type QualityLabel = "good" | "usable" | "reject";

export type QualityResult = {
  /** raw QuickQual argmax */
  label: QualityLabel;
  /** what to show: "reject" only when P(reject) >= the configured
   * threshold (config/quality/config.json reject_threshold) */
  level: QualityLabel;
  probs: Record<string, number>;
  gate_mode: "fail_open" | "fail_closed";
  blocked: boolean;
};

// Snake_case, matching inference/schemas/screening.py's MultiDiseaseResponse (pydantic)
// verbatim -- the API route maps this to the app's usual camelCase before
// it reaches the browser.
export type MultiDiseaseServerResult = {
  top_label: string;
  top_prob: number;
  top3: { label: string; prob: number }[];
  probs: Record<string, number>;
  model_version: string;
  is_experimental: boolean;
  quality?: QualityInfo | null;
};

// Snake_case, matching inference/schemas/screening.py's GlaucomaResponse (pydantic)
// verbatim -- same convention as MultiDiseaseServerResult above.
export type GlaucomaServerResult = {
  label: string;
  prob_glaucoma: number;
  optic_disc_center: { x: number; y: number };
  model_version: string;
  is_experimental: boolean;
  quality?: QualityInfo | null;
};

// Snake_case, matching inference/schemas/screening.py's CataractResponse (pydantic)
// verbatim -- same convention as GlaucomaServerResult above.
/** Position of a classified region IN THE PHOTO (not the anatomical eye --
 * a mirrored selfie swaps them); "whole" = no face found, full image. */
export type CataractSide = "image_left" | "image_right" | "whole";

export type CataractEyeServerResult = {
  side: CataractSide;
  label: string;
  prob_cataract: number;
  eye_crop_applied: boolean;
};

export type CataractServerResult = CataractEyeServerResult & {
  model_version: string;
  is_experimental: boolean;
  /** one entry per classified eye; the top-level fields mirror results[0] */
  results: CataractEyeServerResult[];
};

// Snake_case, matching inference/schemas/screening.py's CataractCropPreviewResponse.
export type CataractCropPreviewServerResult = {
  cropped_png: string;
  eye_crop_applied: boolean;
  /** both eyes (image_left, image_right) of a face photo, or one "whole" */
  crops: { side: CataractSide; cropped_png: string }[];
};

// Snake_case, matching inference/schemas/screening.py's AmdResponse (pydantic) verbatim
// -- same convention as GlaucomaServerResult/CataractServerResult above.
export type AmdServerResult = {
  label: string;
  prob_amd: number;
  model_version: string;
  is_experimental: boolean;
  quality?: QualityInfo | null;
};

function toFormData(buffer: Buffer, filename: string): FormData {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(buffer)]), filename);
  return form;
}

// Every /predict, /explain, /multidisease-screen, /glaucoma-screen and
// /amd-screen call runs through main.py's _check_fundus gate first (CLIP
// modality check, then QuickQual), which 422s with an actual, actionable
// FastAPI `detail` string ("Ảnh không giống ảnh chụp đáy mắt...", "Ảnh
// không đạt chất lượng để phân tích..."). Dropping that in favor of a bare
// "Inference service trả lỗi (422)" is what made every one of those
// rejections unreadable on the client -- screenCataract/previewCataractCrop
// already parsed `detail` for their own 422s (the CLIP eye-vs-fundus gate);
// this is that same fix, generalized to every endpoint here instead of
// living as one-off duplicated logic on two of the seven.
// The old quality-gate rejection (inference/runtime/gates.py) appends its raw
// probs dict to the message ("Ảnh không đạt chất lượng để phân tích
// (label=reject, probs={'good': 0.01, 'usable': 0.09, 'reject': 0.88}).") --
// useful in a server log, not to a patient deciding what to do next. Swap
// that parenthetical for an actual next step. Every other detail string
// here (the modality-gate rejections, cataract's external-eye one) is
// already just a plain, actionable sentence and passes through untouched.
function humanizeInferenceDetail(detail: string): string {
  if (detail.startsWith("Ảnh không đạt chất lượng để phân tích")) {
    return "Ảnh không đạt chất lượng để phân tích (quá mờ, thiếu sáng, hoặc bị che khuất). Vui lòng chụp lại ảnh rõ nét, đủ sáng hơn.";
  }
  return detail;
}

/** Error from the inference service, with its HTTP status so callers can
 * tell a rejected photo (422 wrong kind of photo, 400 unreadable) from the
 * service being down or broken. `rawDetail` is FastAPI's message as sent. */
export class InferenceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly rawDetail: string | null
  ) {
    super(message);
    this.name = "InferenceError";
  }
}

async function throwInferenceError(res: Response): Promise<never> {
  const body = await res.json().catch(() => null);
  const raw = typeof body?.detail === "string" ? body.detail : null;
  const detail = raw ? humanizeInferenceDetail(raw) : null;
  throw new InferenceError(detail ?? `Inference service trả lỗi (${res.status})`, res.status, raw);
}

export async function predictImage(buffer: Buffer, filename: string, opts?: FundusCallOptions): Promise<PredictResult> {
  const res = await inferenceFetch(fundusUrl("/predict", opts), {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

export async function explainImage(buffer: Buffer, filename: string): Promise<ExplainResult> {
  const res = await inferenceFetch(`${INFERENCE_URL}/explain`, {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// gate_mode "fail_open": never blocks the grading, only reports -- the
// caller (route.ts) decides whether/how to surface the warning. See
// inference/gates/quality/engine.py and plans/archetechture.txt section 10.
export async function checkImageQuality(buffer: Buffer, filename: string): Promise<QualityResult> {
  const res = await inferenceFetch(`${INFERENCE_URL}/quality-check?gate_mode=fail_open`, {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// Standalone endpoint (plans/plan_multidisease.txt section 3.3) -- never
// called from /api/scans's flow, only from /api/multidisease when the user
// explicitly opts into this separate, lower-confidence screen.
export async function screenMultiDisease(
  buffer: Buffer,
  filename: string,
  opts?: FundusCallOptions
): Promise<MultiDiseaseServerResult> {
  const res = await inferenceFetch(fundusUrl("/multidisease-screen", opts), {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// Standalone endpoint (plans/plan_glaucoma.txt) -- separate opt-in deep-dive,
// triggered from a multidisease result (threshold banner or the "Phân tích
// chuyên sâu" button in DiseaseInfoDialog) or run on its own. Internally
// auto-crops the optic disc before classifying -- see inference/
// glaucoma_engine.py; callers here never see that step, just the result.
export async function screenGlaucoma(buffer: Buffer, filename: string, opts?: FundusCallOptions): Promise<GlaucomaServerResult> {
  const res = await inferenceFetch(fundusUrl("/glaucoma-screen", opts), {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// Standalone endpoint (plans/plan_cataract.txt) -- the one screening feature
// here that doesn't take a fundus photo (a close-up face/eye shot instead).
// Internally best-effort auto-crops the eye region via YuNet face detection
// before classifying -- see inference/models/cataract/engine.py.
//
// `precropped` is set when `buffer` is EXACTLY the crop image
// previewCataractCrop() below returned and the user already confirmed it
// (components/cataract/cataract-crop-confirm.tsx) -- forwarded as
// inference/routers/screening.py's already_cropped/eye_crop_applied query params so
// /cataract-screen classifies it as-is instead of re-running YuNet on an
// image that was already cropped and approved once (see cataract_engine.py's
// predict_precropped() docstring for why running detection twice is risky).
export async function screenCataract(
  buffer: Buffer,
  filename: string,
  opts?: {
    /** `buffer` is exactly one crop from previewCataractCrop(), already approved */
    precropped?: { eyeCropApplied: boolean; side?: CataractSide };
    /** without precropped: which eye(s) of a face photo to classify (default both) */
    side?: "image_left" | "image_right" | "both";
  }
): Promise<CataractServerResult> {
  const url = new URL(`${INFERENCE_URL}/cataract-screen`);
  if (opts?.precropped) {
    url.searchParams.set("already_cropped", "true");
    url.searchParams.set("eye_crop_applied", String(opts.precropped.eyeCropApplied));
    if (opts.precropped.side) url.searchParams.set("side", opts.precropped.side);
  } else if (opts?.side) {
    url.searchParams.set("side", opts.side);
  }
  const res = await inferenceFetch(url, {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  // inference/models/cataract/engine.py's image-type guard (fundus vs. external
  // eye) returns a specific, actionable FastAPI `detail` message on 422
  // ("Ảnh không giống ảnh mắt ngoài...") -- this is the one screening
  // feature here where uploading the WRONG kind of photo entirely is an
  // expected, common mistake (every other page wants a fundus photo; this
  // one doesn't), which is exactly why this was the first of the seven to
  // get throwInferenceError's detail-parsing in the first place.
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// Standalone endpoint (plans/plan_AMD.txt) -- unlike glaucoma/cataract, no
// crop step to narrate: inference/models/amd/engine.py's own preprocessing (gamma
// correction + CLAHE, to match how AMDNet23's training images were
// enhanced) runs unconditionally inside the classify call itself, nothing
// for this client to see or forward first.
export async function screenAmd(buffer: Buffer, filename: string, opts?: FundusCallOptions): Promise<AmdServerResult> {
  const res = await inferenceFetch(fundusUrl("/amd-screen", opts), {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// --- /screen: several fundus tasks on ONE photo (inference/routers/screening.py)
// The CLIP gate + QuickQual run once instead of once per task, and the photo
// is uploaded once. Partial failure is normal: a task that couldn't run is in
// `errors` (503 model not loaded / 400 unreadable / 504 timeout) and its own
// key is null. The call only throws when the photo isn't a fundus photo or
// when EVERY task failed.

export type FundusService = "dr" | "multidisease" | "glaucoma" | "amd";

type WithoutQuality<T> = Omit<T, "quality">;

export type ScreenServerResult = {
  services: FundusService[];
  quality: QualityInfo | null;
  dr: WithoutQuality<PredictResult> | null;
  multidisease: WithoutQuality<MultiDiseaseServerResult> | null;
  glaucoma: WithoutQuality<GlaucomaServerResult> | null;
  amd: WithoutQuality<AmdServerResult> | null;
  errors: Partial<Record<FundusService, { status: number; detail: string }>>;
};

export async function screenFundus(
  buffer: Buffer,
  filename: string,
  services: FundusService[],
  opts?: FundusCallOptions
): Promise<ScreenServerResult> {
  const url = new URL(`${INFERENCE_URL}/screen`);
  url.searchParams.set("services", services.join(","));
  if (opts?.skipQuality) url.searchParams.set("skip_quality", "true");
  const res = await inferenceFetch(url, {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// First half of the confirm-before-classify flow (plans/archetechture.txt):
// runs the CLIP modality gate + YuNet eye-crop ONLY, no classification yet --
// lets web/'s /cataract page show the user the actual crop and get a
// confirm/retake decision before screenCataract() above ever runs.
export async function previewCataractCrop(
  buffer: Buffer,
  filename: string
): Promise<CataractCropPreviewServerResult> {
  const res = await inferenceFetch(`${INFERENCE_URL}/cataract-crop-preview`, {
    method: "POST",
    body: toFormData(buffer, filename),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

// --- LLM (inference/llm/explain.py) -------------------------------------------
// Input is the models' structured OUTPUT, never a raw photo or patient
// identity -- the LLM only rephrases it.

export type LlmDrReport = {
  grade: number;
  label: string;
  follow_up: string;
  summary: string;
  attention_points: string[];
  disclaimer: string;
};

export async function llmDrReport(input: { grade: number; score: number; backbone_scores: Record<string, number> }): Promise<LlmDrReport> {
  const res = await inferenceFetch(`${INFERENCE_URL}/llm/dr-report`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

export type LlmDrClinicalExplanation = { findings: string[]; reasoning: string; disclaimer: string };

/** Doctor-only: also sends the Grad-CAM overlay (data: URI from /explain). */
export async function llmDrClinicalExplanation(input: {
  grade: number;
  score: number;
  backbone_scores: Record<string, number>;
  heatmap_data_uri: string;
}): Promise<LlmDrClinicalExplanation> {
  const res = await inferenceFetch(`${INFERENCE_URL}/llm/dr-clinical-explanation`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}

export type LlmEncounterDraft = {
  diagnosis: string;
  conclusion: string;
  advice: string[];
  follow_up: string;
  follow_up_reason: string;
  cautions: string[];
};

/** Draft conclusion for a lượt khám (inference/llm/conclusion.py). Text only:
 * age/sex, clinical readings and per-eye results -- no identity, no photo. */
export async function llmEncounterDraft(input: {
  patient: { age: number | null; sex: string | null };
  clinical: Record<string, string | number | null>;
  findings: { service: string; eye: string; result: string; source: "doctor" | "ai"; quality: string | null }[];
}): Promise<LlmEncounterDraft> {
  const res = await inferenceFetch(`${INFERENCE_URL}/llm/encounter-draft`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) return throwInferenceError(res);
  return res.json();
}
