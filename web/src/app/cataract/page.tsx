import { redirectPatientTo } from "@/lib/server/auth/page-guards";
import { CataractScreen } from "@/components/screening/cataract/cataract-screen";

/** Guest cataract screening. A signed-in patient is redirected server-side
 * (no flash of this page) to /patient/screening/cataract -- the same CataractScreen,
 * inside the patient workspace. */
export default async function CataractPage() {
  await redirectPatientTo("/patient/screening/cataract");
  return <CataractScreen />;
}
