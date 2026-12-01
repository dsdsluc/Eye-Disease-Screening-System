import { notFound } from "next/navigation";

import { prisma } from "@/lib/server/db/prisma";
import { isEncounterService } from "@/lib/doctor/encounter";
import { EncounterView, type EncounterData } from "@/components/doctor/encounter/encounter-view";

/** One lượt khám: patient + clinical data, ordered services, the photos,
 * "Chạy phân tích", each service's AI results with the doctor's diagnosis
 * form, and the visit's overall conclusion. */
export default async function DoctorEncounterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const e = await prisma.encounter.findUnique({
    where: { id },
    include: {
      patient: true,
      createdByDoctor: { select: { fullName: true } },
      concludedByDoctor: { select: { fullName: true } },
      images: { orderBy: { createdAt: "asc" } },
      prescriptions: { orderBy: { sortOrder: "asc" } },
      scans: { include: { doctorReview: { select: { id: true, doctorGrade: true, followUp: true } } } },
      multidiseaseScreenings: { include: { screeningReview: { select: { id: true, confirmedLabels: true, recommendation: true } } } },
      glaucomaScreenings: { include: { glaucomaReview: { select: { id: true, confirmedLabel: true, followUp: true } } } },
      amdScreenings: { include: { amdReview: { select: { id: true, confirmedLabel: true, followUp: true } } } },
      cataractScreenings: { include: { cataractReview: { select: { id: true, confirmedLabel: true, followUp: true } } } },
    },
  });
  if (!e) notFound();

  // The patient's other visits ("Lịch sử khám" dialog).
  const history = await prisma.encounter.findMany({
    where: { patientId: e.patientId, id: { not: e.id } },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: {
      id: true,
      code: true,
      status: true,
      createdAt: true,
      services: true,
      conclusion: true,
      followUp: true,
      concludedByDoctor: { select: { fullName: true } },
    },
  });

  const p = e.patient;
  const data: EncounterData = {
    id: e.id,
    code: e.code,
    status: e.status,
    createdAt: e.createdAt.toISOString(),
    createdBy: e.createdByDoctor?.fullName ?? null,
    services: e.services.filter(isEncounterService),
    clinical: {
      chiefComplaint: e.chiefComplaint,
      diabetesDurationYears: e.diabetesDurationYears,
      hba1c: e.hba1c,
      bloodPressure: e.bloodPressure,
      iopRight: e.iopRight,
      iopLeft: e.iopLeft,
      visualAcuityRight: e.visualAcuityRight,
      visualAcuityLeft: e.visualAcuityLeft,
      clinicalNote: e.clinicalNote,
    },
    diagnosis: e.diagnosis,
    conclusion: e.conclusion,
    advice: e.advice,
    followUp: e.followUp,
    followUpDate: e.followUpDate?.toISOString() ?? null,
    prescriptions: e.prescriptions.map((it) => ({
      name: it.name,
      strength: it.strength,
      unit: it.unit,
      eye: it.eye,
      dosage: it.dosage,
      durationDays: it.durationDays,
      quantity: it.quantity,
    })),
    concludedBy: e.concludedByDoctor?.fullName ?? null,
    concludedAt: e.concludedAt?.toISOString() ?? null,
    patient: {
      id: p.id,
      // /doctor/patients/[id] is still keyed by User.id (transitional).
      profileId: p.userId,
      patientCode: p.patientCode,
      fullName: p.fullName,
      gender: p.gender,
      dateOfBirth: p.dateOfBirth?.toISOString() ?? null,
      phone: p.phone,
      medicalHistory: p.medicalHistory,
      allergies: p.allergies,
    },
    images: e.images.map((i) => ({
      id: i.id,
      kind: i.kind,
      eye: i.eye,
      cloudUrl: i.cloudUrl,
      qualityLabel: i.qualityLabel,
      createdAt: i.createdAt.toISOString(),
    })),
    results: [
      ...e.scans.map((r) => ({
        service: "dr" as const,
        id: r.id,
        imageId: r.imageId,
        reviewed: Boolean(r.doctorReview),
        dr: { grade: r.grade, score: r.score, heatmapUrl: r.heatmapUrl },
        review: r.doctorReview ? { grade: r.doctorReview.doctorGrade, followUp: r.doctorReview.followUp } : null,
      })),
      ...e.multidiseaseScreenings.map((r) => ({
        service: "multidisease" as const,
        id: r.id,
        imageId: r.imageId,
        reviewed: Boolean(r.screeningReview),
        review: r.screeningReview
          ? { labels: r.screeningReview.confirmedLabels, recommendation: r.screeningReview.recommendation }
          : null,
        multidisease: { topLabel: r.topLabel, topProb: r.topProb, probs: r.probs as Record<string, number> },
      })),
      ...e.glaucomaScreenings.map((r) => ({
        service: "glaucoma" as const,
        id: r.id,
        imageId: r.imageId,
        reviewed: Boolean(r.glaucomaReview),
        review: r.glaucomaReview ? { label: r.glaucomaReview.confirmedLabel, followUp: r.glaucomaReview.followUp } : null,
        binary: { label: r.label, prob: r.probGlaucoma },
      })),
      ...e.amdScreenings.map((r) => ({
        service: "amd" as const,
        id: r.id,
        imageId: r.imageId,
        reviewed: Boolean(r.amdReview),
        review: r.amdReview ? { label: r.amdReview.confirmedLabel, followUp: r.amdReview.followUp } : null,
        binary: { label: r.label, prob: r.probAmd },
      })),
      ...e.cataractScreenings.map((r) => ({
        service: "cataract" as const,
        id: r.id,
        imageId: r.imageId,
        reviewed: Boolean(r.cataractReview),
        review: r.cataractReview ? { label: r.cataractReview.confirmedLabel, followUp: r.cataractReview.followUp } : null,
        binary: { label: r.label, prob: r.probCataract, eyeCropApplied: r.eyeCropApplied },
        // one external photo can give both eyes -- the eye is per result
        eye: r.eye,
      })),
    ],
    history: history.map((h) => ({
      id: h.id,
      code: h.code,
      status: h.status,
      createdAt: h.createdAt.toISOString(),
      services: h.services.filter(isEncounterService),
      conclusion: h.conclusion,
      followUp: h.followUp,
      concludedBy: h.concludedByDoctor?.fullName ?? null,
    })),
  };

  return <EncounterView data={data} />;
}
