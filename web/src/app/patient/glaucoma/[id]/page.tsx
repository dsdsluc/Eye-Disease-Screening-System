"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getGlaucomaScreening, type GlaucomaDetail } from "@/lib/screening/glaucoma";
import { ResultDetailShell } from "@/components/patient/layout/result-detail-shell";
import { GlaucomaResultPanel } from "@/components/screening/glaucoma/glaucoma-result-panel";

/** The glaucoma equivalent of /multidisease/[id] -- reached only from
 * /history's "Sàng lọc tăng nhãn áp" section (this feature has no
 * anonymous-persisted flow, so there's no other way in). Same shell as the
 * multidisease saved-result page: a loading/failed ScopeFrame state, then
 * the full result panel once loaded. `onReset` here means "start a new
 * screen" (navigate to /glaucoma) rather than clearing local state, since
 * GlaucomaResultPanel doesn't know it's being reused for a saved result
 * instead of a just-finished one. */
export default function GlaucomaResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [screening, setScreening] = useState<GlaucomaDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getGlaucomaScreening(id)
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
      title="Tăng nhãn áp"
      rescreenHref="/patient/screening/glaucoma"
      loaded={!!screening}
      error={loadError}
    >
      {screening && (
        <GlaucomaResultPanel
          imageUrl={screening.cloudUrl}
          imageAlt="Ảnh đáy mắt đã sàng lọc"
          result={screening}
          onReset={() => router.push("/patient/screening/glaucoma")}
        />
      )}
    </ResultDetailShell>
  );
}
