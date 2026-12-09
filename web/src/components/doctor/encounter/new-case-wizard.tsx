"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  History,
  Loader2,
  Pencil,
  Search,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";

import { cn, isRichTextEmpty } from "@/lib/utils";
import { LEVEL, bpLevel, hba1cLevel, type Level } from "@/components/doctor/workspace/dr/dr-case-ui";
import { BLOOD_TYPE_OPTIONS, GENDER_LABEL, GENDER_OPTIONS, ageFrom } from "@/lib/patient/patient";
import {
  createEncounter,
  searchPatients,
  type ClinicalInput,
  type NewPatientInput,
  type PatientSearchResult,
} from "@/lib/doctor/client";
import { RichNoteEditor } from "@/components/doctor/review/rich-note-editor";
import { FormMessage } from "@/components/common/form/form-message";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    key: "patient",
    label: "Bệnh nhân",
    hint: "Chọn hoặc đăng ký mới",
    title: "Ai là bệnh nhân của lượt khám này?",
    intro: "Tìm bệnh nhân đã có hồ sơ, hoặc đăng ký nhanh một bệnh nhân mới.",
  },
  {
    key: "clinical",
    label: "Lâm sàng",
    hint: "Lý do khám & chỉ số",
    title: "Thông tin lâm sàng",
    intro: "Lý do khám và các chỉ số đo được hôm nay. Có thể bỏ trống những gì chưa đo.",
  },
  {
    key: "review",
    label: "Xác nhận",
    hint: "Kiểm tra & tạo ca",
    title: "Kiểm tra lại trước khi tạo",
    intro: "Bấm “Sửa” ở từng khối để quay lại chỉnh. Sau khi tạo, bạn sẽ chỉ định dịch vụ và tải ảnh ở trang lượt khám.",
  },
] as const;

const inputClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3.5 text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15";

const EMPTY_PATIENT: NewPatientInput = {
  fullName: "",
  phone: "",
  dateOfBirth: "",
  gender: "",
  nationalId: "",
  insuranceNumber: "",
  address: "",
  occupation: "",
  bloodType: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  medicalHistory: "",
  allergies: "",
};

const EMPTY_CLINICAL: ClinicalInput = {
  chiefComplaint: "",
  diabetesDurationYears: "",
  hba1c: "",
  bloodPressure: "",
  iopRight: "",
  iopLeft: "",
  visualAcuityRight: "",
  visualAcuityLeft: "",
  clinicalNote: "",
};

function Labeled({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-[13px] font-medium text-foreground/80">{label}</span>
      {children}
    </label>
  );
}

/** "Ca mới" -- open a lượt khám in 3 steps: pick an existing patient (or
 * register a new one) -> clinical data -> confirm. No services or photos
 * here: on the visit page (/doctor/encounters/[id]) the doctor orders the
 * services, uploads the photos and runs the analysis. */
