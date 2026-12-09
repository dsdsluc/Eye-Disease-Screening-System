"use client";

import { Focus } from "lucide-react";

import type { AmdResult } from "@/lib/screening/amd";
import { AmdResultPanel } from "@/components/screening/amd/amd-result-panel";
import { AmdConfirmationForm } from "@/components/doctor/review/amd-confirmation-form";

/** Doctor-facing view of an AMD screening -- same shape as
 * DoctorGlaucomaView: the patient-facing result panel, then the doctor's
 * confirmation form. */
export function DoctorAmdView({ result, caseId }: { result: AmdResult; caseId: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2.5 rounded-2xl border border-sev-3/30 bg-sev-3/10 px-5 py-3.5 text-sm text-sev-3">
        <Focus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        Sàng lọc thoái hóa điểm vàng (thử nghiệm) — không thay thế OCT hay khám chuyên khoa.
      </div>
      <div className="relative isolate overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)]">
        <AmdResultPanel imageUrl={result.cloudUrl} imageAlt="Ảnh đáy mắt đã sàng lọc" result={result} onReset={() => {}} showReset={false} />
      </div>
      <AmdConfirmationForm aiLabel={result.label} caseId={caseId} />
    </div>
  );
}
