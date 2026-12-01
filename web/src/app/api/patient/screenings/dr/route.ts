import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireUser } from "@/lib/server/auth/guards";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const scans = await prisma.scan.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { doctorReview: { include: { doctor: { select: { fullName: true } } } } },
  });

  return NextResponse.json({
    scans: scans.map((s) => ({
      imageId: s.id,
      filename: s.filename,
      cloudUrl: s.cloudUrl,
      status: "done" as const,
      createdAt: s.createdAt,
      grade: s.grade,
      score: s.score,
      qualityLabel: s.qualityLabel,
      backboneScores: s.backboneScores,
      // Closes the patient <-> doctor loop (previously only DoctorReview
      // existed with no patient-facing read path at all -- InsightRail's
      // "Đánh giá của bác sĩ" was a static placeholder, plans/plan_web.txt).
      // null when nobody has chốt this scan yet -- same "reviewed or not"
      // signal ScanCard needs to decide whether to show a badge at all.
      doctorReview: s.doctorReview
        ? {
            doctorName: s.doctorReview.doctor.fullName,
            doctorGrade: s.doctorReview.doctorGrade,
            note: s.doctorReview.note,
            followUp: s.doctorReview.followUp,
            updatedAt: s.doctorReview.updatedAt,
          }
        : null,
    })),
  });
}
