import { prisma } from "@/lib/server/db/prisma";
import { getSessionUser } from "@/lib/server/auth/auth";
import { DoctorProfileView } from "@/components/doctor/profile/doctor-profile-view";
import { DoctorPageHeader } from "@/components/doctor/layout/doctor-page-header";

/** "Hồ sơ bác sĩ" -- shows whoever is logged in as a doctor; /doctor stays
 * public for now (no role gate, per the layout's own comment), so a
 * visitor with no session -- or logged in as a patient -- falls back to
 * the one doctor account that exists rather than showing nothing. That
 * fallback stops being right once there's more than one doctor, but
 * that's a real access-control decision for later, not something to fake
 * here. Editing (DoctorProfileView) is gated separately: only shown when
 * the logged-in session IS this doctor, since the fallback above can hand
 * back a profile that isn't the viewer's own. */
export default async function DoctorProfilePage() {
  const session = await getSessionUser();
  // CV fields + phone live on the Doctor table (`doctor.doctor`, null until
  // the doctor first saves a profile); name/email still come from User.
  const doctor =
    session?.role === "doctor"
      ? await prisma.user.findUnique({ where: { id: session.id }, include: { doctor: true } })
      : await prisma.user.findFirst({ where: { role: "doctor" }, include: { doctor: true } });
  const cv = doctor?.doctor;

  return (
    <>
      <DoctorPageHeader title="Hồ sơ bác sĩ" description="Thông tin chuyên môn hiển thị trên các ca bạn đã chốt." />

      {doctor ? (
        <DoctorProfileView
          canEdit={session?.id === doctor.id}
          doctor={{
            id: doctor.id,
            fullName: doctor.fullName,
            email: doctor.email,
            phone: cv?.phone ?? null,
            title: cv?.title ?? null,
            specialty: cv?.specialty ?? null,
            licenseNumber: cv?.licenseNumber ?? null,
            hospital: cv?.hospital ?? null,
            yearsOfExperience: cv?.yearsOfExperience ?? null,
            education: cv?.education ?? null,
            bio: cv?.bio ?? null,
            avatarUrl: cv?.avatarUrl ?? null,
            isVerified: cv?.isVerified ?? false,
            createdAt: doctor.createdAt.toISOString(),
          }}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Chưa có tài khoản bác sĩ nào trong hệ thống.</p>
      )}
    </>
  );
}
