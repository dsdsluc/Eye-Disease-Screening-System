"use client";

import type { Level } from "@/components/doctor/workspace/dr/dr-case-ui";

// Display helpers shared by the glaucoma workspace table
// (glaucoma-workspace.tsx) and its case detail page
// (glaucoma-case-detail.tsx).

/** Risk band from the model's glaucoma probability. */
export type Risk = "low" | "mid" | "high";
export const RISK: Record<Risk, { label: string; range: string; color: string }> = {
  low: { label: "Nguy cơ thấp", range: "< 30%", color: "var(--color-sev-0)" },
  mid: { label: "Cần theo dõi", range: "30–69%", color: "var(--color-sev-2)" },
  high: { label: "Nguy cơ cao", range: "≥ 70%", color: "var(--color-sev-4)" },
};

export function riskOf(p: number): Risk {
  return p >= 0.7 ? "high" : p >= 0.3 ? "mid" : "low";
}

export function pct(p: number) {
  return `${Math.round(p * 100)}%`;
}

// Intraocular pressure (mmHg): <= 21 normal · 22–25 high · > 25 very high.
export function iopLevel(v: number): Level {
  return v > 25 ? "veryHigh" : v > 21 ? "high" : "normal";
}

/** "right/left" in mmHg (the caller colors by the worse eye). */
export function iopValue(iop: { right: number | null; left: number | null }) {
  return `${iop.right ?? "—"}/${iop.left ?? "—"}`;
}

/** Level of the worse eye (null when neither eye was measured). */
export function iopWorstLevel(iop: { right: number | null; left: number | null }): Level | null {
  const vals = [iop.right, iop.left].filter((v): v is number => v != null);
  return vals.length ? iopLevel(Math.max(...vals)) : null;
}

export function RiskBadge({ p, size = "sm" }: { p: number; size?: "sm" | "lg" }) {
  const r = RISK[riskOf(p)];
  return (
    <span
      className={
        size === "lg"
          ? "inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-medium"
          : "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium"
      }
      style={{ backgroundColor: `color-mix(in oklab, ${r.color} 14%, transparent)`, color: r.color }}
    >
      <span className="font-mono font-semibold">{pct(p)}</span>
      {r.label}
    </span>
  );
}

export const LABEL_TEXT = { normal: "Bình thường", glaucoma: "Tăng nhãn áp" } as const;
