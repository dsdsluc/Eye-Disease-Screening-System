"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, Building2, FlaskConical, Globe } from "lucide-react";

import { cn } from "@/lib/utils";
import { DISEASE_INFO } from "@/lib/screening/multidisease";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { MultiCase } from "@/lib/doctor/workspace-types";
import { WorkspaceReview } from "@/components/doctor/workspace/workspace-review";
import { ImageZoomDialog } from "@/components/common/media/image-zoom-dialog";
import { Metric, bpLevel, fmtDateTime, hba1cLevel, qualityInfo } from "@/components/doctor/workspace/dr/dr-case-ui";
import { Field, SectionTitle } from "@/components/doctor/workspace/dr/dr-case-detail";
import { DISEASE_SHORT, diseaseColor, pct, ranked } from "@/components/doctor/workspace/multidisease/multidisease-case-ui";

const cardClass = "rounded-3xl border border-border/70 bg-card p-5 sm:p-6";

/** One multi-disease case (/doctor/workspace/multidisease/[id]): the fundus
 * photo on the left; the model's 8-label distribution, patient + clinical
 * data and the doctor's confirmation on the right. Same layout as the DR
 * case page. MOCK data -- the confirmation form only works locally. */
export function MultidiseaseCaseDetail({ c, mock = false }: { c: MultiCase; mock?: boolean }) {
  const when = fmtDateTime(c.createdAt);
  const all = ranked(c.ai.probs);

  return (
    <div className="flex flex-col gap-6">
      {/* Top bar: back + case meta */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/doctor/workspace/multidisease"
            className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-teal-deep"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Khu sàng lọc đa bệnh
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
          <ImageZoomDialog imageUrl={c.imageUrl} imageAlt="Ảnh đáy mắt" size={420} ringColor={diseaseColor(c.ai.topLabel)} interiorClassName="bg-ink-raised" />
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
              <span className="font-mono text-5xl font-semibold leading-none" style={{ color: diseaseColor(c.ai.topLabel) }}>
                {pct(c.ai.topProb)}
              </span>
              <div className="pb-1">
                <p className="text-base font-semibold text-foreground">{DISEASE_INFO[c.ai.topLabel].label}</p>
                <p className="text-xs text-muted-foreground">khả năng cao nhất trong 8 nhóm</p>
              </div>
            </div>
            <ul className="mt-5 flex flex-col gap-2.5">
              {all.map(([l, p], i) => (
                <li key={l} className="flex items-center gap-3 text-xs">
                  <span className={cn("w-36 shrink-0 truncate", i === 0 ? "font-medium text-foreground" : "text-muted-foreground")}>{DISEASE_SHORT[l]}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: pct(p), backgroundColor: diseaseColor(l), opacity: i === 0 ? 1 : 0.55 }}
                    />
                  </span>
                  <span className="w-10 text-right font-mono text-foreground">{pct(p)}</span>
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
            <WorkspaceReview kind="multidisease" id={c.id} topLabel={c.ai.topLabel} />
          </section>
        </div>
      </div>
    </div>
  );
}

