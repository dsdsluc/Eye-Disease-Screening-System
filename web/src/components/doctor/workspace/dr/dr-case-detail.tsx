"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, Building2, Globe } from "lucide-react";

import { cn } from "@/lib/utils";
import { GRADE_COLORS, GRADE_LABELS, consensusPercent } from "@/lib/screening/dr";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { DrCase } from "@/lib/doctor/workspace-types";
import { WorkspaceReview } from "@/components/doctor/workspace/workspace-review";
import { ImageZoomDialog } from "@/components/common/media/image-zoom-dialog";
import { Metric, bpLevel, consensusColor, fmtDateTime, hba1cLevel, qualityInfo } from "@/components/doctor/workspace/dr/dr-case-ui";

const BACKBONE_LABELS: Record<string, string> = {
  inception_v4: "Inception v4",
  inception_resnet_v2: "Inception-ResNet v2",
  seresnext50_32x4d: "SE-ResNeXt50",
  seresnext101_32x4d: "SE-ResNeXt101",
};

const cardClass = "rounded-3xl border border-border/70 bg-card p-5 sm:p-6";

/** One DR case (/doctor/workspace/dr/[id]): the fundus photo on the left;
 * model prediction, patient + clinical data and the doctor's confirmation
 * on the right. MOCK data -- the confirmation form only works locally and
 * nothing is saved. */
export function DrCaseDetail({ c, mock = false }: { c: DrCase; mock?: boolean }) {
  const when = fmtDateTime(c.createdAt);
  const consensus = Math.round(consensusPercent(c.ai.backboneScores));

  return (
    <div className="flex flex-col gap-6">
      {/* Top bar: back + case meta */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/doctor/workspace/dr"
            className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-teal-deep"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Khu võng mạc tiểu đường
          </Link>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">{c.patient.fullName}</h2>
          <p className="text-sm text-muted-foreground">
            <span className="font-mono">{c.patient.patientCode ?? "—"}</span>
            <span className="mx-1.5 text-border">•</span>
            {c.patient.dateOfBirth ? `${ageFrom(c.patient.dateOfBirth)} tuổi` : "—"}
            <span className="mx-1.5 text-border">•</span>
            {c.patient.gender ? GENDER_LABEL[c.patient.gender] : "—"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {c.encounterId ? (
            <Link
              href={`/doctor/encounters/${c.encounterId}`}
              className="rounded-full bg-teal-deep/10 px-2.5 py-1 font-mono font-medium text-teal-deep hover:bg-teal-deep/15"
            >
              {c.encounterCode} →
            </Link>
          ) : (
            <span className="rounded-full bg-secondary px-2.5 py-1 font-mono text-muted-foreground">{c.id.slice(-8)}</span>
          )}
          <span className="rounded-full bg-secondary px-2.5 py-1 font-mono text-muted-foreground">
            {when.time} · {when.date}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-muted-foreground">
            {c.source === "clinic" ? <Building2 className="h-3 w-3" strokeWidth={1.75} /> : <Globe className="h-3 w-3" strokeWidth={1.75} />}
            {c.source === "clinic" ? "Khám tại cơ sở" : "Tự sàng lọc online"}
          </span>
          {mock && (
            <span className="inline-flex items-center gap-1 rounded-full border border-gold-deep/30 bg-gold/10 px-2.5 py-1 text-gold-deep">
              <AlertTriangle className="h-3 w-3" strokeWidth={1.75} />
              Dữ liệu mẫu
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Photo */}
        <section className={cn(cardClass, "flex flex-col items-center gap-4")}>
          <ImageZoomDialog imageUrl={c.imageUrl} imageAlt="Ảnh đáy mắt" size={420} ringColor={GRADE_COLORS[c.ai.grade]} interiorClassName="bg-ink-raised" />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: qualityInfo(c.quality).color }} />
              Chất lượng ảnh: <span className="text-foreground">{qualityInfo(c.quality).label}</span>
            </span>
            <span className="text-border">•</span>
            <span>Bấm vào ảnh để phóng to</span>
          </div>
          {c.quality && c.quality !== "good" && (
            <p className="w-full rounded-xl border border-sev-2/25 bg-sev-2/10 px-4 py-2.5 text-xs text-gold-deep">
              {c.quality === "reject"
                ? "Ảnh chất lượng kém — kết quả AI có độ tin cậy thấp, nên chụp lại trước khi kết luận."
                : "Ảnh chỉ ở mức tạm được — đối chiếu kỹ trước khi kết luận."}
            </p>
          )}
        </section>

        <div className="flex flex-col gap-6">
          {/* Model prediction */}
          <section className={cardClass}>
            <SectionTitle>Model dự đoán</SectionTitle>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <span className="font-mono text-5xl font-semibold leading-none" style={{ color: GRADE_COLORS[c.ai.grade] }}>
                  {c.ai.grade}
                </span>
                <div className="pb-1">
                  <p className="text-base font-semibold text-foreground">{GRADE_LABELS[c.ai.grade]}</p>
                  <p className="font-mono text-xs text-muted-foreground">điểm ensemble {c.ai.score.toFixed(2)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Đồng thuận</span>
                <span className="h-1.5 w-24 overflow-hidden rounded-full bg-secondary">
                  <span className="block h-full rounded-full" style={{ width: `${consensus}%`, backgroundColor: consensusColor(consensus) }} />
                </span>
                <span className="font-mono text-foreground">{consensus}%</span>
              </div>
            </div>
            <ul className="mt-5 flex flex-col gap-2.5">
              {Object.entries(c.ai.backboneScores).map(([name, v]) => (
                <li key={name} className="flex items-center gap-3 text-xs">
                  <span className="w-36 shrink-0 text-muted-foreground">{BACKBONE_LABELS[name] ?? name}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <span className="block h-full rounded-full bg-teal-deep/70" style={{ width: `${Math.min(100, (v / 4) * 100)}%` }} />
                  </span>
                  <span className="w-10 text-right font-mono text-foreground">{v.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Patient + clinical */}
          <section className={cardClass}>
            <SectionTitle>Bệnh nhân &amp; lâm sàng</SectionTitle>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
              <Field label="Số điện thoại" value={c.patient.phone ?? "—"} />
              <Field label="Thời gian tiểu đường" value={c.patient.diabetesYears != null ? `${c.patient.diabetesYears} năm` : "—"} />
              <Field label="Ngày sinh" value={c.patient.dateOfBirth ? new Date(c.patient.dateOfBirth).toLocaleDateString("vi-VN") : "—"} />
              <Field
                label="HbA1c"
                value={c.patient.hba1c != null ? <Metric label="HbA1c" value={`${c.patient.hba1c}%`} level={hba1cLevel(c.patient.hba1c)} /> : "—"}
              />
              <Field
                label="Huyết áp"
                value={c.patient.bloodPressure ? <Metric label="HA" value={c.patient.bloodPressure} level={bpLevel(c.patient.bloodPressure)} /> : "—"}
              />
              <div className="col-span-2 sm:col-span-3">
                <Field label="Tiền sử bệnh" value={c.patient.medicalHistory ?? "—"} />
              </div>
            </dl>
          </section>

          {/* Doctor confirmation */}
          <section className={cardClass}>
            <SectionTitle>Bác sĩ xác nhận</SectionTitle>
            <WorkspaceReview kind="dr" id={c.id} aiGrade={c.ai.grade} />
          </section>
        </div>
      </div>
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-4 inline-flex w-fit items-center rounded-md bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep">{children}</h3>;
}

export function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
