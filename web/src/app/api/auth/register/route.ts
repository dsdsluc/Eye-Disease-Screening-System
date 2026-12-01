import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { SESSION_USER_INCLUDE, createSessionCookie, hashPassword, toSessionUser } from "@/lib/server/auth/auth";
import { withPatientCode } from "@/lib/server/patient/patient-code";

/** Public self-registration -- always a patient account, created together
 * with its Patient record (nested create = one transaction, so there is
 * never an account without a chart) under a fresh random patientCode. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !fullName || password.length < 8) {
    return NextResponse.json({ error: "Vui lòng nhập đủ thông tin, mật khẩu tối thiểu 8 ký tự." }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Email này đã được đăng ký." }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const user = await withPatientCode((patientCode) =>
    prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash,
        role: "patient",
        patient: { create: { patientCode, fullName } },
      },
      include: SESSION_USER_INCLUDE,
    })
  );

  await createSessionCookie(user.id);

  return NextResponse.json({ user: toSessionUser(user) });
}
