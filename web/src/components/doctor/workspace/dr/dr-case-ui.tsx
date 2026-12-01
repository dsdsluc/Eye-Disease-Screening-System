"use client";

import { GRADE_COLORS, GRADE_LABELS } from "@/lib/screening/dr";
import type { Quality } from "@/lib/doctor/workspace-types";

// Display helpers shared by the DR workspace table (dr-workspace.tsx) and
// the case detail page (dr-case-detail.tsx).

export const QUALITY: Record<Quality, { label: string; color: string }> = {
  good: { label: "Tốt", color: "var(--color-sev-0)" },
  usable: { label: "Tạm được", color: "var(--color-sev-2)" },
  reject: { label: "Kém", color: "var(--color-sev-4)" },
};

/** Quality badge info; null = not assessed (old rows, external-eye photos). */
export function qualityInfo(q: Quality | null) {
  return q ? QUALITY[q] : { label: "Không rõ", color: "var(--color-border)" };
}

export function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }),
    time: d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
  };
}

// Clinical metric levels -> dot color. Common reference cut-offs:
//   HbA1c   < 7% normal · 7–8.9% high · >= 9% very high
//   BP      < 120/80 normal · 120–139 or 80–89 high · >= 140 or >= 90 very high
export type Level = "normal" | "high" | "veryHigh";
export const LEVEL: Record<Level, { color: string; label: string }> = {
  normal: { color: "var(--color-sev-0)", label: "bình thường" },
  high: { color: "var(--color-sev-2)", label: "cao" },
  veryHigh: { color: "var(--color-sev-4)", label: "rất cao" },
};

export function hba1cLevel(v: number): Level {
  return v >= 9 ? "veryHigh" : v >= 7 ? "high" : "normal";
}

export function bpLevel(bp: string): Level | null {
  const m = /^(\d+)\s*\/\s*(\d+)/.exec(bp);
  if (!m) return null;
  const [sys, dia] = [Number(m[1]), Number(m[2])];
  if (sys >= 140 || dia >= 90) return "veryHigh";
  if (sys >= 120 || dia >= 80) return "high";
  return "normal";
}

export function consensusColor(pct: number) {
  return pct >= 80 ? "var(--color-sev-0)" : pct >= 65 ? "var(--color-sev-2)" : "var(--color-sev-3)";
}

export function Metric({ label, value, level }: { label: string; value: string; level: Level | null }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground"
      aria-label={level ? `${label} ${value}, ${LEVEL[level].label}` : undefined}
    >
      {level && <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: LEVEL[level].color }} />}
      {label}
      <span className="font-medium text-foreground">{value}</span>
    </span>
  );
}

export function GradeBadge({ grade, size = "sm" }: { grade: number; size?: "sm" | "lg" }) {
  return (
    <span
      className={
        size === "lg"
          ? "inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-medium"
          : "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium"
      }
      style={{ backgroundColor: `color-mix(in oklab, ${GRADE_COLORS[grade]} 14%, transparent)`, color: GRADE_COLORS[grade] }}
    >
      <span className="font-mono font-semibold">{grade}</span>
      {GRADE_LABELS[grade]}
    </span>
  );
}
