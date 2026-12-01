import { DrWorkspace } from "@/components/doctor/workspace/dr/dr-workspace";
import { listDrCases } from "@/lib/server/doctor/workspace-cases";

/** Workspace võng mạc tiểu đường -- every result of this model (Scan + DoctorReview + the
 * patient chart), newest first. */
export default async function DoctorDrWorkspacePage() {
  const cases = await listDrCases();
  return <DrWorkspace cases={cases} />;
}
