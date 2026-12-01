import { MultidiseaseWorkspace } from "@/components/doctor/workspace/multidisease/multidisease-workspace";
import { listMultiCases } from "@/lib/server/doctor/workspace-cases";

/** Workspace sàng lọc đa bệnh -- every result of this model (MultidiseaseScreening + ScreeningReview + the
 * patient chart), newest first. */
export default async function DoctorMultidiseaseWorkspacePage() {
  const cases = await listMultiCases();
  return <MultidiseaseWorkspace cases={cases} />;
}
