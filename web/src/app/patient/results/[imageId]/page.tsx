"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Microscope } from "lucide-react";

import { getScan, GRADE_COLORS, GRADE_EXPLANATIONS, type ScanResult } from "@/lib/screening/dr";
import { screenExistingScan } from "@/lib/screening/multidisease";
import { ResultDetailShell } from "@/components/patient/layout/result-detail-shell";
import { ScanResultPanel } from "@/components/screening/dr/scan-result-panel";
import { Button } from "@/components/ui/button";

export default function ResultsPage(props: PageProps<"/patient/results/[imageId]">) {
  const { imageId } = use(props.params);
  const router = useRouter();

  const [scan, setScan] = useState<ScanResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showTechnical, setShowTechnical] = useState(false);
  const [screening, setScreening] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getScan(imageId)
      .then((s) => {
        if (!cancelled) setScan(s);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Không tìm thấy ảnh.");
      });
    return () => {
      cancelled = true;
    };
  }, [imageId]);

  const isFailed = scan?.status === "failed" || !!loadError;
  const result = scan && scan.status === "done" ? scan : null;
  const gradeColor = result ? GRADE_COLORS[result.grade] : "var(--color-border)";

  // plans/plan_multidisease.txt section 4.3: re-screen this same photo for
  // the 8-class multi-disease model instead of asking for it again --
  // /api/multidisease re-fetches the image server-side from this scan's own
  // Cloudinary URL. Navigates straight to the new screening's own detail
  // page rather than rendering a second result inline here (that's a
  // different model with a different confidence level -- plan section 2 --
  // so it gets its own page, not a second panel bolted onto this one).
  async function handleScreenMultidisease() {
    setScreenError(null);
    setScreening(true);
    try {
      const screened = await screenExistingScan(imageId);
      if (screened.id) {
        router.push(`/patient/multidisease/${screened.id}`);
        return;
      }
      setScreenError("Không lưu được kết quả, vui lòng thử lại.");
    } catch (e) {
      setScreenError(e instanceof Error ? e.message : "Không thể sàng lọc thêm, thử lại nhé.");
    } finally {
      setScreening(false);
    }
  }

  return (
    <ResultDetailShell
      title="Võng mạc tiểu đường"
      rescreenHref="/patient/screening/dr"
      loaded={!!result}
      error={isFailed ? (scan?.error ?? loadError ?? "Có lỗi xảy ra trong lúc xử lý ảnh.") : null}
      pendingLabel="Đang phân tích…"
    >
      {result && (
        <ScanResultPanel
          imageUrl={scan?.cloudUrl}
          imageAlt="Ảnh đáy mắt đã tải lên"
          imagePriority
          gradeColor={gradeColor}
          grade={result.grade}
          explanation={GRADE_EXPLANATIONS[result.grade]}
          backboneScores={result.backboneScores}
          doctorReview={result.doctorReview}
          showTechnical={showTechnical}
          onToggleTechnical={() => setShowTechnical((v) => !v)}
          actionsLeft={
            <div className="flex flex-col gap-1.5">
              <Button variant="outline" onClick={handleScreenMultidisease} disabled={screening}>
                <Microscope className="h-4 w-4" data-icon="inline-start" />
                {screening ? "Đang sàng lọc…" : "Sàng lọc thêm các bệnh khác"}
              </Button>
              {screenError && <p className="text-xs text-sev-4">{screenError}</p>}
            </div>
          }
        />
      )}
    </ResultDetailShell>
  );
}
