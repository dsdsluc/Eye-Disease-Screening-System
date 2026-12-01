import { notFound } from "next/navigation";

import { GlaucomaCaseDetail } from "@/components/doctor/workspace/glaucoma/glaucoma-case-detail";
import { getGlaucomaCase } from "@/lib/server/doctor/workspace-cases";

/** One tăng nhãn áp case in the workspace. */
export default async function DoctorGlaucomaCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getGlaucomaCase(id);
  if (!c) notFound();
  return <GlaucomaCaseDetail c={c} />;
}
