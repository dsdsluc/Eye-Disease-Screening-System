import { redirectPatientTo } from "@/lib/server/auth/page-guards";
import { DrScreen } from "@/components/screening/dr/dr-screen";

/** Guest DR screening. A signed-in patient is redirected server-side
 * (no flash of this page) to /patient/screening/dr -- the same DrScreen,
 * inside the patient workspace. */
export default async function UploadPage() {
  await redirectPatientTo("/patient/screening/dr");
  return <DrScreen />;
}
