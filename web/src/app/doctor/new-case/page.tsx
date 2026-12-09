import { NewCaseWizard } from "@/components/doctor/encounter/new-case-wizard";
import { DoctorPageHeader } from "@/components/doctor/layout/doctor-page-header";

/** "Ca mới" -- doctor-initiated intake for a patient who isn't self-serving
 * through /upload. Real end to end: submitting POSTs to /api/doctor/new-case
 * (NewCaseWizard's own comment has the full flow), which creates both the
 * walk-in patient User row and their first Scan, then navigates to the real
 * case page -- not a UI-only mock. */
export default function DoctorNewCasePage() {
  return (
    <>
      <DoctorPageHeader
        title="Ca mới"
        description="Mở một lượt khám tại cơ sở trong 3 bước — bệnh nhân, lâm sàng, xác nhận."
      />
      <NewCaseWizard />
    </>
  );
}
