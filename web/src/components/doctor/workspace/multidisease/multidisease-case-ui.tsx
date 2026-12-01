"use client";

import { DISEASE_INFO, type DiseaseLabel } from "@/lib/screening/multidisease";

// Display helpers shared by the multi-disease workspace table
// (multidisease-workspace.tsx) and its case detail page
// (multidisease-case-detail.tsx).

/** Short names for chips/badges (DISEASE_INFO's labels are full sentences). */
export const DISEASE_SHORT: Record<DiseaseLabel, string> = {
  normal: "Bình thường",
  diabetes: "Võng mạc ĐTĐ",
  glaucoma: "Glaucoma",
  cataract: "Đục TTT",
  amd: "AMD",
  hypertension: "Võng mạc THA",
  myopia: "Cận thị bệnh lý",
  other: "Khác",
};

/** "other" uses the border token, too faint for text -- show it muted. */
export function diseaseColor(label: DiseaseLabel) {
  return label === "other" ? "var(--color-muted-foreground)" : DISEASE_INFO[label].color;
}

export function pct(p: number) {
  return `${Math.round(p * 100)}%`;
}

export function DiseaseBadge({ label, prob, size = "sm" }: { label: DiseaseLabel; prob?: number; size?: "sm" | "lg" }) {
  const color = diseaseColor(label);
  return (
    <span
      className={
        size === "lg"
          ? "inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-medium"
          : "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium"
      }
      style={{ backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`, color }}
    >
      {DISEASE_SHORT[label]}
      {prob !== undefined && <span className="font-mono font-semibold">{pct(prob)}</span>}
    </span>
  );
}

/** Labels sorted by probability, highest first. */
export function ranked(probs: Record<DiseaseLabel, number>) {
  return (Object.entries(probs) as [DiseaseLabel, number][]).sort((a, b) => b[1] - a[1]);
}
