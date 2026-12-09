"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ClipboardList, Hourglass, Search, ShieldAlert, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { GRADE_COLORS, GRADE_LABELS, consensusPercent } from "@/lib/screening/dr";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { DrCase } from "@/lib/doctor/workspace-types";
import { Metric, GradeBadge, bpLevel, consensusColor, fmtDateTime, hba1cLevel, qualityInfo } from "@/components/doctor/workspace/dr/dr-case-ui";

const STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "pending", label: "Chờ xác nhận" },
  { value: "reviewed", label: "Đã xác nhận" },
] as const;

/** DR workspace (/doctor/workspace/dr): stats, then one card holding the
 * filters (search, status, grade chips) and the cases table. Runs on MOCK
 * data for now (lib/mock). */
export function DrWorkspace({ cases, mock = false }: { cases: DrCase[]; mock?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof STATUS_TABS)[number]["value"]>("all");
  const [grade, setGrade] = useState<number | null>(null);

  // Priority order: pending first, then most severe AI grade, then newest.
  const sorted = useMemo(
    () =>
      [...cases].sort(
        (a, b) =>
          Number(Boolean(a.review)) - Number(Boolean(b.review)) ||
          b.ai.grade - a.ai.grade ||
          b.createdAt.localeCompare(a.createdAt)
      ),
    [cases]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter(
      (c) =>
        (status === "all" || (status === "pending" ? !c.review : Boolean(c.review))) &&
        (grade === null || c.ai.grade === grade) &&
        (!q || c.patient.fullName.toLowerCase().includes(q) || (c.patient.patientCode ?? "").toLowerCase().includes(q))
    );
  }, [sorted, query, status, grade]);

  const gradeCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const c of cases) counts[c.ai.grade] += 1;
    return counts;
  }, [cases]);

  const stats = {
    total: cases.length,
    pending: cases.filter((c) => !c.review).length,
    reviewed: cases.filter((c) => c.review).length,
    urgent: cases.filter((c) => !c.review && c.ai.grade >= 3).length,
  };
  const filtered = query.trim() !== "" || status !== "all" || grade !== null;

  return (
    <div className="flex flex-col gap-6">
      {/* Filters + table in one card */}
      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 border-b border-border/60 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo tên hoặc mã bệnh nhân…"
                className="h-10 w-full rounded-full border border-border/80 bg-card pr-4 pl-10 text-sm text-foreground shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15"
              />
            </div>
            <div className="flex w-fit shrink-0 rounded-full border border-border/70 bg-secondary/60 p-1">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setStatus(t.value)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap transition-all",
                    status === t.value ? "bg-card font-medium text-foreground shadow-[0_1px_3px_rgba(23,19,16,0.12)] ring-1 ring-border/60" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs text-muted-foreground">Mức độ AI</span>
            <GradeChip active={grade === null} onClick={() => setGrade(null)} label="Tất cả" />
            {[0, 1, 2, 3, 4].map((g) => (
              <GradeChip
                key={g}
                active={grade === g}
                onClick={() => setGrade(grade === g ? null : g)}
                color={GRADE_COLORS[g]}
                label={`${g} · ${GRADE_LABELS[g]}`}
                count={gradeCounts[g]}
              />
            ))}
            <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              {rows.length} / {cases.length} ca
              {filtered && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                    setGrade(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-teal-deep/20 px-2 py-0.5 text-teal-deep transition-colors hover:bg-teal-deep/10"
                >
                  <X className="h-3 w-3" strokeWidth={2} />
                  Xóa lọc
                </button>
              )}
            </span>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead>
              <tr className="bg-secondary/40 text-left text-xs text-muted-foreground">
                <th className="py-3 pr-4 pl-6 font-medium">Thời gian</th>
                <th className="px-4 py-3 font-medium">Bệnh nhân</th>
                <th className="px-4 py-3 font-medium">AI dự đoán</th>
                <th className="px-4 py-3 font-medium">Đồng thuận</th>
                <th className="px-4 py-3 font-medium">Chất lượng ảnh</th>
                <th className="px-4 py-3 font-medium">Lâm sàng</th>
                <th className="py-3 pr-6 pl-4 font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-sm text-muted-foreground">
                    Không có ca nào khớp với bộ lọc.
                  </td>
                </tr>
              )}
              {rows.map((c) => {
                const when = fmtDateTime(c.createdAt);
                const consensus = Math.round(consensusPercent(c.ai.backboneScores));
                return (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/doctor/workspace/dr/${c.id}`)}
                    className="group cursor-pointer border-t border-border/60 transition-colors hover:bg-secondary/40"
                  >
                    {/* left color strip = AI grade */}
                    <td className="relative py-4 pr-4 pl-6 align-top">
                      <span
                        aria-hidden="true"
                        className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full"
                        style={{ backgroundColor: GRADE_COLORS[c.ai.grade] }}
                      />
                      <p className="font-mono text-[13px] text-foreground">{when.time}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{when.date}</p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <Link
                        href={`/doctor/workspace/dr/${c.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-foreground hover:text-teal-deep hover:underline"
                      >
                        {c.patient.fullName}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="font-mono">{c.patient.patientCode ?? "—"}</span>
                        <span className="mx-1.5 text-border">•</span>
                        {c.patient.dateOfBirth ? `${ageFrom(c.patient.dateOfBirth)} tuổi` : "—"}
                        <span className="mx-1.5 text-border">•</span>
                        {c.patient.gender ? GENDER_LABEL[c.patient.gender] : "—"}
                      </p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <GradeBadge grade={c.ai.grade} />
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">điểm {c.ai.score.toFixed(2)}</p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex items-center gap-2 pt-1">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary">
                          <span className="block h-full rounded-full" style={{ width: `${consensus}%`, backgroundColor: consensusColor(consensus) }} />
                        </span>
                        <span className="font-mono text-xs text-foreground">{consensus}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <span className="inline-flex items-center gap-1.5 pt-0.5 text-xs text-foreground">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: qualityInfo(c.quality).color }} />
                        {qualityInfo(c.quality).label}
                      </span>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        {c.patient.hba1c != null && (
                          <Metric label="HbA1c" value={`${c.patient.hba1c}%`} level={hba1cLevel(c.patient.hba1c)} />
                        )}
                        {c.patient.bloodPressure && (
                          <Metric label="HA" value={c.patient.bloodPressure} level={bpLevel(c.patient.bloodPressure)} />
                        )}
                        {c.patient.hba1c == null && !c.patient.bloodPressure && <span className="text-xs text-muted-foreground">—</span>}
                      </div>
                    </td>
                    <td className="py-4 pr-6 pl-4 align-top">
                      {c.review ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-deep/20 bg-teal-deep/10 px-2.5 py-1 text-xs font-medium text-teal-deep">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                          BS: mức {c.review.doctorGrade}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-deep/20 bg-gold/10 px-2.5 py-1 text-xs font-medium text-gold-deep">
                          <span className="h-1.5 w-1.5 rounded-full bg-gold-deep" />
                          Chờ xác nhận
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer: totals + mock notice */}
        <footer className="flex flex-col gap-3 border-t border-border/60 bg-secondary/30 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <Stat icon={ClipboardList} label="Tổng số ca" value={stats.total} />
            <Stat icon={Hourglass} label="Chờ xác nhận" value={stats.pending} />
            <Stat icon={CheckCircle2} label="Đã xác nhận" value={stats.reviewed} />
            <Stat icon={ShieldAlert} label="Ưu tiên (mức ≥ 3, chờ)" value={stats.urgent} tone="warn" />
          </dl>
          {mock && (
            <span className="inline-flex w-fit items-center gap-1.5 text-xs text-gold-deep">
              <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
              Dữ liệu mẫu — chưa nối với hàng chờ thật
            </span>
          )}
        </footer>
      </section>
    </div>
  );
}

export function GradeChip({
  active,
  onClick,
  label,
  color,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  color?: string;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
        active
          ? "border-teal-deep/30 bg-teal-deep/10 font-medium text-teal-deep"
          : "border-border bg-card text-muted-foreground shadow-xs hover:border-foreground/20 hover:text-foreground"
      )}
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
      {label}
      {count !== undefined && <span className={cn("font-mono", active ? "text-teal-deep/70" : "text-muted-foreground/70")}>{count}</span>}
    </button>
  );
}

export function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof ClipboardList;
  label: string;
  value: number;
  tone?: "warn";
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className={cn("h-3.5 w-3.5", tone === "warn" ? "text-sev-3" : "text-muted-foreground")} strokeWidth={1.75} />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-mono font-semibold", tone === "warn" && value > 0 ? "text-sev-3" : "text-foreground")}>{value}</dd>
    </div>
  );
}
