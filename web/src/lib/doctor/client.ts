// Client for /api/doctor/reviews/[scanId] (DR), /api/doctor/screening-
// reviews/[screeningId] (multi-disease) -- "Ghi chú & xác nhận của bác sĩ"
// (components/doctor/doctor-confirmation-form.tsx) and its multi-disease
// counterpart (components/doctor/screening-confirmation-form.tsx) -- and
// /api/doctor/new-case (components/doctor/new-case-wizard.tsx). Same
// httpOnly-cookie session as lib/account.ts, so these are plain same-origin
// fetches too.

import type { DiseaseLabel, Recommendation } from "@/lib/screening/multidisease";
import type { GlaucomaLabel } from "@/lib/screening/glaucoma";
import type { CreateEncounterResult, EncounterService, ImageSlot } from "@/lib/doctor/encounter";
import type { CataractLabel } from "@/lib/screening/cataract";

export type DoctorReview = {
  id: string;
  scanId: string;
  doctorId: string;
  doctorName: string;
  doctorGrade: number;
  note: string | null;
  followUp: string;
  createdAt: string;
  updatedAt: string;
};

export type ScreeningReview = {
  id: string;
  screeningId: string;
  doctorId: string;
  doctorName: string;
  confirmedLabels: DiseaseLabel[];
  recommendation: Recommendation;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

async function parseOrThrow<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? fallback);
  }
  return res.json();
}

export async function getDoctorReview(scanId: string): Promise<DoctorReview | null> {
  const res = await fetch(`/api/doctor/reviews/dr/${scanId}`, { cache: "no-store" });
  if (res.status === 404) return null;
  const data = await parseOrThrow<{ review: DoctorReview }>(res, "Không tải được ghi chú bác sĩ.");
  return data.review;
}