export function NewCaseWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);

  // Patient: either an existing one (selected) or a new one (draft).
  const [mode, setMode] = useState<"search" | "new">("search");
  const [selected, setSelected] = useState<PatientSearchResult | null>(null);
  const [draft, setDraft] = useState<NewPatientInput>(EMPTY_PATIENT);

  const [clinical, setClinical] = useState<ClinicalInput>(EMPTY_CLINICAL);
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const setClinicalField = (key: keyof ClinicalInput, value: string) => setClinical((c) => ({ ...c, [key]: value }));

  function choosePatient(p: PatientSearchResult) {
    setSelected(p);
    // Prefill the readings that don't change much from the last visit.
    const last = p.lastEncounter;
    if (last) {
      const s = (v: number | string | null) => (v == null ? "" : String(v));
      setClinical((c) => ({
        ...c,
        diabetesDurationYears: s(last.diabetesDurationYears),
        hba1c: s(last.hba1c),
        bloodPressure: s(last.bloodPressure),
        iopRight: s(last.iopRight),
        iopLeft: s(last.iopLeft),
        visualAcuityRight: s(last.visualAcuityRight),
        visualAcuityLeft: s(last.visualAcuityLeft),
      }));
      setPrefilledFrom(new Date(last.createdAt).toLocaleDateString("vi-VN"));
    } else {
      setClinical(EMPTY_CLINICAL);
      setPrefilledFrom(null);
    }
  }

  const patientReady = mode === "search" ? selected !== null : draft.fullName.trim().length > 0;
  const canGoNext = step === 0 ? patientReady : true;
  const patientName = mode === "search" ? selected?.fullName : draft.fullName;

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { encounterId } = await createEncounter({
        ...(mode === "search" && selected ? { patientId: selected.id } : { patient: draft }),
        clinical,
      });
      router.push(`/doctor/encounters/${encounterId}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Không tạo được lượt khám.");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)]">
      {/* Stepper */}
      <div className="flex items-center gap-3 border-b border-border/60 bg-secondary/30 px-6 py-5 sm:px-10">
        {STEPS.map((s, i) => (
          <div key={s.key} className="flex flex-1 items-center gap-2 last:flex-none">
            <button
              type="button"
              onClick={() => i < step && setStep(i)}
              disabled={i > step}
              className={cn(
                "flex items-center gap-3 rounded-xl py-1 pr-3 pl-1 text-left transition-colors disabled:cursor-default",
                i < step && "hover:bg-card"
              )}
            >
              <span
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold transition-all",
                  i < step && "bg-teal-deep text-paper",
                  i === step && "bg-teal-deep text-paper ring-4 ring-teal-deep/15",
                  i > step && "border border-border bg-card text-muted-foreground"
                )}
              >
                {i < step ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : i + 1}
              </span>
              <span className="hidden min-w-0 sm:block">
                <span className={cn("block text-sm leading-tight", i === step ? "font-semibold text-foreground" : i < step ? "font-medium text-foreground/80" : "text-muted-foreground")}>
                  {s.label}
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">{s.hint}</span>
              </span>
            </button>
            {i < STEPS.length - 1 && (
              <span className="h-0.5 flex-1 overflow-hidden rounded-full bg-border">
                <motion.span
                  className="block h-0.5 rounded-full bg-teal-deep"
                  initial={false}
                  animate={{ width: i < step ? "100%" : "0%" }}
                  transition={{ duration: 0.35 }}
                />
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="px-6 py-8 sm:px-10 sm:py-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.22 }}
          >
            <div className="mb-8">
              <p className="font-mono text-xs text-muted-foreground">
                Bước {step + 1}/{STEPS.length}
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{STEPS[step].title}</h2>
              <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{STEPS[step].intro}</p>
            </div>
            {step === 0 && (
              <PatientStep
                mode={mode}
                setMode={(m) => {
                  setMode(m);
                  setSelected(null);
                  setPrefilledFrom(null);
                  setClinical(EMPTY_CLINICAL);
                }}
                selected={selected}
                onSelect={choosePatient}
                onClear={() => {
                  setSelected(null);
                  setPrefilledFrom(null);
                  setClinical(EMPTY_CLINICAL);
                }}
                draft={draft}
                setDraft={setDraft}
              />
            )}

            {step === 1 && (
              <div className="flex flex-col gap-8">
                <section className="flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 empty:hidden">
                    {prefilledFrom && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-deep/20 bg-teal-deep/5 px-2.5 py-1 text-xs text-teal-deep">
                        <History className="h-3 w-3" strokeWidth={1.75} />
                        Lấy từ lần khám {prefilledFrom}
                      </span>
                    )}
                  </div>
                  <Labeled label="Lý do khám">
                    <input
                      value={clinical.chiefComplaint}
                      onChange={(e) => setClinicalField("chiefComplaint", e.target.value)}
                      placeholder="VD: Nhìn mờ mắt phải 2 tháng, khám định kỳ tiểu đường…"
                      className={inputClass}
                    />
                  </Labeled>
                  <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
                    <Labeled label="Tiểu đường (năm)">
                      <input
                        type="number"
                        min={0}
                        value={clinical.diabetesDurationYears}
                        onChange={(e) => setClinicalField("diabetesDurationYears", e.target.value)}
                        placeholder="VD: 8"
                        className={inputClass}
                      />
                    </Labeled>
                    <Labeled label="HbA1c (%)">
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={clinical.hba1c}
                        onChange={(e) => setClinicalField("hba1c", e.target.value)}
                        placeholder="VD: 7.5"
                        className={inputClass}
                      />
                    </Labeled>
                    <Labeled label="Huyết áp (mmHg)">
                      <input
                        value={clinical.bloodPressure}
                        onChange={(e) => setClinicalField("bloodPressure", e.target.value)}
                        placeholder="VD: 130/85"
                        className={inputClass}
                      />
                    </Labeled>
                  </div>

                  {/* Per-eye readings */}
                  <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 bg-secondary/40 px-4 py-2.5 text-xs font-medium text-muted-foreground">
                      <span />
                      <span>Mắt phải (MP)</span>
                      <span>Mắt trái (MT)</span>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 border-t border-border/70 px-4 py-3">
                      <span className="text-sm font-medium text-foreground">Nhãn áp (mmHg)</span>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={clinical.iopRight}
                        onChange={(e) => setClinicalField("iopRight", e.target.value)}
                        placeholder="VD: 16"
                        className={inputClass}
                      />
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={clinical.iopLeft}
                        onChange={(e) => setClinicalField("iopLeft", e.target.value)}
                        placeholder="VD: 17"
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 border-t border-border/70 px-4 py-3">
                      <span className="text-sm font-medium text-foreground">Thị lực</span>
                      <input
                        value={clinical.visualAcuityRight}
                        onChange={(e) => setClinicalField("visualAcuityRight", e.target.value)}
                        placeholder="VD: 8/10"
                        className={inputClass}
                      />
                      <input
                        value={clinical.visualAcuityLeft}
                        onChange={(e) => setClinicalField("visualAcuityLeft", e.target.value)}
                        placeholder="VD: 6/10"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <Labeled label="Ghi chú lâm sàng">
                    <RichNoteEditor
                      initialContent={clinical.clinicalNote}
                      onChange={(html) => setClinicalField("clinicalNote", html)}
                      placeholder="Triệu chứng, tiền sử liên quan (không bắt buộc)."
                    />
                  </Labeled>
                </section>

              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-6">
                <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[300px_minmax(0,1fr)]">
                  <ReviewPatient
                    patient={
                      mode === "search" && selected
                        ? {
                            isNew: false,
                            fullName: selected.fullName,
                            patientCode: selected.patientCode,
                            gender: selected.gender,
                            dateOfBirth: selected.dateOfBirth,
                            phone: selected.phone,
                            nationalId: null,
                            bloodType: null,
                            medicalHistory: selected.medicalHistory,
                            allergies: selected.allergies,
                          }
                        : {
                            isNew: true,
                            fullName: draft.fullName,
                            patientCode: null,
                            gender: draft.gender || null,
                            dateOfBirth: draft.dateOfBirth || null,
                            phone: draft.phone || null,
                            nationalId: draft.nationalId || null,
                            bloodType: draft.bloodType || null,
                            medicalHistory: draft.medicalHistory || null,
                            allergies: draft.allergies || null,
                          }
                    }
                    onEdit={() => setStep(0)}
                  />
                  <ReviewClinical clinical={clinical} prefilledFrom={prefilledFrom} onEdit={() => setStep(1)} />
                </div>

                <p className="flex items-center gap-3 rounded-xl border border-teal-deep/15 bg-teal-deep/5 px-4 py-3 text-sm text-teal-deep">
                  <Camera className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  Sau khi tạo, chỉ định dịch vụ và tải ảnh chụp ở trang lượt khám.
                </p>

                {submitError && <FormMessage kind="error">{submitError}</FormMessage>}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-secondary/30 px-6 py-4 sm:px-10">
        <Button
          type="button"
          variant="outline"
          onClick={() => setStep((s) => Math.max(s - 1, 0))}
          disabled={step === 0 || submitting}
          className="h-10 rounded-full bg-card px-4 shadow-xs"
        >
          <ChevronLeft className="h-4 w-4" data-icon="inline-start" />
          Quay lại
        </Button>
        <span className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
          {STEPS.map((x, i) => (
            <span
              key={x.key}
              className={cn("h-1.5 rounded-full transition-all", i === step ? "w-6 bg-teal-deep" : i < step ? "w-1.5 bg-teal-deep/50" : "w-1.5 bg-border")}
            />
          ))}
        </span>
        {step < STEPS.length - 1 ? (
          <Button
            type="button"
            onClick={() => canGoNext && setStep((s) => s + 1)}
            disabled={!canGoNext}
            className="glossy shadow-bubble h-10 rounded-full px-5"
          >
            Tiếp theo
            <ChevronRight className="h-4 w-4" data-icon="inline-end" />
          </Button>
        ) : (
          <Button type="button" onClick={handleSubmit} disabled={submitting} className="glossy shadow-bubble h-10 rounded-full px-5">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" data-icon="inline-start" /> : <FilePlus2 className="h-4 w-4" data-icon="inline-start" />}
            {submitting ? "Đang tạo..." : "Tạo lượt khám"}
          </Button>
        )}
      </div>
    </div>
  );
}

type ReviewPatientData = {
  isNew: boolean;
  fullName: string;
  patientCode: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  phone: string | null;
  nationalId: string | null;
  bloodType: string | null;
  medicalHistory: string | null;
  allergies: string | null;
};

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const last = parts[parts.length - 1]?.[0] ?? "";
  const first = parts.length > 1 ? parts[0][0] : "";
  return (first + last).toUpperCase() || "?";
}

function EditLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:bg-secondary hover:text-foreground">
      <Pencil className="h-3 w-3" strokeWidth={1.75} />
      Sửa
    </button>
  );
}

/** Review step, left: the patient as a vertical card (avatar on top, then
 * the identity rows, allergies highlighted at the bottom). */
function ReviewPatient({ patient: p, onEdit }: { patient: ReviewPatientData; onEdit: () => void }) {
  const dob = p.dateOfBirth ? new Date(p.dateOfBirth).toLocaleDateString("vi-VN") : null;
  const rows: [string, string | null][] = [
    ["Giới tính", p.gender ? GENDER_LABEL[p.gender] : null],
    ["Ngày sinh", dob && p.dateOfBirth ? `${dob} (${ageFrom(p.dateOfBirth)} tuổi)` : null],
    ["Số điện thoại", p.phone],
    ...(p.isNew
      ? ([
          ["Số CCCD", p.nationalId],
          ["Nhóm máu", p.bloodType],
        ] as [string, string | null][])
      : []),
    ["Tiền sử", p.medicalHistory],
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
      <div className="relative flex flex-col items-center gap-3 bg-linear-to-b from-secondary/70 to-background px-5 pt-6 pb-5 text-center">
        <span className="absolute top-3 right-4">
          <EditLink onClick={onEdit} />
        </span>
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-linear-to-br from-teal-deep to-gold-deep font-display text-xl font-semibold text-white shadow-sm">
          {initials(p.fullName)}
        </span>
        <div className="min-w-0">
          <p className="text-lg font-semibold text-foreground">{p.fullName}</p>
          {p.patientCode ? (
            <span className="mt-1 inline-block rounded-full bg-teal-deep/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-deep">
              {p.patientCode}
            </span>
          ) : (
            <span className="mt-1 inline-block rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-medium text-gold-deep">Bệnh nhân mới</span>
          )}
        </div>
        {p.isNew && <p className="text-xs text-muted-foreground">Mã BN sẽ được tạo tự động</p>}
      </div>

      <dl className="flex flex-col divide-y divide-border/60 border-t border-border/70 px-5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-4 py-2.5 text-sm">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right font-medium text-foreground">
              {value ?? <span className="font-normal text-muted-foreground/60">—</span>}
            </dd>
          </div>
        ))}
      </dl>

      {p.allergies && (
        <p className="mx-4 mb-4 flex items-start gap-2 rounded-xl border border-sev-4/20 bg-sev-4/8 px-3 py-2.5 text-sm text-sev-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>
            <span className="font-medium">Dị ứng:</span> {p.allergies}
          </span>
        </p>
      )}
    </section>
  );
}

/** Review step, right: the clinical data -- reason for the visit, the
 * general readings as tiles, the per-eye readings as a small MP/MT table. */
function ReviewClinical({
  clinical: c,
  prefilledFrom,
  onEdit,
}: {
  clinical: ClinicalInput;
  prefilledFrom: string | null;
  onEdit: () => void;
}) {
  const tiles: { label: string; value: string; unit: string; level: Level | null }[] = [
    { label: "Tiểu đường", value: c.diabetesDurationYears, unit: "năm", level: null },
    { label: "HbA1c", value: c.hba1c, unit: "%", level: c.hba1c ? hba1cLevel(Number(c.hba1c)) : null },
    { label: "Huyết áp", value: c.bloodPressure, unit: "mmHg", level: c.bloodPressure ? bpLevel(c.bloodPressure) : null },
  ];
  const eyeRows: [string, string, string, string][] = [
    ["Nhãn áp", c.iopRight, c.iopLeft, "mmHg"],
    ["Thị lực", c.visualAcuityRight, c.visualAcuityLeft, ""],
  ];
  const hasNote = !isRichTextEmpty(c.clinicalNote);

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">Lâm sàng</h3>
        <div className="flex items-center gap-3">
          {prefilledFrom && <span className="text-xs text-muted-foreground">Một số chỉ số lấy từ lần khám {prefilledFrom}</span>}
          <EditLink onClick={onEdit} />
        </div>
      </div>

      <div>
        <p className="text-xs text-muted-foreground">Lý do khám</p>
        <p className="mt-1 border-l-2 border-teal-deep/40 pl-3 text-sm text-foreground">
          {c.chiefComplaint || <span className="text-muted-foreground/60">Chưa nhập</span>}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-border/60 bg-secondary/30 px-4 py-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {t.level && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LEVEL[t.level].color }} />}
              {t.label}
            </p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {t.value ? (
                <>
                  {t.value} <span className="text-xs font-normal text-muted-foreground">{t.unit}</span>
                </>
              ) : (
                <span className="text-base font-normal text-muted-foreground/60">—</span>
              )}
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-border/70">
        <div className="grid grid-cols-3 bg-secondary/50 px-4 py-2 text-xs text-muted-foreground">
          <span />
          <span>Mắt phải</span>
          <span>Mắt trái</span>
        </div>
        {eyeRows.map(([label, right, left, unit]) => (
          <div key={label} className="grid grid-cols-3 border-t border-border/70 px-4 py-2.5 text-sm">
            <span className="text-muted-foreground">{label}</span>
            {[right, left].map((v, i) => (
              <span key={i} className="font-medium text-foreground">
                {v ? (
                  <>
                    {v} {unit && <span className="text-xs font-normal text-muted-foreground">{unit}</span>}
                  </>
                ) : (
                  <span className="font-normal text-muted-foreground/60">—</span>
                )}
              </span>
            ))}
          </div>
        ))}
      </div>

      {hasNote && (
        <div>
          <p className="text-xs text-muted-foreground">Ghi chú</p>
          <div className="mt-1 text-sm text-foreground [&_p]:my-0.5" dangerouslySetInnerHTML={{ __html: c.clinicalNote }} />
        </div>
      )}
    </section>
  );
}

function PatientStep({
  mode,
  setMode,
  selected,
  onSelect,
  onClear,
  draft,
  setDraft,
}: {
  mode: "search" | "new";
  setMode: (m: "search" | "new") => void;
  selected: PatientSearchResult | null;
  onSelect: (p: PatientSearchResult) => void;
  onClear: () => void;
  draft: NewPatientInput;
  setDraft: React.Dispatch<React.SetStateAction<NewPatientInput>>;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientSearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  // Debounced search.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      searchPatients(q, ctrl.signal)
        .then(setResults)
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  const set = (key: keyof NewPatientInput, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <div className="flex flex-col gap-5">
      {/* Mode switch */}
      <div className="flex w-fit rounded-full border border-border/70 bg-secondary/60 p-1">
        {(
          [
            { value: "search", label: "Bệnh nhân cũ", icon: Search },
            { value: "new", label: "Bệnh nhân mới", icon: UserPlus },
          ] as const
        ).map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => mode !== value && setMode(value)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition-all",
              mode === value
                ? "bg-card font-medium text-foreground shadow-[0_1px_3px_rgba(23,19,16,0.12)] ring-1 ring-border/60"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
            {label}
          </button>
        ))}
      </div>

      {mode === "search" &&
        (selected ? (
          <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-teal-deep/25 bg-teal-deep/5 px-5 py-4 pl-6">
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-teal-deep" />
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-linear-to-br from-teal to-teal-deep text-white ring-4 ring-teal-deep/10">
              <UserRound className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-foreground">{selected.fullName}</p>
              <p className="text-sm text-muted-foreground">
                <span className="font-mono">{selected.patientCode}</span>
                {patientMeta(selected) && <> · {patientMeta(selected)}</>}
              </p>
              {selected.allergies && <p className="mt-1 text-xs font-medium text-sev-4">Dị ứng: {selected.allergies}</p>}
            </div>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} />
              Đổi
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo mã BN, họ tên, SĐT hoặc CCCD…"
                className={cn(inputClass, "pl-10")}
              />
              {loading && <Loader2 className="absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
            </div>
            {query.trim().length >= 2 && !loading && results.length === 0 && (
              <p className="rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-3 text-sm text-muted-foreground">
                Không tìm thấy bệnh nhân.{" "}
                <button type="button" onClick={() => setMode("new")} className="font-medium text-teal-deep hover:underline">
                  Tạo bệnh nhân mới
                </button>
              </p>
            )}
            {results.length > 0 && (
              <ul className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
                {results.map((p) => (
                  <li key={p.id} className="border-b border-border/60 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => onSelect(p)}
                      className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/40"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary font-condensed text-xs font-semibold text-foreground/70 transition-colors group-hover:bg-teal-deep/10 group-hover:text-teal-deep">
                        {initials(p.fullName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{p.fullName}</span>
                        <span className="block text-xs text-muted-foreground">
                          <span className="font-mono">{p.patientCode}</span>
                          {patientMeta(p) && <> · {patientMeta(p)}</>}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {p.lastEncounter ? `Khám ${new Date(p.lastEncounter.createdAt).toLocaleDateString("vi-VN")}` : "Chưa khám"}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" strokeWidth={1.75} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}

      {mode === "new" && (
        <div className="flex flex-col gap-5">
          <Labeled label="Họ và tên *">
            <input value={draft.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="Nguyễn Văn A" className={inputClass} />
          </Labeled>
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
            <Labeled label="Ngày sinh">
              <input type="date" value={draft.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} className={inputClass} />
            </Labeled>
            <Labeled label="Giới tính">
              <select value={draft.gender} onChange={(e) => set("gender", e.target.value)} className={inputClass}>
                <option value="">Không rõ</option>
                {GENDER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Labeled>
            <Labeled label="Số điện thoại">
              <input value={draft.phone} onChange={(e) => set("phone", e.target.value)} placeholder="09xx xxx xxx" className={inputClass} />
            </Labeled>
            <Labeled label="Số CCCD/CMND">
              <input value={draft.nationalId} onChange={(e) => set("nationalId", e.target.value)} className={inputClass} />
            </Labeled>
            <Labeled label="Bảo hiểm y tế">
              <input value={draft.insuranceNumber} onChange={(e) => set("insuranceNumber", e.target.value)} className={inputClass} />
            </Labeled>
            <Labeled label="Nhóm máu">
              <select value={draft.bloodType} onChange={(e) => set("bloodType", e.target.value)} className={inputClass}>
                <option value="">Không rõ</option>
                {BLOOD_TYPE_OPTIONS.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </Labeled>
          </div>
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
            <Labeled label="Địa chỉ">
              <input value={draft.address} onChange={(e) => set("address", e.target.value)} className={inputClass} />
            </Labeled>
            <Labeled label="Nghề nghiệp">
              <input value={draft.occupation} onChange={(e) => set("occupation", e.target.value)} className={inputClass} />
            </Labeled>
            <Labeled label="Người liên hệ khẩn cấp">
              <input value={draft.emergencyContactName} onChange={(e) => set("emergencyContactName", e.target.value)} className={inputClass} />
            </Labeled>
            <Labeled label="SĐT người liên hệ">
              <input value={draft.emergencyContactPhone} onChange={(e) => set("emergencyContactPhone", e.target.value)} className={inputClass} />
            </Labeled>
            <Labeled label="Tiền sử bệnh">
              <input value={draft.medicalHistory} onChange={(e) => set("medicalHistory", e.target.value)} placeholder="VD: Tiểu đường type 2, tăng huyết áp" className={inputClass} />
            </Labeled>
            <Labeled label="Dị ứng">
              <input value={draft.allergies} onChange={(e) => set("allergies", e.target.value)} placeholder="VD: Penicillin" className={inputClass} />
            </Labeled>
          </div>
        </div>
      )}
    </div>
  );
}

function patientMeta(p: PatientSearchResult) {
  return [p.gender ? GENDER_LABEL[p.gender] : null, p.dateOfBirth ? `${ageFrom(p.dateOfBirth)} tuổi` : null, p.phone]
    .filter(Boolean)
    .join(" · ");
}
