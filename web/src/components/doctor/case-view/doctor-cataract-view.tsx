"use client";

import { useRouter } from "next/navigation";
import { ScanFace } from "lucide-react";

import { CataractResultPanel } from "@/components/screening/cataract/cataract-result-panel";
import { CataractConfirmationForm } from "@/components/doctor/review/cataract-confirmation-form";
import type { CataractResult } from "@/lib/screening/cataract";

/** Doctor-facing view of a cataract specialist screening -- the cataract
 * equivalent of DoctorGlaucomaView. sev-1 accent, same color this feature
 * uses everywhere else (OtherModelsNav's cataract badge, CataractResultPanel
 * itself) -- a solid, not dashed, border: unlike multidisease's ~62%
 * baseline, cataract isn't framed as "thử nghiệm" in its own patient-facing
 * copy either (config/cataract/config.json's caveats are handled by never
 * surfacing the training accuracy number, not by a dashed-border warning
 * treatment). */
export function DoctorCataractView({ result, caseId }: { result: CataractResult; caseId: string }) {
  const router = useRouter();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2.5 rounded-2xl border border-sev-1/30 bg-sev-1/10 px-5 py-3.5 text-sm text-sev-1">
        <ScanFace className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        Sàng lọc đục thủy tinh thể -- ảnh cận mặt/mắt, mô hình chuyên biệt, không thay thế khám chuyên khoa.
      </div>
      <div className="relative isolate overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)]">
        <CataractResultPanel
          imageUrl={result.cloudUrl}
          imageAlt="Ảnh đã sàng lọc"
          result={result}
          onReset={() => router.push("/doctor/queue")}
          resetLabel="← Về hàng đợi"
        />
      </div>
      <CataractConfirmationForm aiLabel={result.label} caseId={caseId} />
    </div>
  );
}
