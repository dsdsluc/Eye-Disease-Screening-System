import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { SESSION_USER_INCLUDE, getSessionUser, toSessionUser } from "@/lib/server/auth/auth";
import { withPatientCode } from "@/lib/server/patient/patient-code";

const GENDERS = new Set(["female", "male", "other"]);

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ user: null }, { status: 401 });
  return NextResponse.json({ user });
}

/** /account self-edit. fullName lives on User (transitional) AND on the
 * account's profile, so both are written. phone/dateOfBirth/gender belong to
 * the profile: a patient's Patient record (created on the fly if this
 * account predates the split), or for a doctor just Doctor.phone --
 * dateOfBirth/gender aren't part of a doctor's profile and are ignored. */
export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  if (!fullName) {
    return NextResponse.json({ error: "Vui lòng nhập họ tên." }, { status: 400 });
  }

  // All optional -- an empty string clears the field rather than being
  // rejected, since there's no requirement to fill them in.
  const phone = typeof body?.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
  const dateOfBirthRaw = typeof body?.dateOfBirth === "string" ? body.dateOfBirth.trim() : "";
  const dateOfBirth = dateOfBirthRaw ? new Date(dateOfBirthRaw) : null;
  if (dateOfBirthRaw && Number.isNaN(dateOfBirth?.getTime())) {
    return NextResponse.json({ error: "Ngày sinh không hợp lệ." }, { status: 400 });
  }
  const genderRaw = typeof body?.gender === "string" ? body.gender.trim() : "";
  if (genderRaw && !GENDERS.has(genderRaw)) {
    return NextResponse.json({ error: "Giới tính không hợp lệ." }, { status: 400 });
  }
  const gender = (genderRaw || null) as "female" | "male" | "other" | null;

  if (session.role === "doctor") {
    await prisma.$transaction([
      prisma.user.update({ where: { id: session.id }, data: { fullName } }),
      prisma.doctor.updateMany({ where: { userId: session.id }, data: { fullName, phone } }),
    ]);
  } else if (session.role === "patient") {
    const profile = { fullName, phone, dateOfBirth, gender };
    await prisma.user.update({ where: { id: session.id }, data: { fullName } });
    await withPatientCode((patientCode) =>
      prisma.patient.upsert({
        where: { userId: session.id },
        create: { userId: session.id, patientCode, ...profile },
        update: profile,
      })
    );
  } else {
    await prisma.user.update({ where: { id: session.id }, data: { fullName } });
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id }, include: SESSION_USER_INCLUDE });
  return NextResponse.json({ user: toSessionUser(user) });
}
