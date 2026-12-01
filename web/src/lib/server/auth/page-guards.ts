import "server-only";
import { redirect } from "next/navigation";

import { getSessionUser, type SessionUser } from "@/lib/server/auth/auth";
import { routeForRole } from "@/lib/auth/account";

/** Server-side page guards -- they run before any HTML is sent, so a
 * visitor never sees a page flash before being sent to the right one.
 * (The screens keep a client-side check as a fallback.) */

/** Patient-workspace pages: logged out -> /login, another role -> its own
 * area, no Patient record yet -> /patient/setup. Returns the patient. */
export async function requirePatientPage(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "patient") redirect(routeForRole(user.role));
  if (!user.patientCode) redirect("/patient/setup");
  return user;
}

/** Guest screening pages: a signed-in patient is sent to the same screening
 * inside their workspace. Guests and other roles stay. */
export async function redirectPatientTo(patientRoute: string): Promise<void> {
  const user = await getSessionUser();
  if (user?.role === "patient") redirect(patientRoute);
}
