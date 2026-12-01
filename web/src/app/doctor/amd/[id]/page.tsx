import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/server/db/prisma";
import type { AmdLabel } from "@/lib/screening/amd";
import { DoctorAmdView } from "@/components/doctor/case-view/doctor-amd-view";

/** Doctor-side detail of one AMD screening -- the AMD counterpart of
 * /doctor/glaucoma/[id]. Opened from a lượt khám ("Xem chi tiết", ?from=). */
export default async function DoctorAmdScreeningPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const { from } = await searchParams;

  const screening = await prisma.amdScreening.findUnique({
    where: { id },
    include: { user: { select: { fullName: true } } },
  });
  if (!screening) notFound();

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-border pb-7">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{screening.user.fullName}</h1>
        <Link
          href={from ? `/doctor/encounters/${from}` : "/doctor/queue"}
          className="font-condensed text-xs uppercase tracking-wider text-muted-foreground transition-colors hover:text-teal-deep"
        >
          {from ? "← Quay lại lượt khám" : "← Về hàng đợi"}
        </Link>
      </div>

      <DoctorAmdView
        caseId={screening.id}
        result={{
          label: screening.label as AmdLabel,
          probAmd: screening.probAmd,
          modelVersion: screening.modelVersion,
          isExperimental: true,
          cloudUrl: screening.cloudUrl,
        }}
      />
    </>
  );
}
