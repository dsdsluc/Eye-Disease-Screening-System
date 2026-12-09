"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { changePassword } from "@/lib/auth/account";
import { PasswordForm } from "@/components/patient/account/password-form";
import { PatientProfileForm } from "@/components/patient/account/patient-profile-form";
import PatientAccountLoading from "./loading";

const cardClass =
  "rounded-2xl border border-border/70 bg-card px-6 py-6 shadow-[0_1px_2px_rgba(23,19,16,0.04)] sm:px-8 sm:py-7";

/** /patient/account -- the patient's own record + login settings. Same
 * container as /patient (overview). Top: the full Patient record editor
 * (every field of the Patient schema, PatientProfileForm). Below it: the
 * account itself (email + patient code, read-only) and password change.
 * Email still can't be changed here (needs its own verification flow). */
export default function AccountPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace("/login");
    else if (user.role === "patient" && !user.patientCode) router.replace("/patient/setup");
  }, [authLoading, user, router]);

  // Same skeleton as the route's loading.tsx while the session loads,
  // instead of a blank page.
  if (authLoading || !user) return <PatientAccountLoading />;

  return (
    // Header + screening drawer come from the (workspace) layout.
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pt-8 pb-16 sm:px-6 lg:px-8 lg:pt-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-linear-to-br from-gold to-teal-deep font-condensed text-lg font-semibold text-white ring-4 ring-card shadow-sm">
            {user.fullName.trim().split(/\s+/).pop()?.[0]?.toUpperCase() ?? "?"}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Hồ sơ &amp; mật khẩu</h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {user.fullName} · <span className="font-mono">{user.patientCode}</span>
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <PatientProfileForm className={`${cardClass} flex flex-col gap-6`} />

        {/* One separate box for the login account: read-only account info
            on the left, password change on the right (stacked on mobile). */}
        <section className={`${cardClass} flex flex-col gap-6`}>
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold text-foreground">Tài khoản &amp; bảo mật</h2>
            <p className="text-sm text-muted-foreground">Thông tin đăng nhập của bạn.</p>
          </div>
          <div className="grid grid-cols-1 gap-6 border-t border-border/70 pt-6 lg:grid-cols-2 lg:gap-10">
            <dl className="flex flex-col divide-y divide-border/60 self-start rounded-xl border border-border/70 bg-secondary/30 px-4 text-sm">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted-foreground">Mã bệnh nhân</dt>
                <dd className="rounded-full bg-teal-deep/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-deep">
                  {user.patientCode ?? "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted-foreground">Email đăng nhập</dt>
                <dd className="flex min-w-0 items-center gap-1.5 text-foreground">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                  <span className="truncate">{user.email}</span>
                </dd>
              </div>
            </dl>
            <PasswordForm
              onSave={changePassword}
              className="flex flex-col gap-5 lg:border-l lg:border-border/70 lg:pl-10"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
