import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";

/** The active medication catalogue (danh mục thuốc) -- small enough to send
 * whole; the conclusion page filters it client-side. */
export async function GET() {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;

  const medications = await prisma.medication.findMany({
    where: { isActive: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      activeIngredient: true,
      strength: true,
      form: true,
      unit: true,
      category: true,
      defaultDosage: true,
    },
  });
  return NextResponse.json({ medications });
}
