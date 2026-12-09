import Link from "next/link";
import { ScanLine, Search } from "lucide-react";

import { prisma } from "@/lib/server/db/prisma";
import { ScopeFrame } from "@/components/common/media/scope-frame";
import { QueueCard } from "@/components/doctor/queue/queue-card";
import { ScreeningQueueCard } from "@/components/doctor/queue/screening-queue-card";
import { GlaucomaQueueCard } from "@/components/doctor/queue/glaucoma-queue-card";
import { CataractQueueCard } from "@/components/doctor/queue/cataract-queue-card";
import { AmdQueueCard } from "@/components/doctor/queue/amd-queue-card";
import { DoctorPageHeader, doctorSearchInputClass, doctorSegmentClass, doctorSegmentItemClass } from "@/components/doctor/layout/doctor-page-header";

/** "Ca online" -- results of the patients' OWN online screenings
 * (encounterId = null) that no doctor has confirmed yet, one section per
 * model. Results from a lượt khám (clinic visit) are confirmed on that
 * visit's page instead, so they don't show up here; the per-model
 * workspaces (/doctor/workspace/*) keep the full history of both. A result
 * drops off this list once its review row exists. */
// Per-model filter (?type=...), driven by the "Khu làm việc" drawer.
const QUEUE_TYPES = [
  { key: "", label: "Tất cả" },
  { key: "dr", label: "Võng mạc" },
  { key: "multidisease", label: "Đa bệnh" },
  { key: "glaucoma", label: "Tăng nhãn áp" },
  { key: "cataract", label: "Đục thủy tinh thể" },
  { key: "amd", label: "Điểm vàng (AMD)" },
] as const;

