import { requirePatientPage } from "@/lib/server/auth/page-guards";
import { GlaucomaScreen } from "@/components/screening/glaucoma/glaucoma-screen";

/** Patient glaucoma screening -- same GlaucomaScreen as the guest route, inside the
 * patient workspace layout (PatientHeader). Guarded server-side. */
export default async function PatientGlaucomaScreenPage() {
  await requirePatientPage();
  return <GlaucomaScreen embedded />;
}
