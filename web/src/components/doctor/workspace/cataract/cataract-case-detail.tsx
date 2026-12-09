"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, Building2, Crop, FlaskConical, Globe } from "lucide-react";

import { cn } from "@/lib/utils";
import { CATARACT_ADVICE_TIERS } from "@/lib/screening/cataract";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { CataractCase } from "@/lib/doctor/workspace-types";
import { WorkspaceReview } from "@/components/doctor/workspace/workspace-review";
import { ImageZoomDialog } from "@/components/common/media/image-zoom-dialog";
import { Metric, fmtDateTime, qualityInfo } from "@/components/doctor/workspace/dr/dr-case-ui";
import { Field, SectionTitle } from "@/components/doctor/workspace/dr/dr-case-detail";
import { LABEL_TEXT, TIER_SHORT, acuityLevelOf, pct, tierColor, tierOf } from "@/components/doctor/workspace/cataract/cataract-case-ui";

const cardClass = "rounded-3xl border border-border/70 bg-card p-5 sm:p-6";

/** One cataract case (/doctor/workspace/cataract/[id]): the eye photo on the
 * left; the model's probability on the 5 advice tiers, patient + clinical
 * data (visual acuity) and the doctor's confirmation on the right. Same
 * layout as the DR case page. MOCK data -- the confirmation form only works
 * locally. */
export function CataractCaseDetail({ c, mock = false }: { c: CataractCase; mock?: boolean }) {
  const when = fmtDateTime(c.createdAt);
  const tier = tierOf(c.ai.probCataract);
  const color = tierColor(tier);
  const acuity = c.patient.acuity;

  return (
    <div className="flex flex-col gap-6">
      {/* Top bar: back + case meta */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/doctor/workspace/cataract"
            className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-teal-deep"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Khu đục thủy tinh thể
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
          <ImageZoomDialog imageUrl={c.imageUrl} imageAlt="Ảnh chụp mắt" size={420} ringColor={color} interiorClassName="bg-ink-raised" />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: qualityInfo(c.quality).color }} />
              Chất lượng ảnh: <span className="text-foreground">{qualityInfo(c.quality).label}</span>
            </span>
            <span className="text-border">•</span>
            <span>Bấm vào ảnh để phóng to</span>
          </div>
          {!c.ai.eyeCropApplied && (
            <p className="flex w-full items-start gap-2 rounded-2xl bg-sev-3/10 px-4 py-2.5 text-xs text-sev-3">
              <Crop className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              Không tìm thấy khuôn mặt để cắt vùng mắt — model chạy trên toàn bộ ảnh, kết quả kém tin cậy hơn.
            </p>
          )}
          {c.quality && c.quality !== "good" && (
            <p className="w-full rounded-xl border border-sev-2/25 bg-sev-2/10 px-4 py-2.5 text-xs text-gold-deep">
              {c.quality === "reject"
                ? "Ảnh chất lượng kém — kết quả AI có độ tin cậy thấp, nên chụp lại trước khi kết luận."
                : "Ảnh chỉ ở mức tạm được — đối chiếu kỹ trước khi kết luận."}
            </p>
          )}
          {mock && <p className="text-[11px] text-muted-foreground">Ảnh minh họa (ca thật dùng ảnh chụp mắt ngoài)</p>}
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
              <span className="font-mono text-5xl font-semibold leading-none" style={{ color }}>
                {pct(c.ai.probCataract)}
              </span>
              <div className="pb-1">
                <p className="text-base font-semibold text-foreground">{CATARACT_ADVICE_TIERS[tier].title}</p>
                <p className="text-xs text-muted-foreground">
                  xác suất đục thủy tinh thể · AI kết luận: <span className="text-foreground">{LABEL_TEXT[c.ai.label]}</span>
                </p>
              </div>
            </div>
            {/* The 5 tiers, current one highlighted */}
            <div className="mt-6 grid grid-cols-5 gap-1.5">
              {CATARACT_ADVICE_TIERS.map((t, i) => (
                <div key={i} className="flex flex-col gap-1.5">
                  <span className={cn("h-1.5 rounded-full", i !== tier && "opacity-25")} style={{ backgroundColor: t.color }} />
                  <span className={cn("text-[11px]", i === tier ? "font-medium text-foreground" : "text-muted-foreground")}>{TIER_SHORT[i]}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-muted-foreground">
              Số liệu đánh giá của model này có thể bị thổi phồng (độ nét ảnh khác nhau giữa hai lớp) — chỉ nên xem như gợi ý.
            </p>
          </section>

          {/* Patient + clinical */}
          <section className={cardClass}>
            <SectionTitle>Bệnh nhân &amp; lâm sàng</SectionTitle>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
              <Field label="Số điện thoại" value={c.patient.phone ?? "—"} />
              <Field label="Ngày sinh" value={c.patient.dateOfBirth ? new Date(c.patient.dateOfBirth).toLocaleDateString("vi-VN") : "—"} />
              <Field label="Tiểu đường" value={c.patient.diabetes ? "Có" : "Không"} />
              <Field
                label="Thị lực mắt phải"
                value={acuity?.right ? <Metric label="MP" value={acuity.right} level={acuityLevelOf(acuity.right)} /> : "Chưa đo"}
              />
              <Field
                label="Thị lực mắt trái"
                value={acuity?.left ? <Metric label="MT" value={acuity.left} level={acuityLevelOf(acuity.left)} /> : "Chưa đo"}
              />
              <Field label="Triệu chứng" value={c.patient.symptoms ?? "—"} />
              <div className="col-span-2 sm:col-span-3">
                <Field label="Tiền sử bệnh" value={c.patient.medicalHistory ?? "—"} />
              </div>
            </dl>
          </section>

          {/* Doctor confirmation */}
          <section className={cardClass}>
            <SectionTitle>Bác sĩ xác nhận</SectionTitle>
            <WorkspaceReview kind="cataract" id={c.id} aiLabel={c.ai.label} />
          </section>
        </div>
      </div>
    </div>
  );
}

