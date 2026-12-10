"use client";

import { useState } from "react";
import { Loader2, Play } from "lucide-react";

import { cn } from "@/lib/utils";
import { notifyError } from "@/lib/common/toast";
import { demoThumb, type DemoSample } from "@/lib/screening/demo-samples";

/** "No photo on hand? Try a sample" -- a row of hosted demo photos. Clicking
 * one downloads the original in the browser and passes it to the page's
 * normal `onFile`, so it runs the exact same flow as a dropped file (gate,
 * quality check, models, saving for signed-in patients). */
export function SampleStrip({
  samples,
  onFile,
  disabled,
}: {
  samples: DemoSample[];
  onFile: (file: File) => void;
  disabled: boolean;
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  async function run(s: DemoSample) {
    setLoadingId(s.id);
    try {
      const res = await fetch(s.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const ext = blob.type === "image/jpeg" ? "jpg" : "png";
      onFile(new File([blob], `fundas-demo-${s.id}.${ext}`, { type: blob.type || "image/png" }));
    } catch {
      notifyError("Không tải được ảnh mẫu, vui lòng thử lại.");
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-3">
      <div className="flex w-full items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        Chưa có ảnh? Bấm một ảnh mẫu để chạy thử
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="flex flex-wrap justify-center gap-2.5">
        {samples.map((s) => {
          const busy = loadingId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => run(s)}
              disabled={disabled || loadingId !== null}
              title={`${s.label} · ${s.hint}`}
              className="group flex flex-col items-center gap-1.5 disabled:cursor-default"
            >
              <span
                className={cn(
                  "relative block h-14 w-14 overflow-hidden rounded-full ring-2 ring-border transition-all duration-200",
                  "group-enabled:group-hover:-translate-y-0.5 group-enabled:group-hover:ring-teal-deep/60 group-enabled:group-hover:shadow-[0_8px_18px_-8px_rgba(23,19,16,0.45)]",
                  busy && "ring-teal-deep"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail (already resized by URL) */}
                <img src={demoThumb(s.url)} alt={`${s.label}: ${s.hint}`} className="h-full w-full object-cover" loading="lazy" />
                <span
                  className={cn(
                    "absolute inset-0 grid place-items-center bg-black/45 text-white transition-opacity",
                    busy ? "opacity-100" : "opacity-0 group-enabled:group-hover:opacity-100"
                  )}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
                </span>
              </span>
              <span className="text-[11px] leading-none text-muted-foreground group-enabled:group-hover:text-foreground">{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
