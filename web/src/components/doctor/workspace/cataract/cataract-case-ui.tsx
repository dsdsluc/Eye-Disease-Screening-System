"use client";

import { CATARACT_ADVICE_TIERS } from "@/lib/screening/cataract";
import type { Level } from "@/components/doctor/workspace/dr/dr-case-ui";

// Display helpers shared by the cataract workspace table
// (cataract-workspace.tsx) and its case detail page
// (cataract-case-detail.tsx).

/** The 5 advice tiers of lib/cataract.ts (same cut-offs and colors the
 * patient sees), with short names for chips. Index 0..4. */
export const TIER_SHORT = ["Rất thấp", "Chưa rõ", "Cần chú ý", "Nghi ngờ", "Rõ rệt"] as const;

export function tierOf(p: number): number {
  const i = CATARACT_ADVICE_TIERS.findIndex((t) => p < t.maxProb);
  return i === -1 ? CATARACT_ADVICE_TIERS.length - 1 : i;
}

export function tierColor(i: number) {
  return CATARACT_ADVICE_TIERS[i].color;
}

export function pct(p: number) {
  return `${Math.round(p * 100)}%`;
}

export const LABEL_TEXT = { normal: "Bình thường", cataract: "Đục thủy tinh thể" } as const;

// Visual acuity in tenths: >= 7/10 normal · 3–6/10 reduced · < 3/10 severely reduced.
/** "5/10" -> 5 (tenths); anything else (e.g. "ĐNT 1m") -> null. */
export function acuityTenths(v: string | null): number | null {
  const m = v ? /^\s*(\d+(?:[.,]\d+)?)\s*\/\s*10\s*$/.exec(v) : null;
  return m ? Number(m[1].replace(",", ".")) : null;
}

/** Level of a chart value; null when it isn't an x/10 value. */
export function acuityLevelOf(v: string | null): Level | null {
  const t = acuityTenths(v);
  return t == null ? null : acuityLevel(t);
}

export function acuityLevel(v: number): Level {
  return v < 3 ? "veryHigh" : v < 7 ? "high" : "normal";
}

export function TierBadge({ p }: { p: number }) {
  const i = tierOf(p);
  const color = tierColor(i);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium"
      style={{ backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`, color }}
    >
      <span className="font-mono font-semibold">{pct(p)}</span>
      {TIER_SHORT[i]}
    </span>
  );
}
