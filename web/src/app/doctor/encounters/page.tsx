import { prisma } from "@/lib/server/db/prisma";
import { isEncounterService } from "@/lib/doctor/encounter";
import { EncounterList, type EncounterRow } from "@/components/doctor/encounter/encounter-list";

/** "Ca đã khám" -- every lượt khám, newest first, as a table (search,
 * status tabs). Each row opens /doctor/encounters/[id]. */
export default async function DoctorEncountersPage() {
  const encounters = await prisma.encounter.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    include: {
      patient: { select: { fullName: true, patientCode: true, gender: true, dateOfBirth: true } },
      createdByDoctor: { select: { fullName: true } },
      concludedByDoctor: { select: { fullName: true } },
      _count: { select: { images: true, prescriptions: true } },
    },
  });

  const rows: EncounterRow[] = encounters.map((e) => ({
    id: e.id,
    code: e.code,
    status: e.status,
    createdAt: e.createdAt.toISOString(),
    concludedAt: e.concludedAt?.toISOString() ?? null,
    patient: {
      fullName: e.patient.fullName,
      patientCode: e.patient.patientCode,
      gender: e.patient.gender,
      dateOfBirth: e.patient.dateOfBirth?.toISOString() ?? null,
    },
    chiefComplaint: e.chiefComplaint,
    services: e.services.filter(isEncounterService),
    diagnosis: e.diagnosis,
    followUp: e.followUp,
    followUpDate: e.followUpDate?.toISOString() ?? null,
    doctor: e.concludedByDoctor?.fullName ?? e.createdByDoctor?.fullName ?? null,
    imageCount: e._count.images,
    prescriptionCount: e._count.prescriptions,
  }));

  return <EncounterList rows={rows} />;
}
