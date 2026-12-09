import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, ClipboardList, Hourglass, Plus } from "lucide-react";

import { requirePatientPage } from "@/lib/server/auth/page-guards";
import { loadPatientHistory } from "@/lib/server/patient/patient-history";
import { HistoryTimeline } from "@/components/patient/history/history-timeline";

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** /patient/history -- "Lịch sử khám": every visit (screening) as a
 * timeline, newest first, each with the AI result next to the doctor's
 * verdict, the doctor's note + follow-up / next step, and clinical data
 * when it was registered at a facility. Built only from data that exists
 * today; treatments, prescriptions and appointments need new tables first
 * (see qc1/founds.txt). Server-rendered; filtering happens client-side in
 * HistoryTimeline. */
export default async function PatientHistoryPage() {
  const user = await requirePatientPage();

  const { items, summary } = await loadPatientHistory(user.id);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8 lg:pt-10">
      {/* Page header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Sổ khám mắt</h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
            Mọi lần sàng lọc và kết luận của bác sĩ, theo thứ tự thời gian.
            {summary.latest && (
              <>
                {" "}Lần gần nhất: <span className="font-medium text-foreground">{fmtDate(summary.latest)}</span>.
              </>
            )}
          </p>
        </div>
        <Link
          href="/patient/screening/dr"
          className="glossy shadow-bubble inline-flex h-10 items-center justify-center gap-2 self-start rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.98] sm:self-auto"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          Sàng lọc mới
        </Link>
      </section>

      {/* KPI strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={ClipboardList} label="Tổng số lần khám" value={String(summary.total)} />
        <Stat icon={CheckCircle2} label="Bác sĩ đã xác nhận" value={String(summary.confirmed)} accent="var(--color-teal-deep)" />
        <Stat icon={Hourglass} label="Chờ bác sĩ xem" value={String(summary.pending)} accent="var(--color-gold-deep)" />
        <Stat
          icon={CalendarClock}
          label="Tái khám dự kiến"
          value={summary.nextFollowUp ? fmtDate(summary.nextFollowUp) : "—"}
          hint={summary.nextFollowUp ? "Theo đề xuất của bác sĩ" : "Chưa có lịch tái khám"}
        />
      </section>

      {items.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-secondary">
            <ClipboardList className="h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
          </span>
          <p className="mt-1 text-base font-semibold text-foreground">Chưa có lần khám nào</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Mỗi lần sàng lọc và kết luận của bác sĩ sẽ được ghi lại tại đây theo thứ tự thời gian.
          </p>
          <Link
            href="/patient/screening/dr"
            className="group mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-secondary"
          >
            Bắt đầu sàng lọc
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
          </Link>
        </section>
      ) : (
        <HistoryTimeline items={items} />
      )}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: typeof ClipboardList;
  label: string;
  value: string;
  hint?: string;
  accent?: string;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-border/70 bg-card px-5 py-4 shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
      <span className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
        {label}
        <span
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-secondary"
          style={accent ? { color: accent, backgroundColor: `color-mix(in oklab, ${accent} 10%, transparent)` } : undefined}
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        </span>
      </span>
      <span className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground">{value}</span>
      {hint && <span className="mt-0.5 text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  );
}
