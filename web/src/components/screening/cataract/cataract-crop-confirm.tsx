"use client";

import { useState } from "react";
import { AlertTriangle, ArrowLeftRight, Check, RefreshCcw } from "lucide-react";

import { cn } from "@/lib/utils";
import type { CataractCropSide } from "@/lib/screening/cataract";
import { ScopeFrame } from "@/components/common/media/scope-frame";

export type EyeChoice = "right" | "left" | "unknown";
export type ConfirmedCrop = { side: CataractCropSide; croppedPng: string; eye: EyeChoice };

const EYE_TEXT: Record<EyeChoice, string> = { right: "Mắt phải", left: "Mắt trái", unknown: "Chưa rõ mắt nào" };

/** Confirm-before-classify screen -- shows the EXACT crop(s)
 * /cataract-crop-preview produced (base64 PNGs, hence plain <img>) and lets
 * the user approve them or retake, BEFORE any classification runs.
 *
 * A face photo gives TWO crops (the eye on the image's left / right). Each
 * can be ticked on/off, and the user confirms which is their right / left
 * eye: by default the image-left eye is the RIGHT eye (normal photo), but a
 * mirrored front-camera selfie swaps them -- only the person who took the
 * photo knows, hence the swap button. No face -> one "whole" crop, and the
 * user just picks which eye it is. */
export function CataractCropConfirm({
  crops,
  eyeCropApplied,
  onConfirm,
  onRetake,
}: {
  crops: { side: CataractCropSide; croppedPng: string }[];
  eyeCropApplied: boolean;
  onConfirm: (selected: ConfirmedCrop[]) => void;
  onRetake: () => void;
}) {
  const pair = crops.length === 2;
  // Normal photo: image-left = patient's right eye.
  const [swapped, setSwapped] = useState(false);
  const [picked, setPicked] = useState<Record<string, boolean>>(() => Object.fromEntries(crops.map((c) => [c.side, true])));
  const [singleEye, setSingleEye] = useState<EyeChoice>("unknown");

  const eyeOf = (side: CataractCropSide): EyeChoice => {
    if (!pair) return singleEye;
    const leftIsRight = !swapped;
    return side === "image_left" ? (leftIsRight ? "right" : "left") : leftIsRight ? "left" : "right";
  };

  // Show the patient's right eye first.
  const ordered = pair ? [...crops].sort((a, b) => (eyeOf(a.side) === "right" ? 0 : 1) - (eyeOf(b.side) === "right" ? 0 : 1)) : crops;
  const selected = ordered.filter((c) => picked[c.side]).map((c) => ({ ...c, eye: eyeOf(c.side) }));

  return (
    <div className="flex flex-col items-center gap-6 px-6 py-10 sm:px-10">
      <p className="font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep">
        Xác nhận vùng mắt trước khi phân tích
      </p>

      {pair ? (
        <>
          <div className="flex flex-wrap justify-center gap-6">
            {ordered.map((c) => {
              const on = picked[c.side];
              return (
                <button
                  key={c.side}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked((p) => ({ ...p, [c.side]: !p[c.side] }))}
                  className={cn("flex flex-col items-center gap-3 rounded-3xl p-3 transition-all", on ? "bg-teal-deep/8" : "opacity-45 hover:opacity-70")}
                >
                  <ScopeFrame size={180} ringColor={on ? "var(--color-teal-deep)" : "var(--color-border)"} interiorClassName="bg-ink-raised">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.croppedPng} alt={EYE_TEXT[eyeOf(c.side)]} className="h-full w-full object-cover" />
                  </ScopeFrame>
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span
                      className={cn(
                        "grid h-4 w-4 place-items-center rounded border",
                        on ? "border-transparent bg-teal-deep text-paper" : "border-border"
                      )}
                    >
                      {on && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    {EYE_TEXT[eyeOf(c.side)]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex max-w-md flex-col items-center gap-2 text-center">
            <p className="text-sm text-muted-foreground">Chọn mắt cần phân tích. Kiểm tra lại mắt trái / phải:</p>
            <button
              type="button"
              onClick={() => setSwapped((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-teal-deep/40 hover:text-teal-deep"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              Đổi mắt trái ↔ phải
            </button>
            <p className="text-[11px] text-muted-foreground/80">Ảnh selfie bằng camera trước thường bị lật gương — khi đó hãy bấm đổi.</p>
          </div>
        </>
      ) : (
        <>
          <ScopeFrame size={300} interiorClassName="bg-ink-raised">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={crops[0]?.croppedPng} alt="Vùng mắt sẽ phân tích" className="h-full w-full object-cover" />
          </ScopeFrame>

          {eyeCropApplied ? (
            <p className="max-w-sm text-center text-sm text-muted-foreground">Đây là vùng mắt mô hình đã tự động khoanh ra từ ảnh của bạn.</p>
          ) : (
            <div className="flex max-w-sm items-start gap-2.5 rounded-xl border border-sev-3/40 bg-sev-3/10 px-4 py-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sev-3" strokeWidth={1.75} />
              <p className="text-left text-xs leading-snug text-muted-foreground">
                Không phát hiện được khuôn mặt — mô hình sẽ phân tích nguyên ảnh này. Ảnh nên chụp cận một mắt, hoặc cả
                khuôn mặt để hệ thống tự tách từng mắt.
              </p>
            </div>
          )}

          <div className="flex flex-col items-center gap-2">
            <p className="text-sm text-muted-foreground">Đây là mắt nào của bạn?</p>
            <div className="flex rounded-xl bg-secondary p-1">
              {(["right", "left", "unknown"] as const).map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setSingleEye(e)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-sm transition-all",
                    singleEye === e ? "bg-card font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {e === "unknown" ? "Không rõ" : EYE_TEXT[e]}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onRetake}
          className="glossy shadow-bubble flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 font-condensed text-xs uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground"
        >
          <RefreshCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Chụp/chọn lại
        </button>
        <button
          type="button"
          disabled={selected.length === 0}
          onClick={() => onConfirm(selected)}
          className="glossy shadow-bubble flex items-center gap-2 rounded-full border border-gold-deep bg-gold-deep px-6 py-2.5 font-condensed text-xs uppercase tracking-[0.2em] text-white transition-transform active:scale-95 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" strokeWidth={2} />
          {pair && selected.length === 2 ? "Phân tích 2 mắt" : "Phân tích"}
        </button>
      </div>
    </div>
  );
}
