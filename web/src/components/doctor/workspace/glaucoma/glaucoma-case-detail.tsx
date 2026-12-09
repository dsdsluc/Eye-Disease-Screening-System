"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, Building2, FlaskConical, Globe } from "lucide-react";

import { cn } from "@/lib/utils";

import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { GlaucomaCase } from "@/lib/doctor/workspace-types";
import { WorkspaceReview } from "@/components/doctor/workspace/workspace-review";
import { ImageZoomDialog } from "@/components/common/media/image-zoom-dialog";
import { LEVEL, Metric, bpLevel, fmtDateTime, qualityInfo } from "@/components/doctor/workspace/dr/dr-case-ui";
import { Field, SectionTitle } from "@/components/doctor/workspace/dr/dr-case-detail";
import { LABEL_TEXT, RISK, iopLevel, pct, riskOf } from "@/components/doctor/workspace/glaucoma/glaucoma-case-ui";

const cardClass = "rounded-3xl border border-border/70 bg-card p-5 sm:p-6";

/** One glaucoma case (/doctor/workspace/glaucoma/[id]): the fundus photo on
 * the left; the model's probability, patient + clinical data (eye pressure,
 * family history) and the doctor's confirmation on the right. Same layout
 * as the DR case page. MOCK data -- the confirmation form only works locally. */
export function GlaucomaCaseDetail({ c, mock = false }: { c: GlaucomaCase; mock?: boolean }) {
  const when = fmtDateTime(c.createdAt);
  const risk = RISK[riskOf(c.ai.probGlaucoma)];
  const iop = c.patient.iop;

  return (
    <div className="flex flex-col gap-6">
      {/* Top bar: back + case meta */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/doctor/workspace/glaucoma"
            className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-teal-deep"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Khu tăng nhãn áp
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
          <ImageZoomDialog imageUrl={c.imageUrl} imageAlt="Ảnh đáy mắt" size={420} ringColor={risk.color} interiorClassName="bg-ink-raised" />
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
            <div className="flex items-start justify-between gap-3">
              <SectionTitle>Model dự đoán</SectionTitle>
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground">
                <FlaskConical className="h-3 w-3" strokeWidth={1.75} />
                Thử nghiệm · {c.ai.modelVersion}
              </span>
            </div>
            <div className="flex items-end gap-4">
              <span className="font-mono text-5xl font-semibold leading-none" style={{ color: risk.color }}>
                {pct(c.ai.probGlaucoma)}
              </span>
              <div className="pb-1">
                <p className="text-base font-semibold text-foreground">{risk.label}</p>
                <p className="text-xs text-muted-foreground">
                  xác suất glaucoma · AI kết luận: <span className="text-foreground">{LABEL_TEXT[c.ai.label]}</span>
                </p>
              </div>
            </div>
            {/* Probability on the 3 risk bands */}
            <div className="mt-6">
              <div className="relative h-2 rounded-full bg-linear-to-r from-sev-0 via-sev-2 to-sev-4 opacity-80">
                <span
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow-sm"
                  style={{ left: pct(c.ai.probGlaucoma), backgroundColor: risk.color }}
                />
              </div>
              <div className="mt-2 grid grid-cols-[30fr_40fr_30fr] text-[11px] text-muted-foreground">
                <span>{RISK.low.label}</span>
                <span className="text-center">{RISK.mid.label}</span>
                <span className="text-right">{RISK.high.label}</span>
              </div>
            </div>
          </section>

          {/* Patient + clinical */}
          <section className={cardClass}>
            <SectionTitle>Bệnh nhân &amp; lâm sàng</SectionTitle>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
              <Field label="Số điện thoại" value={c.patient.phone ?? "—"} />
              <Field label="Ngày sinh" value={c.patient.dateOfBirth ? new Date(c.patient.dateOfBirth).toLocaleDateString("vi-VN") : "—"} />
              <Field
                label="Tiền sử gia đình"
                value={c.patient.familyHistory ? <span className="text-sev-3">Có ghi nhận liên quan glaucoma</span> : "Không ghi nhận"}
              />
              <Field
                label="Nhãn áp mắt phải"
                value={iop?.right != null ? <Metric label="MP" value={`${iop.right} mmHg`} level={iopLevel(iop.right)} /> : "Chưa đo"}
              />
              <Field
                label="Nhãn áp mắt trái"
                value={iop?.left != null ? <Metric label="MT" value={`${iop.left} mmHg`} level={iopLevel(iop.left)} /> : "Chưa đo"}
              />
              <Field
                label="Huyết áp"
                value={c.patient.bloodPressure ? <Metric label="HA" value={c.patient.bloodPressure} level={bpLevel(c.patient.bloodPressure)} /> : "—"}
              />
              <div className="col-span-2 sm:col-span-3">
                <Field label="Tiền sử bệnh" value={c.patient.medicalHistory ?? "—"} />
              </div>
            </dl>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              Nhãn áp:
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: LEVEL.normal.color }} />≤ 21</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: LEVEL.high.color }} />22–25</span>
              <span><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: LEVEL.veryHigh.color }} />&gt; 25 mmHg</span>
            </p>
          </section>

          {/* Doctor confirmation */}
          <section className={cardClass}>
            <SectionTitle>Bác sĩ xác nhận</SectionTitle>
            <WorkspaceReview kind="glaucoma" id={c.id} aiLabel={c.ai.label} />
          </section>
        </div>
      </div>
    </div>
  );
}

