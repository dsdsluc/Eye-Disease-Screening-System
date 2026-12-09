"use client";

import { useState } from "react";
import { UploadCloud } from "lucide-react";

import { cn } from "@/lib/utils";
import { ScopeFrame } from "@/components/common/media/scope-frame";

const DEFAULT_HINT = "hoặc bấm để chọn ảnh đáy mắt — .jpg / .png";

/** Pure drag/drop + file-picker target -- upload orchestration (phase,
 * preview, result) lives in the parent page so it can switch the whole page
 * layout once a result exists (see web/src/app/upload/page.tsx). `hint`
 * defaults to the fundus-photo copy every other screening page here needs
 * (DR/multidisease/glaucoma/AMD) -- /cataract is the one page that needs a
 * different photo entirely (a close-up face/eye shot, not a fundus photo;
 * inference/models/cataract/engine.py's own docstring: "the first task in this
 * system that does NOT use fundus photos"), so it overrides this prop
 * rather than this component silently saying the wrong thing there. */
export function UploadDropzone({
  onFile,
  disabled,
  hint = DEFAULT_HINT,
}: {
  onFile: (file: File) => void;
  disabled: boolean;
  hint?: string;
}) {
  const [dragOver, setDragOver] = useState(false);

  return (
    <ScopeFrame
      size={340}
      ringColor={dragOver ? "var(--color-gold)" : "color-mix(in oklab, var(--color-teal-deep) 45%, var(--color-border))"}
      interiorClassName={cn(
        "bg-[radial-gradient(circle_at_50%_35%,var(--card),var(--secondary))] transition-colors duration-300",
        dragOver && "bg-[radial-gradient(circle_at_50%_35%,var(--card),color-mix(in_oklab,var(--color-gold)_18%,var(--secondary)))]"
      )}
    >
      <label
        className="group flex h-full w-full cursor-pointer flex-col items-center justify-center gap-3 px-10 text-center has-focus-visible:bg-teal-deep/5"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFile(file);
        }}
      >
        <input
          type="file"
          accept="image/png,image/jpeg"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = "";
          }}
          disabled={disabled}
        />
        <span
          className={cn(
            "grid h-14 w-14 place-items-center rounded-2xl border bg-card shadow-sm transition-all duration-300 group-hover:-translate-y-0.5",
            dragOver ? "scale-110 border-gold/50 shadow-gold/20" : "border-border/80"
          )}
        >
          <UploadCloud
            className={cn(
              "h-6 w-6 transition-colors duration-300",
              dragOver ? "text-gold-deep" : "text-muted-foreground group-hover:text-teal-deep"
            )}
            strokeWidth={1.5}
          />
        </span>
        <span className="mt-1 text-base font-semibold text-foreground">
          {dragOver ? "Thả ảnh để bắt đầu" : "Kéo & thả ảnh vào đây"}
        </span>
        <span className="max-w-60 text-xs leading-relaxed text-muted-foreground">{hint}</span>
        <span
          className={cn(
            "mt-2 inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-all group-hover:shadow-md",
            disabled && "opacity-50"
          )}
        >
          Chọn ảnh
        </span>
      </label>
    </ScopeFrame>
  );
}