export default async function DoctorQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>;
}) {
  const { q, type: rawType } = await searchParams;
  const type = QUEUE_TYPES.some((t) => t.key && t.key === rawType) ? rawType! : "";
  const show = (key: string) => !type || type === key;
  const query = q?.trim() ?? "";
  const patientFilter = query
    ? { user: { OR: [{ fullName: { contains: query, mode: "insensitive" as const } }, { email: { contains: query, mode: "insensitive" as const } }] } }
    : {};

  const [scans, screenings, glaucomaScreenings, cataractScreenings, amdScreenings] = await Promise.all([
    prisma.scan.findMany({
      where: { doctorReview: null, encounterId: null, ...patientFilter },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        user: { select: { fullName: true, email: true } },
        _count: { select: { multidiseaseScreenings: true } },
      },
    }),
    prisma.multidiseaseScreening.findMany({
      where: { screeningReview: null, encounterId: null, ...patientFilter },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { fullName: true, email: true } } },
    }),
    prisma.glaucomaScreening.findMany({
      where: { glaucomaReview: null, encounterId: null, ...patientFilter },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { fullName: true, email: true } } },
    }),
    prisma.cataractScreening.findMany({
      where: { cataractReview: null, encounterId: null, ...patientFilter },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { fullName: true, email: true } } },
    }),
    prisma.amdScreening.findMany({
      where: { amdReview: null, encounterId: null, ...patientFilter },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { fullName: true, email: true } } },
    }),
  ]);

  const isEmpty =
    (!show("dr") || scans.length === 0) &&
    (!show("multidisease") || screenings.length === 0) &&
    (!show("glaucoma") || glaucomaScreenings.length === 0) &&
    (!show("cataract") || cataractScreenings.length === 0) &&
    (!show("amd") || amdScreenings.length === 0);

  return (
    <>
      <DoctorPageHeader
        title="Ca online chờ xem"
        description="Các ca bệnh nhân tự sàng lọc online, chưa có bác sĩ xác nhận — mở từng ca để đối chiếu và kết luận."
      />
      {/* Toolbar: model filter (segmented) on the left, compact search on the right */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className={doctorSegmentClass}>
          {QUEUE_TYPES.map((t) => {
            const params = new URLSearchParams();
            if (t.key) params.set("type", t.key);
            if (query) params.set("q", query);
            const href = `/doctor/queue${params.size ? `?${params}` : ""}`;
            const active = type === t.key;
            return (
              <Link
                key={t.key || "all"}
                href={href}
                className={doctorSegmentItemClass(active)}
              >
                {t.label}
              </Link>
            );
          })}
        </div>
        <form action="/doctor/queue" className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Tên hoặc email bệnh nhân…"
            className={doctorSearchInputClass}
          />
          {type && <input type="hidden" name="type" value={type} />}
        </form>
      </div>

      {isEmpty ? (
        <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-dashed border-border bg-card px-6 py-20 text-center">
          <ScopeFrame size={140} ringColor="var(--color-border)" interiorClassName="bg-linear-to-br from-secondary to-background">
            <div className="flex h-full w-full items-center justify-center">
              <ScanLine className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
            </div>
          </ScopeFrame>
          <p className="text-sm text-muted-foreground">
            {query ? `Không có ca online nào đang chờ khớp với "${query}".` : "Không có ca online nào chờ bác sĩ xem."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {show("dr") && scans.length > 0 && (
            <div>
              <h2 className="mb-4 flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <span className="h-2 w-2 rounded-full bg-teal-deep" />
                Sàng lọc võng mạc · {scans.length} ca chờ xử lý
                <span className="h-px flex-1 bg-border/70" />
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {scans.map((scan, i) => (
                  <QueueCard
                    key={scan.id}
                    index={i}
                    scan={{
                      id: scan.id,
                      cloudUrl: scan.cloudUrl,
                      grade: scan.grade,
                      score: scan.score,
                      backboneScores: scan.backboneScores as Record<string, number>,
                      qualityLabel: scan.qualityLabel,
                      createdAt: scan.createdAt.toISOString(),
                      patientName: scan.user.fullName,
                      patientEmail: scan.user.email,
                      screeningCount: scan._count.multidiseaseScreenings,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {show("multidisease") && screenings.length > 0 && (
            <div>
              <h2 className="mb-4 flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <span className="h-2 w-2 rounded-full bg-gold-deep" />
                Sàng lọc đa bệnh (thử nghiệm) · {screenings.length} ca chờ xử lý
                <span className="h-px flex-1 bg-border/70" />
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {screenings.map((screening, i) => (
                  <ScreeningQueueCard
                    key={screening.id}
                    index={i}
                    screening={{
                      id: screening.id,
                      cloudUrl: screening.cloudUrl,
                      topLabel: screening.topLabel,
                      topProb: screening.topProb,
                      createdAt: screening.createdAt.toISOString(),
                      patientName: screening.user.fullName,
                      patientEmail: screening.user.email,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {show("glaucoma") && glaucomaScreenings.length > 0 && (
            <div>
              <h2 className="mb-4 flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <span className="h-2 w-2 rounded-full bg-teal-deep" />
                Sàng lọc tăng nhãn áp · {glaucomaScreenings.length} ca chờ xử lý
                <span className="h-px flex-1 bg-border/70" />
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {glaucomaScreenings.map((screening, i) => (
                  <GlaucomaQueueCard
                    key={screening.id}
                    index={i}
                    screening={{
                      id: screening.id,
                      cloudUrl: screening.cloudUrl,
                      label: screening.label,
                      probGlaucoma: screening.probGlaucoma,
                      createdAt: screening.createdAt.toISOString(),
                      patientName: screening.user.fullName,
                      patientEmail: screening.user.email,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {show("cataract") && cataractScreenings.length > 0 && (
            <div>
              <h2 className="mb-4 flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <span className="h-2 w-2 rounded-full bg-sev-1" />
                Sàng lọc đục thủy tinh thể · {cataractScreenings.length} ca chờ xử lý
                <span className="h-px flex-1 bg-border/70" />
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {cataractScreenings.map((screening, i) => (
                  <CataractQueueCard
                    key={screening.id}
                    index={i}
                    screening={{
                      id: screening.id,
                      cloudUrl: screening.cloudUrl,
                      probCataract: screening.probCataract,
                      eyeCropApplied: screening.eyeCropApplied,
                      createdAt: screening.createdAt.toISOString(),
                      patientName: screening.user.fullName,
                      patientEmail: screening.user.email,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {show("amd") && amdScreenings.length > 0 && (
            <div>
              <h2 className="mb-4 flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <span className="h-2 w-2 rounded-full bg-sev-3" />
                Sàng lọc thoái hóa điểm vàng · {amdScreenings.length} ca chờ xử lý
                <span className="h-px flex-1 bg-border/70" />
              </h2>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {amdScreenings.map((screening, i) => (
                  <AmdQueueCard
                    key={screening.id}
                    index={i}
                    screening={{
                      id: screening.id,
                      cloudUrl: screening.cloudUrl,
                      label: screening.label,
                      probAmd: screening.probAmd,
                      createdAt: screening.createdAt.toISOString(),
                      patientName: screening.user.fullName,
                      patientEmail: screening.user.email,
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
