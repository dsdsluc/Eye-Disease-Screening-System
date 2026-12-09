"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Loader2,
  MessageSquareText,
  Pencil,
  Pill,
  Plus,
  Save,
  RefreshCcw,
  Search,
  Sparkles,
  Stethoscope,
  Trash2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import { ENCOUNTER_STATUS_LABEL, SERVICE_INFO, type EncounterService } from "@/lib/doctor/encounter";
import {
  getMedications,
  updateEncounter,
  type ConclusionInput,
  type MedicationOption,
  type PrescriptionInput,
} from "@/lib/doctor/client";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/common/form/form-message";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getEncounterDraft, type EncounterDraft } from "@/lib/doctor/client";

// --- data (built by app/doctor/encounters/[id]/conclude/page.tsx) -----------

export type FindingData = {
  service: EncounterService;
  eye: string;
  ai: string;
  /** Doctor's verdict on this result, null if not diagnosed. */
  doctor: string | null;
};

export type ConcludeData = {
  id: string;
  code: string;
  status: "in_progress" | "completed" | "cancelled";
  createdAt: string;
  services: EncounterService[];
  patient: {
    fullName: string;
    patientCode: string;
    gender: string | null;
    dateOfBirth: string | null;
    allergies: string | null;
    medicalHistory: string | null;
  };
  clinical: {
    chiefComplaint: string | null;
    hba1c: number | null;
    bloodPressure: string | null;
    iopRight: number | null;
    iopLeft: number | null;
  };
  findings: FindingData[];
  initial: ConclusionInput;
};

const cardClass =
  "overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]";
const inputClass =
  "h-10 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 disabled:bg-secondary/30 disabled:hover:border-border";
const textareaClass =
  "w-full resize-y rounded-xl border border-border bg-card px-4 py-3 leading-relaxed text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 disabled:bg-secondary/30 disabled:hover:border-border";

const ADVICE_SUGGESTIONS = [
  "Kiểm soát đường huyết, mục tiêu HbA1c < 7%.",
  "Kiểm soát huyết áp, mục tiêu < 130/80 mmHg.",
  "Tra thuốc đúng giờ, rửa tay trước khi tra, không chạm đầu lọ vào mắt.",
  "Các loại thuốc nhỏ mắt cách nhau ít nhất 5 phút.",
  "Không dụi mắt, tránh bụi và khói.",
  "Tái khám ngay nếu nhìn mờ đột ngột, đau nhức mắt hoặc thấy chớp sáng.",
  "Hạn chế dùng điện thoại, máy tính lâu; nghỉ mắt 20 giây mỗi 20 phút.",
];

/** "+3 tháng" etc. from today, as yyyy-mm-dd. */
function dateForInterval(interval: string): string {
  const d = new Date();
  const months: Record<string, number> = { "12 tháng": 12, "6 tháng": 6, "3 tháng": 3, "1 tháng": 1 };
  if (interval in months) d.setMonth(d.getMonth() + months[interval]);
  else if (interval.startsWith("Khẩn cấp")) d.setDate(d.getDate() + 7);
  else return "";
  return d.toISOString().slice(0, 10);
}

