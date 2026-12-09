"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Focus, ImageOff } from "lucide-react";

import { ImageZoomDialog } from "@/components/common/media/image-zoom-dialog";
import { DISEASE_INFO } from "@/lib/screening/multidisease";

type QueueAmdScreening = {
  id: string;
  cloudUrl: string | null;
  label: string;
  probAmd: number;
  createdAt: string;
  patientName: string;
  patientEmail: string | null;
};

/** Queue card for an AMD screening -- same layout as GlaucomaQueueCard.
 * Always "Chưa xử lý": the queue only lists screenings without an AmdReview. */
export function AmdQueueCard({ screening, index }: { screening: QueueAmdScreening; index: number }) {
  const isAmd = screening.label === "amd";
  const color = isAmd ? DISEASE_INFO.amd.color : "var(--color-sev-0)";
  const pct = screening.probAmd * 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.05, 0.3), ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="group relative grid grid-cols-[auto_1fr] items-start gap-7 rounded-2xl border border-border/70 bg-card p-6 shadow-[0_1px_2px_rgba(23,19,16,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-[0_8px_24px_-12px_rgba(23,19,16,0.16)]">
        <Link
          href={`/doctor/amd/${screening.id}`}
          aria-label={`Xem lượt sàng lọc của ${screening.patientName}`}
          className="absolute inset-0 z-0 rounded-2xl"
        />

        <div className="relative z-10 pointer-events-none">
          <div className="pointer-events-auto inline-block">
            <ImageZoomDialog
              imageUrl={screening.cloudUrl}
              imageAlt=""
              size={128}
              ringColor={color}
              interiorClassName="bg-ink-raised"
              emptyFallback={
                <div className="flex h-full w-full items-center justify-center">
                  <ImageOff className="h-5 w-5 text-muted-foreground" />
                </div>
              }
            />
          </div>
        </div>

        <div className="relative z-10 pointer-events-none min-w-0 text-left">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-foreground">{screening.patientName}</p>
              <p className="truncate font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">
                {screening.patientEmail ?? "Chưa có tài khoản"} · {new Date(screening.createdAt).toLocaleString("vi-VN")}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-sev-3/15 px-2.5 py-1 font-condensed text-[9px] font-medium uppercase tracking-wider text-sev-3">
              Chưa xử lý
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <Focus className="h-3.5 w-3.5 text-sev-3" strokeWidth={1.75} />
            <p className="text-lg font-semibold" style={{ color }}>
              {isAmd ? "Nghi ngờ thoái hóa điểm vàng" : "Không phát hiện rõ rệt"}
            </p>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
              {pct.toFixed(1)}%
            </span>
          </div>
          <p className="mt-1.5 font-condensed text-[10px] uppercase tracking-wider text-sev-3">
            Sàng lọc thoái hóa điểm vàng (AMD)
          </p>
        </div>

        <ArrowRight
          className="pointer-events-none absolute top-6 right-6 z-10 h-4 w-4 -translate-x-1 text-muted-foreground opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
          strokeWidth={1.75}
        />
      </div>
    </motion.div>
  );
}
