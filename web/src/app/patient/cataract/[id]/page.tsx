"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getCataractScreening, type CataractDetail } from "@/lib/screening/cataract";
import { ResultDetailShell } from "@/components/patient/layout/result-detail-shell";
import { CataractResultPanel } from "@/components/screening/cataract/cataract-result-panel";

/** The cataract equivalent of /glaucoma/[id] -- reached only from
 * /history's "Sàng lọc đục thủy tinh thể" section (this feature has no
 * anonymous-persisted flow, so there's no other way in). Same shell as
 * glaucoma's saved-result page: a loading/failed ScopeFrame state, then the
 * full result panel once loaded. `onReset` here means "start a new screen"
 * (navigate to /cataract) rather than clearing local state, since
 * CataractResultPanel doesn't know it's being reused for a saved result
 * instead of a just-finished one. */
export default function CataractResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [screening, setScreening] = useState<CataractDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCataractScreening(id)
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
      title="Đục thủy tinh thể"
      rescreenHref="/patient/screening/cataract"
      loaded={!!screening}
      error={loadError}
    >
      {screening && (
        <CataractResultPanel
          imageUrl={screening.cloudUrl}
          imageAlt="Ảnh đã sàng lọc"
          result={screening}
          onReset={() => router.push("/patient/screening/cataract")}
        />
      )}
    </ResultDetailShell>
  );
}
