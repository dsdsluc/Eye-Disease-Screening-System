import { MultidiseaseWorkspace } from "@/components/doctor/workspace/multidisease/multidisease-workspace";
import { listMultiCases } from "@/lib/server/doctor/workspace-cases";
import { DoctorPageHeader } from "@/components/doctor/layout/doctor-page-header";

/** Workspace sàng lọc đa bệnh -- every result of this model (MultidiseaseScreening + ScreeningReview + the
 * patient chart), newest first. */
export default async function DoctorMultidiseaseWorkspacePage() {
  const cases = await listMultiCases();
  return (
    <>
      <DoctorPageHeader
        title="Khu sàng lọc đa bệnh"
        description="Kết quả 8 nhóm bệnh từ một ảnh đáy mắt (thử nghiệm) — đối chiếu và xác nhận nhãn."
      />
      <MultidiseaseWorkspace cases={cases} />
    </>
  );
}