function SectionCard({
  icon: Icon,
  title,
  hint,
  action,
  children,
}: {
  icon: typeof Pill;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-deep/10 text-teal-deep">
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
            {hint && <p className="hidden truncate text-xs text-muted-foreground @2xl:block">{hint}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

const INTERVALS: { value: string; label: string; short: string }[] = [
  { value: "Khẩn cấp (trong tuần)", label: "Khẩn cấp", short: "7 ngày" },
  { value: "1 tháng", label: "1 tháng", short: "" },
  { value: "3 tháng", label: "3 tháng", short: "" },
  { value: "6 tháng", label: "6 tháng", short: "" },
  { value: "12 tháng", label: "12 tháng", short: "" },
];

function fmtShort(iso: string) {
  return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

/** Follow-up: interval cards (each shows the date it lands on), "Không hẹn",
 * and the resulting appointment as a date card that can be edited. */
function FollowUpPicker({
  followUp,
  followUpDate,
  readOnly,
  onPick,
  onDate,
}: {
  followUp: string;
  followUpDate: string;
  readOnly: boolean;
  onPick: (value: string) => void;
  onDate: (date: string) => void;
}) {
  const none = !followUp && !followUpDate;
  const date = followUpDate ? new Date(followUpDate) : null;
  const daysLeft = date ? Math.round((date.getTime() - new Date(new Date().toISOString().slice(0, 10)).getTime()) / 86_400_000) : null;
  const weekday = date ? date.toLocaleDateString("vi-VN", { weekday: "long" }) : "";

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2 @2xl:grid-cols-6">
        {INTERVALS.map((it) => {
          const active = followUp === it.value;
          const urgent = it.value.startsWith("Khẩn cấp");
          return (
            <button
              key={it.value}
              type="button"
              disabled={readOnly}
              aria-pressed={active}
              onClick={() => onPick(it.value)}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2.5 transition-all disabled:cursor-default",
                active
                  ? urgent
                    ? "border-transparent bg-sev-4 text-white shadow-sm"
                    : "border-transparent bg-teal-deep text-paper shadow-sm"
                  : "border-border bg-card shadow-xs hover:-translate-y-0.5 hover:border-foreground/20"
              )}
            >
              <span className={cn("text-sm font-semibold", !active && (urgent ? "text-sev-4" : "text-foreground"))}>{it.label}</span>
              <span className={cn("font-mono text-[11px]", active ? "opacity-80" : "text-muted-foreground")}>
                {it.short || fmtShort(dateForInterval(it.value))}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          disabled={readOnly}
          aria-pressed={none}
          onClick={() => onPick("")}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed px-2 py-2.5 text-sm transition-colors disabled:cursor-default",
            none ? "border-foreground/30 bg-secondary font-medium text-foreground" : "border-border text-muted-foreground hover:text-foreground"
          )}
        >
          Không hẹn
        </button>
      </div>

      {/* Resulting appointment */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-4 rounded-xl border px-4 py-3",
          date ? "border-teal-deep/20 bg-teal-deep/5" : "border-dashed border-border bg-secondary/30"
        )}
      >
        <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", date ? "bg-teal-deep text-paper shadow-sm" : "bg-card text-muted-foreground ring-1 ring-border")}>
          <CalendarDays className="h-5 w-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          {date ? (
            <>
              <p className="text-sm font-semibold text-foreground">
                <span className="capitalize">{weekday}</span>, {date.toLocaleDateString("vi-VN")}
              </p>
              <p className="text-xs text-muted-foreground">
                {daysLeft !== null && daysLeft >= 0 ? `Còn ${daysLeft} ngày` : "Ngày đã qua"}
                {followUp && <> · {followUp}</>}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Không hẹn tái khám — chọn một mốc ở trên hoặc chọn ngày.</p>
          )}
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="hidden @2xl:inline">{date ? "Đổi ngày" : "Chọn ngày"}</span>
          <input
            type="date"
            value={followUpDate}
            disabled={readOnly}
            onChange={(e) => onDate(e.target.value)}
            className={cn(inputClass, "h-9 w-40 bg-card")}
          />
        </label>
      </div>
    </div>
  );
}

/** "Gợi ý bằng AI": asks the LLM (inference/llm/conclusion.py) for a DRAFT
 * from this visit's structured results, shows it for review, and only
 * fills the form when the doctor clicks "Áp dụng". Nothing is saved here. */
