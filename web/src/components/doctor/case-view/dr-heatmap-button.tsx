"use client";

import { useState } from "react";
import { AlertTriangle, Flame, Info, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDrHeatmap } from "@/lib/doctor/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormMessage } from "@/components/common/form/form-message";

/** "Vùng AI chú ý" (doctor-only): opens a dialog with the DR scan's Grad-CAM
 * overlay next to the original photo. The overlay is generated on first
 * open (api/doctor/scans/[id]/heatmap, ~1s on GPU) and cached on
 * Cloudinary, so later opens are instant. Grade 0 gets a warning -- the
 * map is min-max normalised, so a normal photo still shows a "hottest"
 * spot that means nothing. */
export function DrHeatmapButton({
  scanId,
  grade,
  imageUrl,
  initialHeatmapUrl,
  className,
}: {
  scanId: string;
  grade: number;
  imageUrl: string | null;
  initialHeatmapUrl: string | null;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(initialHeatmapUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"heatmap" | "original">("heatmap");

  async function openDialog() {
    setOpen(true);
    setView("heatmap");
    if (url || loading) return;
    setLoading(true);
    setError(null);
    try {
      setUrl(await getDrHeatmap(scanId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tạo được bản đồ chú ý.");
    } finally {
      setLoading(false);
    }
  }

  const shown = view === "heatmap" ? url : imageUrl;

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-sev-3/40 hover:text-sev-3",
          className
        )}
      >
        <Flame className="h-3.5 w-3.5" strokeWidth={1.75} />
        Vùng AI chú ý
      </button>

      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(false)}>
          <DialogContent className="max-h-[92vh] gap-0 overflow-y-auto p-0 sm:max-w-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
              <div>
                <DialogTitle className="text-base font-semibold">Vùng AI chú ý</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">Grad-CAM của mô hình chấm võng mạc tiểu đường</DialogDescription>
              </div>
              <div className="mr-8 flex rounded-xl bg-secondary p-1">
                {(
                  [
                    ["heatmap", "Vùng chú ý"],
                    ["original", "Ảnh gốc"],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    disabled={v === "original" && !imageUrl}
                    onClick={() => setView(v)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs transition-all disabled:opacity-40",
                      view === v ? "bg-card font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 p-4 sm:p-5">
              {grade === 0 && (
                <p className="flex items-start gap-2 rounded-xl bg-gold/12 px-3.5 py-2.5 text-xs text-gold-deep">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  Mô hình không thấy dấu hiệu bệnh (mức 0) — vùng màu chỉ mang tính tương đối, không nên đọc như có tổn thương.
                </p>
              )}

              <div className="mx-auto grid aspect-square w-full max-w-[min(100%,calc(92vh-13rem))] place-items-center overflow-hidden rounded-2xl bg-ink-raised">
                {loading ? (
                  <span className="flex flex-col items-center gap-2 text-xs text-white/70">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    Đang tạo bản đồ chú ý…
                  </span>
                ) : error && view === "heatmap" ? (
                  <FormMessage kind="error">{error}</FormMessage>
                ) : shown ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL, shown as-is
                  <img src={shown} alt={view === "heatmap" ? "Vùng AI chú ý" : "Ảnh gốc"} className="h-full w-full object-contain" />
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  Ít
                  <span className="h-2 w-28 rounded-full" style={{ background: "linear-gradient(90deg,#00007f,#0000ff,#00ffff,#ffff00,#ff0000,#7f0000)" }} />
                  Nhiều
                </span>
                <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                  <Info className="mt-px h-3 w-3 shrink-0" strokeWidth={1.75} />
                  Vùng màu là nơi mô hình tập trung khi chấm mức độ, không phải khoanh vùng tổn thương.
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
