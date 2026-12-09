import { CataractWorkspace } from "@/components/doctor/workspace/cataract/cataract-workspace";
import { listCataractCases } from "@/lib/server/doctor/workspace-cases";
import { DoctorPageHeader } from "@/components/doctor/layout/doctor-page-header";

/** Workspace đục thủy tinh thể -- every result of this model (CataractScreening + CataractReview + the
 * patient chart), newest first. */
export default async function DoctorCataractWorkspacePage() {
  const cases = await listCataractCases();
  return (
    <>
      <DoctorPageHeader
        title="Khu đục thủy tinh thể"
        description="Kết quả từ ảnh chụp mắt ngoài — kiểm tra vùng mắt đã cắt và xác nhận."
      />
      <CataractWorkspace cases={cases} />
    </>
  );
}