function AiDraftButton({
  encounterId,
  hasContent,
  onApply,
}: {
  encounterId: string;
  hasContent: boolean;
  onApply: (d: EncounterDraft) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<EncounterDraft | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      setDraft(await getEncounterDraft(encounterId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tạo được gợi ý.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          if (!draft && !loading) generate();
        }}
        className="group/ai inline-flex h-8 items-center gap-1.5 rounded-full border border-teal-deep/25 bg-linear-to-r from-teal-deep/10 to-gold/10 px-3.5 text-xs font-medium text-teal-deep shadow-xs transition-all hover:border-teal-deep/40 hover:shadow-sm"
      >
        <Sparkles className="h-3.5 w-3.5 transition-transform group-hover/ai:rotate-12" strokeWidth={1.75} />
        Gợi ý bằng AI
      </button>

      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(false)}>
          <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
            <div className="shrink-0 border-b border-border/70 px-6 py-4">
              <DialogTitle className="flex items-center gap-2 text-base font-semibold">
                <Sparkles className="h-4 w-4 text-teal-deep" strokeWidth={1.75} />
                Bản nháp kết luận do AI soạn
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-muted-foreground">
                Soạn từ kết quả từng dịch vụ và chỉ số lâm sàng của lượt khám — không gửi tên hay ảnh bệnh nhân. Hãy kiểm tra và sửa trước khi lưu.
              </DialogDescription>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {loading ? (
                <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang soạn bản nháp…
                </p>
              ) : error ? (
                <FormMessage kind="error">{error}</FormMessage>
              ) : draft ? (
                <div className="flex flex-col gap-5 text-sm">
                  {draft.cautions.length > 0 && (
                    <div className="rounded-xl bg-gold/12 px-4 py-3 text-gold-deep">
                      <p className="flex items-center gap-1.5 text-xs font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
                        Cần kiểm tra lại
                      </p>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs">
                        {draft.cautions.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <DraftBlock title="Chẩn đoán">
                    <p className="whitespace-pre-line text-foreground">{draft.diagnosis}</p>
                  </DraftBlock>
                  <DraftBlock title="Kết luận">
                    <p className="whitespace-pre-line text-foreground">{draft.conclusion}</p>
                  </DraftBlock>
                  <DraftBlock title="Lời dặn">
                    <ul className="list-disc space-y-1 pl-5 text-foreground">
                      {draft.advice.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </DraftBlock>
                  <DraftBlock title="Hẹn tái khám">
                    <p className="text-foreground">
                      <span className="font-medium">{draft.follow_up}</span>
                      <span className="text-muted-foreground"> — {draft.follow_up_reason}</span>
                    </p>
                  </DraftBlock>
                </div>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border/70 px-6 py-3.5">
              <span className="text-xs text-muted-foreground">{hasContent && draft ? "Áp dụng sẽ thay nội dung đang có trong form." : ""}</span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={generate} disabled={loading} className="rounded-full">
                  <RefreshCcw className="h-3.5 w-3.5" data-icon="inline-start" />
                  Soạn lại
                </Button>
                <Button
                  type="button"
                  disabled={!draft || loading}
                  onClick={() => {
                    if (draft) onApply(draft);
                    setOpen(false);
                  }}
                  className="glossy shadow-bubble rounded-full"
                >
                  Áp dụng vào form
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function DraftBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 inline-flex w-fit items-center rounded-md bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep">{title}</p>
      {children}
    </div>
  );
}

/** A titled part inside a SectionCard (the merged "Kết luận & dặn dò" box). */
function SubBlock({ icon: Icon, title, hint, children }: { icon: typeof Pill; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="py-5 first:pt-0 last:pb-0">
      <p className="mb-2.5 flex items-center gap-2 text-sm font-medium text-foreground">
        <span className="grid h-6 w-6 place-items-center rounded-md bg-secondary">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
        </span>
        {title}
        {hint && <span className="text-xs font-normal text-muted-foreground">· {hint}</span>}
      </p>
      {children}
    </div>
  );
}

/** Kết luận lượt khám (/doctor/encounters/[id]/conclude). */
export function ConcludeView({ data }: { data: ConcludeData }) {
  const router = useRouter();
  const [form, setForm] = useState<ConclusionInput>(data.initial);
  const [saving, setSaving] = useState<"draft" | "complete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const set = <K extends keyof ConclusionInput>(key: K, value: ConclusionInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const readOnly = data.status === "cancelled";

  async function save(complete: boolean) {
    setSaving(complete ? "complete" : "draft");
    setError(null);
    try {
      await updateEncounter(data.id, { action: "conclude", complete, ...form });
      if (complete) {
        router.push(`/doctor/encounters/${data.id}`);
        router.refresh();
        return;
      }
      setSavedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được kết luận.");
    } finally {
      setSaving(null);
    }
  }

  const p = data.patient;
  const meta = [p.gender ? GENDER_LABEL[p.gender] : null, p.dateOfBirth ? `${ageFrom(p.dateOfBirth)} tuổi` : null].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <section className={cardClass}>
        {/* One horizontal row: back · title / patient ... allergies · code · status */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
          <Link
            href={`/doctor/encounters/${data.id}`}
            aria-label="Quay lại lượt khám"
            title="Quay lại lượt khám"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-xs transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          </Link>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teal-deep/10 text-teal-deep ring-4 ring-teal-deep/5">
            <ClipboardCheck className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">Kết luận lượt khám</h1>
          <p className="mt-0.5 min-w-0 truncate text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{p.fullName}</span>
            <span className="mx-1.5 text-border">•</span>
            <span className="font-mono">{p.patientCode}</span>
            {meta && (
              <>
                <span className="mx-1.5 text-border">•</span>
                {meta}
              </>
            )}
          </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {p.allergies && (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-sev-4/20 bg-sev-4/10 px-3 text-xs font-medium text-sev-4">
                <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
                Dị ứng: {p.allergies}
              </span>
            )}
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border/70 bg-secondary/50 px-3 text-xs text-muted-foreground">
              Mã CK
              <span className="font-mono text-sm font-semibold text-foreground">{data.code}</span>
            </span>
            <span
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
                data.status === "completed"
                  ? "border-sev-0/20 bg-sev-0/10 text-sev-0"
                  : data.status === "in_progress"
                    ? "border-gold-deep/20 bg-gold/10 text-gold-deep"
                    : "border-border bg-secondary text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  data.status === "completed" ? "bg-sev-0" : data.status === "in_progress" ? "bg-gold-deep" : "bg-muted-foreground/60"
                )}
              />
              {ENCOUNTER_STATUS_LABEL[data.status]}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          {/* Diagnosis + conclusion + advice + follow-up, one box */}
          <SectionCard
            icon={Stethoscope}
            title="Chẩn đoán & kết luận"
            action={
              !readOnly ? (
                <AiDraftButton
                  encounterId={data.id}
                  hasContent={Boolean(form.diagnosis.trim() || form.conclusion.trim() || form.advice.trim())}
                  onApply={(d) =>
                    setForm((f) => ({
                      ...f,
                      diagnosis: d.diagnosis,
                      conclusion: d.conclusion,
                      advice: d.advice.join("\n"),
                      followUp: d.follow_up,
                      followUpDate: dateForInterval(d.follow_up),
                    }))
                  }
                />
              ) : undefined
            }
          >
            <div className="flex flex-col divide-y divide-border/70">
              <SubBlock icon={Stethoscope} title="Chẩn đoán">
                <textarea
                  rows={3}
                  value={form.diagnosis}
                  disabled={readOnly}
                  onChange={(e) => set("diagnosis", e.target.value)}
                  placeholder="VD: Bệnh võng mạc đái tháo đường không tăng sinh mức độ trung bình mắt phải…"
                  className={textareaClass}
                />
              </SubBlock>

              <SubBlock icon={FileText} title="Kết luận" hint="không bắt buộc">
                <textarea
                  rows={3}
                  value={form.conclusion}
                  disabled={readOnly}
                  onChange={(e) => set("conclusion", e.target.value)}
                  placeholder="Nhận xét chung, hướng điều trị tiếp theo…"
                  className={textareaClass}
                />
              </SubBlock>

              <SubBlock icon={MessageSquareText} title="Lời dặn">
                <textarea
                  rows={4}
                  value={form.advice}
                  disabled={readOnly}
                  onChange={(e) => set("advice", e.target.value)}
                  placeholder="Lời dặn cho bệnh nhân…"
                  className={textareaClass}
                />
                {!readOnly && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {ADVICE_SUGGESTIONS.filter((x) => !form.advice.includes(x)).map((x) => (
                      <button
                        key={x}
                        type="button"
                        onClick={() => set("advice", form.advice.trim() ? `${form.advice.trim()}\n${x}` : x)}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-card px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-solid hover:border-teal-deep/40 hover:bg-teal-deep/5 hover:text-teal-deep"
                      >
                        <Plus className="h-3 w-3" strokeWidth={2} />
                        {x}
                      </button>
                    ))}
                  </div>
                )}
              </SubBlock>

              <SubBlock icon={CalendarDays} title="Hẹn tái khám">
                <FollowUpPicker
                  followUp={form.followUp}
                  followUpDate={form.followUpDate}
                  readOnly={readOnly}
                  onPick={(value) => setForm((f) => ({ ...f, followUp: value, followUpDate: value ? dateForInterval(value) : "" }))}
                  onDate={(date) => set("followUpDate", date)}
                />
              </SubBlock>
            </div>
          </SectionCard>

          {/* Prescription */}
          <PrescriptionSection
            items={form.prescriptions}
            onChange={(items) => set("prescriptions", items)}
            readOnly={readOnly}
            allergies={p.allergies}
            patientName={`${p.fullName} · ${p.patientCode}`}
          />
        </div>

        {/* Side: findings + actions */}
        <aside className="flex flex-col gap-6 @5xl:sticky @5xl:top-[88px]">
          <FindingsPanel data={data} />

        </aside>
      </div>

      {/* Footer actions -- sticks to the bottom of the viewport */}
      {!readOnly && (
        <footer className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-2xl border border-border/70 bg-card/85 px-5 py-3 shadow-[0_16px_40px_-16px_rgba(23,19,16,0.35)] ring-1 ring-black/[0.02] backdrop-blur-xl backdrop-saturate-150 @3xl:flex-row @3xl:items-center @3xl:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/70 px-2.5 py-1 text-muted-foreground">
              <Pill className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="font-medium text-foreground">
                {form.prescriptions.length > 0 ? `${form.prescriptions.length} loại thuốc` : "Không kê thuốc"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/70 px-2.5 py-1 text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="font-medium text-foreground">
                {form.followUpDate ? `Tái khám ${new Date(form.followUpDate).toLocaleDateString("vi-VN")}` : form.followUp ? `Tái khám ${form.followUp}` : "Không hẹn tái khám"}
              </span>
            </span>
            {error ? (
              <FormMessage kind="error">{error}</FormMessage>
            ) : savedAt ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-sev-0">
                <span className="h-1.5 w-1.5 rounded-full bg-sev-0" />
                Đã lưu nháp lúc {savedAt.toLocaleTimeString("vi-VN")}
              </span>
            ) : !form.diagnosis.trim() && !form.conclusion.trim() ? (
              <span className="text-xs text-muted-foreground">Ghi chẩn đoán để hoàn tất.</span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {data.status !== "completed" && (
              <Button type="button" variant="outline" onClick={() => save(false)} disabled={saving !== null} className="h-10 rounded-full bg-card px-4 shadow-xs">
                {saving === "draft" ? <Loader2 className="h-4 w-4 animate-spin" data-icon="inline-start" /> : <Save className="h-4 w-4" data-icon="inline-start" />}
                Lưu nháp
              </Button>
            )}
            <Button
              type="button"
              onClick={() => save(true)}
              disabled={saving !== null || (!form.diagnosis.trim() && !form.conclusion.trim())}
              className="glossy shadow-bubble h-10 rounded-full px-5"
            >
              {saving === "complete" ? <Loader2 className="h-4 w-4 animate-spin" data-icon="inline-start" /> : <ClipboardCheck className="h-4 w-4" data-icon="inline-start" />}
              {data.status === "completed" ? "Lưu kết luận" : "Hoàn tất lượt khám"}
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}

/** Results of the visit, grouped by service: per eye, the doctor's verdict
 * if there is one, else the AI's suggestion. Fixed height, its list scrolls. */
function FindingsPanel({ data }: { data: ConcludeData }) {
  const c = data.clinical;
  const vitals = [
    c.hba1c != null ? { label: "HbA1c", value: `${c.hba1c}%` } : null,
    c.bloodPressure ? { label: "HA", value: c.bloodPressure } : null,
    c.iopRight != null || c.iopLeft != null ? { label: "Nhãn áp", value: `${c.iopRight ?? "—"} / ${c.iopLeft ?? "—"}` } : null,
  ].filter((v): v is { label: string; value: string } => v !== null);

  const services = [...new Set(data.findings.map((f) => f.service))];
  const diagnosed = data.findings.filter((f) => f.doctor).length;

  return (
    <section className={cn(cardClass, "flex max-h-[min(560px,calc(100dvh-220px))] flex-col overflow-hidden")}>
      {/* fixed head */}
      <div className="shrink-0 border-b border-border/60 px-5 pt-4 pb-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">Kết quả lượt khám</h2>
          {data.findings.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {diagnosed}/{data.findings.length} đã chẩn đoán
            </span>
          )}
        </div>
        {c.chiefComplaint && <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{c.chiefComplaint}</p>}
        {vitals.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {vitals.map((v) => (
              <span key={v.label} className="rounded-lg border border-border/60 bg-secondary/40 px-2 py-1 text-[11px] text-muted-foreground">
                {v.label} <span className="font-medium text-foreground">{v.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* scrollable list */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {data.findings.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">Chưa có kết quả sàng lọc.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {services.map((service) => (
              <div
                key={service}
                className="relative overflow-hidden rounded-xl border border-border/60 bg-card px-3.5 py-3 pl-4"
              >
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5" style={{ backgroundColor: SERVICE_INFO[service].color }} />
                <p className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SERVICE_INFO[service].color }} />
                  {SERVICE_INFO[service].label}
                </p>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {data.findings
                    .filter((f) => f.service === service)
                    .map((f, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm">
                        <span className="w-16 shrink-0 pt-px text-xs text-muted-foreground">{f.eye}</span>
                        <span className="min-w-0 flex-1 text-foreground">{f.doctor ?? f.ai}</span>
                        <span
                          className={cn(
                            "shrink-0 rounded-md px-1.5 py-px text-[10px] font-semibold",
                            f.doctor ? "bg-sev-0/15 text-sev-0" : "bg-gold/20 text-gold-deep"
                          )}
                          title={f.doctor ? "Bác sĩ đã chẩn đoán" : "Gợi ý của AI — chưa chẩn đoán"}
                        >
                          {f.doctor ? "BS" : "AI"}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {data.findings.length > 0 && (
        <p className="shrink-0 border-t border-border/70 px-5 py-2.5 text-[11px] text-muted-foreground">
          <span className="font-semibold text-sev-0">BS</span> bác sĩ đã chẩn đoán ·{" "}
          <span className="font-semibold text-gold-deep">AI</span> gợi ý, chưa chẩn đoán
        </p>
      )}
    </section>
  );
}

// --- prescription ------------------------------------------------------------------

/** Small input with a unit/label suffix inside it. */
function SuffixInput({
  value,
  onChange,
  suffix,
  placeholder,
  disabled,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  suffix: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <input
        type="number"
        min={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, "h-9 pr-12 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none")}
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>
    </div>
  );
}

/** "Đơn thuốc" box: a compact read-out of the prescription; writing it
 * happens in a large dialog (catalogue on the left, the lines on the right). */
function PrescriptionSection({
  items,
  onChange,
  readOnly,
  allergies,
  patientName,
}: {
  items: PrescriptionInput[];
  onChange: (items: PrescriptionInput[]) => void;
  readOnly: boolean;
  allergies: string | null;
  patientName: string;
}) {
  const [open, setOpen] = useState(false);
  const missingDosage = items.filter((it) => !it.dosage.trim()).length;

  return (
    <section className={cardClass}>
      <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-deep/10 text-teal-deep">
            <Pill className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <h2 className="text-sm font-semibold text-foreground">Đơn thuốc</h2>
          {items.length > 0 && (
            <span className="rounded-full bg-teal-deep/10 px-2 py-0.5 text-[11px] font-semibold text-teal-deep">{items.length}</span>
          )}
        </div>
        {!readOnly && items.length > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} className="rounded-full">
            <Pencil className="h-3.5 w-3.5" data-icon="inline-start" />
            Sửa đơn thuốc
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-9 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Pill className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <p className="text-sm text-muted-foreground">Chưa kê thuốc nào.</p>
          {!readOnly && (
            <Button type="button" onClick={() => setOpen(true)} className="glossy shadow-bubble rounded-full">
              <Plus className="h-4 w-4" data-icon="inline-start" />
              Kê đơn thuốc
            </Button>
          )}
        </div>
      ) : (
        <ol className="divide-y divide-border/70">
          {items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-secondary/30 sm:px-6">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-deep text-[11px] font-semibold text-paper">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {it.name}
                  {it.strength && <span className="ml-1.5 font-normal text-muted-foreground">{it.strength}</span>}
                </p>
                <p className={cn("mt-0.5 text-sm", it.dosage.trim() ? "text-muted-foreground" : "text-gold-deep")}>{it.dosage.trim() || "Chưa ghi liều dùng"}</p>
                {it.note && <p className="mt-0.5 text-xs text-muted-foreground/80">{it.note}</p>}
              </div>
              <span className="shrink-0 text-right text-xs text-muted-foreground">
                {it.durationDays && <span className="block">{it.durationDays} ngày</span>}
                {it.quantity && (
                  <span className="block font-medium text-foreground">
                    SL {it.quantity}
                    {it.unit ? ` ${it.unit}` : ""}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}

      {missingDosage > 0 && (
        <p className="flex items-center gap-1.5 border-t border-gold-deep/15 bg-gold/8 px-5 py-2.5 text-xs font-medium text-gold-deep sm:px-6">
          <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
          {missingDosage} thuốc chưa ghi liều dùng.
        </p>
      )}

      {open && (
        <PrescriptionDialog items={items} onChange={onChange} allergies={allergies} patientName={patientName} onClose={() => setOpen(false)} />
      )}
    </section>
  );
}

/** One prescription line in the dialog: its own card (name + remove on
 * top, then dosage / days / quantity). */
function RxLine({
  index,
  item: it,
  onChange,
  onRemove,
}: {
  index: number;
  item: PrescriptionInput;
  onChange: (patch: Partial<PrescriptionInput>) => void;
  onRemove: () => void;
}) {
  return (
    <li className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
      <div className="flex items-center gap-3 border-b border-border/60 bg-secondary/40 px-4 py-2.5">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-deep text-[11px] font-semibold text-paper">{index + 1}</span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          {it.name}
          {it.strength && <span className="ml-1.5 font-normal text-muted-foreground">{it.strength}</span>}
          {!it.medicationId && <span className="ml-2 rounded-md bg-gold/15 px-1.5 py-px text-[11px] font-normal text-gold-deep">Ngoài danh mục</span>}
        </p>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Xóa thuốc"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5 px-4 py-3 @2xl:grid-cols-[minmax(0,1fr)_120px_120px]">
        <input
          value={it.dosage}
          onChange={(e) => onChange({ dosage: e.target.value })}
          placeholder="Liều dùng * — VD: 1 giọt/lần, 2 lần/ngày"
          className={cn(inputClass, "col-span-2 h-9 @2xl:col-span-1", !it.dosage.trim() && "border-gold-deep/50")}
        />
        <SuffixInput value={it.durationDays} onChange={(v) => onChange({ durationDays: v })} suffix="ngày" placeholder="30" />
        <SuffixInput value={it.quantity} onChange={(v) => onChange({ quantity: v })} suffix={it.unit ?? "SL"} placeholder="1" />
      </div>
    </li>
  );
}

/** The prescription editor: catalogue (search + category filter) on the
 * left, the prescription lines on the right. Edits apply live. */
function PrescriptionDialog({
  items,
  onChange,
  allergies,
  patientName,
  onClose,
}: {
  items: PrescriptionInput[];
  onChange: (items: PrescriptionInput[]) => void;
  allergies: string | null;
  patientName: string;
  onClose: () => void;
}) {
  const [catalogue, setCatalogue] = useState<MedicationOption[] | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const listEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getMedications()
      .then(setCatalogue)
      .catch(() => setCatalogue([]));
  }, []);

  const categories = useMemo(() => [...new Set((catalogue ?? []).map((m) => m.category))], [catalogue]);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (catalogue ?? []).filter(
      (m) =>
        (category === null || m.category === category) &&
        (!q || [m.name, m.activeIngredient, m.category].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [catalogue, query, category]);
  const grouped = useMemo(() => {
    const g = new Map<string, MedicationOption[]>();
    for (const m of matches) g.set(m.category, [...(g.get(m.category) ?? []), m]);
    return [...g.entries()];
  }, [matches]);

  const countOf = (id: string) => items.filter((it) => it.medicationId === id).length;

  function add(m: MedicationOption | null) {
    const name = m ? m.name : query.trim();
    if (!name) return;
    onChange([
      ...items,
      {
        medicationId: m?.id ?? null,
        name,
        strength: m?.strength ?? null,
        unit: m?.unit ?? null,
        eye: "none",
        dosage: m?.defaultDosage ?? "",
        durationDays: "",
        quantity: "",
        note: "",
      },
    ]);
    if (!m) setQuery("");
    requestAnimationFrame(() => listEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
  }

  const update = (i: number, patch: Partial<PrescriptionInput>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent showCloseButton={false} className="flex h-[min(88vh,820px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl">
        {/* Head */}
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border/70 px-6 py-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-deep text-paper">
            <Pill className="h-4.5 w-4.5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold">Kê đơn thuốc</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">{patientName}</DialogDescription>
          </div>
          {allergies && (
            <span className="ml-auto inline-flex max-w-md items-center gap-1.5 rounded-full bg-sev-4/10 px-3 py-1 text-xs font-medium text-sev-4">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span className="truncate">Dị ứng: {allergies}</span>
            </span>
          )}
        </div>

        {/* Body */}
        <div className="@container grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[360px_minmax(0,1fr)]">
          {/* Catalogue */}
          <div className="flex min-h-0 flex-col border-b border-border/70 bg-secondary/30 md:border-r md:border-b-0">
            <div className="flex shrink-0 gap-2 px-4 pt-4 pb-3">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      add(matches[0] ?? null);
                    }
                  }}
                  placeholder="Tìm thuốc…"
                  className={cn(inputClass, "bg-card pl-10")}
                />
              </div>
              <select
                value={category ?? ""}
                onChange={(e) => setCategory(e.target.value || null)}
                aria-label="Lọc theo nhóm thuốc"
                className={cn(inputClass, "w-36 shrink-0 bg-card px-2.5", category && "border-teal-deep/40 text-teal-deep")}
              >
                <option value="">Tất cả nhóm</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
              {catalogue === null && <p className="px-3 py-3 text-sm text-muted-foreground">Đang tải danh mục…</p>}
              {grouped.map(([cat, meds]) => (
                <div key={cat} className="py-1">
                  {category === null && <p className="px-3 py-1 font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">{cat}</p>}
                  {meds.map((m) => {
                    const n = countOf(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => add(m)}
                        className="group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-all hover:bg-card hover:shadow-xs"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="text-sm font-medium text-foreground">{m.name}</span>
                          {m.strength && <span className="ml-1.5 text-xs text-muted-foreground">{m.strength}</span>}
                          <span className="block truncate text-xs text-muted-foreground">
                            {m.activeIngredient} · {m.form}
                          </span>
                        </span>
                        {n > 0 ? (
                          <span className="shrink-0 rounded-full bg-sev-0/15 px-2 py-0.5 text-[11px] font-medium text-sev-0">Đã kê</span>
                        ) : (
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                            <Plus className="h-4 w-4" strokeWidth={2} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => add(null)}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-teal-deep hover:bg-card"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} />
                  Thêm “{query.trim()}” (ngoài danh mục)
                </button>
              )}
            </div>
          </div>

          {/* Lines */}
          <div className="min-h-0 overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-muted-foreground">
                  <Pill className="h-5 w-5" strokeWidth={1.5} />
                </span>
                <p className="text-sm text-muted-foreground">Chọn thuốc ở danh mục bên trái để thêm vào đơn.</p>
              </div>
            ) : (
              <ol className="flex flex-col gap-3 p-5">
                {items.map((it, i) => (
                  <RxLine key={i} index={i} item={it} onChange={(patch) => update(i, patch)} onRemove={() => remove(i)} />
                ))}
              </ol>
            )}
            <div ref={listEnd} />
          </div>
        </div>

        {/* Foot */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/70 px-6 py-3.5">
          <span className="text-sm text-muted-foreground">
            {items.length > 0 ? (
              <>
                <span className="font-medium text-foreground">{items.length}</span> loại thuốc
                {items.some((it) => !it.dosage.trim()) && <span className="ml-2 text-gold-deep">· còn thuốc chưa ghi liều dùng</span>}
              </>
            ) : (
              "Chưa có thuốc trong đơn"
            )}
          </span>
          <Button type="button" onClick={onClose} className="glossy shadow-bubble rounded-full px-6">
            Xong
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
