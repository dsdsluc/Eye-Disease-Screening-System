import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { patientFieldsFrom } from "@/lib/server/patient/patient-fields";

function serialize(p: NonNullable<Awaited<ReturnType<typeof prisma.patient.findUnique>>>) {
  return {
    patientCode: p.patientCode,
    fullName: p.fullName,
    dateOfBirth: p.dateOfBirth ? p.dateOfBirth.toISOString() : null,
    gender: p.gender,
    phone: p.phone,
    nationalId: p.nationalId,
    insuranceNumber: p.insuranceNumber,
    address: p.address,
    occupation: p.occupation,
    bloodType: p.bloodType,
    emergencyContactName: p.emergencyContactName,
    emergencyContactPhone: p.emergencyContactPhone,
    medicalHistory: p.medicalHistory,
    allergies: p.allergies,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** The signed-in patient's own Patient record (/patient/account). */
export async function GET() {
  const auth = await requireRole("patient");
  if (auth.error) return auth.error;

  const patient = await prisma.patient.findUnique({ where: { userId: auth.user.id } });
  if (!patient) return NextResponse.json({ error: "Chưa có hồ sơ bệnh nhân." }, { status: 404 });
  return NextResponse.json({ profile: serialize(patient) });
}

/** Self-edit of the Patient record. Only fields present in the body are
 * written (an omitted field is left as is); fullName is required and is
 * also mirrored onto User while User still keeps a display-name copy. */
export async function PATCH(req: Request) {
  const auth = await requireRole("patient");
  if (auth.error) return auth.error;

  const existing = await prisma.patient.findUnique({ where: { userId: auth.user.id } });
  if (!existing) return NextResponse.json({ error: "Chưa có hồ sơ bệnh nhân." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const { fullName, ...fields } = patientFieldsFrom((key) => body?.[key]);
  if (!fullName) return NextResponse.json({ error: "Vui lòng nhập họ và tên." }, { status: 400 });

  const sent = Object.fromEntries(
    Object.entries(fields).filter(([key]) => body && typeof body === "object" && key in body)
  ) as Partial<typeof fields>;

  const [, patient] = await prisma.$transaction([
    prisma.user.update({ where: { id: auth.user.id }, data: { fullName } }),
    prisma.patient.update({ where: { id: existing.id }, data: { fullName, ...sent } }),
  ]);

  return NextResponse.json({ profile: serialize(patient) });
}
