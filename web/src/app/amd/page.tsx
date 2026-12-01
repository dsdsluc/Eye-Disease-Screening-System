import { redirectPatientTo } from "@/lib/server/auth/page-guards";
import { AmdScreen } from "@/components/screening/amd/amd-screen";

/** Guest AMD screening. A signed-in patient is redirected server-side
 * (no flash of this page) to /patient/screening/amd -- the same AmdScreen,
 * inside the patient workspace. */
export default async function AmdPage() {
  await redirectPatientTo("/patient/screening/amd");
  return <AmdScreen />;
}
