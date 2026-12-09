import { notFound } from "next/navigation";
import { Eye, Microscope, ScanFace, Stethoscope } from "lucide-react";

import { prisma } from "@/lib/server/db/prisma";
import { PatientProfileView } from "@/components/doctor/patients/patient-profile-view";
import { PatientCaseItem } from "@/components/doctor/patients/patient-case-item";
import { PatientScreeningItem } from "@/components/doctor/patients/patient-screening-item";
import { PatientGlaucomaItem } from "@/components/doctor/patients/patient-glaucoma-item";
import { PatientCataractItem } from "@/components/doctor/patients/patient-cataract-item";
import type { DiseaseLabel } from "@/lib/screening/multidisease";

/** Per-patient chart -- a hospital-intake-form-style profile (see
 * PatientProfileCard) plus a history log, deliberately scoped to cases a
 * DOCTOR has actually chốt (Scan.doctorReview / MultidiseaseScreening.
 * screeningReview / GlaucomaScreening.glaucomaReview / CataractScreening.
 * cataractReview all non-null), never a raw AI reading someone hasn't looked
 * at yet. An unreviewed scan is still just a model's guess -- it belongs in
 * Hàng đợi as something to act on, not here as settled history.
 *
 * All four history lists sit in an equal-width two-column grid (wrapping to
 * two rows), not stacked in one column -- same never-equal-confidence
 * separation DR/multi-disease/glaucoma/cataract get everywhere else they'd
 * otherwise sit close together (doctor-case-view.tsx, the queue page's own
 * four sections), just side by side instead of one above the other. Each
 * entry is a small single-row log item (PatientCaseItem / PatientScreeningItem
 * / PatientGlaucomaItem / PatientCataractItem), not a full QueueCard -- this
 * is a settled record to skim, not a worklist to act on. */
