"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, Globe, Hourglass, MinusCircle, Stethoscope } from "lucide-react";

import { cn } from "@/lib/utils";
import type { HistoryItem, HistoryType } from "@/lib/server/patient/patient-history";

const TYPE_FILTERS: { value: "all" | HistoryType; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "dr", label: "Võng mạc" },
  { value: "multidisease", label: "Đa bệnh" },
  { value: "glaucoma", label: "Tăng nhãn áp" },
  { value: "amd", label: "Điểm vàng" },
  { value: "cataract", label: "Đục thủy tinh thể" },
];

const STATUS_FILTERS = [
  { value: "all", label: "Mọi trạng thái" },
  { value: "confirmed", label: "Đã xác nhận" },
  { value: "pending", label: "Chờ bác sĩ xem" },
] as const;

const selectClass =
  "h-9 rounded-full border border-border/80 bg-card px-3.5 text-sm text-foreground shadow-xs outline-none transition-colors hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15";

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}
function monthKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(key: string) {
  const [y, m] = key.split("-");
  return `Tháng ${Number(m)} · ${y}`;
}

/** /patient/history's visit timeline: filter chips (screening type),
 * status + year selects, then visits grouped by month, newest first. Each
 * visit puts the AI result and the doctor's verdict side by side. */
export function HistoryTimeline({ items }: { items: HistoryItem[] }) {
  const [type, setType] = useState<(typeof TYPE_FILTERS)[number]["value"]>("all");
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]["value"]>("all");
  const [year, setYear] = useState<string>("all");

  const years = useMemo(() => [...new Set(items.map((i) => i.date.slice(0, 4)))], [items]);

  const groups = useMemo(() => {
    const filtered = items.filter(
      (i) =>
        (type === "all" || i.type === type) &&
        (status === "all" || i.review.status === status) &&
        (year === "all" || i.date.startsWith(year))
    );
    const map = new Map<string, HistoryItem[]>();
    for (const i of filtered) {
      const k = monthKey(i.date);
      map.set(k, [...(map.get(k) ?? []), i]);
    }
    return [...map.entries()];
  }, [items, type, status, year]);

  return (
    <div className="flex flex-col gap-6">
      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1 rounded-2xl border border-border/70 bg-secondary/60 p-1 lg:rounded-full">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setType(f.value)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm transition-all",
                type === f.value
                  ? "bg-card font-medium text-foreground shadow-[0_1px_3px_rgba(23,19,16,0.12)] ring-1 ring-border/60"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={selectClass}>
            {STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select value={year} onChange={(e) => setYear(e.target.value)} className={selectClass}>
            <option value="all">Mọi năm</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
          Không có lần khám nào khớp với bộ lọc.
        </p>
      ) : (
        groups.map(([month, visits]) => (
          <section key={month}>
            <h2 className="mb-4 flex items-center gap-3 text-sm font-semibold text-foreground">
              {monthLabel(month)}
              <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-normal text-muted-foreground">
                {visits.length}
              </span>
              <span className="h-px flex-1 bg-border/70" />
            </h2>
            <ol className="relative ml-1.5 flex flex-col gap-4 border-l border-dashed border-border pl-6">
              {visits.map((v, i) => (
                <motion.li
                  key={v.key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: Math.min(i, 6) * 0.04 }}
                  className="relative"
                >
                  <span
                    className="absolute top-6 -left-[31px] h-3 w-3 rounded-full ring-4 ring-[#faf8f4]"
                    style={{ backgroundColor: v.ai.color }}
                  />
                  <VisitCard visit={v} />
                </motion.li>
              ))}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}

function VisitCard({ visit: v }: { visit: HistoryItem }) {
  return (
    <article className="rounded-2xl border border-border/70 bg-card p-5 shadow-[0_1px_2px_rgba(23,19,16,0.04)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-12px_rgba(23,19,16,0.16)] sm:p-6">
      {/* Head: date, type, origin, link */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-sm font-semibold text-foreground">{fmtDate(v.date)}</span>
        <span className="text-sm font-medium text-foreground">{v.typeLabel}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
          {v.origin === "clinic" ? (
            <Building2 className="h-3 w-3" strokeWidth={1.75} />
          ) : (
            <Globe className="h-3 w-3" strokeWidth={1.75} />
          )}
          {v.origin === "clinic" ? "Khám tại cơ sở" : "Tự sàng lọc online"}
        </span>
        <Link href={v.href} className="group ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-teal-deep transition-colors hover:bg-teal-deep/10">
          Xem chi tiết
          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </Link>
      </div>

      <div className="mt-4 flex gap-4">
        {v.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL, small thumbnail
          <img src={v.imageUrl} alt="" className="hidden h-20 w-20 shrink-0 rounded-xl bg-ink-raised object-cover ring-1 ring-border/70 sm:block" />
        )}
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2">
          {/* AI result */}
          <div className="rounded-xl border border-border/60 bg-secondary/40 px-4 py-3">
            <p className="font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">Kết quả AI</p>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-foreground">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: v.ai.color }} />
              {v.ai.value}
            </p>
            <p className="text-xs text-muted-foreground">{v.ai.detail}</p>
          </div>

          {/* Doctor verdict */}
          <div
            className={cn(
              "rounded-xl px-4 py-3",
              v.review.status === "confirmed" ? "bg-teal-deep/8 ring-1 ring-teal-deep/15" : "border border-dashed border-border"
            )}
          >
            <p className="font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">Bác sĩ</p>
            {v.review.status === "confirmed" ? (
              <>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-deep" strokeWidth={2} />
                  <span style={{ color: v.review.verdictColor }}>{v.review.verdict}</span>
                </p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Stethoscope className="h-3 w-3" strokeWidth={1.75} />
                  {v.review.doctorName}
                </p>
              </>
            ) : v.review.status === "pending" ? (
              <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <Hourglass className="h-3.5 w-3.5" strokeWidth={1.75} />
                Chờ bác sĩ xem
              </p>
            ) : (
              <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <MinusCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                Chưa hỗ trợ bác sĩ xác nhận
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Doctor note + next step */}
      {v.review.status === "confirmed" && (v.review.note || v.review.next) && (
        <div className="mt-3 flex flex-col gap-1.5 border-t border-border/70 pt-3 text-sm">
          {v.review.note && <p className="text-foreground/90">“{v.review.note}”</p>}
          {v.review.next && <p className="font-medium text-teal-deep">{v.review.next}</p>}
        </div>
      )}

      {/* Clinical data (visits registered at a facility) */}
      {v.clinical && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-border/70 pt-3 text-xs">
          {v.clinical.hba1c != null && <Chip label="HbA1c" value={`${v.clinical.hba1c}%`} />}
          {v.clinical.bloodPressure && <Chip label="Huyết áp" value={v.clinical.bloodPressure} />}
          {v.clinical.diabetesYears != null && <Chip label="Tiểu đường" value={`${v.clinical.diabetesYears} năm`} />}
          {v.clinical.note && <p className="w-full text-muted-foreground">{v.clinical.note}</p>}
        </div>
      )}

      {v.poorQuality && (
        <p className="mt-3 flex items-center gap-2 text-xs text-sev-3">
          <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
          Ảnh lần này chất lượng kém — kết quả có thể kém chính xác.
        </p>
      )}
    </article>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-full bg-secondary px-2.5 py-1 text-muted-foreground">
      {label} <span className="font-semibold text-foreground">{value}</span>
    </span>
  );
}
