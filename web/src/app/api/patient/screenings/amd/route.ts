import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireUser } from "@/lib/server/auth/guards";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const screenings = await prisma.amdScreening.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    screenings: screenings.map((s) => ({
      id: s.id,
      filename: s.filename,
      cloudUrl: s.cloudUrl,
      label: s.label,
      probAmd: s.probAmd,
      modelVersion: s.modelVersion,
      createdAt: s.createdAt,
    })),
  });
}
