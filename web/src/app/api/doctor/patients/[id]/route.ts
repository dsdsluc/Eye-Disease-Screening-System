import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { withPatientCode } from "@/lib/server/patient/patient-code";
import { patientFieldsFrom } from "@/lib/server/patient/patient-fields";

/** Doctor-side edit of a patient's chart (app/doctor/patients/[id]) -- fixes
 * typos / fills in what walk-in intake (new-case/route.ts) skipped. `id` is
 * still the patient's User.id (TRANSITIONAL: the doctor pages are keyed by
 * User until redesign step 3); the fields themselves are written to their
 * Patient record, created on the fly if this account predates the split.
 * fullName is written to both User and Patient while User still carries a
 * copy. email is deliberately NOT editable here: that's account identity,
 * not chart data. No `role === "doctor"` check, matching every other
 * /api/doctor/* route's current phase-1 scope. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const session = auth.user;

  const patientUser = await prisma.user.findFirst({ where: { id, role: "patient" } });
  if (!patientUser) return NextResponse.json({ error: "Không tìm thấy bệnh nhân." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const { fullName, ...fields } = patientFieldsFrom((key) => body?.[key]);
  if (!fullName) return NextResponse.json({ error: "Thiếu họ và tên." }, { status: 400 });

  // Only overwrite fields the request actually sent -- a form that doesn't
  // show a field (e.g. allergies today) must not wipe it to null.
  const sent = Object.fromEntries(
    Object.entries(fields).filter(([key]) => body && typeof body === "object" && key in body)
  ) as Partial<typeof fields>;

  await prisma.user.update({ where: { id }, data: { fullName } });
  const chart = await withPatientCode((patientCode) =>
    prisma.patient.upsert({
      where: { userId: id },
      create: { userId: id, patientCode, fullName, ...fields },
      update: { fullName, ...sent },
    })
  );

  return NextResponse.json({
    patient: {
      id: patientUser.id,
      patientCode: chart.patientCode,
      fullName: chart.fullName,
      email: patientUser.email,
      phone: chart.phone,
      gender: chart.gender,
      dateOfBirth: chart.dateOfBirth ? chart.dateOfBirth.toISOString() : null,
      nationalId: chart.nationalId,
      address: chart.address,
      occupation: chart.occupation,
      bloodType: chart.bloodType,
      emergencyContactName: chart.emergencyContactName,
      emergencyContactPhone: chart.emergencyContactPhone,
      medicalHistory: chart.medicalHistory,
      insuranceNumber: chart.insuranceNumber,
      allergies: chart.allergies,
      createdAt: patientUser.createdAt.toISOString(),
    },
  });
}
