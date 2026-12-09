"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getMultidiseaseScreening, type MultiDiseaseDetail } from "@/lib/screening/multidisease";
import { analyzeGlaucomaFromScreening, type GlaucomaResult } from "@/lib/screening/glaucoma";
import { ResultDetailShell } from "@/components/patient/layout/result-detail-shell";
import { MultidiseaseResultPanel } from "@/components/screening/multidisease/result-panel";
import { GlaucomaResultDialog } from "@/components/screening/glaucoma/glaucoma-result-dialog";
import { AnalysisDialog, type AnalysisPhase } from "@/components/screening/shared/analysis-dialog";

/** The multi-disease equivalent of /results/[imageId] -- reached only by
 * clicking a saved entry in /history's "Sàng lọc đa bệnh" section (this
 * feature has no anonymous-persisted flow, so there's no other way in).
 * Same shell as the DR results page: a loading/failed ScopeFrame state,
 * then the full result panel once loaded. `onReset` here means "start a
 * new screen" (navigate to /multidisease) rather than clearing local
 * state, since MultidiseaseResultPanel doesn't know it's being reused for
 * a saved result instead of a just-finished one. */
export default function MultidiseaseResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [screening, setScreening] = useState<MultiDiseaseDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Glaucoma deep-dive (plans/plan_glaucoma.txt) -- same as /multidisease's
  // own state, but there's no File here (this page only ever has a saved
  // screening's cloudUrl), so the API call reuses that image server-side
  // instead (lib/glaucoma.ts's analyzeGlaucomaFromScreening).
  const [glaucomaPhase, setGlaucomaPhase] = useState<AnalysisPhase>("idle");
  const [glaucomaError, setGlaucomaError] = useState<string | null>(null);
  const [glaucomaResult, setGlaucomaResult] = useState<GlaucomaResult | null>(null);

  const runGlaucomaAnalysis = useCallback(async () => {
    setGlaucomaError(null);
    setGlaucomaResult(null);
    setGlaucomaPhase("processing");
    try {
      const analyzed = await analyzeGlaucomaFromScreening(id);
      setGlaucomaPhase("idle");
      setGlaucomaResult(analyzed);
    } catch (e) {
      setGlaucomaError(e instanceof Error ? e.message : "Có lỗi xảy ra, thử lại nhé.");
      setGlaucomaPhase("error");
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    getMultidiseaseScreening(id)
      .then((s) => {
        if (!cancelled) setScreening(s);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Không tìm thấy kết quả.");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  return (
    <ResultDetailShell
      title="Sàng lọc đa bệnh"
      rescreenHref="/patient/screening/multidisease"
      loaded={!!screening}
      error={loadError}
      extra={
        <>
          <AnalysisDialog
            phase={glaucomaPhase}
            error={glaucomaError}
            previewUrl={screening?.cloudUrl ?? null}
            onRetry={runGlaucomaAnalysis}
            onChooseAnother={() => setGlaucomaPhase("idle")}
          />
          <GlaucomaResultDialog
            result={glaucomaResult}
            imageUrl={screening?.cloudUrl}
            imageAlt="Ảnh đáy mắt đã sàng lọc"
            onOpenChange={(open) => !open && setGlaucomaResult(null)}
          />
        </>
      }
    >
      {screening && (
        <MultidiseaseResultPanel
          imageUrl={screening.cloudUrl}
          imageAlt="Ảnh đáy mắt đã sàng lọc"
          result={screening}
          onReset={() => router.push("/patient/screening/multidisease")}
          onAnalyzeGlaucoma={runGlaucomaAnalysis}
        />
      )}
    </ResultDetailShell>
  );
}
