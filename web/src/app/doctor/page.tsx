import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  Hourglass,
  ImageIcon,
  ListChecks,
  Stethoscope,
  Users,
} from "lucide-react";

import { prisma } from "@/lib/server/db/prisma";
import { getSessionUser } from "@/lib/server/auth/auth";
import { SERVICE_INFO, isEncounterService } from "@/lib/doctor/encounter";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function greeting(now: Date) {
  const h = now.getHours();
  return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
}

function fmtTime(d: Date) {
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

const cardClass = "rounded-3xl border border-border/70 bg-card";

/** "Tổng quan" -- the doctor's day at a glance, built around lượt khám:
 * greeting + quick actions, today's numbers, the visits still open, the
 * upcoming follow-ups and the latest concluded visits. */
export default async function DoctorDashboardPage() {
  const now = new Date();
  const today = startOfToday();
  const in30Days = new Date(today.getTime() + 30 * 86_400_000);

  const [
    user,
    todayCount,
    openCount,
    completedToday,
    patientCount,
    pendingScans,
    pendingScreenings,
    pendingGlaucoma,
    pendingCataract,
    pendingAmd,
    openEncounters,
    upcoming,
    recentDone,
  ] = await Promise.all([
    getSessionUser(),
    prisma.encounter.count({ where: { createdAt: { gte: today } } }),
    prisma.encounter.count({ where: { status: "in_progress" } }),
    prisma.encounter.count({ where: { status: "completed", concludedAt: { gte: today } } }),
    prisma.patient.count(),
    prisma.scan.count({ where: { doctorReview: null, encounterId: null } }),
    prisma.multidiseaseScreening.count({ where: { screeningReview: null, encounterId: null } }),
    prisma.glaucomaScreening.count({ where: { glaucomaReview: null, encounterId: null } }),
    prisma.cataractScreening.count({ where: { cataractReview: null, encounterId: null } }),
    prisma.amdScreening.count({ where: { amdReview: null, encounterId: null } }),
    prisma.encounter.findMany({
      where: { status: "in_progress" },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        patient: { select: { fullName: true, patientCode: true } },
        _count: { select: { images: true, scans: true, multidiseaseScreenings: true, glaucomaScreenings: true, amdScreenings: true, cataractScreenings: true } },
      },
    }),
    prisma.encounter.findMany({
      where: { status: "completed", followUpDate: { gte: today, lte: in30Days } },
      orderBy: { followUpDate: "asc" },
      take: 6,
      include: { patient: { select: { fullName: true, patientCode: true } } },
    }),
    prisma.encounter.findMany({
      where: { status: "completed" },
      orderBy: { concludedAt: "desc" },
      take: 5,
      include: { patient: { select: { fullName: true, patientCode: true } } },
    }),
  ]);

  const pendingReviews = pendingScans + pendingScreenings + pendingGlaucoma + pendingCataract + pendingAmd;
  const dateLabel = now.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });

  const stats = [
    { label: "Lượt khám hôm nay", value: todayCount, icon: ClipboardList, href: "/doctor/encounters", tone: "text-teal-deep bg-teal-deep/10" },
    { label: "Đang khám", value: openCount, icon: Hourglass, href: "/doctor/encounters", tone: "text-gold-deep bg-gold/15" },
    { label: "Hoàn tất hôm nay", value: completedToday, icon: CheckCircle2, href: "/doctor/encounters", tone: "text-sev-0 bg-sev-0/12" },
    { label: "Ca online chờ xem", value: pendingReviews, icon: ListChecks, href: "/doctor/queue", tone: "text-sev-3 bg-sev-3/12" },
  ];

  return (
    <>
      {/* Title row */}
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-muted-foreground first-letter:uppercase">{dateLabel}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {greeting(now)}, <span className="text-teal-deep">BS. {user?.fullName ?? ""}</span>
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {openCount > 0 ? (
              <>
                Bạn đang có <span className="font-medium text-foreground">{openCount} lượt khám</span> chưa hoàn tất
                {pendingReviews > 0 && (
                  <>
                    {" "}
                    và <span className="font-medium text-foreground">{pendingReviews} ca online</span> chờ xem
                  </>
                )}
                .
              </>
            ) : (
              "Không có lượt khám nào đang mở."
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/doctor/encounters"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-teal-deep/40 hover:text-teal-deep"
          >
            <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
            Ca đã khám
          </Link>
          <Link
            href="/doctor/new-case"
            className="glossy shadow-bubble inline-flex items-center gap-1.5 rounded-full bg-teal-deep px-4 py-2 text-sm font-medium text-paper transition-transform hover:scale-[1.02]"
          >
            <FilePlus2 className="h-4 w-4" strokeWidth={1.75} />
            Ca mới
          </Link>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-4 @4xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, href, tone }) => (
          <Link
            key={label}
            href={href}
            className={`${cardClass} group flex items-center gap-4 px-5 py-4 transition-colors hover:border-teal-deep/30`}
          >
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${tone}`}>
              <Icon className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block font-mono text-2xl font-semibold leading-none text-foreground">{value}</span>
              <span className="mt-1 block truncate text-xs text-muted-foreground">{label}</span>
            </span>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Open visits */}
        <section className={cardClass}>
          <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5 sm:px-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Hourglass className="h-4 w-4 text-gold-deep" strokeWidth={1.75} />
              Lượt khám đang mở
            </h2>
            <Link href="/doctor/encounters" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-teal-deep">
              Xem tất cả
              <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
            </Link>
          </div>
          {openEncounters.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
              <p className="text-sm text-muted-foreground">Không có lượt khám nào đang mở.</p>
              <Link href="/doctor/new-case" className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-deep hover:underline">
                <FilePlus2 className="h-4 w-4" strokeWidth={1.75} />
                Tạo ca mới
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {openEncounters.map((e) => {
                const services = e.services.filter(isEncounterService);
                const c = e._count;
                const results = c.scans + c.multidiseaseScreenings + c.glaucomaScreenings + c.amdScreenings + c.cataractScreenings;
                const step =
                  services.length === 0 ? "Chưa chỉ định" : c.images === 0 ? "Chờ ảnh chụp" : results === 0 ? "Chờ phân tích" : "Chờ kết luận";
                return (
                  <li key={e.id}>
                    <Link href={`/doctor/encounters/${e.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-secondary/40 sm:px-6">
                      <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">{fmtTime(e.createdAt)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{e.patient.fullName}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="font-mono">{e.code}</span>
                          {services.map((s) => (
                            <span
                              key={s}
                              className="rounded-md px-1.5 py-px text-[10px] font-medium"
                              style={{ backgroundColor: `color-mix(in oklab, ${SERVICE_INFO[s].color} 12%, transparent)`, color: SERVICE_INFO[s].color }}
                            >
                              {SERVICE_INFO[s].short}
                            </span>
                          ))}
                        </span>
                      </span>
                      <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground @2xl:inline-flex">
                        <ImageIcon className="h-3 w-3" strokeWidth={1.75} />
                        {c.images}
                      </span>
                      <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-medium text-gold-deep">{step}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-6">
          {/* Upcoming follow-ups */}
          <section className={cardClass}>
            <div className="border-b border-border/70 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <CalendarClock className="h-4 w-4 text-teal-deep" strokeWidth={1.75} />
                Hẹn tái khám 30 ngày tới
              </h2>
            </div>
            {upcoming.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">Không có lịch hẹn.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {upcoming.map((e) => {
                  const d = e.followUpDate!;
                  const days = Math.round((d.getTime() - today.getTime()) / 86_400_000);
                  return (
                    <li key={e.id}>
                      <Link href={`/doctor/encounters/${e.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-secondary/40">
                        <span className="grid w-11 shrink-0 place-items-center rounded-xl bg-teal-deep/10 py-1 text-teal-deep">
                          <span className="font-mono text-sm font-semibold leading-none">{d.getDate().toString().padStart(2, "0")}</span>
                          <span className="text-[10px]">Th{d.getMonth() + 1}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{e.patient.fullName}</span>
                          <span className="font-mono text-xs text-muted-foreground">{e.patient.patientCode}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">{days === 0 ? "Hôm nay" : `Còn ${days} ngày`}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Recently concluded */}
          <section className={cardClass}>
            <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Stethoscope className="h-4 w-4 text-sev-0" strokeWidth={1.75} />
                Vừa hoàn tất
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="h-3 w-3" strokeWidth={1.75} />
                {patientCount} bệnh nhân
              </span>
            </div>
            {recentDone.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">Chưa có lượt khám hoàn tất.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {recentDone.map((e) => (
                  <li key={e.id}>
                    <Link href={`/doctor/encounters/${e.id}`} className="block px-5 py-3 transition-colors hover:bg-secondary/40">
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm font-medium text-foreground">{e.patient.fullName}</span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {e.concludedAt ? e.concludedAt.toLocaleDateString("vi-VN") : ""}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{e.diagnosis ?? e.conclusion ?? "—"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
