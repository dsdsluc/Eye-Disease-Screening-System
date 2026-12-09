import Link from "next/link";
import { Plus, Search, UserRound, X } from "lucide-react";

import { prisma } from "@/lib/server/db/prisma";
import { ScopeFrame } from "@/components/common/media/scope-frame";
import { PatientCard } from "@/components/doctor/patients/patient-card";
import { DoctorPageHeader, doctorSearchInputClass } from "@/components/doctor/layout/doctor-page-header";

/** "Bệnh nhân" -- same bigger-card upgrade Hàng đợi already got (see
 * queue/page.tsx), not the old thin list-row version, but focused on the
 * PATIENT (contact info, demographics) rather than their latest case --
 * that's Hàng đợi's job. A default avatar, not a scan thumbnail: schema.prisma
 * has no profile-photo field for a patient, and using their latest scan's
 * photo here would conflate "this person" with "their most recent result."
 * Each card links through to app/doctor/patients/[id], the patient's chart.
 *
 * Search (?q=) is a plain GET form, not a client component with debounced
 * fetch -- this whole page is already a Server Component reading straight
 * from Prisma, and Next's own navigation makes a full-page GET here just as
 * fast as a fetch would be, with none of the extra client-side state. No
 * pagination yet (a genuinely different kind of change, not a "just add a
 * skip/take" one -- the empty vs. no-results copy below and PatientCard's
 * own layout don't need to change for that, but a page-size decision does)
 * -- this was the fast, real fix for "no way to find one patient among
 * many," left for its own pass. */
export default async function DoctorPatientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  const patients = await prisma.user.findMany({
    where: {
      role: "patient",
      ...(query
        ? {
            OR: [
              { fullName: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { patient: { patientCode: { contains: query, mode: "insensitive" } } },
              { patient: { phone: { contains: query } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      patient: { select: { patientCode: true, phone: true, gender: true, dateOfBirth: true } },
      _count: { select: { scans: true, multidiseaseScreenings: true } },
      scans: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, createdAt: true } },
      multidiseaseScreenings: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, createdAt: true } },
    },
  });

  return (
    <>
      <DoctorPageHeader
        title="Bệnh nhân"
        description="Hồ sơ, lịch sử sàng lọc và các lượt khám của từng bệnh nhân."
        actions={
          <Link
            href="/doctor/new-case"
            className="glossy shadow-bubble inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Ca mới
          </Link>
        }
      />
      {/* Toolbar: count on the left, compact search on the right */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-baseline gap-2 text-sm text-muted-foreground">
          <span className="font-mono text-lg font-semibold text-foreground">{patients.length}</span>
          bệnh nhân
          {query && (
            <>
              <span>khớp với “{query}”</span>
              <Link href="/doctor/patients" className="inline-flex items-center gap-1 self-center rounded-full px-2 py-0.5 text-xs text-teal-deep hover:bg-teal-deep/10">
                <X className="h-3 w-3" strokeWidth={2} />
                Xóa
              </Link>
            </>
          )}
        </p>
        <form action="/doctor/patients" className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Tên, email, mã BN hoặc SĐT…"
            className={doctorSearchInputClass}
          />
        </form>
      </div>

      {patients.length === 0 ? (
        <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-dashed border-border bg-card px-6 py-20 text-center">
          <ScopeFrame size={140} ringColor="var(--color-border)" interiorClassName="bg-linear-to-br from-secondary to-background">
            <div className="flex h-full w-full items-center justify-center">
              <UserRound className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
            </div>
          </ScopeFrame>
          <p className="text-sm text-muted-foreground">
            {query ? `Không tìm thấy bệnh nhân nào khớp với "${query}".` : "Chưa có bệnh nhân nào đăng ký."}
          </p>
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-1 gap-6 @3xl:grid-cols-2 @[110rem]:grid-cols-3">
            {patients.map((patient, i) => {
              const latestScan = patient.scans[0] ?? null;
              const latestScreening = patient.multidiseaseScreenings[0] ?? null;

              // Whichever of the two is chronologically more recent decides
              // the "last activity" timestamp shown -- a patient's newest
              // thing is the newest thing regardless of which feature
              // produced it.
              const lastActivityAt =
                latestScan && (!latestScreening || latestScan.createdAt >= latestScreening.createdAt)
                  ? latestScan.createdAt.toISOString()
                  : (latestScreening?.createdAt.toISOString() ?? null);

              return (
                <PatientCard
                  key={patient.id}
                  index={i}
                  patient={{
                    id: patient.id,
                    fullName: patient.fullName,
                    email: patient.email,
                    phone: patient.patient?.phone ?? null,
                    gender: patient.patient?.gender ?? null,
                    dateOfBirth: patient.patient?.dateOfBirth ? patient.patient.dateOfBirth.toISOString() : null,
                    createdAt: patient.createdAt.toISOString(),
                    scanCount: patient._count.scans,
                    screeningCount: patient._count.multidiseaseScreenings,
                    lastActivityAt,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
