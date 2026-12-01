import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { withPatientCode } from "@/lib/server/patient/patient-code";
import { patientFieldsFrom } from "@/lib/server/patient/patient-fields";

/** First-login patient setup (app/patient/setup): creates the logged-in
 * patient's Patient record. Both buttons on that page call this --
 * "Lưu thông tin" with whatever was filled in, "Bỏ qua" with an empty body.
 * Every field is optional; fullName falls back to the account's own name.
 *
 * Idempotent: if this account already has a Patient record (double click,
 * second tab), the existing one is returned instead of failing. */
export async function POST(req: Request) {
  const auth = await requireRole("patient");
  if (auth.error) return auth.error;
  const session = auth.user;

  const existing = await prisma.patient.findUnique({ where: { userId: session.id } });
  if (existing) return NextResponse.json({ patientCode: existing.patientCode });

  const body = await req.json().catch(() => null);
  const { fullName, ...fields } = patientFieldsFrom((key) => body?.[key]);

  try {
    const patient = await withPatientCode((patientCode) =>
      prisma.patient.create({
        data: { userId: session.id, patientCode, fullName: fullName ?? session.fullName, ...fields },
      })
    );
    return NextResponse.json({ patientCode: patient.patientCode });
  } catch (e) {
    // Lost a race with a parallel request for the same account (userId is
    // unique) -- that request's record is the one to use.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const created = await prisma.patient.findUnique({ where: { userId: session.id } });
      if (created) return NextResponse.json({ patientCode: created.patientCode });
    }
    throw e;
  }
}
