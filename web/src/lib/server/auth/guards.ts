import "server-only";
import { NextResponse } from "next/server";

import { getSessionUser, type SessionUser } from "@/lib/server/auth/auth";

type Role = "patient" | "doctor" | "admin";

/** Result of a guard: either the signed-in user, or a ready-made error
 * response the route returns as-is. */
export type GuardResult = { user: SessionUser; error?: never } | { user?: never; error: NextResponse };

/** Any signed-in account -> the user, else a 401 response. */
export async function requireUser(): Promise<GuardResult> {
  const user = await getSessionUser();
  if (!user) return { error: NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 }) };
  return { user };
}

/** Signed-in account with one of `roles` -> the user; 401 if logged out,
 * 403 if the role doesn't match. One place for this check so a route can't
 * forget it (every /api/doctor/* route used to accept any session).
 *
 *   const auth = await requireRole("doctor");
 *   if (auth.error) return auth.error;
 *   auth.user ... */
export async function requireRole(...roles: Role[]): Promise<GuardResult> {
  const auth = await requireUser();
  if (auth.error) return auth;
  if (!roles.includes(auth.user.role as Role)) {
    return { error: NextResponse.json({ error: "Bạn không có quyền thực hiện thao tác này." }, { status: 403 }) };
  }
  return auth;
}
