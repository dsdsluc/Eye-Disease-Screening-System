import Link from "next/link";
import {
  Activity as ActivityIcon,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Focus,
  History,
  Layers,
  Plus,
  ScanEye,
  ScanFace,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

import { requirePatientPage } from "@/lib/server/auth/page-guards";
import { followUpDueDate, loadPatientOverview, notePreview } from "@/lib/server/patient/patient-overview";
import { GRADE_COLORS, GRADE_LABELS } from "@/lib/screening/dr";
import { DISEASE_INFO, type DiseaseLabel } from "@/lib/screening/multidisease";
import { getAmdAdvice } from "@/lib/screening/amd";
import { getCataractAdvice } from "@/lib/screening/cataract";
import { pickGreeting } from "@/lib/patient/greetings";

const PROFILE_FIELDS = [
  "phone",
  "dateOfBirth",
  "gender",
  "nationalId",
  "insuranceNumber",
  "address",
  "occupation",
  "bloodType",
  "emergencyContactName",
  "emergencyContactPhone",
  "medicalHistory",
  "allergies",
] as const;

const DAY = 24 * 60 * 60 * 1000;
const STALE_AFTER_DAYS = 365;

function fmtDate(d: Date): string {
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

type Snapshot = {
  key: string;
  title: string;
  icon: LucideIcon;
  screenHref: string;
  latest: { value: string; detail: string; color: string; date: Date; href: string } | null;
};

type Alert = { tone: "warn" | "info"; text: string; href: string };

type Activity = { key: string; label: string; summary: string; color: string; date: Date; href: string };

/** /patient -- the patient's default landing page after login: who they are
 * (patient code, profile completeness), what needs attention (fixed rules,
 * not AI), the latest result per screening, the newest doctor note + its
 * follow-up, and the 5 most recent screenings. Server-rendered straight
 * from Prisma (lib/server/patient-overview.ts), no client fetch. */
export default async function PatientOverviewPage() {
  const user = await requirePatientPage();

  const { patient, scans, multidisease, glaucoma, amd, cataract, latestReview } = await loadPatientOverview(user.id);
  const now = Date.now();

  // ① profile completeness
  const filled = patient ? PROFILE_FIELDS.filter((key) => Boolean(patient[key])).length : 0;
  const pct = Math.round((filled / PROFILE_FIELDS.length) * 100);

  // ③ latest result per screening
  const dr = scans[0];
  const md = multidisease[0];
  const gl = glaucoma[0];
  const am = amd[0];
  const ca = cataract[0];
  const amdAdvice = am ? getAmdAdvice(am.probAmd) : null;
  const cataractAdvice = ca ? getCataractAdvice(ca.probCataract) : null;
  const glaucomaSuspect = gl?.label === "glaucoma";

  const snapshots: Snapshot[] = [
    {
      key: "dr",
      title: "Võng mạc tiểu đường",
      icon: ScanEye,
      screenHref: "/patient/screening/dr",
      latest: dr
        ? {
            value: `Mức ${dr.grade}`,
            detail: GRADE_LABELS[dr.grade],
            color: GRADE_COLORS[dr.grade],
            date: dr.createdAt,
            href: `/patient/results/${dr.id}`,
          }
        : null,
    },
    {
      key: "glaucoma",
      title: "Tăng nhãn áp",
      icon: Eye,
      screenHref: "/patient/screening/glaucoma",
      latest: gl
        ? {
            value: glaucomaSuspect ? "Nghi ngờ" : "Bình thường",
            detail: `${(gl.probGlaucoma * 100).toFixed(0)}% xác suất`,
            color: glaucomaSuspect ? DISEASE_INFO.glaucoma.color : "var(--color-sev-0)",
            date: gl.createdAt,
            href: `/patient/glaucoma/${gl.id}`,
          }
        : null,
    },
    {
      key: "amd",
      title: "Thoái hóa điểm vàng",
      icon: Focus,
      screenHref: "/patient/screening/amd",
      latest:
        am && amdAdvice
          ? {
              value: `${(am.probAmd * 100).toFixed(0)}%`,
              detail: amdAdvice.title,
              color: amdAdvice.color,
              date: am.createdAt,
              href: `/patient/amd/${am.id}`,
            }
          : null,
    },
    {
      key: "cataract",
      title: "Đục thủy tinh thể",
      icon: ScanFace,
      screenHref: "/patient/screening/cataract",
      latest:
        ca && cataractAdvice
          ? {
              value: `${(ca.probCataract * 100).toFixed(0)}%`,
              detail: cataractAdvice.title,
              color: cataractAdvice.color,
              date: ca.createdAt,
              href: `/patient/cataract/${ca.id}`,
            }
          : null,
    },
    {
      key: "multidisease",
      title: "Sàng lọc đa bệnh",
      icon: Layers,
      screenHref: "/patient/screening/multidisease",
      latest: md
        ? {
            value: DISEASE_INFO[md.topLabel as DiseaseLabel]?.label ?? md.topLabel,
            detail: `Tín hiệu mạnh nhất · ${(md.topProb * 100).toFixed(0)}%`,
            color: DISEASE_INFO[md.topLabel as DiseaseLabel]?.color ?? "var(--color-muted-foreground)",
            date: md.createdAt,
            href: `/patient/multidisease/${md.id}`,
          }
        : null,
    },
  ];

  // ② attention -- fixed rules only
  const alerts: Alert[] = [];
  if (dr && dr.grade >= 2) {
    alerts.push({ tone: "warn", text: `Võng mạc tiểu đường mức ${dr.grade} (${GRADE_LABELS[dr.grade]}) — nên khám chuyên khoa mắt.`, href: `/patient/results/${dr.id}` });
  }
  if (gl && glaucomaSuspect) {
    alerts.push({ tone: "warn", text: `Nghi ngờ tăng nhãn áp (${(gl.probGlaucoma * 100).toFixed(0)}%) — nên đo nhãn áp và khám chuyên khoa.`, href: `/patient/glaucoma/${gl.id}` });
  }
  if (am && am.probAmd >= 0.6) {
    alerts.push({ tone: "warn", text: `Thoái hóa điểm vàng: ${amdAdvice?.title.toLowerCase()}.`, href: `/patient/amd/${am.id}` });
  }
  if (ca && ca.probCataract >= 0.6) {
    alerts.push({ tone: "warn", text: `Đục thủy tinh thể: ${cataractAdvice?.title.toLowerCase()}.`, href: `/patient/cataract/${ca.id}` });
  }
  if (dr?.qualityLabel === "reject") {
    alerts.push({ tone: "info", text: "Ảnh võng mạc gần nhất chất lượng kém — nên chụp lại để có kết quả chính xác hơn.", href: "/patient/screening/dr" });
  }
  const due = latestReview?.followUp ? followUpDueDate(latestReview.followUp, latestReview.updatedAt) : null;
  if (due && due.getTime() <= now) {
    alerts.push({ tone: "warn", text: `Đã đến hạn tái khám theo đề xuất của bác sĩ (${fmtDate(due)}).`, href: latestReview!.href });
  }
  const lastActivity = Math.max(
    ...[dr, md, gl, am, ca].filter(Boolean).map((x) => x!.createdAt.getTime()),
    0
  );
  if (lastActivity && now - lastActivity > STALE_AFTER_DAYS * DAY) {
    alerts.push({ tone: "info", text: "Đã hơn 12 tháng bạn chưa sàng lọc lại — nên kiểm tra mắt định kỳ.", href: "/patient/screening/dr" });
  }

  // ⑤ recent activity across every screening type
  const activity: Activity[] = [
    ...scans.map((s) => ({ key: `dr-${s.id}`, label: "Võng mạc tiểu đường", summary: `Mức ${s.grade} · ${GRADE_LABELS[s.grade]}`, color: GRADE_COLORS[s.grade], date: s.createdAt, href: `/patient/results/${s.id}` })),
    ...multidisease.map((s) => ({ key: `md-${s.id}`, label: "Sàng lọc đa bệnh", summary: DISEASE_INFO[s.topLabel as DiseaseLabel]?.label ?? s.topLabel, color: DISEASE_INFO[s.topLabel as DiseaseLabel]?.color ?? "var(--color-muted-foreground)", date: s.createdAt, href: `/patient/multidisease/${s.id}` })),
    ...glaucoma.map((s) => ({ key: `gl-${s.id}`, label: "Tăng nhãn áp", summary: s.label === "glaucoma" ? "Nghi ngờ" : "Bình thường", color: s.label === "glaucoma" ? DISEASE_INFO.glaucoma.color : "var(--color-sev-0)", date: s.createdAt, href: `/patient/glaucoma/${s.id}` })),
    ...amd.map((s) => ({ key: `am-${s.id}`, label: "Thoái hóa điểm vàng", summary: getAmdAdvice(s.probAmd).title, color: getAmdAdvice(s.probAmd).color, date: s.createdAt, href: `/patient/amd/${s.id}` })),
    ...cataract.map((s) => ({ key: `ca-${s.id}`, label: "Đục thủy tinh thể", summary: getCataractAdvice(s.probCataract).title, color: getCataractAdvice(s.probCataract).color, date: s.createdAt, href: `/patient/cataract/${s.id}` })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 5);

  const hasAny = activity.length > 0;
  const greeting = pickGreeting((patient?.fullName ?? user.fullName).trim());


  const today = new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const screenedCount = snapshots.filter((s) => s.latest).length;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8 lg:pt-10">
      {/* ① Greeting + profile */}
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground first-letter:uppercase">{today}</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-balance text-foreground sm:text-3xl">{greeting}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card px-3 py-1 text-xs text-muted-foreground shadow-xs">
              Mã bệnh nhân
              <span className="font-mono font-semibold text-foreground">{user.patientCode}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-3 py-1 text-xs text-muted-foreground shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-deep" />
              Đã sàng lọc <span className="font-mono font-semibold text-foreground">{screenedCount}/5</span> dịch vụ
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <Link
            href="/patient/account"
            className="group flex flex-col justify-center gap-2 rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-xs transition-colors hover:border-teal-deep/30 sm:w-64"
          >
            <span className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Hồ sơ hoàn thiện</span>
              <span className="font-mono text-muted-foreground">{pct}%</span>
            </span>
            <span className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <span className="block h-full rounded-full bg-linear-to-r from-teal to-teal-deep" style={{ width: `${pct}%` }} />
            </span>
            <span className="flex items-center gap-1 text-xs text-teal-deep">
              {filled < PROFILE_FIELDS.length ? `Bổ sung ${PROFILE_FIELDS.length - filled} mục còn thiếu` : "Xem hồ sơ"}
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </span>
          </Link>
          <Link
            href="/patient/screening/dr"
            className="glossy shadow-bubble group inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Sàng lọc mới
          </Link>
        </div>
      </section>

      {/* ② Needs attention (only once there's something screened) */}
      {hasAny &&
        (alerts.length === 0 ? (
          <div className="flex items-center gap-3 rounded-2xl border border-sev-0/25 bg-sev-0/[0.06] px-5 py-3.5 text-sm text-foreground">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sev-0/15">
              <CheckCircle2 className="h-4 w-4 text-sev-0" strokeWidth={2} />
            </span>
            Chưa có điểm nào cần chú ý từ các lần sàng lọc gần nhất.
          </div>
        ) : (
          <Panel icon={AlertTriangle} title="Cần chú ý" count={alerts.length} tone="warn">
            <ul className="flex flex-col gap-2">
              {alerts.map((a) => (
                <li key={a.text}>
                  <Link
                    href={a.href}
                    className={
                      "group relative flex items-start gap-3 overflow-hidden rounded-xl border px-4 py-3 pl-5 text-sm transition-colors " +
                      (a.tone === "warn"
                        ? "border-sev-3/20 bg-sev-3/[0.06] hover:bg-sev-3/10"
                        : "border-border/70 bg-secondary/50 hover:bg-secondary")
                    }
                  >
                    <span
                      aria-hidden="true"
                      className={"absolute inset-y-0 left-0 w-1 " + (a.tone === "warn" ? "bg-sev-3" : "bg-muted-foreground/40")}
                    />
                    {a.tone === "warn" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sev-3" strokeWidth={1.75} />
                    ) : (
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    )}
                    <span className="flex-1 text-foreground">{a.text}</span>
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ))}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* ③ Latest result per screening */}
        <Panel icon={ActivityIcon} title="Tình trạng gần nhất" description="Kết quả mới nhất của từng dịch vụ sàng lọc">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {snapshots.map((s) => {
              const Icon = s.icon;
              return s.latest ? (
                <Link
                  key={s.key}
                  href={s.latest.href}
                  className="group relative flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-[0_8px_24px_-12px_rgba(23,19,16,0.18)]"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted-foreground">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-secondary">
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                      <span className="truncate">{s.title}</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" strokeWidth={1.75} />
                  </span>
                  <span className="mt-4 text-xl font-semibold tracking-tight text-foreground">{s.latest.value}</span>
                  <span
                    className="mt-2 inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      color: s.latest.color,
                      backgroundColor: `color-mix(in oklab, ${s.latest.color} 10%, transparent)`,
                    }}
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: s.latest.color }} />
                    <span className="truncate">{s.latest.detail}</span>
                  </span>
                  <span className="mt-4 border-t border-border/60 pt-3 font-mono text-[11px] text-muted-foreground">
                    {fmtDate(s.latest.date)}
                  </span>
                </Link>
              ) : (
                <Link
                  key={s.key}
                  href={s.screenHref}
                  className="group flex flex-col rounded-xl border border-dashed border-border bg-secondary/30 p-4 transition-colors hover:border-teal-deep/40 hover:bg-teal-deep/[0.03]"
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-card">
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    {s.title}
                  </span>
                  <span className="mt-4 text-sm text-muted-foreground">Chưa có kết quả</span>
                  <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-medium text-teal-deep">
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    Sàng lọc ngay
                  </span>
                </Link>
              );
            })}
          </div>
        </Panel>

        {/* ④ Latest doctor note */}
        <Panel icon={Stethoscope} title="Ghi chú bác sĩ mới nhất">
          {latestReview ? (
            <Link href={latestReview.href} className="group flex flex-1 flex-col gap-4">
              <span className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-linear-to-br from-teal to-teal-deep text-white ring-4 ring-teal-deep/10">
                  <Stethoscope className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{latestReview.doctorName}</span>
                  <span className="block text-xs text-muted-foreground">
                    {latestReview.kind} · {fmtDate(latestReview.updatedAt)}
                  </span>
                </span>
              </span>
              {notePreview(latestReview.note) && (
                <blockquote className="border-l-2 border-teal-deep/40 pl-4 text-sm leading-relaxed text-foreground/90">
                  {notePreview(latestReview.note)}
                </blockquote>
              )}
              {(latestReview.followUp || latestReview.recommendation) && (
                <span className="mt-auto flex items-start gap-3 rounded-xl border border-border/70 bg-secondary/50 px-4 py-3 text-sm">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-teal-deep" strokeWidth={1.75} />
                  <span>
                    {latestReview.followUp ? (
                      <>
                        Tái khám: <span className="font-medium text-foreground">{latestReview.followUp}</span>
                        {due && <span className="block text-xs text-muted-foreground">Dự kiến khoảng {fmtDate(due)}</span>}
                      </>
                    ) : (
                      <>
                        Hướng xử lý: <span className="font-medium text-foreground">{latestReview.recommendation}</span>
                      </>
                    )}
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-deep">
                Xem chi tiết
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
              </span>
            </Link>
          ) : (
            <EmptyState icon={Stethoscope} text="Khi bác sĩ xem lại kết quả sàng lọc của bạn, ghi chú sẽ hiện ở đây." />
          )}
        </Panel>
      </div>

      {/* ⑤ Recent activity */}
      {hasAny && (
        <Panel
          icon={History}
          title="Hoạt động gần đây"
          action={
            <Link
              href="/patient/history"
              className="group inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-teal-deep transition-colors hover:bg-teal-deep/10"
            >
              Xem sổ khám mắt
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </Link>
          }
          flush
        >
          <ul className="divide-y divide-border/60">
            {activity.map((a) => (
              <li key={a.key}>
                <Link
                  href={a.href}
                  className="group flex items-center gap-4 px-6 py-3.5 text-sm transition-colors hover:bg-secondary/40"
                >
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full"
                    style={{ backgroundColor: `color-mix(in oklab, ${a.color} 12%, transparent)` }}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: a.color }} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{a.summary}</span>
                    <span className="block truncate text-xs text-muted-foreground">{a.label}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{fmtDate(a.date)}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-all group-hover:translate-x-0.5 group-hover:text-foreground" strokeWidth={1.75} />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/** The dashboard's one card anatomy: an icon + title header row (optional
 * description, count badge and trailing action), then the body. `flush`
 * drops the body padding for edge-to-edge lists. */
function Panel({
  icon: Icon,
  title,
  description,
  count,
  action,
  tone,
  flush = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  count?: number;
  action?: React.ReactNode;
  tone?: "warn";
  flush?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
      <header className="flex items-center justify-between gap-4 border-b border-border/60 px-6 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={
              "grid h-8 w-8 shrink-0 place-items-center rounded-lg " +
              (tone === "warn" ? "bg-sev-3/10 text-sev-3" : "bg-secondary text-foreground/70")
            }
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              {title}
              {count !== undefined && (
                <span
                  className={
                    "rounded-full px-1.5 py-px font-mono text-[10px] " +
                    (tone === "warn" ? "bg-sev-3/15 text-sev-3" : "bg-secondary text-muted-foreground")
                  }
                >
                  {count}
                </span>
              )}
            </h2>
            {description && <p className="truncate text-xs text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className={flush ? "flex flex-1 flex-col" : "flex flex-1 flex-col p-5 sm:p-6"}>{children}</div>
    </section>
  );
}

function EmptyState({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-6 py-10 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-secondary">
        <Icon className="h-4.5 w-4.5 text-muted-foreground" strokeWidth={1.75} />
      </span>
      <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}
