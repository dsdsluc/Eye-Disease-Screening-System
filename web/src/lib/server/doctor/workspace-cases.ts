import "server-only";

import { prisma } from "@/lib/server/db/prisma";
import type { DiseaseLabel, Recommendation } from "@/lib/screening/multidisease";
import type { GlaucomaLabel } from "@/lib/screening/glaucoma";
import type { CataractLabel } from "@/lib/screening/cataract";
import type { CataractCase, DrCase, GlaucomaCase, MultiCase, Quality } from "@/lib/doctor/workspace-types";

// Real data for the doctor's per-model workspaces (/doctor/workspace/*):
// each screening row + its doctor review + the patient's chart, plus the
// clinical data of the lượt khám it came from (when it came from one).

const LIST_LIMIT = 300;

const PATIENT_SELECT = {
  fullName: true,
  patient: { select: { fullName: true, patientCode: true, gender: true, dateOfBirth: true, phone: true, medicalHistory: true } },
} as const;

const ENCOUNTER_SELECT = {
  id: true,
  code: true,
  chiefComplaint: true,
  diabetesDurationYears: true,
  hba1c: true,
  bloodPressure: true,
  iopRight: true,
  iopLeft: true,
  visualAcuityRight: true,
  visualAcuityLeft: true,
} as const;

type UserWithChart = {
  fullName: string;
  patient: {
    fullName: string;
    patientCode: string;
    gender: "male" | "female" | "other" | null;
    dateOfBirth: Date | null;
    phone: string | null;
    medicalHistory: string | null;
  } | null;
};

type EncounterLite = {
  id: string;
  code: string;
  chiefComplaint: string | null;
  diabetesDurationYears: number | null;
  hba1c: number | null;
  bloodPressure: string | null;
  iopRight: number | null;
  iopLeft: number | null;
  visualAcuityRight: string | null;
  visualAcuityLeft: string | null;
} | null;

function quality(label: string | null | undefined): Quality | null {
  return label === "good" || label === "usable" || label === "reject" ? label : null;
}

function base(r: { id: string; createdAt: Date; cloudUrl: string | null; encounter: EncounterLite }, q: Quality | null) {
  return {
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    source: r.encounter ? ("clinic" as const) : ("online" as const),
    encounterId: r.encounter?.id ?? null,
    encounterCode: r.encounter?.code ?? null,
    imageUrl: r.cloudUrl,
    quality: q,
  };
}

function patient(u: UserWithChart) {
  const p = u.patient;
  return {
    fullName: p?.fullName ?? u.fullName,
    patientCode: p?.patientCode ?? null,
    gender: p?.gender ?? null,
    dateOfBirth: p?.dateOfBirth?.toISOString() ?? null,
    phone: p?.phone ?? null,
    medicalHistory: p?.medicalHistory ?? null,
  };
}

// --- DR ----------------------------------------------------------------------

const drInclude = {
  user: { select: PATIENT_SELECT },
  encounter: { select: ENCOUNTER_SELECT },
  image: { select: { qualityLabel: true } },
  doctorReview: { include: { doctor: { select: { fullName: true } } } },
} as const;

function toDrCase(r: Awaited<ReturnType<typeof prisma.scan.findFirstOrThrow<{ include: typeof drInclude }>>>): DrCase {
  const e = r.encounter;
  return {
    ...base(r, quality(r.qualityLabel ?? r.image?.qualityLabel)),
    ai: { grade: r.grade, score: r.score, backboneScores: r.backboneScores as Record<string, number> },
    review: r.doctorReview
      ? {
          doctorGrade: r.doctorReview.doctorGrade,
          followUp: r.doctorReview.followUp,
          doctorName: r.doctorReview.doctor.fullName,
          reviewedAt: r.doctorReview.updatedAt.toISOString(),
        }
      : null,
    patient: {
      ...patient(r.user),
      diabetesYears: e?.diabetesDurationYears ?? r.diabetesDurationYears,
      hba1c: e?.hba1c ?? r.hba1c,
      bloodPressure: e?.bloodPressure ?? r.bloodPressure,
    },
  };
}

export async function listDrCases(): Promise<DrCase[]> {
  const rows = await prisma.scan.findMany({ orderBy: { createdAt: "desc" }, take: LIST_LIMIT, include: drInclude });
  return rows.map(toDrCase);
}

export async function getDrCase(id: string): Promise<DrCase | null> {
  const r = await prisma.scan.findUnique({ where: { id }, include: drInclude });
  return r ? toDrCase(r) : null;
}

// --- Multi-disease -----------------------------------------------------------

const mdInclude = {
  user: { select: PATIENT_SELECT },
  encounter: { select: ENCOUNTER_SELECT },
  image: { select: { qualityLabel: true } },
  screeningReview: { include: { doctor: { select: { fullName: true } } } },
} as const;

