import { notFound } from "next/navigation";

import { DrCaseDetail } from "@/components/doctor/workspace/dr/dr-case-detail";
import { getDrCase } from "@/lib/server/doctor/workspace-cases";

/** One võng mạc tiểu đường case in the workspace. */
export default async function DoctorDrCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getDrCase(id);
  if (!c) notFound();
  return <DrCaseDetail c={c} />;
}
