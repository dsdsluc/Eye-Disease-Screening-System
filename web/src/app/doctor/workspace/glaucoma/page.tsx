import { GlaucomaWorkspace } from "@/components/doctor/workspace/glaucoma/glaucoma-workspace";
import { listGlaucomaCases } from "@/lib/server/doctor/workspace-cases";
import { DoctorPageHeader } from "@/components/doctor/layout/doctor-page-header";

/** Workspace tăng nhãn áp -- every result of this model (GlaucomaScreening + GlaucomaReview + the
 * patient chart), newest first. */
export default async function DoctorGlaucomaWorkspacePage() {
  const cases = await listGlaucomaCases();
  return (
    <>
      <DoctorPageHeader
        title="Khu tăng nhãn áp"
        description="Kết quả sàng lọc glaucoma sau bước tự khoanh vùng đĩa thị — xác nhận từng ca."
      />
      <GlaucomaWorkspace cases={cases} />
    </>
  );
}
