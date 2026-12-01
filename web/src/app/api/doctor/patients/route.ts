import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";

/** GET ?q= -- find an existing patient for "Ca mới" (by code, name, phone or
 * national id). Returns at most 8 matches plus each one's latest visit's
 * clinical data, so the wizard can prefill it. */
export async function GET(req: Request) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;

  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ patients: [] });

  const patients = await prisma.patient.findMany({
    where: {
      OR: [
        { patientCode: { contains: q, mode: "insensitive" } },
        { fullName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
        { nationalId: { contains: q } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 8,
    select: {
      id: true,
      patientCode: true,
      fullName: true,
      gender: true,
      dateOfBirth: true,
      phone: true,
      medicalHistory: true,
      allergies: true,
      encounters: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          createdAt: true,
          diabetesDurationYears: true,
          hba1c: true,
          bloodPressure: true,
          iopRight: true,
          iopLeft: true,
          visualAcuityRight: true,
          visualAcuityLeft: true,
        },
      },
    },
  });

  return NextResponse.json({
    patients: patients.map(({ encounters, dateOfBirth, ...p }) => ({
      ...p,
      dateOfBirth: dateOfBirth?.toISOString() ?? null,
      lastEncounter: encounters[0] ? { ...encounters[0], createdAt: encounters[0].createdAt.toISOString() } : null,
    })),
  });
}