export async function saveDoctorReview(
  scanId: string,
  input: { doctorGrade: number; note: string; followUp: string }
): Promise<DoctorReview> {
  const res = await fetch(`/api/doctor/reviews/dr/${scanId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseOrThrow<{ review: DoctorReview }>(res, "Không lưu được ghi chú bác sĩ.");
  return data.review;
}

export async function getScreeningReview(screeningId: string): Promise<ScreeningReview | null> {
  const res = await fetch(`/api/doctor/reviews/multidisease/${screeningId}`, { cache: "no-store" });
  if (res.status === 404) return null;
  const data = await parseOrThrow<{ review: ScreeningReview }>(res, "Không tải được xác nhận của bác sĩ.");
  return data.review;
}

export async function saveScreeningReview(
  screeningId: string,
  input: { confirmedLabels: DiseaseLabel[]; recommendation: Recommendation; note: string }
): Promise<ScreeningReview> {
  const res = await fetch(`/api/doctor/reviews/multidisease/${screeningId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseOrThrow<{ review: ScreeningReview }>(res, "Không lưu được xác nhận của bác sĩ.");
  return data.review;
}

export type GlaucomaReview = {
  id: string;
  glaucomaScreeningId: string;
  doctorId: string;
  doctorName: string;
  confirmedLabel: GlaucomaLabel;
  note: string | null;
  followUp: string;
  createdAt: string;
  updatedAt: string;
};

export type CataractReview = {
  id: string;
  cataractScreeningId: string;
  doctorId: string;
  doctorName: string;
  confirmedLabel: CataractLabel;
  note: string | null;
  followUp: string;
  createdAt: string;
  updatedAt: string;
};

export async function getGlaucomaReview(screeningId: string): Promise<GlaucomaReview | null> {
  const res = await fetch(`/api/doctor/reviews/glaucoma/${screeningId}`, { cache: "no-store" });
  if (res.status === 404) return null;
  const data = await parseOrThrow<{ review: GlaucomaReview }>(res, "Không tải được ghi chú bác sĩ.");
  return data.review;
}

export async function saveGlaucomaReview(
  screeningId: string,
  input: { confirmedLabel: GlaucomaLabel; note: string; followUp: string }
): Promise<GlaucomaReview> {
  const res = await fetch(`/api/doctor/reviews/glaucoma/${screeningId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseOrThrow<{ review: GlaucomaReview }>(res, "Không lưu được ghi chú bác sĩ.");
  return data.review;
}

export type AmdLabel = "normal" | "amd";

export type AmdReview = {
  id: string;
  amdScreeningId: string;
  doctorId: string;
  doctorName: string;
  confirmedLabel: AmdLabel;
  note: string | null;
  followUp: string;
  createdAt: string;
  updatedAt: string;
};

export async function getAmdReview(screeningId: string): Promise<AmdReview | null> {
  const res = await fetch(`/api/doctor/reviews/amd/${screeningId}`, { cache: "no-store" });
  if (res.status === 404) return null;
  const data = await parseOrThrow<{ review: AmdReview }>(res, "Không tải được ghi chú bác sĩ.");
  return data.review;
}

export async function saveAmdReview(
  screeningId: string,
  input: { confirmedLabel: AmdLabel; note: string; followUp: string }
): Promise<AmdReview> {
  const res = await fetch(`/api/doctor/reviews/amd/${screeningId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseOrThrow<{ review: AmdReview }>(res, "Không lưu được ghi chú bác sĩ.");
  return data.review;
}

export async function getCataractReview(screeningId: string): Promise<CataractReview | null> {
  const res = await fetch(`/api/doctor/reviews/cataract/${screeningId}`, { cache: "no-store" });
  if (res.status === 404) return null;
  const data = await parseOrThrow<{ review: CataractReview }>(res, "Không tải được ghi chú bác sĩ.");
  return data.review;
}

export async function saveCataractReview(
  screeningId: string,
  input: { confirmedLabel: CataractLabel; note: string; followUp: string }
): Promise<CataractReview> {
  const res = await fetch(`/api/doctor/reviews/cataract/${screeningId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseOrThrow<{ review: CataractReview }>(res, "Không lưu được ghi chú bác sĩ.");
  return data.review;
}

// --- Lượt khám (Encounter) -------------------------------------------------

export type ClinicalInput = {
  chiefComplaint: string;
  diabetesDurationYears: string;
  hba1c: string;
  bloodPressure: string;
  iopRight: string;
  iopLeft: string;
  visualAcuityRight: string;
  visualAcuityLeft: string;
  clinicalNote: string;
};

export type NewPatientInput = {
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  nationalId: string;
  insuranceNumber: string;
  address: string;
  occupation: string;
  bloodType: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalHistory: string;
  allergies: string;
};

export type PatientSearchResult = {
  id: string;
  patientCode: string;
  fullName: string;
  gender: string | null;
  dateOfBirth: string | null;
  phone: string | null;
  medicalHistory: string | null;
  allergies: string | null;
  lastEncounter: {
    createdAt: string;
    diabetesDurationYears: number | null;
    hba1c: number | null;
    bloodPressure: string | null;
    iopRight: number | null;
    iopLeft: number | null;
    visualAcuityRight: string | null;
    visualAcuityLeft: string | null;
  } | null;
};

export async function searchPatients(q: string, signal?: AbortSignal): Promise<PatientSearchResult[]> {
  const res = await fetch(`/api/doctor/patients?q=${encodeURIComponent(q)}`, { cache: "no-store", signal });
  const data = await parseOrThrow<{ patients: PatientSearchResult[] }>(res, "Không tìm được bệnh nhân.");
  return data.patients;
}

export async function createEncounter(input: {
  patientId?: string;
  patient?: NewPatientInput;
  clinical: ClinicalInput;
  services?: EncounterService[];
}): Promise<CreateEncounterResult> {
  const res = await fetch("/api/doctor/encounters", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseOrThrow(res, "Không tạo được lượt khám.");
}

export type MedicationOption = {
  id: string;
  name: string;
  activeIngredient: string | null;
  strength: string | null;
  form: string;
  unit: string;
  category: string;
  defaultDosage: string | null;
};

export type PrescriptionEye = "right" | "left" | "both" | "none";

export type PrescriptionInput = {
  medicationId: string | null;
  name: string;
  strength: string | null;
  unit: string | null;
  eye: PrescriptionEye;
  dosage: string;
  durationDays: string;
  quantity: string;
  note: string;
};

export type ConclusionInput = {
  diagnosis: string;
  conclusion: string;
  advice: string;
  followUp: string;
  /** yyyy-mm-dd or "" */
  followUpDate: string;
  prescriptions: PrescriptionInput[];
};

export async function getMedications(): Promise<MedicationOption[]> {
  const res = await fetch("/api/doctor/medications", { cache: "no-store" });
  const data = await parseOrThrow<{ medications: MedicationOption[] }>(res, "Không tải được danh mục thuốc.");
  return data.medications;
}

export type EncounterDraft = {
  diagnosis: string;
  conclusion: string;
  advice: string[];
  follow_up: string;
  follow_up_reason: string;
  cautions: string[];
};

/** "Gợi ý bằng AI": a draft conclusion for the visit (nothing is saved). */
export async function getEncounterDraft(encounterId: string): Promise<EncounterDraft> {
  const res = await fetch(`/api/doctor/encounters/${encounterId}/draft`, { method: "POST" });
  const data = await parseOrThrow<{ draft: EncounterDraft }>(res, "Không tạo được gợi ý.");
  return data.draft;
}

export type DrAiSummary = {
  grade: number;
  label: string;
  follow_up: string;
  summary: string;
  attention_points: string[];
  disclaimer: string;
};

/** "Tóm tắt AI": plain-language summary of a DR scan's numbers (not the image). */
export async function getDrAiSummary(scanId: string): Promise<DrAiSummary> {
  const res = await fetch(`/api/doctor/scans/${scanId}/summary`, { method: "POST" });
  const data = await parseOrThrow<{ report: DrAiSummary }>(res, "Không tạo được tóm tắt.");
  return data.report;
}

/** Grad-CAM overlay URL for a DR scan -- generated on first call, cached. */
export async function getDrHeatmap(scanId: string): Promise<string> {
  const res = await fetch(`/api/doctor/scans/${scanId}/heatmap`, { method: "POST" });
  const data = await parseOrThrow<{ heatmapUrl: string }>(res, "Không tạo được bản đồ chú ý.");
  return data.heatmapUrl;
}

export async function updateEncounter(
  id: string,
  input:
    | { action: "update"; clinical?: ClinicalInput; services?: EncounterService[] }
    | ({ action: "conclude"; complete: boolean } & ConclusionInput)
    | { action: "cancel" }
): Promise<void> {
  const res = await fetch(`/api/doctor/encounters/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  await parseOrThrow(res, "Không cập nhật được lượt khám.");
}

/** A refused encounter-photo upload. `title`/`hint` are set when the API
 * explains the refusal (wrong kind of photo, unreadable file); otherwise
 * only `message` is. */
export class ImageUploadError extends Error {
  constructor(
    message: string,
    readonly title: string | null = null,
    readonly hint: string | null = null,
    readonly code: "wrong_kind" | "unreadable" | null = null
  ) {
    super(message);
    this.name = "ImageUploadError";
  }
}

export async function uploadEncounterImage(id: string, slot: ImageSlot, file: File): Promise<void> {
  const form = new FormData();
  form.append("slot", slot);
  form.append("file", file);
  const res = await fetch(`/api/doctor/encounters/${id}/images`, { method: "POST", body: form });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ImageUploadError(body?.error ?? "Không tải được ảnh lên.", body?.title ?? null, body?.hint ?? null, body?.code ?? null);
  }
}

export async function runEncounterAnalysis(id: string, service: EncounterService, imageId: string): Promise<void> {
  const res = await fetch(`/api/doctor/encounters/${id}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ service, imageId }),
  });
  await parseOrThrow(res, "Không thể phân tích ảnh.");
}

export type EncounterAnalysisOutcome =
  | { service: EncounterService; ok: true; resultId: string }
  | { service: EncounterService; ok: false; error: string };

/** Several fundus services on one photo in a single request (one inference
 * /screen call). Throws only when the photo couldn't be analysed at all;
 * a service that failed on its own comes back as ok:false. */
export async function runEncounterAnalysisBatch(
  id: string,
  services: EncounterService[],
  imageId: string
): Promise<EncounterAnalysisOutcome[]> {
  const res = await fetch(`/api/doctor/encounters/${id}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ services, imageId }),
  });
  const data = await parseOrThrow<{ outcomes: EncounterAnalysisOutcome[] }>(res, "Không thể phân tích ảnh.");
  return data.outcomes;
}

export type DoctorProfile = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  specialty: string | null;
  licenseNumber: string | null;
  hospital: string | null;
  yearsOfExperience: number | null;
  education: string | null;
  bio: string | null;
  avatarUrl: string | null;
  /** Doctor.isVerified -- an admin has checked the licence. */
  isVerified: boolean;
  createdAt: string;
};

