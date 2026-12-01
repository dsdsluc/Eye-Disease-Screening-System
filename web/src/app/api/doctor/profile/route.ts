import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";

function str(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s || null;
}

function intOrNull(v: unknown): number | null {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) return null;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Doctor CV self-edit (components/doctor/doctor-profile-edit-form.tsx) --
 * only the doctor themselves, always their own row (no target id param).
 *
 * Writes the Doctor table (CV fields + phone, upserted: a doctor account
 * created before the split may not have a Doctor row yet). `fullName` is
 * kept in sync on User too, because the review tables still show
 * User.fullName as the doctor's name (schema.prisma, Doctor). */
export async function PATCH(req: Request) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const session = auth.user;

  const body = await req.json().catch(() => null);
  const fullName = str(body?.fullName);
  if (!fullName) return NextResponse.json({ error: "Thiếu họ tên." }, { status: 400 });
  const licenseNumber = str(body?.licenseNumber);
  if (!licenseNumber) return NextResponse.json({ error: "Thiếu số chứng chỉ hành nghề." }, { status: 400 });

  const cv = {
    fullName,
    licenseNumber,
    phone: str(body?.phone),
    title: str(body?.title),
    specialty: str(body?.specialty),
    hospital: str(body?.hospital),
    yearsOfExperience: intOrNull(body?.yearsOfExperience),
    education: str(body?.education),
    bio: str(body?.bio),
    avatarUrl: str(body?.avatarUrl),
  };

  try {
    const [user, doctor] = await prisma.$transaction([
      prisma.user.update({ where: { id: session.id }, data: { fullName } }),
      prisma.doctor.upsert({
        where: { userId: session.id },
        create: { userId: session.id, ...cv },
        update: cv,
      }),
    ]);

    return NextResponse.json({
      doctor: {
        id: user.id,
        fullName: doctor.fullName,
        email: user.email,
        phone: doctor.phone,
        title: doctor.title,
        specialty: doctor.specialty,
        licenseNumber: doctor.licenseNumber,
        hospital: doctor.hospital,
        yearsOfExperience: doctor.yearsOfExperience,
        education: doctor.education,
        bio: doctor.bio,
        avatarUrl: doctor.avatarUrl,
        isVerified: doctor.isVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (e) {
    // licenseNumber is @unique -- another doctor already registered it.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return NextResponse.json({ error: "Số chứng chỉ hành nghề này đã được dùng cho một bác sĩ khác." }, { status: 409 });
    }
    throw e;
  }
}
