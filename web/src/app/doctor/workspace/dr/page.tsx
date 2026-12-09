import { DrWorkspace } from "@/components/doctor/workspace/dr/dr-workspace";
import { listDrCases } from "@/lib/server/doctor/workspace-cases";
import { DoctorPageHeader } from "@/components/doctor/layout/doctor-page-header";

/** Workspace võng mạc tiểu đường -- every result of this model (Scan + DoctorReview + the
 * patient chart), newest first. */
export default async function DoctorDrWorkspacePage() {
  const cases = await listDrCases();
  return (
    <>
      <DoctorPageHeader
        title="Khu võng mạc tiểu đường"
        description="Mọi kết quả phân độ 0–4 của ensemble — lọc theo mức độ, trạng thái và mở từng ca để chốt."
      />
      <DrWorkspace cases={cases} />
    </>
  );
}
