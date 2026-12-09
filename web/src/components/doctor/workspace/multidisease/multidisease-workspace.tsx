"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ClipboardList, Hourglass, Search, ShieldAlert, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { DISEASE_LABELS, type DiseaseLabel } from "@/lib/screening/multidisease";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { MultiCase } from "@/lib/doctor/workspace-types";
import { Metric, bpLevel, fmtDateTime, hba1cLevel, qualityInfo } from "@/components/doctor/workspace/dr/dr-case-ui";
import { GradeChip, Stat } from "@/components/doctor/workspace/dr/dr-workspace";
import { DISEASE_SHORT, DiseaseBadge, diseaseColor, pct, ranked } from "@/components/doctor/workspace/multidisease/multidisease-case-ui";

const STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "pending", label: "Chờ xác nhận" },
  { value: "reviewed", label: "Đã xác nhận" },
] as const;

/** A pending case worth looking at first: the model's top pick is a disease
 * (not "normal") with at least 50% probability. */
function isPriority(c: MultiCase) {
  return !c.review && c.ai.topLabel !== "normal" && c.ai.topProb >= 0.5;
}

/** Multi-disease workspace (/doctor/workspace/multidisease): one card with
 * the filters (search, status, suspected-disease chips) and the cases
 * table, totals in its footer. Same layout as the DR workspace. Runs on
 * MOCK data for now (lib/mock). */
export function MultidiseaseWorkspace({ cases, mock = false }: { cases: MultiCase[]; mock?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof STATUS_TABS)[number]["value"]>("all");
  const [label, setLabel] = useState<DiseaseLabel | null>(null);

  // Priority order: pending first, then abnormal before normal, then the
  // model's confidence, then newest.
  const sorted = useMemo(
    () =>
      [...cases].sort(
        (a, b) =>
          Number(Boolean(a.review)) - Number(Boolean(b.review)) ||
          Number(a.ai.topLabel === "normal") - Number(b.ai.topLabel === "normal") ||
          b.ai.topProb - a.ai.topProb ||
          b.createdAt.localeCompare(a.createdAt)
      ),
    [cases]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter(
      (c) =>
        (status === "all" || (status === "pending" ? !c.review : Boolean(c.review))) &&
        (label === null || c.ai.topLabel === label) &&
        (!q || c.patient.fullName.toLowerCase().includes(q) || (c.patient.patientCode ?? "").toLowerCase().includes(q))
    );
  }, [sorted, query, status, label]);

  const labelCounts = useMemo(() => {
    const counts = Object.fromEntries(DISEASE_LABELS.map((l) => [l, 0])) as Record<DiseaseLabel, number>;
    for (const c of cases) counts[c.ai.topLabel] += 1;
    return counts;
  }, [cases]);

  const stats = {
    total: cases.length,
    pending: cases.filter((c) => !c.review).length,
    reviewed: cases.filter((c) => c.review).length,
    urgent: cases.filter(isPriority).length,
  };
  const filtered = query.trim() !== "" || status !== "all" || label !== null;

  return (
    <div className="flex flex-col gap-6">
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
            <span className="mr-1 text-xs text-muted-foreground">AI nghi ngờ</span>
            <GradeChip active={label === null} onClick={() => setLabel(null)} label="Tất cả" />
            {DISEASE_LABELS.filter((l) => labelCounts[l] > 0).map((l) => (
              <GradeChip
                key={l}
                active={label === l}
                onClick={() => setLabel(label === l ? null : l)}
                color={diseaseColor(l)}
                label={DISEASE_SHORT[l]}
                count={labelCounts[l]}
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
                    setLabel(null);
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
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="bg-secondary/40 text-left text-xs text-muted-foreground">
                <th className="py-3 pr-4 pl-6 font-medium">Thời gian</th>
                <th className="px-4 py-3 font-medium">Bệnh nhân</th>
                <th className="px-4 py-3 font-medium">AI nghi ngờ</th>
                <th className="px-4 py-3 font-medium">Khả năng khác</th>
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
                const others = ranked(c.ai.probs).slice(1, 3);
                return (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/doctor/workspace/multidisease/${c.id}`)}
                    className="group cursor-pointer border-t border-border/60 transition-colors hover:bg-secondary/40"
                  >
                    {/* left color strip = suspected disease */}
                    <td className="relative py-4 pr-4 pl-6 align-top">
                      <span
                        aria-hidden="true"
                        className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full"
                        style={{ backgroundColor: diseaseColor(c.ai.topLabel) }}
                      />
                      <p className="font-mono text-[13px] text-foreground">{when.time}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{when.date}</p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <Link
                        href={`/doctor/workspace/multidisease/${c.id}`}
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
                      <DiseaseBadge label={c.ai.topLabel} prob={c.ai.topProb} />
                    </td>
                    <td className="px-4 py-4 align-top">
                      <ul className="flex flex-col gap-1.5 pt-0.5">
                        {others.map(([l, p]) => (
                          <li key={l} className="flex items-center gap-2 text-xs">
                            <span className="w-24 truncate text-muted-foreground">{DISEASE_SHORT[l]}</span>
                            <span className="h-1.5 w-14 overflow-hidden rounded-full bg-secondary">
                              <span className="block h-full rounded-full" style={{ width: pct(p), backgroundColor: diseaseColor(l) }} />
                            </span>
                            <span className="font-mono text-foreground">{pct(p)}</span>
                          </li>
                        ))}
                      </ul>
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
                        <span className="inline-flex max-w-52 items-center gap-1.5 rounded-full bg-teal-deep/10 px-2.5 py-1 text-xs font-medium text-teal-deep">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                          <span className="truncate">BS: {c.review.confirmedLabels.map((l) => DISEASE_SHORT[l]).join(", ")}</span>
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
            <Stat icon={ShieldAlert} label="Ưu tiên (nghi bệnh ≥ 50%, chờ)" value={stats.urgent} tone="warn" />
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
