import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Focus,
  Layers,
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

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      {/* ① Greeting + profile */}
      <section className="flex flex-col gap-5 rounded-3xl border border-border/60 bg-linear-to-br from-secondary/70 via-background to-background p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <p className="font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep">Tổng quan</p>
          {/* Greeting and patient code side by side; wraps on narrow screens. */}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-xl font-medium tracking-tight text-foreground sm:text-2xl">{greeting}</h1>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-deep/20 bg-teal-deep/10 px-3 py-1 text-xs text-teal-deep">
              Mã bệnh nhân
              <span className="font-mono font-semibold">{user.patientCode}</span>
            </span>
          </div>
        </div>
        <Link
          href="/patient/account"
          className="group flex w-full flex-col gap-2 rounded-2xl border border-border/60 bg-card/80 px-5 py-4 transition-colors hover:bg-card sm:w-72"
        >
          <span className="flex items-center justify-between text-sm">
            <span className="font-medium text-foreground">Hồ sơ hoàn thiện</span>
            <span className="font-mono text-muted-foreground">
              {filled}/{PROFILE_FIELDS.length}
            </span>
          </span>
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <span className="block h-full rounded-full bg-teal-deep" style={{ width: `${pct}%` }} />
          </span>
          <span className="flex items-center gap-1 text-xs text-teal-deep">
            {filled < PROFILE_FIELDS.length ? "Bổ sung thông tin" : "Xem hồ sơ"}
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
          </span>
        </Link>
      </section>

      {/* ② Needs attention (only once there's something screened) */}
      {hasAny && (
        <section className="rounded-3xl border border-border/60 bg-card/80 p-6 backdrop-blur-xl">
          <h2 className="font-condensed text-[11px] uppercase tracking-wider text-muted-foreground">Cần chú ý</h2>
          {alerts.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-foreground">
              <CheckCircle2 className="h-4 w-4 text-sev-0" strokeWidth={1.75} />
              Chưa có điểm nào cần chú ý từ các lần sàng lọc gần nhất.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {alerts.map((a) => (
                <li key={a.text}>
                  <Link
                    href={a.href}
                    className={
                      "group flex items-start gap-3 rounded-2xl px-4 py-3 text-sm transition-colors " +
                      (a.tone === "warn" ? "bg-sev-3/10 hover:bg-sev-3/15" : "bg-secondary/70 hover:bg-secondary")
                    }
                  >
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
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* ③ Latest result per screening */}
        <section className="rounded-3xl border border-border/60 bg-card/80 p-6 backdrop-blur-xl">
          <h2 className="font-condensed text-[11px] uppercase tracking-wider text-muted-foreground">Tình trạng gần nhất</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {snapshots.map((s) => {
              const Icon = s.icon;
              return s.latest ? (
                <Link
                  key={s.key}
                  href={s.latest.href}
                  className="group flex flex-col gap-2 rounded-2xl border border-border/60 bg-background/60 p-4 transition-colors hover:bg-card"
                >
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {s.title}
                  </span>
                  <span className="flex items-baseline gap-2">
                    <span className="h-2 w-2 shrink-0 translate-y-[-2px] rounded-full" style={{ backgroundColor: s.latest.color }} />
                    <span className="text-lg font-semibold text-foreground">{s.latest.value}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{s.latest.detail}</span>
                  <span className="mt-auto pt-1 font-mono text-[11px] text-muted-foreground/80">{fmtDate(s.latest.date)}</span>
                </Link>
              ) : (
                <div key={s.key} className="flex flex-col gap-2 rounded-2xl border border-dashed border-border p-4">
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {s.title}
                  </span>
                  <span className="text-sm text-muted-foreground">Chưa sàng lọc</span>
                  <Link
                    href={s.screenHref}
                    className="group mt-auto inline-flex items-center gap-1 pt-1 text-xs font-medium text-teal-deep"
                  >
                    Sàng lọc ngay
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* ④ Latest doctor note */}
        <section className="flex flex-col rounded-3xl border border-border/60 bg-card/80 p-6 backdrop-blur-xl">
          <h2 className="font-condensed text-[11px] uppercase tracking-wider text-muted-foreground">Ghi chú bác sĩ mới nhất</h2>
          {latestReview ? (
            <Link href={latestReview.href} className="group mt-4 flex flex-1 flex-col gap-3">
              <span className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-deep/10">
                  <Stethoscope className="h-4 w-4 text-teal-deep" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{latestReview.doctorName}</span>
                  <span className="block text-xs text-muted-foreground">
                    {latestReview.kind} · {fmtDate(latestReview.updatedAt)}
                  </span>
                </span>
              </span>
              {notePreview(latestReview.note) && (
                <p className="text-sm leading-relaxed text-foreground/90">“{notePreview(latestReview.note)}”</p>
              )}
              {(latestReview.followUp || latestReview.recommendation) && (
                <span className="mt-auto flex items-start gap-2 rounded-2xl bg-secondary/70 px-4 py-3 text-sm">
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
            </Link>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Chưa có ghi chú nào. Khi bác sĩ xem lại kết quả sàng lọc của bạn, ghi chú sẽ hiện ở đây.
            </p>
          )}
        </section>
      </div>

      {/* ⑤ Recent activity */}
      {hasAny && (
        <section className="rounded-3xl border border-border/60 bg-card/80 p-6 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-condensed text-[11px] uppercase tracking-wider text-muted-foreground">Hoạt động gần đây</h2>
            <Link href="/patient/history" className="group inline-flex items-center gap-1 text-xs font-medium text-teal-deep">
              Xem sổ khám mắt
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-border/70">
            {activity.map((a) => (
              <li key={a.key}>
                <Link href={a.href} className="group flex items-center gap-3 py-3 text-sm">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: a.color }} />
                  <span className="w-44 shrink-0 truncate text-muted-foreground">{a.label}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">{a.summary}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{fmtDate(a.date)}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
