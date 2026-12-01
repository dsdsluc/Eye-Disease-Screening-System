import { requirePatientPage } from "@/lib/server/auth/page-guards";
import { AmdScreen } from "@/components/screening/amd/amd-screen";

/** Patient AMD screening -- same AmdScreen as the guest route, inside the
 * patient workspace layout (PatientHeader). Guarded server-side. */
export default async function PatientAmdScreenPage() {
  await requirePatientPage();
  return <AmdScreen embedded />;
}
