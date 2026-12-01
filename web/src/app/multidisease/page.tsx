import { Suspense } from "react";

import { redirectPatientTo } from "@/lib/server/auth/page-guards";
import { MultidiseaseScreen } from "@/components/screening/multidisease/multidisease-screen";

/** Guest multi-disease screening. A signed-in patient is redirected
 * server-side to /patient/screening/multidisease (keeping `?focus=`).
 * MultidiseaseScreen reads `?focus=` via useSearchParams, which needs a
 * Suspense boundary. */
export default async function MultidiseasePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { focus } = await searchParams;
  const keep = typeof focus === "string" && focus ? `?focus=${encodeURIComponent(focus)}` : "";
  await redirectPatientTo(`/patient/screening/multidisease${keep}`);
  return (
    <Suspense fallback={null}>
      <MultidiseaseScreen />
    </Suspense>
  );
}
