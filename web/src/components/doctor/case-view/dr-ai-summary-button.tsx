"use client";

import { useState } from "react";
import { Info, Loader2, RefreshCcw, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDrAiSummary, type DrAiSummary } from "@/lib/doctor/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/common/form/form-message";

/** "Tóm tắt AI" (doctor-only), next to "Vùng AI chú ý": the LLM puts the DR
 * model's NUMBERS (grade, score, agreement across the 20 runs) into plain
 * Vietnamese (api/doctor/scans/[id]/summary -> inference /llm/dr-report).
 * It does not look at the photo or the heatmap. Generated when opened, not
 * stored; "Soạn lại" asks again. */
export function DrAiSummaryButton({ scanId, className }: { scanId: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<DrAiSummary | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      setSummary(await getDrAiSummary(scanId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tạo được tóm tắt.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          if (!summary && !loading) generate();
        }}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-teal-deep/40 hover:text-teal-deep",
          className
        )}
      >
        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
        Tóm tắt AI
      </button>

      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(false)}>
          <DialogContent className="max-h-[88vh] gap-0 overflow-y-auto p-0 sm:max-w-lg">
            <div className="border-b border-border/70 px-5 py-4">
              <DialogTitle className="flex items-center gap-2 text-base font-semibold">
                <Sparkles className="h-4 w-4 text-teal-deep" strokeWidth={1.75} />
                Tóm tắt AI
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-muted-foreground">
                Diễn giải số liệu của mô hình võng mạc tiểu đường (mức độ, điểm, độ đồng thuận) — không đọc ảnh hay bản đồ chú ý.
              </DialogDescription>
            </div>

            <div className="flex flex-col gap-4 px-5 py-5 text-sm">
              {loading ? (
                <p className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang soạn tóm tắt…
                </p>
              ) : error ? (
                <FormMessage kind="error">{error}</FormMessage>
              ) : summary ? (
                <>
                  <p className="rounded-xl bg-secondary/60 px-3.5 py-2.5 font-medium text-foreground">
                    Mức {summary.grade} · {summary.label}
                  </p>
                  <p className="leading-relaxed text-foreground">{summary.summary}</p>
                  {summary.attention_points.length > 0 && (
                    <div>
                      <p className="mb-2 inline-flex w-fit items-center rounded-md bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep">Điểm cần chú ý</p>
                      <ul className="list-disc space-y-1 pl-5 text-foreground">
                        {summary.attention_points.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Khuyến nghị chung theo mức độ:</span> {summary.follow_up}
                  </p>
                  <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                    <Info className="mt-px h-3 w-3 shrink-0" strokeWidth={1.75} />
                    {summary.disclaimer}
                  </p>
                </>
              ) : null}
            </div>

            <div className="flex justify-end border-t border-border/70 px-5 py-3">
              <Button type="button" variant="outline" size="sm" onClick={generate} disabled={loading} className="rounded-full">
                <RefreshCcw className="h-3.5 w-3.5" data-icon="inline-start" />
                Soạn lại
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
