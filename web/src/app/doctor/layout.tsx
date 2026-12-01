import { Suspense } from "react";

import { prisma } from "@/lib/server/db/prisma";
import { DoctorWorkspaceHeader } from "@/components/doctor/layout/doctor-workspace-header";
import { DoctorModelSidebar } from "@/components/doctor/layout/doctor-model-sidebar";
import { DoctorMain } from "@/components/doctor/layout/doctor-main";

/** Doctor workspace layout: a full-width DoctorWorkspaceHeader (Tổng quan /
 * Hàng chờ / Bệnh nhân / Ca mới + account menu), then a docked, collapsible
 * "Khu làm việc" sidebar (one workspace per disease model with its
 * pending-review count) next to the page content.
 *
 * Still PUBLIC (no role gate), as before this layout change -- the role
 * check is separate follow-up work (qc1/founds.txt). */
export default async function DoctorLayout({ children }: { children: React.ReactNode }) {
  // Pending = online screenings (no lượt khám) with no doctor review yet --
  // the "Ca online" counts.
  const [dr, multidisease, glaucoma, cataract, amd] = await Promise.all([
    prisma.scan.count({ where: { doctorReview: null, encounterId: null } }),
    prisma.multidiseaseScreening.count({ where: { screeningReview: null, encounterId: null } }),
    prisma.glaucomaScreening.count({ where: { glaucomaReview: null, encounterId: null } }),
    prisma.cataractScreening.count({ where: { cataractReview: null, encounterId: null } }),
    prisma.amdScreening.count({ where: { amdReview: null, encounterId: null } }),
  ]);

  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      <DoctorWorkspaceHeader />
      <div className="flex flex-1 items-start">
        {/* useSearchParams inside -> Suspense boundary */}
        <Suspense fallback={null}>
          <DoctorModelSidebar pending={{ dr, multidisease, glaucoma, cataract, amd }} />
        </Suspense>
        <DoctorMain>{children}</DoctorMain>
      </div>
    </div>
  );
}
