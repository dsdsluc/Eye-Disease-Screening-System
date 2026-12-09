"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";

import { PatientHeader } from "@/components/patient/layout/patient-header";
import { EdgeDrawer } from "@/components/screening/shared/edge-drawer";
import { OtherServicesContent } from "@/components/screening/shared/other-services";

/** Patient workspace layout (/patient/history, /patient/account): a top
 * PatientHeader plus the screening pages in a "Sàng lọc" edge drawer --
 * replaces the old per-page AppNavCard sidebar / mobile AppHeader /
 * floating Home button. A route group, so URLs stay /patient/... and
 * /patient/setup (first-login form) is left out on purpose. */
export default function PatientWorkspaceLayout({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Screening pages bring their own left-edge drawer (Chú thích / Khám
  // thêm); two tabs on the same edge would collide.
  const onScreening = usePathname().startsWith("/patient/screening/");

  return (
    // Faintly warm canvas so the white cards lift off the page (dashboard
    // convention) instead of white-on-white.
    <div className="flex flex-1 flex-col bg-[#faf8f4]">
      <PatientHeader />
      {children}
      {!onScreening && (
        <EdgeDrawer open={drawerOpen} onOpenChange={setDrawerOpen} label="Sàng lọc">
          <OtherServicesContent title="Các dịch vụ sàng lọc" forPatient />
        </EdgeDrawer>
      )}
    </div>
  );
}
