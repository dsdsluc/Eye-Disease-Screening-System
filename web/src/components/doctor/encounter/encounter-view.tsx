"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck,
  History,
  Crop,
  ImagePlus,
  Loader2,
  Maximize2,
  Pencil,
  Play,
  Stethoscope,
  XCircle,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { GRADE_COLORS, GRADE_LABELS } from "@/lib/screening/dr";
import { DISEASE_INFO, type DiseaseLabel } from "@/lib/screening/multidisease";
import type { GlaucomaLabel } from "@/lib/screening/glaucoma";
import type { CataractLabel } from "@/lib/screening/cataract";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import {
  ENCOUNTER_SERVICES,
  ENCOUNTER_STATUS_LABEL,
  EYE_LABEL,
  IMAGE_SLOTS,
  SERVICE_INFO,
  slotOf,
  type EncounterService,
  type ImageSlot,
} from "@/lib/doctor/encounter";
import {
  runEncounterAnalysis,
  runEncounterAnalysisBatch,
  updateEncounter,
  uploadEncounterImage,
  type AmdLabel,
} from "@/lib/doctor/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/common/form/form-message";
import { QUALITY } from "@/components/doctor/workspace/dr/dr-case-ui";
import { DrHeatmapButton } from "@/components/doctor/case-view/dr-heatmap-button";
import { DrAiSummaryButton } from "@/components/doctor/case-view/dr-ai-summary-button";
import { DISEASE_SHORT, diseaseColor, ranked } from "@/components/doctor/workspace/multidisease/multidisease-case-ui";
import { DoctorConfirmationForm } from "@/components/doctor/review/doctor-confirmation-form";
import { ScreeningConfirmationForm } from "@/components/doctor/review/screening-confirmation-form";
import { GlaucomaConfirmationForm } from "@/components/doctor/review/glaucoma-confirmation-form";
import { CataractConfirmationForm } from "@/components/doctor/review/cataract-confirmation-form";
import { AmdConfirmationForm } from "@/components/doctor/review/amd-confirmation-form";

// --- data shape (built by app/doctor/encounters/[id]/page.tsx) --------------

type ImageData = {
  id: string;
  kind: "fundus" | "external_eye";
  eye: "left" | "right" | "unknown";
  cloudUrl: string | null;
  qualityLabel: string | null;
  createdAt: string;
};

type ResultData = {
  service: EncounterService;
  id: string;
  imageId: string | null;
  reviewed: boolean;
  dr?: { grade: number; score: number; heatmapUrl?: string | null };
  multidisease?: { topLabel: string; topProb: number; probs: Record<string, number> };
  binary?: { label: string; prob: number; eyeCropApplied?: boolean };
  /** Per-result eye (cataract: one face photo -> both eyes); falls back
   * to the photo's eye when absent. */
  eye?: "left" | "right" | "unknown";
  /** The doctor's saved diagnosis, for the collapsed header: DR grade,
   * multi-disease labels + recommendation, or a binary label. */
  review?: { grade?: number; labels?: string[]; recommendation?: string; label?: string; followUp?: string } | null;
};

export type EncounterData = {
  id: string;
  code: string;
  status: "in_progress" | "completed" | "cancelled";
  createdAt: string;
  createdBy: string | null;
  services: EncounterService[];
  clinical: {
    chiefComplaint: string | null;
    diabetesDurationYears: number | null;
    hba1c: number | null;
    bloodPressure: string | null;
    iopRight: number | null;
    iopLeft: number | null;
    visualAcuityRight: string | null;
    visualAcuityLeft: string | null;
    clinicalNote: string | null;
  };
  diagnosis: string | null;
  conclusion: string | null;
  advice: string | null;
  followUp: string | null;
  followUpDate: string | null;
  prescriptions: {
    name: string;
    strength: string | null;
    unit: string | null;
    eye: string;
    dosage: string;
    durationDays: number | null;
    quantity: number | null;
  }[];
  concludedBy: string | null;
  concludedAt: string | null;
  patient: {
    id: string;
    profileId: string | null;
    patientCode: string;
    fullName: string;
    gender: string | null;
    dateOfBirth: string | null;
    phone: string | null;
    medicalHistory: string | null;
    allergies: string | null;
  };
  images: ImageData[];
  results: ResultData[];
  /** The patient's OTHER visits, newest first. */
  history: EncounterHistoryItem[];
};

export type EncounterHistoryItem = {
  id: string;
  code: string;
  status: EncounterData["status"];
  createdAt: string;
  services: EncounterService[];
  conclusion: string | null;
  followUp: string | null;
  concludedBy: string | null;
};

const STATUS_STYLE: Record<EncounterData["status"], string> = {
  in_progress: "bg-gold/15 text-gold-deep",
  completed: "bg-sev-0/15 text-sev-0",
  cancelled: "bg-secondary text-muted-foreground",
};

const cardClass = "rounded-3xl border border-border/70 bg-card";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

function CardTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5 sm:px-6">
      <h2 className="font-condensed text-[11px] uppercase tracking-[0.2em] text-teal-deep">{children}</h2>
      {action}
    </div>
  );
}

/** The visit page (/doctor/encounters/[id]). */
export function EncounterView({ data }: { data: EncounterData }) {
  const router = useRouter();
  const open = data.status === "in_progress";

  // Jobs = every ordered service x every photo of its kind that has no
  // result yet.
  const pendingJobs = useMemo(() => {
    const jobs: { service: EncounterService; image: ImageData }[] = [];
    for (const service of data.services) {
      for (const image of data.images) {
        if (image.kind !== SERVICE_INFO[service].image) continue;
        if (data.results.some((r) => r.service === service && r.imageId === image.id)) continue;
        jobs.push({ service, image });
      }
    }
    return jobs;
  }, [data]);

  const [jobsToRun, setJobsToRun] = useState<{ service: EncounterService; image: ImageData }[] | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <HeaderCard data={data} onChanged={() => router.refresh()} />

      <div className="grid grid-cols-1 gap-6 @5xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <ClinicalCard data={data} />
        <ServicesCard data={data} editable={open} onSaved={() => router.refresh()} />
      </div>

      <ImagesCard
        data={data}
        editable={open}
        pendingCount={pendingJobs.length}
        onUploaded={() => router.refresh()}
        onRun={() => setJobsToRun(pendingJobs)}
      />

      <ResultsCard data={data} />

      <ConclusionCard data={data} />

      {jobsToRun && (
        <AnalysisDialog
          encounterId={data.id}
          jobs={jobsToRun}
          onClose={() => {
            setJobsToRun(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

// --- header -----------------------------------------------------------------

function HeaderCard({ data, onChanged }: { data: EncounterData; onChanged: () => void }) {
  const p = data.patient;
  const [busy, setBusy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const meta = [p.gender ? GENDER_LABEL[p.gender] : null, p.dateOfBirth ? `${ageFrom(p.dateOfBirth)} tuổi` : null, p.phone]
    .filter(Boolean)
    .join(" · ");

  async function act(action: "cancel") {
    if (!window.confirm("Hủy lượt khám này?")) return;
    setBusy(true);
    try {
      await updateEncounter(data.id, { action });
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cn(cardClass, "relative overflow-hidden")}>
      <div aria-hidden="true" className="h-1 bg-linear-to-r from-teal-deep via-gold to-maroon-deep opacity-80" />
      {/* Row 1: back · name · status | BN code · meta ...... history · CK code · action */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
        <Link
          href="/doctor/new-case"
          aria-label="Về Ca mới"
          title="Về Ca mới"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-teal-deep/40 hover:text-teal-deep"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        </Link>
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">{p.fullName}</h1>
          <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_STYLE[data.status])}>
            {ENCOUNTER_STATUS_LABEL[data.status]}
          </span>
        </div>
        <span aria-hidden="true" className="hidden h-5 w-px bg-border sm:block" />
        <p className="min-w-0 truncate text-sm text-muted-foreground">
          {p.profileId ? (
            <Link href={`/doctor/patients/${p.profileId}`} className="font-mono text-teal-deep hover:underline">
              {p.patientCode}
            </Link>
          ) : (
            <span className="font-mono">{p.patientCode}</span>
          )}
          {meta && (
            <>
              <span className="mx-1.5 text-border">•</span>
              {meta}
            </>
          )}
        </p>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-teal-deep/40 hover:text-teal-deep"
          >
            <History className="h-3.5 w-3.5" strokeWidth={1.75} />
            Lịch sử khám ({data.history.length})
          </button>
          <span className="rounded-full bg-secondary px-3 py-1 font-mono text-sm font-semibold text-foreground">{data.code}</span>
          {data.status === "in_progress" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act("cancel")}
              className="rounded-full px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              Hủy lượt khám
            </button>
          )}
        </div>
      </div>

      {/* Row 2 (thin): allergies / history ...... opened at · by */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/60 bg-secondary/30 px-4 py-2 text-xs sm:px-5">
        {p.allergies && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sev-4/10 px-2.5 py-0.5 font-medium text-sev-4">
            <AlertTriangle className="h-3 w-3" strokeWidth={2} />
            Dị ứng: {p.allergies}
          </span>
        )}
        {p.medicalHistory && <span className="truncate text-muted-foreground">Tiền sử: {p.medicalHistory}</span>}
        <span className="ml-auto text-muted-foreground">
          Mở lúc {fmt(data.createdAt)}
          {data.createdBy && <> · BS. {data.createdBy}</>}
        </span>
      </div>
      {showHistory && <HistoryDialog history={data.history} onClose={() => setShowHistory(false)} />}
    </section>
  );
}

// --- clinical ---------------------------------------------------------------

function ClinicalCard({ data }: { data: EncounterData }) {
  const c = data.clinical;
  const v = (x: number | string | null, unit = "") => (x == null || x === "" ? null : `${x}${unit}`);
  const items: [string, string | null][] = [
    ["Tiểu đường", v(c.diabetesDurationYears, " năm")],
    ["HbA1c", v(c.hba1c, "%")],
    ["Huyết áp", v(c.bloodPressure)],
    ["Nhãn áp MP / MT", c.iopRight != null || c.iopLeft != null ? `${c.iopRight ?? "—"} / ${c.iopLeft ?? "—"} mmHg` : null],
    ["Thị lực MP / MT", c.visualAcuityRight || c.visualAcuityLeft ? `${c.visualAcuityRight ?? "—"} / ${c.visualAcuityLeft ?? "—"}` : null],
  ];
  return (
    <section className={cardClass}>
      <CardTitle>Lâm sàng</CardTitle>
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
        <div>
          <p className="text-xs text-muted-foreground">Lý do khám</p>
          <p className="mt-0.5 text-sm text-foreground">{c.chiefComplaint ?? <span className="text-muted-foreground/60">—</span>}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm @3xl:grid-cols-3">
          {items.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 font-medium text-foreground">{value ?? <span className="font-normal text-muted-foreground/60">—</span>}</dd>
            </div>
          ))}
        </dl>
        {c.clinicalNote && (
          <div
            className="rounded-2xl bg-secondary/50 px-4 py-3 text-sm text-foreground [&_p]:my-0.5"
            dangerouslySetInnerHTML={{ __html: c.clinicalNote }}
          />
        )}
      </div>
    </section>
  );
}

// --- services ---------------------------------------------------------------

function ServicesCard({ data, editable, onSaved }: { data: EncounterData; editable: boolean; onSaved: () => void }) {
  // No services yet (the wizard doesn't order any) -> open straight away.
  const [editing, setEditing] = useState(editable && data.services.length === 0);
  const [draft, setDraft] = useState<EncounterService[]>(data.services);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await updateEncounter(data.id, { action: "update", services: draft });
      setEditing(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={cardClass}>
      <CardTitle
        action={
          editable && !editing ? (
            <button
              type="button"
              onClick={() => {
                setDraft(data.services);
                setEditing(true);
              }}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-teal-deep"
            >
              <Pencil className="h-3 w-3" strokeWidth={1.75} />
              Sửa
            </button>
          ) : null
        }
      >
        Chỉ định
      </CardTitle>
      <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
        {(editing ? ENCOUNTER_SERVICES : data.services).map((s) => {
          const info = SERVICE_INFO[s];
          const on = editing ? draft.includes(s) : true;
          const done = data.results.filter((r) => r.service === s);
          return (
            <button
              key={s}
              type="button"
              disabled={!editing}
              onClick={() => setDraft((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))}
              className={cn(
                "flex items-center gap-3 rounded-xl px-1 text-left text-sm disabled:cursor-default",
                editing && !on && "opacity-50"
              )}
            >
              <span
                className={cn("grid h-4 w-4 shrink-0 place-items-center rounded", on ? "text-white" : "border border-border")}
                style={on ? { backgroundColor: info.color } : undefined}
              >
                {on && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 truncate text-foreground">{info.label}</span>
              {!editing && (
                <span className="text-xs text-muted-foreground">
                  {done.length === 0 ? "Chưa phân tích" : done.every((r) => r.reviewed) ? "Đã chẩn đoán" : "Chờ chẩn đoán"}
                </span>
              )}
            </button>
          );
        })}
        {!editing && data.services.length === 0 && <p className="text-sm text-muted-foreground">Chưa chỉ định dịch vụ.</p>}
        {editing && (
          <div className="mt-1 flex items-center justify-end gap-2">
            {error && <FormMessage kind="error">{error}</FormMessage>}
            {data.services.length > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)} disabled={saving}>
                Hủy
              </Button>
            )}
            <Button type="button" size="sm" onClick={save} disabled={saving || draft.length === 0}>
              {saving ? "Đang lưu..." : data.services.length === 0 ? "Chỉ định" : "Lưu"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

// --- images -----------------------------------------------------------------

function ImagesCard({
  data,
  editable,
  pendingCount,
  onUploaded,
  onRun,
}: {
  data: EncounterData;
  editable: boolean;
  pendingCount: number;
  onUploaded: () => void;
  onRun: () => void;
}) {
  const needFundus = data.services.some((s) => SERVICE_INFO[s].image === "fundus");
  const needExternal = data.services.includes("cataract");
  const slots = (Object.keys(IMAGE_SLOTS) as ImageSlot[]).filter((s) =>
    IMAGE_SLOTS[s].kind === "fundus" ? needFundus : needExternal
  );
  const imageFor = (slot: ImageSlot) => data.images.find((i) => slotOf(i.kind, i.eye) === slot) ?? null;
  const hasImage = data.images.length > 0;

  return (
    <section className={cardClass}>
      <CardTitle
        action={
          editable && hasImage ? (
            <Button type="button" size="sm" onClick={onRun} disabled={pendingCount === 0} className="glossy shadow-bubble rounded-full">
              <Play className="h-3.5 w-3.5" data-icon="inline-start" />
              {pendingCount > 0 ? `Chạy phân tích (${pendingCount})` : "Đã phân tích hết"}
            </Button>
          ) : null
        }
      >
        Ảnh chụp
      </CardTitle>
      <div className={cn("grid grid-cols-1 gap-4 px-5 @2xl:grid-cols-2 @5xl:grid-cols-3 sm:px-6", slots.length > 0 && "py-5")}>
        {slots.map((slot) => (
          <ImageSlotTile key={slot} encounterId={data.id} slot={slot} image={imageFor(slot)} editable={editable} onUploaded={onUploaded} />
        ))}
      </div>
      {slots.length === 0 && (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground sm:px-6">Chỉ định dịch vụ trước để biết cần chụp ảnh nào.</p>
      )}
      {slots.length > 0 && !hasImage && editable && (
        <p className="px-5 pb-5 text-xs text-muted-foreground sm:px-6">
          Tải ít nhất một ảnh lên rồi bấm “Chạy phân tích” để các mô hình gợi ý kết quả.
        </p>
      )}
    </section>
  );
}

function ImageSlotTile({
  encounterId,
  slot,
  image,
  editable,
  onUploaded,
}: {
  encounterId: string;
  slot: ImageSlot;
  image: ImageData | null;
  editable: boolean;
  onUploaded: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quality = image?.qualityLabel && image.qualityLabel in QUALITY ? QUALITY[image.qualityLabel as keyof typeof QUALITY] : null;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      await uploadEncounterImage(encounterId, slot, file);
      onUploaded();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được ảnh.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-foreground">{IMAGE_SLOTS[slot].label}</p>
      <button
        type="button"
        disabled={!editable || uploading}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "group relative grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl border transition-colors disabled:cursor-default",
          image ? "border-border/70 bg-ink-raised" : "border-dashed border-border bg-secondary/30 hover:border-teal-deep/40 hover:bg-secondary/60"
        )}
      >
        {image?.cloudUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL, shown as-is
          <img src={image.cloudUrl} alt={IMAGE_SLOTS[slot].label} className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
            <ImagePlus className="h-6 w-6" strokeWidth={1.5} />
            {editable ? "Bấm để tải ảnh lên" : "Không có ảnh"}
          </span>
        )}
        {image && editable && !uploading && (
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-black/55 py-2 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
            Thay ảnh
          </span>
        )}
        {uploading && (
          <span className="absolute inset-0 grid place-items-center bg-card/70">
            <Loader2 className="h-6 w-6 animate-spin text-teal-deep" />
          </span>
        )}
      </button>
      <input ref={inputRef} type="file" accept=".jpg,.jpeg,.png" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      {quality && (
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: quality.color }} />
          Chất lượng ảnh: <span className="text-foreground">{quality.label}</span>
        </span>
      )}
      {error && <FormMessage kind="error">{error}</FormMessage>}
    </div>
  );
}

