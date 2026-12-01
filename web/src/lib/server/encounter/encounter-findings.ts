import "server-only";

import { prisma } from "@/lib/server/db/prisma";
import { GRADE_LABELS } from "@/lib/screening/dr";
import { DISEASE_INFO, type DiseaseLabel } from "@/lib/screening/multidisease";
import { EYE_LABEL, SERVICE_INFO, type EncounterService } from "@/lib/doctor/encounter";

/** One service result of a lượt khám, per eye: the AI's output and the
 * doctor's own verdict (null when not diagnosed yet). Shared by the
 * conclusion page and its "Gợi ý bằng AI" draft so both read the same facts. */
export type EncounterFinding = {
  service: EncounterService;
  eye: string;
  ai: string;
  doctor: string | null;
  /** the photo's quality level (good / usable / reject), fundus only */
  quality: string | null;
};

const ENCOUNTER_CONCLUDE_INCLUDE = {
  patient: true,
  images: { select: { id: true, eye: true, qualityLabel: true } },
  prescriptions: { orderBy: { sortOrder: "asc" as const } },
  scans: { include: { doctorReview: { select: { doctorGrade: true } } } },
  multidiseaseScreenings: { include: { screeningReview: { select: { confirmedLabels: true } } } },
  glaucomaScreenings: { include: { glaucomaReview: { select: { confirmedLabel: true } } } },
  amdScreenings: { include: { amdReview: { select: { confirmedLabel: true } } } },
  cataractScreenings: { include: { cataractReview: { select: { confirmedLabel: true } } } },
};

const binaryText = (service: EncounterService, label: string) => (label === "normal" ? "Bình thường" : SERVICE_INFO[service].label);

/** The encounter (with everything the conclusion page needs) + its findings. */
export async function loadEncounterForConclusion(id: string) {
  const e = await prisma.encounter.findUnique({ where: { id }, include: ENCOUNTER_CONCLUDE_INCLUDE });
  if (!e) return null;

  const imageOf = (imageId: string | null) => e.images.find((i) => i.id === imageId);
  const eyeOf = (imageId: string | null) => {
    const eye = imageOf(imageId)?.eye;
    return eye ? EYE_LABEL[eye] : "Ảnh đã thay";
  };
  const qualityOf = (imageId: string | null) => imageOf(imageId)?.qualityLabel ?? null;

  const findings: EncounterFinding[] = [
    ...e.scans.map((r) => ({
      service: "dr" as const,
      eye: eyeOf(r.imageId),
      ai: `${r.grade} · ${GRADE_LABELS[r.grade]}`,
      doctor: r.doctorReview ? `${r.doctorReview.doctorGrade} · ${GRADE_LABELS[r.doctorReview.doctorGrade]}` : null,
      quality: qualityOf(r.imageId),
    })),
    ...e.multidiseaseScreenings.map((r) => ({
      service: "multidisease" as const,
      eye: eyeOf(r.imageId),
      ai: DISEASE_INFO[r.topLabel as DiseaseLabel]?.label ?? r.topLabel,
      doctor: r.screeningReview
        ? r.screeningReview.confirmedLabels.map((l) => DISEASE_INFO[l as DiseaseLabel]?.label ?? l).join(", ")
        : null,
      quality: qualityOf(r.imageId),
    })),
    ...e.glaucomaScreenings.map((r) => ({
      service: "glaucoma" as const,
      eye: eyeOf(r.imageId),
      ai: binaryText("glaucoma", r.label),
      doctor: r.glaucomaReview ? binaryText("glaucoma", r.glaucomaReview.confirmedLabel) : null,
      quality: qualityOf(r.imageId),
    })),
    ...e.amdScreenings.map((r) => ({
      service: "amd" as const,
      eye: eyeOf(r.imageId),
      ai: binaryText("amd", r.label),
      doctor: r.amdReview ? binaryText("amd", r.amdReview.confirmedLabel) : null,
      quality: qualityOf(r.imageId),
    })),
    ...e.cataractScreenings.map((r) => ({
      service: "cataract" as const,
      eye: r.eye === "right" ? "Mắt phải" : r.eye === "left" ? "Mắt trái" : eyeOf(r.imageId),
      ai: binaryText("cataract", r.label),
      doctor: r.cataractReview ? binaryText("cataract", r.cataractReview.confirmedLabel) : null,
      quality: null,
    })),
  ];

  return { encounter: e, findings };
}
