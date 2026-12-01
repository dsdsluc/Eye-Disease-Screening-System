// Row shapes of the doctor's per-model workspaces (/doctor/workspace/*),
// built server-side by lib/server/doctor/workspace-cases.ts from the
// screening tables + their reviews + the patient chart (+ the lượt khám's
// clinical data when the result came from one). Client-safe.

import type { DiseaseLabel, Recommendation } from "@/lib/screening/multidisease";
import type { GlaucomaLabel } from "@/lib/screening/glaucoma";
import type { CataractLabel } from "@/lib/screening/cataract";

export type Quality = "good" | "usable" | "reject";

type CaseBase = {
  id: string;
  createdAt: string;
  /** clinic = from a lượt khám, online = the patient's own screening */
  source: "clinic" | "online";
  encounterId: string | null;
  encounterCode: string | null;
  imageUrl: string | null;
  /** fundus quality gate; null when unknown (old rows, external photos) */
  quality: Quality | null;
};

type PatientBase = {
  fullName: string;
  patientCode: string | null;
  gender: "male" | "female" | "other" | null;
  dateOfBirth: string | null;
  phone: string | null;
  medicalHistory: string | null;
};

export type DrCase = CaseBase & {
  ai: { grade: number; score: number; backboneScores: Record<string, number> };
  review: { doctorGrade: number; followUp: string; doctorName: string; reviewedAt: string } | null;
  patient: PatientBase & {
    diabetesYears: number | null;
    hba1c: number | null;
    bloodPressure: string | null;
  };
};

export type MultiCase = CaseBase & {
  ai: { topLabel: DiseaseLabel; topProb: number; probs: Record<DiseaseLabel, number>; modelVersion: string };
  review: {
    confirmedLabels: DiseaseLabel[];
    recommendation: Recommendation;
    note: string | null;
    doctorName: string;
    reviewedAt: string;
  } | null;
  patient: PatientBase & {
    diabetesYears: number | null;
    hba1c: number | null;
    bloodPressure: string | null;
  };
};

export type GlaucomaCase = CaseBase & {
  ai: { label: GlaucomaLabel; probGlaucoma: number; modelVersion: string };
  review: { confirmedLabel: GlaucomaLabel; followUp: string; note: string | null; doctorName: string; reviewedAt: string } | null;
  patient: PatientBase & {
    /** Intraocular pressure, mmHg (right / left); null = not measured. */
    iop: { right: number | null; left: number | null } | null;
    bloodPressure: string | null;
    /** Read from the chart's medical history (no dedicated field yet). */
    familyHistory: boolean;
  };
};

export type CataractCase = CaseBase & {
  ai: { label: CataractLabel; probCataract: number; eyeCropApplied: boolean; modelVersion: string };
  review: { confirmedLabel: CataractLabel; followUp: string; note: string | null; doctorName: string; reviewedAt: string } | null;
  patient: PatientBase & {
    /** Visual acuity as written on the chart (e.g. "5/10"), per eye. */
    acuity: { right: string | null; left: string | null } | null;
    diabetes: boolean;
    symptoms: string | null;
  };
};