export type DoctorProfileInput = {
  fullName: string;
  title: string;
  specialty: string;
  licenseNumber: string;
  hospital: string;
  yearsOfExperience: string;
  phone: string;
  education: string;
  bio: string;
  avatarUrl: string;
};

export async function updateDoctorProfile(input: DoctorProfileInput): Promise<DoctorProfile> {
  const res = await fetch("/api/doctor/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseOrThrow<{ doctor: DoctorProfile }>(res, "Không lưu được hồ sơ bác sĩ.");
  return data.doctor;
}

export type PatientProfile = {
  id: string;
  /** Patient.patientCode ("BN-XXXXXX") -- null only for an account with no
   * chart yet. */
  patientCode: string | null;
  fullName: string;
  email: string | null;
  phone: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  nationalId: string | null;
  address: string | null;
  occupation: string | null;
  bloodType: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  medicalHistory: string | null;
  insuranceNumber: string | null;
  allergies: string | null;
  createdAt: string;
};

export type PatientProfileInput = {
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  nationalId: string;
  address: string;
  occupation: string;
  bloodType: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  medicalHistory: string;
  insuranceNumber: string;
};

export async function updatePatientProfile(patientId: string, input: PatientProfileInput): Promise<PatientProfile> {
  const res = await fetch(`/api/doctor/patients/${patientId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseOrThrow<{ patient: PatientProfile }>(res, "Không lưu được hồ sơ bệnh nhân.");
  return data.patient;
}
