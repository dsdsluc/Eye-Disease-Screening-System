import { notFound } from "next/navigation";

import { CataractCaseDetail } from "@/components/doctor/workspace/cataract/cataract-case-detail";
import { getCataractCase } from "@/lib/server/doctor/workspace-cases";

/** One đục thủy tinh thể case in the workspace. */
export default async function DoctorCataractCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getCataractCase(id);
  if (!c) notFound();
  return <CataractCaseDetail c={c} />;
}
