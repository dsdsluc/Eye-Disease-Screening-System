import { GlaucomaWorkspace } from "@/components/doctor/workspace/glaucoma/glaucoma-workspace";
import { listGlaucomaCases } from "@/lib/server/doctor/workspace-cases";

/** Workspace tăng nhãn áp -- every result of this model (GlaucomaScreening + GlaucomaReview + the
 * patient chart), newest first. */
export default async function DoctorGlaucomaWorkspacePage() {
  const cases = await listGlaucomaCases();
  return <GlaucomaWorkspace cases={cases} />;
}
