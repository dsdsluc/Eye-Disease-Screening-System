import { requirePatientPage } from "@/lib/server/auth/page-guards";
import { DrScreen } from "@/components/screening/dr/dr-screen";

/** Patient DR screening -- same DrScreen as the guest route, inside the
 * patient workspace layout (PatientHeader). Guarded server-side. */
export default async function PatientDrScreenPage() {
  await requirePatientPage();
  return <DrScreen embedded />;
}
