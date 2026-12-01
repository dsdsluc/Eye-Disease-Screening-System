import { requirePatientPage } from "@/lib/server/auth/page-guards";
import { CataractScreen } from "@/components/screening/cataract/cataract-screen";

/** Patient cataract screening -- same CataractScreen as the guest route, inside the
 * patient workspace layout (PatientHeader). Guarded server-side. */
export default async function PatientCataractScreenPage() {
  await requirePatientPage();
  return <CataractScreen embedded />;
}
