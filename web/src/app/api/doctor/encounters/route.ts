import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { sanitizeNote } from "@/lib/server/common/sanitize-note";
import { withPatientCode } from "@/lib/server/patient/patient-code";
import { withEncounterCode } from "@/lib/server/encounter/encounter-code";
import { patientFieldsFrom } from "@/lib/server/patient/patient-fields";
import { isEncounterService, type CreateEncounterResult } from "@/lib/doctor/encounter";
import { clinicalFrom } from "@/lib/server/encounter/encounter-clinical";

/** "Ca mới" -- open a lượt khám (Encounter) for an existing patient
 * (`patientId`) or a new walk-in (`patient` fields, fullName required),
 * with the clinical data. Services are optional here -- normally the doctor
 * orders them on the visit page (PATCH ./[id] action "update"), then
 * uploads the photos (POST ./[id]/images) and runs the analysis
 * (POST ./[id]/analyze). JSON body. */
export async function POST(req: Request) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });

  const services = Array.isArray(body.services) ? [...new Set<string>(body.services.map(String))].filter(isEncounterService) : [];

  const doctor = await prisma.doctor.findUnique({ where: { userId: auth.user.id }, select: { id: true } });

  // --- patient -----------------------------------------------------------
  let patientId: string;
  if (typeof body.patientId === "string" && body.patientId) {
    const found = await prisma.patient.findUnique({ where: { id: body.patientId }, select: { id: true, userId: true, fullName: true } });
    if (!found) return NextResponse.json({ error: "Không tìm thấy bệnh nhân." }, { status: 404 });
    // TRANSITIONAL (redesign step 3): the screening tables still hang off
    // User -- a chart without a login row gets an email-less one.
    if (!found.userId) {
      const user = await prisma.user.create({ data: { fullName: found.fullName, role: "patient" } });
      await prisma.patient.update({ where: { id: found.id }, data: { userId: user.id } });
    }
    patientId = found.id;
  } else {
    const input = body.patient && typeof body.patient === "object" ? (body.patient as Record<string, unknown>) : {};
    const fields = patientFieldsFrom((key) => input[key]);
    const fullName = fields.fullName;
    if (!fullName) return NextResponse.json({ error: "Thiếu họ tên bệnh nhân." }, { status: 400 });
    const user = await withPatientCode((patientCode) =>
      prisma.user.create({
        data: {
          fullName,
          role: "patient",
          patient: { create: { ...fields, fullName, patientCode, createdByDoctorId: doctor?.id ?? null } },
        },
        include: { patient: { select: { id: true } } },
      })
    );
    patientId = user.patient!.id;
  }

  // --- encounter -----------------------------------------------------------
  const clinical = clinicalFrom(body.clinical);
  const encounter = await withEncounterCode((code) =>
    prisma.encounter.create({
      data: {
        code,
        patientId,
        source: "clinic",
        createdByDoctorId: doctor?.id ?? null,
        services,
        ...clinical,
        clinicalNote: sanitizeNote(clinical.clinicalNote ?? ""),
      },
    })
  );

  const result: CreateEncounterResult = { encounterId: encounter.id, code: encounter.code };
  return NextResponse.json(result);
}
