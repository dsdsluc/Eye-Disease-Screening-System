import { notFound } from "next/navigation";

import { loadEncounterForConclusion } from "@/lib/server/encounter/encounter-findings";
import { isEncounterService } from "@/lib/doctor/encounter";
import { ConcludeView, type ConcludeData, type FindingData } from "@/components/doctor/encounter/conclude-view";

/** Kết luận lượt khám -- its own page: diagnosis, prescription (from the
 * medication catalogue or free text), follow-up date, advice. The
 * per-service results (doctor's verdict when there is one, else the AI's)
 * are listed alongside as suggestions -- diagnosing each service first is
 * NOT required. */
export default async function DoctorEncounterConcludePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const loaded = await loadEncounterForConclusion(id);
  if (!loaded) notFound();
  const { encounter: e } = loaded;
  const findings: FindingData[] = loaded.findings.map(({ service, eye, ai, doctor }) => ({ service, eye, ai, doctor }));

  const p = e.patient;
  const data: ConcludeData = {
    id: e.id,
    code: e.code,
    status: e.status,
    createdAt: e.createdAt.toISOString(),
    services: e.services.filter(isEncounterService),
    patient: {
      fullName: p.fullName,
      patientCode: p.patientCode,
      gender: p.gender,
      dateOfBirth: p.dateOfBirth?.toISOString() ?? null,
      allergies: p.allergies,
      medicalHistory: p.medicalHistory,
    },
    clinical: {
      chiefComplaint: e.chiefComplaint,
      hba1c: e.hba1c,
      bloodPressure: e.bloodPressure,
      iopRight: e.iopRight,
      iopLeft: e.iopLeft,
    },
    findings,
    initial: {
      diagnosis: e.diagnosis ?? "",
      conclusion: e.conclusion ?? "",
      advice: e.advice ?? "",
      followUp: e.followUp ?? "",
      followUpDate: e.followUpDate ? e.followUpDate.toISOString().slice(0, 10) : "",
      prescriptions: e.prescriptions.map((it) => ({
        medicationId: it.medicationId,
        name: it.name,
        strength: it.strength,
        unit: it.unit,
        eye: it.eye,
        dosage: it.dosage,
        durationDays: it.durationDays ? String(it.durationDays) : "",
        quantity: it.quantity ? String(it.quantity) : "",
        note: it.note ?? "",
      })),
    },
  };

  return <ConcludeView data={data} />;
}
