import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireUser } from "@/lib/server/auth/guards";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const screenings = await prisma.glaucomaScreening.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { glaucomaReview: { include: { doctor: { select: { fullName: true } } } } },
  });

  return NextResponse.json({
    screenings: screenings.map((s) => ({
      id: s.id,
      multidiseaseScreeningId: s.multidiseaseScreeningId,
      filename: s.filename,
      cloudUrl: s.cloudUrl,
      label: s.label,
      probGlaucoma: s.probGlaucoma,
      opticDiscCenter: s.opticDiscCenter,
      modelVersion: s.modelVersion,
      createdAt: s.createdAt,
      // Closes the patient <-> doctor loop, same convention as /api/scans's
      // own doctorReview field.
      doctorReview: s.glaucomaReview
        ? {
            doctorName: s.glaucomaReview.doctor.fullName,
            confirmedLabel: s.glaucomaReview.confirmedLabel,
            note: s.glaucomaReview.note,
            followUp: s.glaucomaReview.followUp,
            updatedAt: s.glaucomaReview.updatedAt,
          }
        : null,
    })),
  });
}
