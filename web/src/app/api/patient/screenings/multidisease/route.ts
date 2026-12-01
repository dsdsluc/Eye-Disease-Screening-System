import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireUser } from "@/lib/server/auth/guards";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const screenings = await prisma.multidiseaseScreening.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { screeningReview: { include: { doctor: { select: { fullName: true } } } } },
  });

  return NextResponse.json({
    screenings: screenings.map((s) => ({
      id: s.id,
      filename: s.filename,
      cloudUrl: s.cloudUrl,
      topLabel: s.topLabel,
      topProb: s.topProb,
      probs: s.probs,
      modelVersion: s.modelVersion,
      createdAt: s.createdAt,
      // Closes the patient <-> doctor loop, same convention as /api/scans's
      // own doctorReview field.
      doctorReview: s.screeningReview
        ? {
            doctorName: s.screeningReview.doctor.fullName,
            confirmedLabels: s.screeningReview.confirmedLabels,
            recommendation: s.screeningReview.recommendation,
            note: s.screeningReview.note,
            updatedAt: s.screeningReview.updatedAt,
          }
        : null,
    })),
  });
}
