import { notFound } from "next/navigation";

import { MultidiseaseCaseDetail } from "@/components/doctor/workspace/multidisease/multidisease-case-detail";
import { getMultiCase } from "@/lib/server/doctor/workspace-cases";

/** One sàng lọc đa bệnh case in the workspace. */
export default async function DoctorMultidiseaseCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getMultiCase(id);
  if (!c) notFound();
  return <MultidiseaseCaseDetail c={c} />;
}