function toMultiCase(
  r: Awaited<ReturnType<typeof prisma.multidiseaseScreening.findFirstOrThrow<{ include: typeof mdInclude }>>>
): MultiCase {
  const e = r.encounter;
  return {
    ...base(r, quality(r.image?.qualityLabel)),
    ai: {
      topLabel: r.topLabel as DiseaseLabel,
      topProb: r.topProb,
      probs: r.probs as Record<DiseaseLabel, number>,
      modelVersion: r.modelVersion,
    },
    review: r.screeningReview
      ? {
          confirmedLabels: r.screeningReview.confirmedLabels as DiseaseLabel[],
          recommendation: r.screeningReview.recommendation as Recommendation,
          note: r.screeningReview.note,
          doctorName: r.screeningReview.doctor.fullName,
          reviewedAt: r.screeningReview.updatedAt.toISOString(),
        }
      : null,
    patient: {
      ...patient(r.user),
      diabetesYears: e?.diabetesDurationYears ?? null,
      hba1c: e?.hba1c ?? null,
      bloodPressure: e?.bloodPressure ?? null,
    },
  };
}

export async function listMultiCases(): Promise<MultiCase[]> {
  const rows = await prisma.multidiseaseScreening.findMany({ orderBy: { createdAt: "desc" }, take: LIST_LIMIT, include: mdInclude });
  return rows.map(toMultiCase);
}

export async function getMultiCase(id: string): Promise<MultiCase | null> {
  const r = await prisma.multidiseaseScreening.findUnique({ where: { id }, include: mdInclude });
  return r ? toMultiCase(r) : null;
}

// --- Glaucoma ----------------------------------------------------------------

const glInclude = {
  user: { select: PATIENT_SELECT },
  encounter: { select: ENCOUNTER_SELECT },
  image: { select: { qualityLabel: true } },
  glaucomaReview: { include: { doctor: { select: { fullName: true } } } },
} as const;

function toGlaucomaCase(
  r: Awaited<ReturnType<typeof prisma.glaucomaScreening.findFirstOrThrow<{ include: typeof glInclude }>>>
): GlaucomaCase {
  const e = r.encounter;
  const p = patient(r.user);
  return {
    ...base(r, quality(r.image?.qualityLabel)),
    ai: { label: r.label as GlaucomaLabel, probGlaucoma: r.probGlaucoma, modelVersion: r.modelVersion },
    review: r.glaucomaReview
      ? {
          confirmedLabel: r.glaucomaReview.confirmedLabel as GlaucomaLabel,
          followUp: r.glaucomaReview.followUp,
          note: r.glaucomaReview.note,
          doctorName: r.glaucomaReview.doctor.fullName,
          reviewedAt: r.glaucomaReview.updatedAt.toISOString(),
        }
      : null,
    patient: {
      ...p,
      iop: e && (e.iopRight != null || e.iopLeft != null) ? { right: e.iopRight, left: e.iopLeft } : null,
      bloodPressure: e?.bloodPressure ?? null,
      // No dedicated field yet -- read from the chart's free-text history.
      familyHistory: /glaucoma|tăng nhãn áp/i.test(p.medicalHistory ?? ""),
    },
  };
}

export async function listGlaucomaCases(): Promise<GlaucomaCase[]> {
  const rows = await prisma.glaucomaScreening.findMany({ orderBy: { createdAt: "desc" }, take: LIST_LIMIT, include: glInclude });
  return rows.map(toGlaucomaCase);
}

export async function getGlaucomaCase(id: string): Promise<GlaucomaCase | null> {
  const r = await prisma.glaucomaScreening.findUnique({ where: { id }, include: glInclude });
  return r ? toGlaucomaCase(r) : null;
}

// --- Cataract ----------------------------------------------------------------

const ctInclude = {
  user: { select: PATIENT_SELECT },
  encounter: { select: ENCOUNTER_SELECT },
  cataractReview: { include: { doctor: { select: { fullName: true } } } },
} as const;

function toCataractCase(
  r: Awaited<ReturnType<typeof prisma.cataractScreening.findFirstOrThrow<{ include: typeof ctInclude }>>>
): CataractCase {
  const e = r.encounter;
  const p = patient(r.user);
  return {
    // External-eye photos don't go through the fundus quality gate.
    ...base(r, null),
    ai: { label: r.label as CataractLabel, probCataract: r.probCataract, eyeCropApplied: r.eyeCropApplied, modelVersion: r.modelVersion },
    review: r.cataractReview
      ? {
          confirmedLabel: r.cataractReview.confirmedLabel as CataractLabel,
          followUp: r.cataractReview.followUp,
          note: r.cataractReview.note,
          doctorName: r.cataractReview.doctor.fullName,
          reviewedAt: r.cataractReview.updatedAt.toISOString(),
        }
      : null,
    patient: {
      ...p,
      acuity: e && (e.visualAcuityRight || e.visualAcuityLeft) ? { right: e.visualAcuityRight, left: e.visualAcuityLeft } : null,
      diabetes: e?.diabetesDurationYears != null || /tiểu đường|đái tháo đường/i.test(p.medicalHistory ?? ""),
      symptoms: e?.chiefComplaint ?? null,
    },
  };
}

export async function listCataractCases(): Promise<CataractCase[]> {
  const rows = await prisma.cataractScreening.findMany({ orderBy: { createdAt: "desc" }, take: LIST_LIMIT, include: ctInclude });
  return rows.map(toCataractCase);
}

export async function getCataractCase(id: string): Promise<CataractCase | null> {
  const r = await prisma.cataractScreening.findUnique({ where: { id }, include: ctInclude });
  return r ? toCataractCase(r) : null;
}
