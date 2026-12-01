import { CataractWorkspace } from "@/components/doctor/workspace/cataract/cataract-workspace";
import { listCataractCases } from "@/lib/server/doctor/workspace-cases";

/** Workspace đục thủy tinh thể -- every result of this model (CataractScreening + CataractReview + the
 * patient chart), newest first. */
export default async function DoctorCataractWorkspacePage() {
  const cases = await listCataractCases();
  return <CataractWorkspace cases={cases} />;
}
