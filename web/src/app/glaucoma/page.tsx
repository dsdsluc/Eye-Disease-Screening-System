import { redirectPatientTo } from "@/lib/server/auth/page-guards";
import { GlaucomaScreen } from "@/components/screening/glaucoma/glaucoma-screen";

/** Guest glaucoma screening. A signed-in patient is redirected server-side
 * (no flash of this page) to /patient/screening/glaucoma -- the same GlaucomaScreen,
 * inside the patient workspace. */
export default async function GlaucomaPage() {
  await redirectPatientTo("/patient/screening/glaucoma");
  return <GlaucomaScreen />;
}
