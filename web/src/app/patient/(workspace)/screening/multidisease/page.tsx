import { Suspense } from "react";

import { requirePatientPage } from "@/lib/server/auth/page-guards";
import { MultidiseaseScreen } from "@/components/screening/multidisease/multidisease-screen";

/** Patient multi-disease screening -- same MultidiseaseScreen as the guest
 * /multidisease, inside the patient workspace layout. Guarded server-side. */
export default async function PatientMultidiseaseScreeningPage() {
  await requirePatientPage();
  return (
    <Suspense fallback={null}>
      <MultidiseaseScreen embedded />
    </Suspense>
  );
}
