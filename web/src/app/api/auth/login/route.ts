import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { SESSION_USER_INCLUDE, createSessionCookie, toSessionUser, verifyPassword } from "@/lib/server/auth/auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json({ error: "Vui lòng nhập email và mật khẩu." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email }, include: SESSION_USER_INCLUDE });
  // No passwordHash means this is a walk-in patient record (app/doctor/
  // new-case, schema.prisma) with no login of their own -- same "wrong
  // credentials" response, not a different error that would confirm the
  // email belongs to a real account either way.
  if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: "Email hoặc mật khẩu không đúng." }, { status: 401 });
  }
  // Checked only AFTER the password matched, so this message never confirms
  // an email exists to someone who doesn't know its password.
  if (!user.isActive) {
    return NextResponse.json({ error: "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên." }, { status: 403 });
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSessionCookie(user.id);

  return NextResponse.json({ user: toSessionUser(user) });
}