// --- analysis dialog -----------------------------------------------------------

type JobState = "waiting" | "running" | "done" | "error";

/** Job indices grouped into run units: all fundus-photo jobs of the same
 * photo together, everything else alone. Keeps the jobs' original order. */
function groupJobsByPhoto(jobs: { service: EncounterService; image: ImageData }[]): number[][] {
  const units: number[][] = [];
  const byPhoto = new Map<string, number[]>();
  jobs.forEach((job, i) => {
    if (SERVICE_INFO[job.service].image !== "fundus") {
      units.push([i]);
      return;
    }
    const unit = byPhoto.get(job.image.id);
    if (unit) {
      unit.push(i);
    } else {
      const fresh = [i];
      byPhoto.set(job.image.id, fresh);
      units.push(fresh);
    }
  });
  return units;
}

function AnalysisDialog({
  encounterId,
  jobs,
  onClose,
}: {
  encounterId: string;
  jobs: { service: EncounterService; image: ImageData }[];
  onClose: () => void;
}) {
  const [states, setStates] = useState<{ state: JobState; error?: string }[]>(() => jobs.map(() => ({ state: "waiting" })));
  const started = useRef(false);

  // Start once (two units at a time). The ref guards StrictMode's double
  // effect run. A unit = every fundus job of ONE photo (sent as a single
  // batch request: the inference service screens the photo once for all of
  // them) or one job on its own (cataract, or a photo with one service).
  // The list still shows -- and ticks off -- each job separately.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const units = groupJobsByPhoto(jobs);
    let next = 0;
    const setMany = (indices: number[], s: (i: number) => { state: JobState; error?: string }) =>
      setStates((cur) => cur.map((x, j) => (indices.includes(j) ? s(j) : x)));
    const message = (e: unknown) => (e instanceof Error ? e.message : "Lỗi");
    const worker = async () => {
      while (next < units.length) {
        const unit = units[next++];
        setMany(unit, () => ({ state: "running" }));
        try {
          if (unit.length === 1) {
            const job = jobs[unit[0]];
            await runEncounterAnalysis(encounterId, job.service, job.image.id);
            setMany(unit, () => ({ state: "done" }));
          } else {
            const outcomes = await runEncounterAnalysisBatch(
              encounterId,
              unit.map((i) => jobs[i].service),
              jobs[unit[0]].image.id
            );
            setMany(unit, (i) => {
              const o = outcomes.find((x) => x.service === jobs[i].service);
              if (!o) return { state: "error", error: "Không có kết quả." };
              return o.ok ? { state: "done" } : { state: "error", error: o.error };
            });
          }
        } catch (e) {
          setMany(unit, () => ({ state: "error", error: message(e) }));
        }
      }
    };
    void Promise.all([worker(), worker()]);
  }, [encounterId, jobs]);

  const finished = states.filter((s) => s.state === "done" || s.state === "error").length;
  const failed = states.filter((s) => s.state === "error").length;
  const allDone = finished === jobs.length;

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent showCloseButton={false} className="sm:max-w-3xl">
        <div className="flex flex-col gap-5 p-2">
          <div>
            <DialogTitle className="text-lg font-semibold">{allDone ? "Phân tích xong" : "Đang chạy phân tích"}</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground">
              {allDone
                ? failed > 0
                  ? `${jobs.length - failed}/${jobs.length} thành công — có thể chạy lại phần bị lỗi.`
                  : "Kết quả đã sẵn sàng để bác sĩ chẩn đoán."
                : `${finished}/${jobs.length} việc hoàn tất`}
            </DialogDescription>
          </div>

          <span className="h-1.5 overflow-hidden rounded-full bg-secondary">
            <span
              className="block h-full rounded-full bg-teal-deep transition-all duration-500"
              style={{ width: `${(finished / jobs.length) * 100}%` }}
            />
          </span>

          <ul className="flex max-h-112 flex-col gap-1.5 overflow-y-auto">
            {jobs.map((job, i) => {
              const s = states[i];
              return (
                <li key={`${job.service}-${job.image.id}`} className="flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-secondary/40">
                  <span className="mt-0.5 shrink-0">
                    {s.state === "waiting" && <Circle className="h-4 w-4 text-muted-foreground/50" strokeWidth={1.75} />}
                    {s.state === "running" && <Loader2 className="h-4 w-4 animate-spin text-teal-deep" />}
                    {s.state === "done" && <CheckCircle2 className="h-4 w-4 text-sev-0" strokeWidth={2} />}
                    {s.state === "error" && <XCircle className="h-4 w-4 text-sev-4" strokeWidth={2} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-foreground">
                      {SERVICE_INFO[job.service].label}
                      <span className="text-muted-foreground"> · {EYE_LABEL[job.image.eye]}</span>
                    </span>
                    {s.error && <span className="block text-xs text-sev-4">{s.error}</span>}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="flex justify-end">
            <Button type="button" onClick={onClose} disabled={!allDone}>
              {allDone ? "Xem kết quả" : "Đang xử lý..."}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// --- results + diagnosis ---------------------------------------------------------

/** Full result page of each service ("Xem chi tiết"); ?from= brings the
 * doctor back to this visit. */
const DETAIL_PATH: Record<EncounterService, string> = {
  dr: "/doctor/case",
  multidisease: "/doctor/screening",
  glaucoma: "/doctor/glaucoma",
  amd: "/doctor/amd",
  cataract: "/doctor/cataract",
};

function ResultsCard({ data }: { data: EncounterData }) {
  const services = data.services.filter((s) => data.results.some((r) => r.service === s));
  const [active, setActive] = useState<EncounterService | null>(services[0] ?? null);
  const current = active && services.includes(active) ? active : (services[0] ?? null);

  if (services.length === 0) {
    return (
      <section className={cardClass}>
        <CardTitle>Kết quả &amp; chẩn đoán</CardTitle>
        <p className="px-5 py-8 text-center text-sm text-muted-foreground sm:px-6">Chưa có kết quả — tải ảnh lên và chạy phân tích.</p>
      </section>
    );
  }

  const results = data.results.filter((r) => r.service === current);

  return (
    <section className={cardClass}>
      <CardTitle>Kết quả &amp; chẩn đoán</CardTitle>
      {/* Service tabs -- wrap instead of scrolling */}
      <div className="flex flex-wrap gap-x-1 border-b border-border/70 px-3 sm:px-4">
        {services.map((s) => {
          const rs = data.results.filter((r) => r.service === s);
          const done = rs.every((r) => r.reviewed);
          return (
            <button
              key={s}
              type="button"
              onClick={() => setActive(s)}
              className={cn(
                "relative flex items-center gap-2 px-3.5 py-3.5 text-sm transition-colors",
                s === current ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", done ? "bg-sev-0" : "bg-gold-deep")} title={done ? "Đã chẩn đoán" : "Chờ chẩn đoán"} />
              {SERVICE_INFO[s].short}
              {s === current && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full" style={{ backgroundColor: SERVICE_INFO[s].color }} />}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-6 px-5 py-6 sm:px-6">
        {results.map((r) => (
          <ResultItem key={r.id} encounterId={data.id} result={r} image={data.images.find((i) => i.id === r.imageId) ?? null} />
        ))}
      </div>
    </section>
  );
}

/** One result = one box: the AI suggestion as a header strip (photo, eye,
 * headline, "Phóng to ảnh" / "Xem chi tiết"), the doctor's diagnosis form
 * underneath. */
function ResultItem({ encounterId, result: r, image }: { encounterId: string; result: ResultData; image: ImageData | null }) {
  const [zoom, setZoom] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70">
      <div className="flex flex-col gap-4 bg-secondary/40 px-5 py-4 @3xl:flex-row @3xl:items-center">
        <button
          type="button"
          disabled={!image?.cloudUrl}
          onClick={() => setZoom(true)}
          className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-raised disabled:cursor-default"
          aria-label="Phóng to ảnh"
        >
          {image?.cloudUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail
            <img src={image.cloudUrl} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
          )}
          {image?.cloudUrl && (
            <span className="absolute inset-0 grid place-items-center bg-black/0 text-white opacity-0 transition-all group-hover:bg-black/35 group-hover:opacity-100">
              <Maximize2 className="h-4 w-4" strokeWidth={2} />
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {r.eye && r.eye !== "unknown" ? (r.eye === "right" ? "Mắt phải" : "Mắt trái") : image ? EYE_LABEL[image.eye] : "Ảnh đã thay"} · AI gợi ý{SERVICE_INFO[r.service].experimental && " (thử nghiệm)"}
          </p>
          <div className="mt-1">
            <AiHeadline result={r} />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {r.dr && (
            <>
              <DrHeatmapButton scanId={r.id} grade={r.dr.grade} imageUrl={image?.cloudUrl ?? null} initialHeatmapUrl={r.dr.heatmapUrl ?? null} />
              <DrAiSummaryButton scanId={r.id} />
            </>
          )}
          <Link
            href={`${DETAIL_PATH[r.service]}/${r.id}?from=${encounterId}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-teal-deep/40 hover:text-teal-deep"
          >
            Xem chi tiết
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
          {r.reviewed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sev-0/15 px-2.5 py-1 text-xs font-medium text-sev-0">
              <Check className="h-3 w-3" strokeWidth={2.5} />
              Đã chẩn đoán
            </span>
          )}
        </div>
      </div>

      <CollapsibleDiagnosis result={r} />

      {zoom && image?.cloudUrl && (
        <Dialog open onOpenChange={(o) => !o && setZoom(false)}>
          <DialogContent className="p-2 sm:max-w-4xl">
            <DialogTitle className="sr-only">{EYE_LABEL[image.eye]}</DialogTitle>
            {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL, full size */}
            <img src={image.cloudUrl} alt={EYE_LABEL[image.eye]} className="max-h-[80vh] w-full rounded-xl bg-ink-raised object-contain" />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/** The AI's headline for a result, in one line (details: "Xem chi tiết"). */
function AiHeadline({ result: r }: { result: ResultData }) {
  if (r.dr) {
    return (
      <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="font-mono text-2xl font-semibold leading-none" style={{ color: GRADE_COLORS[r.dr.grade] }}>
          {r.dr.grade}
        </span>
        <span className="text-base font-semibold text-foreground">{GRADE_LABELS[r.dr.grade]}</span>
        <span className="font-mono text-xs text-muted-foreground">điểm {r.dr.score.toFixed(2)}</span>
      </p>
    );
  }
  if (r.multidisease) {
    const top = ranked(r.multidisease.probs as Record<DiseaseLabel, number>).slice(0, 3);
    return (
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {top.map(([l, prob], i) => (
          <span key={l} className={cn("inline-flex items-baseline gap-1.5", i === 0 ? "text-base font-semibold" : "text-sm text-muted-foreground")}>
            <span className="h-2 w-2 self-center rounded-full" style={{ backgroundColor: diseaseColor(l) }} />
            <span className={i === 0 ? "text-foreground" : undefined}>{i === 0 ? DISEASE_INFO[l].label : DISEASE_SHORT[l]}</span>
            <span className="font-mono text-xs">{Math.round(prob * 100)}%</span>
          </span>
        ))}
      </p>
    );
  }
  if (r.binary) {
    const color = SERVICE_INFO[r.service].color;
    return (
      <div className="flex flex-col gap-1.5">
        <p className="flex flex-wrap items-baseline gap-x-2.5">
          <span className="font-mono text-2xl font-semibold leading-none" style={{ color }}>
            {Math.round(r.binary.prob * 100)}%
          </span>
          <span className="text-base font-semibold text-foreground">
            {r.binary.label === "normal" ? "Bình thường" : SERVICE_INFO[r.service].label}
          </span>
        </p>
        {r.binary.eyeCropApplied === false && (
          <p className="flex items-center gap-1.5 text-xs text-sev-3">
            <Crop className="h-3 w-3 shrink-0" strokeWidth={1.75} />
            Không cắt được vùng mắt — kết quả kém tin cậy hơn.
          </p>
        )}
      </div>
    );
  }
  return null;
}

/** The doctor's diagnosis as a collapsible section -- closed by default,
 * the header shows the saved verdict (or "Chưa chẩn đoán"); the form only
 * mounts (and loads) when opened. */
function CollapsibleDiagnosis({ result: r }: { result: ResultData }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const review = r.review ?? null;

  return (
    <div className="border-t border-border/70">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-secondary/30 sm:px-6"
      >
        <Stethoscope className="h-4 w-4 shrink-0 text-teal-deep" strokeWidth={1.75} />
        <span className="text-sm font-medium text-foreground">Chẩn đoán của bác sĩ</span>
        <span className="ml-auto flex min-w-0 items-center gap-2">
          {review ? (
            <ReviewSummary result={r} />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-deep" />
              Chưa chẩn đoán
            </span>
          )}
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")} strokeWidth={1.75} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="px-5 pt-2 pb-6 sm:px-6">
              <DiagnosisForm result={r} onSaved={() => router.refresh()} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Saved verdict, shown on the collapsed header. */
function ReviewSummary({ result: r }: { result: ResultData }) {
  const review = r.review!;
  const chip = (text: string, color: string) => (
    <span
      key={text}
      className="inline-flex max-w-52 items-center gap-1.5 truncate rounded-lg px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`, color }}
    >
      {text}
    </span>
  );

  let chips: React.ReactNode;
  let differs = false;
  let extra: string | undefined = review.followUp ? `Tái khám ${review.followUp}` : undefined;

  if (r.service === "dr" && review.grade !== undefined) {
    chips = chip(`${review.grade} · ${GRADE_LABELS[review.grade]}`, GRADE_COLORS[review.grade]);
    differs = review.grade !== r.dr?.grade;
  } else if (r.service === "multidisease" && review.labels) {
    const labels = review.labels as DiseaseLabel[];
    chips = (
      <>
        {labels.slice(0, 2).map((l) => chip(DISEASE_SHORT[l], diseaseColor(l)))}
        {labels.length > 2 && <span className="text-xs text-muted-foreground">+{labels.length - 2}</span>}
      </>
    );
    differs = !labels.includes(r.multidisease?.topLabel as DiseaseLabel);
    extra = review.recommendation;
  } else if (review.label) {
    const positive = review.label !== "normal";
    chips = chip(positive ? SERVICE_INFO[r.service].label : "Bình thường", positive ? SERVICE_INFO[r.service].color : "var(--color-sev-0)");
    differs = review.label !== r.binary?.label;
  }

  return (
    <>
      {chips}
      {extra && <span className="hidden text-xs text-muted-foreground @2xl:inline">{extra}</span>}
      {differs && <span className="hidden text-xs text-sev-3 @2xl:inline">· khác AI</span>}
    </>
  );
}

function DiagnosisForm({ result: r, onSaved }: { result: ResultData; onSaved?: () => void }) {
  switch (r.service) {
    case "dr":
      return <DoctorConfirmationForm aiGrade={r.dr!.grade} caseId={r.id} embedded onSaved={onSaved} />;
    case "multidisease":
      return <ScreeningConfirmationForm topLabel={r.multidisease!.topLabel as DiseaseLabel} caseId={r.id} embedded onSaved={onSaved} />;
    case "glaucoma":
      return <GlaucomaConfirmationForm aiLabel={r.binary!.label as GlaucomaLabel} caseId={r.id} embedded onSaved={onSaved} />;
    case "amd":
      return <AmdConfirmationForm aiLabel={r.binary!.label as AmdLabel} caseId={r.id} embedded onSaved={onSaved} />;
    case "cataract":
      return <CataractConfirmationForm aiLabel={r.binary!.label as CataractLabel} caseId={r.id} embedded onSaved={onSaved} />;
  }
}

// --- visit history ----------------------------------------------------------------

/** "Lịch sử khám" -- the patient's other lượt khám, newest first, in a
 * dialog (conclusion, follow-up, ordered services, link to open it). */
function HistoryDialog({ history, onClose }: { history: EncounterHistoryItem[]; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <div className="flex flex-col gap-5 p-2">
          <div>
            <DialogTitle className="text-lg font-semibold">Lịch sử khám</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground">
              {history.length === 0 ? "Đây là lượt khám đầu tiên của bệnh nhân." : `${history.length} lượt khám trước`}
            </DialogDescription>
          </div>

          {history.length > 0 && (
            <ol className="relative flex max-h-112 flex-col gap-3 overflow-y-auto pr-1">
              {history.map((h) => (
                <li key={h.id} className="rounded-2xl border border-border/70 px-4 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{new Date(h.createdAt).toLocaleDateString("vi-VN")}</span>
                      <span className="font-mono text-xs text-muted-foreground">{h.code}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS_STYLE[h.status])}>
                        {ENCOUNTER_STATUS_LABEL[h.status]}
                      </span>
                    </div>
                    <Link href={`/doctor/encounters/${h.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-teal-deep hover:underline">
                      Mở lượt khám
                      <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
                    </Link>
                  </div>
                  {h.services.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {h.services.map((s) => (
                        <span
                          key={s}
                          className="rounded-full px-2 py-0.5 text-[11px]"
                          style={{ backgroundColor: `color-mix(in oklab, ${SERVICE_INFO[s].color} 12%, transparent)`, color: SERVICE_INFO[s].color }}
                        >
                          {SERVICE_INFO[s].short}
                        </span>
                      ))}
                    </div>
                  )}
                  {h.conclusion ? (
                    <p className="mt-2 text-sm whitespace-pre-line text-foreground">{h.conclusion}</p>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground/70">Chưa có kết luận.</p>
                  )}
                  {(h.followUp || h.concludedBy) && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {h.followUp && <>Tái khám: {h.followUp}</>}
                      {h.followUp && h.concludedBy && " · "}
                      {h.concludedBy && <>BS. {h.concludedBy}</>}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// --- conclusion -----------------------------------------------------------------

const RX_EYE: Record<string, string> = { right: "Mắt phải", left: "Mắt trái", both: "2 mắt", none: "" };

/** Summary of the visit's conclusion (diagnosis, prescription, follow-up,
 * advice) + a link to the dedicated conclusion page, where it's written. */
function ConclusionCard({ data }: { data: EncounterData }) {
  if (data.status === "cancelled") return null;
  const hasAny = Boolean(data.diagnosis || data.conclusion || data.advice || data.followUp || data.followUpDate || data.prescriptions.length);
  const done = data.status === "completed";

  return (
    <section className={cardClass}>
      <CardTitle
        action={
          <Link
            href={`/doctor/encounters/${data.id}/conclude`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors",
              done || hasAny
                ? "border border-border bg-card text-foreground hover:border-teal-deep/40 hover:text-teal-deep"
                : "glossy shadow-bubble bg-teal-deep text-paper hover:bg-teal-deep/90"
            )}
          >
            {done ? <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} /> : <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.75} />}
            {done ? "Sửa kết luận" : hasAny ? "Tiếp tục kết luận" : "Kết luận lượt khám"}
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        }
      >
        Kết luận lượt khám
      </CardTitle>

      {!hasAny ? (
        <p className="px-5 py-6 text-sm text-muted-foreground sm:px-6">
          Chưa có kết luận. Có thể kết luận ngay — không bắt buộc chẩn đoán từng dịch vụ trước.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 px-5 py-5 sm:px-6 @4xl:grid-cols-2">
          <div className="flex flex-col gap-4">
            {data.diagnosis && (
              <div>
                <p className="text-xs text-muted-foreground">Chẩn đoán</p>
                <p className="mt-1 text-sm whitespace-pre-line text-foreground">{data.diagnosis}</p>
              </div>
            )}
            {data.conclusion && (
              <div>
                <p className="text-xs text-muted-foreground">Kết luận chung</p>
                <p className="mt-1 text-sm whitespace-pre-line text-foreground">{data.conclusion}</p>
              </div>
            )}
            {data.advice && (
              <div>
                <p className="text-xs text-muted-foreground">Lời dặn</p>
                <p className="mt-1 text-sm whitespace-pre-line text-foreground">{data.advice}</p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Đơn thuốc</p>
              {data.prescriptions.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground/70">Không kê thuốc.</p>
              ) : (
                <ol className="mt-1.5 flex flex-col gap-2">
                  {data.prescriptions.map((it, i) => (
                    <li key={i} className="flex gap-2 text-sm">
                      <span className="font-mono text-xs text-muted-foreground">{i + 1}.</span>
                      <span className="min-w-0">
                        <span className="font-medium text-foreground">
                          {it.name}
                          {it.strength && <span className="font-normal text-muted-foreground"> {it.strength}</span>}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {[RX_EYE[it.eye], it.dosage, it.durationDays && `${it.durationDays} ngày`, it.quantity && `SL ${it.quantity}${it.unit ? ` ${it.unit}` : ""}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <CalendarDays className="h-4 w-4" strokeWidth={1.75} />
                Tái khám:{" "}
                <span className="font-medium text-foreground">
                  {data.followUpDate ? new Date(data.followUpDate).toLocaleDateString("vi-VN") : data.followUp || "Không hẹn"}
                </span>
                {data.followUpDate && data.followUp && <span className="text-xs">({data.followUp})</span>}
              </span>
            </div>
            {done && (
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Stethoscope className="h-3.5 w-3.5 text-teal-deep" strokeWidth={1.75} />
                Hoàn tất bởi BS. {data.concludedBy ?? "—"}
                {data.concludedAt && <> · {fmt(data.concludedAt)}</>}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
