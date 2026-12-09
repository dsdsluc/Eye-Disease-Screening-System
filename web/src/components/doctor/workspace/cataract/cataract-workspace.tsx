"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ClipboardList, Crop, Hourglass, Search, ShieldAlert, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { CataractCase } from "@/lib/doctor/workspace-types";
import { Metric, fmtDateTime, qualityInfo } from "@/components/doctor/workspace/dr/dr-case-ui";
import { GradeChip, Stat } from "@/components/doctor/workspace/dr/dr-workspace";
import { LABEL_TEXT, TIER_SHORT, TierBadge, acuityLevel, acuityTenths, pct, tierColor, tierOf } from "@/components/doctor/workspace/cataract/cataract-case-ui";

const STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "pending", label: "Chờ xác nhận" },
  { value: "reviewed", label: "Đã xác nhận" },
] as const;

/** Cataract workspace (/doctor/workspace/cataract): one card with the
 * filters (search, status, AI tier chips) and the cases table, totals in its
 * footer. Same layout as the DR workspace. Runs on MOCK data for now. */
export function CataractWorkspace({ cases, mock = false }: { cases: CataractCase[]; mock?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof STATUS_TABS)[number]["value"]>("all");
  const [tier, setTier] = useState<number | null>(null);

  // Priority order: pending first, then highest cataract probability, then newest.
  const sorted = useMemo(
    () =>
      [...cases].sort(
        (a, b) =>
          Number(Boolean(a.review)) - Number(Boolean(b.review)) ||
          b.ai.probCataract - a.ai.probCataract ||
          b.createdAt.localeCompare(a.createdAt)
      ),
    [cases]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter(
      (c) =>
        (status === "all" || (status === "pending" ? !c.review : Boolean(c.review))) &&
        (tier === null || tierOf(c.ai.probCataract) === tier) &&
        (!q || c.patient.fullName.toLowerCase().includes(q) || (c.patient.patientCode ?? "").toLowerCase().includes(q))
    );
  }, [sorted, query, status, tier]);

  const tierCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const c of cases) counts[tierOf(c.ai.probCataract)] += 1;
    return counts;
  }, [cases]);

  const stats = {
    total: cases.length,
    pending: cases.filter((c) => !c.review).length,
    reviewed: cases.filter((c) => c.review).length,
    urgent: cases.filter((c) => !c.review && tierOf(c.ai.probCataract) >= 3).length,
  };
  const filtered = query.trim() !== "" || status !== "all" || tier !== null;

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
            <span className="mr-1 text-xs text-muted-foreground">Mức nghi ngờ AI</span>
            <GradeChip active={tier === null} onClick={() => setTier(null)} label="Tất cả" />
            {[4, 3, 2, 1, 0].map((i) => (
              <GradeChip
                key={i}
                active={tier === i}
                onClick={() => setTier(tier === i ? null : i)}
                color={tierColor(i)}
                label={TIER_SHORT[i]}
                count={tierCounts[i]}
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
                    setTier(null);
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
                <th className="px-4 py-3 font-medium">Xác suất đục TTT</th>
                <th className="px-4 py-3 font-medium">Ảnh</th>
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
                const color = tierColor(tierOf(c.ai.probCataract));
                const acuity = c.patient.acuity;
                return (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/doctor/workspace/cataract/${c.id}`)}
                    className="group cursor-pointer border-t border-border/60 transition-colors hover:bg-secondary/40"
                  >
                    {/* left color strip = AI tier */}
                    <td className="relative py-4 pr-4 pl-6 align-top">
                      <span aria-hidden="true" className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full" style={{ backgroundColor: color }} />
                      <p className="font-mono text-[13px] text-foreground">{when.time}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{when.date}</p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <Link
                        href={`/doctor/workspace/cataract/${c.id}`}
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
                      <TierBadge p={c.ai.probCataract} />
                      <p className="mt-1 text-[11px] text-muted-foreground">{LABEL_TEXT[c.ai.label]}</p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex items-center gap-2 pt-1">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary">
                          <span className="block h-full rounded-full" style={{ width: pct(c.ai.probCataract), backgroundColor: color }} />
                        </span>
                        <span className="font-mono text-xs text-foreground">{pct(c.ai.probCataract)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex flex-col items-start gap-1.5 pt-0.5">
                        <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: qualityInfo(c.quality).color }} />
                          {qualityInfo(c.quality).label}
                        </span>
                        {!c.ai.eyeCropApplied && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-sev-3">
                            <Crop className="h-3 w-3" strokeWidth={1.75} />
                            Chưa cắt vùng mắt
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        {acuity && (
                          <Metric
                            label="TL"
                            value={`${acuity.right ?? "—"} · ${acuity.left ?? "—"}`}
                            level={(() => {
                              const t = [acuity.right, acuity.left].map(acuityTenths).filter((x): x is number => x != null);
                              return t.length ? acuityLevel(Math.min(...t)) : null;
                            })()}
                          />
                        )}
                        {c.patient.diabetes && (
                          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground">Tiểu đường</span>
                        )}
                        {!acuity && !c.patient.diabetes && <span className="text-xs text-muted-foreground">—</span>}
                      </div>
                    </td>
                    <td className="py-4 pr-6 pl-4 align-top">
                      {c.review ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-deep/20 bg-teal-deep/10 px-2.5 py-1 text-xs font-medium text-teal-deep">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                          BS: {LABEL_TEXT[c.review.confirmedLabel]}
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
            <Stat icon={ShieldAlert} label="Ưu tiên (nghi ngờ ≥ 60%, chờ)" value={stats.urgent} tone="warn" />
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
