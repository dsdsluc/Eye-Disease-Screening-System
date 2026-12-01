import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireUser } from "@/lib/server/auth/guards";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const screenings = await prisma.cataractScreening.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { cataractReview: { include: { doctor: { select: { fullName: true } } } } },
  });

  return NextResponse.json({
    screenings: screenings.map((s) => ({
      id: s.id,
      filename: s.filename,
      cloudUrl: s.cloudUrl,
      label: s.label,
      probCataract: s.probCataract,
      eyeCropApplied: s.eyeCropApplied,
      modelVersion: s.modelVersion,
      createdAt: s.createdAt,
      // Closes the patient <-> doctor loop, same convention as /api/scans's
      // own doctorReview field.
      doctorReview: s.cataractReview
        ? {
            doctorName: s.cataractReview.doctor.fullName,
            confirmedLabel: s.cataractReview.confirmedLabel,
            note: s.cataractReview.note,
            followUp: s.cataractReview.followUp,
            updatedAt: s.cataractReview.updatedAt,
          }
        : null,
    })),
  });
}
