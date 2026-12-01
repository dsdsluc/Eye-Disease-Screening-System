import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, ClipboardList, Hourglass } from "lucide-react";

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
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      {/* Summary strip */}
      <section className="grid grid-cols-2 gap-3 rounded-3xl border border-border/60 bg-linear-to-br from-secondary/70 via-background to-background p-5 sm:p-6 lg:grid-cols-4">
        <Stat icon={ClipboardList} label="Tổng số lần khám" value={String(summary.total)} />
        <Stat icon={CheckCircle2} label="Bác sĩ đã xác nhận" value={String(summary.confirmed)} />
        <Stat icon={Hourglass} label="Chờ bác sĩ xem" value={String(summary.pending)} />
        <Stat
          icon={CalendarClock}
          label="Tái khám dự kiến"
          value={summary.nextFollowUp ? fmtDate(summary.nextFollowUp) : "—"}
          hint={summary.latest ? `Lần khám gần nhất ${fmtDate(summary.latest)}` : undefined}
        />
      </section>

      {items.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border px-6 py-14 text-center">
          <p className="text-lg font-semibold text-foreground">Chưa có lần khám nào</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Mỗi lần sàng lọc và kết luận của bác sĩ sẽ được ghi lại tại đây theo thứ tự thời gian.
          </p>
          <Link href="/patient/screening/dr" className="group mt-2 inline-flex items-center gap-1 text-sm font-medium text-teal-deep">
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
}: {
  icon: typeof ClipboardList;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-card/80 px-4 py-3">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        {label}
      </span>
      <span className="font-mono text-xl font-semibold text-foreground">{value}</span>
      {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  );
}
