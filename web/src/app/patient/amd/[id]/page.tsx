"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getAmdScreening, type AmdDetail } from "@/lib/screening/amd";
import { ResultDetailShell } from "@/components/patient/layout/result-detail-shell";
import { AmdResultPanel } from "@/components/screening/amd/amd-result-panel";

/** The AMD equivalent of /glaucoma/[id] -- reached only from /history's
 * "Sàng lọc thoái hóa điểm vàng" section (this feature has no anonymous-
 * persisted flow, so there's no other way in). Same shell as the glaucoma
 * saved-result page: a loading/failed ScopeFrame state, then the full
 * result panel once loaded. `onReset` here means "start a new screen"
 * (navigate to /amd) rather than clearing local state, since AmdResultPanel
 * doesn't know it's being reused for a saved result instead of a
 * just-finished one. */
export default function AmdResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [screening, setScreening] = useState<AmdDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAmdScreening(id)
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
      title="Thoái hóa điểm vàng"
      rescreenHref="/patient/screening/amd"
      loaded={!!screening}
      error={loadError}
    >
      {screening && (
        <AmdResultPanel
          imageUrl={screening.cloudUrl}
          imageAlt="Ảnh đáy mắt đã sàng lọc"
          result={screening}
          onReset={() => router.push("/patient/screening/amd")}
        />
      )}
    </ResultDetailShell>
  );
}