export default async function DoctorPatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // `id` is the patient's User.id (TRANSITIONAL, redesign step 3); the
  // chart fields come from their Patient record.
  const patient = await prisma.user.findFirst({ where: { id, role: "patient" }, include: { patient: true } });
  if (!patient) notFound();
  const chart = patient.patient;

  const [reviewedScans, reviewedScreenings, reviewedGlaucomaScreenings, reviewedCataractScreenings] =
    await Promise.all([
      prisma.scan.findMany({
        where: { userId: id, doctorReview: { isNot: null } },
        orderBy: { createdAt: "desc" },
        include: { doctorReview: { include: { doctor: { select: { fullName: true } } } } },
      }),
      prisma.multidiseaseScreening.findMany({
        where: { userId: id, screeningReview: { isNot: null } },
        orderBy: { createdAt: "desc" },
        include: { screeningReview: { include: { doctor: { select: { fullName: true } } } } },
      }),
      prisma.glaucomaScreening.findMany({
        where: { userId: id, glaucomaReview: { isNot: null } },
        orderBy: { createdAt: "desc" },
        include: { glaucomaReview: { include: { doctor: { select: { fullName: true } } } } },
      }),
      prisma.cataractScreening.findMany({
        where: { userId: id, cataractReview: { isNot: null } },
        orderBy: { createdAt: "desc" },
        include: { cataractReview: { include: { doctor: { select: { fullName: true } } } } },
      }),
    ]);

  return (
    <>
      <PatientProfileView
        patient={{
          id: patient.id,
          patientCode: chart?.patientCode ?? null,
          fullName: chart?.fullName ?? patient.fullName,
          email: patient.email,
          phone: chart?.phone ?? null,
          gender: chart?.gender ?? null,
          dateOfBirth: chart?.dateOfBirth ? chart.dateOfBirth.toISOString() : null,
          nationalId: chart?.nationalId ?? null,
          address: chart?.address ?? null,
          occupation: chart?.occupation ?? null,
          bloodType: chart?.bloodType ?? null,
          emergencyContactName: chart?.emergencyContactName ?? null,
          emergencyContactPhone: chart?.emergencyContactPhone ?? null,
          medicalHistory: chart?.medicalHistory ?? null,
          insuranceNumber: chart?.insuranceNumber ?? null,
          allergies: chart?.allergies ?? null,
          createdAt: patient.createdAt.toISOString(),
        }}
      />

      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Lịch sử chẩn đoán</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Chỉ gồm các ca đã được bác sĩ chốt.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3 py-1 text-xs text-muted-foreground shadow-xs">
          Tổng
          <span className="font-mono font-semibold text-foreground">
            {reviewedScans.length + reviewedScreenings.length + reviewedGlaucomaScreenings.length + reviewedCataractScreenings.length}
          </span>
          ca
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
            <h3 className="flex items-center gap-3 text-sm font-semibold text-foreground">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-deep/10 text-teal-deep">
                <Stethoscope className="h-4 w-4" strokeWidth={1.75} />
              </span>
              Võng mạc tiểu đường
            </h3>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground">{reviewedScans.length} ca</span>
          </div>
          {reviewedScans.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Chưa có ca nào được bác sĩ chốt.</p>
          ) : (
            <div className="flex flex-col divide-y divide-border/60">
              {reviewedScans.map((scan) => (
                <PatientCaseItem
                  key={scan.id}
                  scan={{
                    id: scan.id,
                    grade: scan.doctorReview!.doctorGrade,
                    aiGrade: scan.grade,
                    followUp: scan.doctorReview!.followUp,
                    doctorName: scan.doctorReview!.doctor.fullName,
                    reviewedAt: scan.doctorReview!.updatedAt.toISOString(),
                  }}
                />
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
            <h3 className="flex items-center gap-3 text-sm font-semibold text-foreground">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gold-deep/10 text-gold-deep">
                <Microscope className="h-4 w-4" strokeWidth={1.75} />
              </span>
              Đa bệnh (thử nghiệm)
            </h3>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground">{reviewedScreenings.length} ca</span>
          </div>
          {reviewedScreenings.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Chưa có lượt sàng lọc nào được bác sĩ chốt.</p>
          ) : (
            <div className="flex flex-col divide-y divide-border/60">
              {reviewedScreenings.map((screening) => (
                <PatientScreeningItem
                  key={screening.id}
                  screening={{
                    id: screening.id,
                    confirmedLabels: screening.screeningReview!.confirmedLabels as DiseaseLabel[],
                    recommendation: screening.screeningReview!.recommendation,
                    doctorName: screening.screeningReview!.doctor.fullName,
                    reviewedAt: screening.screeningReview!.updatedAt.toISOString(),
                  }}
                />
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
            <h3 className="flex items-center gap-3 text-sm font-semibold text-foreground">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-deep/10 text-teal-deep">
                <Eye className="h-4 w-4" strokeWidth={1.75} />
              </span>
              Tăng nhãn áp
            </h3>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground">{reviewedGlaucomaScreenings.length} ca</span>
          </div>
          {reviewedGlaucomaScreenings.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Chưa có lượt sàng lọc nào được bác sĩ chốt.</p>
          ) : (
            <div className="flex flex-col divide-y divide-border/60">
              {reviewedGlaucomaScreenings.map((screening) => (
                <PatientGlaucomaItem
                  key={screening.id}
                  screening={{
                    id: screening.id,
                    confirmedLabel: screening.glaucomaReview!.confirmedLabel,
                    followUp: screening.glaucomaReview!.followUp,
                    doctorName: screening.glaucomaReview!.doctor.fullName,
                    reviewedAt: screening.glaucomaReview!.updatedAt.toISOString(),
                  }}
                />
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
            <h3 className="flex items-center gap-3 text-sm font-semibold text-foreground">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sev-1/10 text-sev-1">
                <ScanFace className="h-4 w-4" strokeWidth={1.75} />
              </span>
              Đục thủy tinh thể
            </h3>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground">{reviewedCataractScreenings.length} ca</span>
          </div>
          {reviewedCataractScreenings.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">Chưa có lượt sàng lọc nào được bác sĩ chốt.</p>
          ) : (
            <div className="flex flex-col divide-y divide-border/60">
              {reviewedCataractScreenings.map((screening) => (
                <PatientCataractItem
                  key={screening.id}
                  screening={{
                    id: screening.id,
                    confirmedLabel: screening.cataractReview!.confirmedLabel,
                    followUp: screening.cataractReview!.followUp,
                    doctorName: screening.cataractReview!.doctor.fullName,
                    reviewedAt: screening.cataractReview!.updatedAt.toISOString(),
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
