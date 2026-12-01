"use client";

import { motion } from "motion/react";

import { consensusPercent } from "@/lib/screening/dr";

/**
 * Translates the raw per-backbone score spread into something a non-technical
 * viewer can actually act on -- "which architecture scored what" means
 * nothing to a patient or most doctors, but "how much did the system agree
 * with itself" does. The number of models/architectures is still named so
 * the system doesn't read as a black box, just not broken down by name.
 */
export function ConsensusIndicator({ backboneScores }: { backboneScores: Record<string, number> }) {
  const values = Object.values(backboneScores);
  const spread = Math.max(...values) - Math.min(...values);

  const level = spread <= 0.3 ? "high" : spread <= 0.5 ? "medium" : "low";
  const info = {
    high: {
      text: "Đồng thuận cao",
      color: "var(--color-sev-0)",
      desc: "Các mô hình cho kết quả rất thống nhất.",
    },
    medium: {
      text: "Đồng thuận khá tốt",
      color: "var(--color-sev-2)",
      desc: "Phần lớn mô hình đồng thuận, chỉ chênh lệch nhỏ.",
    },
    low: {
      text: "Nên xem xét kỹ hơn",
      color: "var(--color-sev-3)",
      desc: "Các mô hình chênh lệch đáng kể — nên để bác sĩ xem lại ảnh.",
    },
  }[level];

  const fillPct = consensusPercent(backboneScores);

  return (
    <div className="glossy shadow-bubble w-full rounded-2xl border border-border bg-card px-5 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: info.color }} />
          <div className="min-w-0">
            <p className="font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">
              Độ đồng thuận · 20 lượt phân tích
            </p>
            <p className="text-base font-semibold text-foreground">{info.text}</p>
          </div>
        </div>
        <span className="shrink-0 font-mono text-2xl font-semibold" style={{ color: info.color }}>
          {Math.round(fillPct)}%
        </span>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: info.color }}
          initial={{ width: 0 }}
          animate={{ width: `${fillPct}%` }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
      <p className="mt-2.5 text-xs text-muted-foreground">{info.desc}</p>
    </div>
  );
}
