"use client";

import { Stethoscope } from "lucide-react";

import { isRichTextEmpty } from "@/lib/utils";

/** Read-only "here's what the doctor said" card for a patient-facing result
 * panel (ScanResultPanel, MultidiseaseResultPanel, GlaucomaResultPanel,
 * CataractResultPanel) -- the real thing InsightRail's old static "Đánh giá
 * của bác sĩ" placeholder (plans/plan_web.txt) was standing in for. Shared
 * across all four features since there's genuinely nothing feature-specific
 * left to say once the verdict has already been turned into plain text by
 * the caller (verdictLabel/verdictColor) -- unlike the doctor-side
 * CONFIRMATION forms, which stay separate per feature because they're
 * interactive and their input shapes really do differ (a 0-4 grade vs. a
 * label set vs. a binary pick), this is just a label to read. Rendered only
 * when a review actually exists -- callers pass `review={null}` (or omit
 * it) otherwise, same as every other optional section these panels have. */
export function DoctorReviewNote({
  doctorName,
  verdictLabel,
  verdictColor,
  note,
  metaLine,
  updatedAt,
}: {
  doctorName: string;
  verdictLabel: string;
  verdictColor: string;
  note: string | null;
  /** Feature-specific closing line -- "Tái khám: 3 tháng" for DR/glaucoma/
   * cataract's followUp column, "Hướng xử lý: ..." for multidisease's
   * recommendation (ScreeningReview has no followUp column, schema.prisma --
   * a coarse next-action category instead, RECOMMENDATION_OPTIONS). */
  metaLine: string;
  updatedAt: string;
}) {
  return (
    <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-teal-deep/20 bg-linear-to-br from-teal-deep/[0.06] via-card to-card text-left shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-teal-deep" />
      <div className="px-6 py-5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep">
            <Stethoscope className="h-3 w-3" strokeWidth={2} />
            Nhận xét của bác sĩ
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {new Date(updatedAt).toLocaleDateString("vi-VN")}
          </span>
        </div>
        <p className="mt-3 flex items-center gap-2 text-lg font-semibold tracking-tight" style={{ color: verdictColor }}>
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: verdictColor }} />
          {verdictLabel}
        </p>
        {note && !isRichTextEmpty(note) && (
          <div
            className="prose prose-sm mt-2 max-w-none text-sm leading-relaxed text-foreground/80 [&_p]:my-1"
            dangerouslySetInnerHTML={{ __html: note }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-teal-deep/10 bg-card/60 px-6 py-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-linear-to-br from-teal to-teal-deep text-white">
            <Stethoscope className="h-3 w-3" strokeWidth={2} />
          </span>
          <span className="font-medium text-foreground">{doctorName}</span>
        </span>
        <span className="h-3 w-px bg-border" />
        <span>{metaLine}</span>
      </div>
    </div>
  );
}
