"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Pencil, Sparkles, Stethoscope } from "lucide-react";

import { cn, isRichTextEmpty } from "@/lib/utils";
import { GRADE_COLORS, GRADE_LABELS } from "@/lib/screening/dr";
import { type DoctorReview, getDoctorReview, saveDoctorReview } from "@/lib/doctor/client";
import { FormMessage } from "@/components/common/form/form-message";
import { Button } from "@/components/ui/button";
import { RichNoteEditor } from "@/components/doctor/review/rich-note-editor";

const FOLLOW_UP_OPTIONS = ["12 tháng", "6 tháng", "3 tháng", "1 tháng", "Khẩn cấp (trong tuần)"] as const;
type FollowUp = (typeof FOLLOW_UP_OPTIONS)[number];

// A doctor's own grade doesn't have to match the AI's for the follow-up
// interval to make sense -- suggest off of DR clinical convention (mild
// disease → annual, proliferative → urgent), then let the doctor override
// the interval directly if their judgment differs.
const FOLLOW_UP_SUGGESTION: Record<number, FollowUp> = {
  0: "12 tháng",
  1: "12 tháng",
  2: "6 tháng",
  3: "3 tháng",
  4: "Khẩn cấp (trong tuần)",
};

type Draft = {
  doctorGrade: number | null;
  followUp: FollowUp;
  followUpTouched: boolean;
  note: string;
};

function draftKey(caseId: string) {
  return `fundas:doctor-draft:${caseId}`;
}

/** "Ghi chú & xác nhận của bác sĩ" -- deliberately an ADDITIVE record next
 * to the AI's reading (its own DoctorReview row, schema.prisma), never a
 * field that overwrites `Scan.grade`. The doctor picks their OWN grade
 * independently; the two readings sit side by side afterward, agreement or
 * not, both preserved. The doctor's grade is final on its own -- no
 * justification is required to differ from the AI (the agreement/
 * disagreement line below is informational, not a gate).
 *
 * One DoctorReview row per Scan: on mount this checks the server for an
 * existing one first (a case already reviewed, possibly by a different
 * doctor session) and only falls back to the localStorage draft -- an
 * in-progress-typing convenience, not the persistence layer -- when there
 * is no saved review yet. */
export function DoctorConfirmationForm({
  aiGrade,
  caseId,
  embedded = false,
  onSaved,
}: {
  aiGrade: number;
  caseId: string;
  /** Compact layout for the visit page (no card/title). */
  embedded?: boolean;
  /** Called after a successful save (the visit page refreshes its summary). */
  onSaved?: () => void;
}) {
  const [doctorGrade, setDoctorGrade] = useState<number | null>(null);
  const [followUp, setFollowUp] = useState<FollowUp>(FOLLOW_UP_SUGGESTION[aiGrade]);
  const [followUpTouched, setFollowUpTouched] = useState(false);
  const [note, setNote] = useState("");
  const [restoredDraft, setRestoredDraft] = useState(false);

  const [loading, setLoading] = useState(true);
  const [finalizedReview, setFinalizedReview] = useState<DoctorReview | null>(null);
  const [isFinalized, setIsFinalized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // On mount: prefer a review already saved on the server (this case may
  // have been reviewed before, in an earlier session or by another doctor
  // account); only fall back to a local draft -- a doctor getting pulled
  // away mid-note shouldn't lose typed reasoning -- when nothing is saved
  // yet. Both branches only run after an await, so this isn't the
  // synchronous "setState during an effect" pattern the set-state-in-effect
  // rule warns about -- it's syncing from sources unavailable at render
  // time (network, localStorage), same as any data-fetching effect.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const review = await getDoctorReview(caseId);
        if (cancelled) return;
        if (review) {
          setDoctorGrade(review.doctorGrade);
          setFollowUp(review.followUp as FollowUp);
          setFollowUpTouched(true);
          setNote(review.note ?? "");
          setFinalizedReview(review);
          setIsFinalized(true);
          setLoading(false);
          return;
        }
      } catch {
        // couldn't reach the API -- still worth checking for a local draft below
      }
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(draftKey(caseId));
        if (raw) {
          const draft = JSON.parse(raw) as Draft;
          setDoctorGrade(draft.doctorGrade);
          setFollowUp(draft.followUp);
          setFollowUpTouched(draft.followUpTouched);
          setNote(draft.note);
          setRestoredDraft(true);
        }
      } catch {
        // corrupt/missing draft -- start clean
      }
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [caseId]);

  useEffect(() => {
    if (loading || isFinalized) return;
    const draft: Draft = { doctorGrade, followUp, followUpTouched, note };
    const isEmpty = doctorGrade === null && isRichTextEmpty(note);
    try {
      if (isEmpty) localStorage.removeItem(draftKey(caseId));
      else localStorage.setItem(draftKey(caseId), JSON.stringify(draft));
    } catch {
      // storage unavailable (private window, quota) -- draft just won't persist
    }
  }, [caseId, doctorGrade, followUp, followUpTouched, note, loading, isFinalized]);

  // Number-key shortcuts for the common "just confirm a grade" motion --
  // guarded against firing while typing in either textarea.
  // Embedded (visit page, several forms at once): scoped to the form that
  // has focus instead -- see onKeyDown on its wrapper below.
  useEffect(() => {
    if (embedded) return;
    function onKeyDown(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "TEXTAREA" || tag === "SELECT" || tag === "INPUT" || el?.isContentEditable) return;
      if (e.key >= "0" && e.key <= "4") selectGrade(Number(e.key));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followUpTouched]);

  const hasGraded = doctorGrade !== null;
  const disagreesWithAi = hasGraded && doctorGrade !== aiGrade;

  function selectGrade(grade: number) {
    setDoctorGrade(grade);
    if (!followUpTouched) setFollowUp(FOLLOW_UP_SUGGESTION[grade]);
    setIsFinalized(false);
    setSaveError(null);
  }

  async function handleFinalize() {
    if (!hasGraded || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await saveDoctorReview(caseId, { doctorGrade: doctorGrade!, note, followUp });
      setFinalizedReview(saved);
      setIsFinalized(true);
      onSaved?.();
      try {
        localStorage.removeItem(draftKey(caseId));
      } catch {
        // ignore
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Không lưu được ghi chú bác sĩ.");
    } finally {
      setSaving(false);
    }
  }

  // Visit page (/doctor/encounters/[id]): compact layout inside the
  // result's own collapsible box -- no card, no title (the box has one).
  if (embedded) {
    if (loading) return <p className="text-sm text-muted-foreground">Đang tải chẩn đoán...</p>;

    const locked = isFinalized && finalizedReview !== null;
    return (
      <div
        className="flex flex-col gap-6"
        onKeyDown={(e) => {
          const el = e.target as HTMLElement;
          if (locked || el.isContentEditable || ["TEXTAREA", "SELECT", "INPUT"].includes(el.tagName)) return;
          if (e.key >= "0" && e.key <= "4") selectGrade(Number(e.key));
        }}
      >
        {/* Grade scale */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-foreground">Mức độ bác sĩ kết luận</p>
            <div className="flex items-center gap-3">
              {restoredDraft && !isFinalized && <span className="text-[11px] text-muted-foreground">Đã khôi phục bản nháp</span>}
              {!locked && (
                <button
                  type="button"
                  onClick={() => selectGrade(aiGrade)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-deep transition-colors hover:text-teal"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Đồng ý với AI
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {[0, 1, 2, 3, 4].map((grade) => {
              const selected = doctorGrade === grade;
              const isAi = grade === aiGrade;
              return (
                <button
                  key={grade}
                  type="button"
                  disabled={locked}
                  aria-label={`Chấm mức ${grade}`}
                  aria-pressed={selected}
                  onClick={() => selectGrade(grade)}
                  className={cn(
                    "relative flex flex-col items-center gap-1 rounded-xl border px-2 pt-3 pb-2.5 text-center transition-all disabled:cursor-default",
                    selected
                      ? "border-transparent text-white shadow-[0_6px_16px_-6px_rgba(23,19,16,0.35)]"
                      : "border-border bg-card shadow-xs hover:-translate-y-0.5 hover:border-foreground/20",
                    locked && !selected && "opacity-40"
                  )}
                  style={selected ? { backgroundColor: GRADE_COLORS[grade] } : undefined}
                >
                  {isAi && (
                    <span
                      className={cn(
                        "absolute -top-2 rounded-full px-1.5 py-px text-[9px] font-semibold tracking-wide",
                        selected ? "bg-card text-foreground" : "bg-teal-deep text-paper"
                      )}
                    >
                      AI
                    </span>
                  )}
                  <span className="font-mono text-xl font-semibold leading-none" style={selected ? undefined : { color: GRADE_COLORS[grade] }}>
                    {grade}
                  </span>
                  <span className={cn("text-[11px] leading-tight", selected ? "text-white/90" : "text-muted-foreground")}>{GRADE_LABELS[grade]}</span>
                </button>
              );
            })}
          </div>

          {hasGraded ? (
            <p className={cn("flex items-center gap-1.5 text-xs", disagreesWithAi ? "text-sev-3" : "text-sev-0")}>
              {disagreesWithAi ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> : <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
              {disagreesWithAi
                ? `Khác AI ${Math.abs(doctorGrade! - aiGrade)} mức (AI: ${aiGrade} · ${GRADE_LABELS[aiGrade]})`
                : "Đồng thuận với AI"}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Chọn một mức (hoặc bấm phím 0–4).</p>
          )}
        </div>

        {/* Note + follow-up / save */}
        <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-[minmax(0,1fr)_240px]">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-foreground">Ghi chú</p>
            {locked ? (
              isRichTextEmpty(note) ? (
                <p className="text-sm text-muted-foreground/70">Không có ghi chú.</p>
              ) : (
                <div className="rounded-xl bg-secondary/50 px-4 py-3 text-sm text-foreground [&_p]:my-0.5" dangerouslySetInnerHTML={{ __html: note }} />
              )
            ) : (
              <RichNoteEditor initialContent={note} onChange={setNote} placeholder="Quan sát khác, lưu ý cho lần tái khám (không bắt buộc)." />
            )}
          </div>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-foreground">Tái khám</span>
              <select
                value={followUp}
                disabled={locked}
                onChange={(e) => {
                  setFollowUpTouched(true);
                  setFollowUp(e.target.value as FollowUp);
                }}
                className="h-10 w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 disabled:bg-secondary/40 disabled:opacity-80"
              >
                {FOLLOW_UP_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-auto flex flex-col gap-2">
              {locked ? (
                <>
                  <p className="flex items-start gap-1.5 text-xs text-sev-0">
                    <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" />
                    <span>
                      Đã chốt · BS. {finalizedReview!.doctorName}
                      <span className="block text-muted-foreground">{new Date(finalizedReview!.updatedAt).toLocaleString("vi-VN")}</span>
                    </span>
                  </p>
                  <Button type="button" variant="outline" onClick={() => setIsFinalized(false)} className="w-full rounded-full">
                    <Pencil className="h-3.5 w-3.5" data-icon="inline-start" />
                    Chỉnh sửa
                  </Button>
                </>
              ) : (
                <>
                  {saveError && <FormMessage kind="error">{saveError}</FormMessage>}
                  <Button type="button" onClick={handleFinalize} disabled={!hasGraded || saving} className="glossy shadow-bubble w-full rounded-full">
                    <CheckCircle2 className="h-4 w-4" data-icon="inline-start" />
                    {saving ? "Đang lưu..." : "Lưu & chốt"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "flex flex-col gap-6" : "glossy shadow-bubble flex flex-col gap-7 rounded-2xl border border-border/60 bg-card px-7 py-8 sm:px-10 sm:py-10"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Stethoscope className="h-4 w-4 text-teal-deep" strokeWidth={1.75} />
          <h2 className="text-base font-semibold text-foreground">Ghi chú &amp; xác nhận của bác sĩ</h2>
        </div>
        {restoredDraft && !isFinalized && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-deep" />
            Đã khôi phục bản nháp
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Đang tải ghi chú...</p>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="text-sm font-medium text-foreground">Mức độ theo bác sĩ</label>
              <button
                type="button"
                onClick={() => selectGrade(aiGrade)}
                className="group/ai inline-flex items-center gap-1.5 rounded-full border border-teal-deep/25 bg-linear-to-r from-teal-deep/10 to-gold/10 px-3 py-1.5 text-xs font-medium text-teal-deep shadow-xs transition-all hover:border-teal-deep/40 hover:shadow-sm"
              >
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                Đồng ý với AI ({GRADE_LABELS[aiGrade]})
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3, 4].map((grade) => {
                const selected = doctorGrade === grade;
                return (
                  <button
                    key={grade}
                    type="button"
                    aria-label={`Chấm mức ${grade}`}
                    aria-pressed={selected}
                    onClick={() => selectGrade(grade)}
                    className={cn(
                      "flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors",
                      selected ? "border-transparent text-white" : "border-border text-muted-foreground hover:bg-secondary"
                    )}
                    style={selected ? { backgroundColor: GRADE_COLORS[grade] } : undefined}
                  >
                    <span className="font-mono">{grade}</span>
                    {GRADE_LABELS[grade]}
                  </button>
                );
              })}
              <kbd className="hidden items-center rounded-md border border-border bg-secondary px-2 font-mono text-[10px] text-muted-foreground sm:flex">
                phím 0-4
              </kbd>
            </div>
          </div>

          {hasGraded && (
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm",
                disagreesWithAi ? "bg-sev-3/10 text-sev-3" : "bg-sev-0/10 text-sev-0"
              )}
            >
              {disagreesWithAi ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              {disagreesWithAi ? (
                <span>
                  Khác với AI ({GRADE_LABELS[aiGrade]}) — chênh lệch {Math.abs(doctorGrade! - aiGrade)} mức.
                </span>
              ) : (
                <span>Đồng thuận với AI ({GRADE_LABELS[aiGrade]}).</span>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-foreground">Ghi chú lâm sàng thêm</label>
            <RichNoteEditor
              initialContent={note}
              onChange={setNote}
              placeholder="Quan sát khác, tiền sử liên quan, hoặc lưu ý cho lần tái khám sau (không bắt buộc)."
            />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-6 border-t border-border/60 pt-6">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="follow-up" className="text-sm font-medium text-foreground">
                Đề xuất tái khám
              </label>
              <select
                id="follow-up"
                value={followUp}
                onChange={(e) => {
                  setFollowUpTouched(true);
                  setFollowUp(e.target.value as FollowUp);
                }}
                className="h-11 w-56 rounded-xl border border-border bg-card px-3.5 text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15"
              >
                {FOLLOW_UP_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {isFinalized && finalizedReview ? (
              <div className="flex flex-1 flex-wrap items-center justify-end gap-3">
                <FormMessage kind="ok" className="rounded-xl border border-sev-0/20 bg-sev-0/10 px-3.5 py-2.5">
                  Đã chốt bởi {finalizedReview.doctorName} lúc{" "}
                  {new Date(finalizedReview.updatedAt).toLocaleString("vi-VN")}.
                </FormMessage>
                <button
                  type="button"
                  onClick={() => setIsFinalized(false)}
                  className="flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-secondary"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Chỉnh sửa lại
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-end gap-2">
                {saveError && <FormMessage kind="error">{saveError}</FormMessage>}
                <div className="flex items-center gap-3">
                  {!hasGraded && <p className="text-xs text-muted-foreground">Chọn mức độ trước khi chốt ca.</p>}
                  <Button
                    type="button"
                    onClick={handleFinalize}
                    disabled={!hasGraded || saving}
                    className="glossy shadow-bubble h-10 w-fit rounded-full px-5"
                  >
                    <CheckCircle2 className="h-4 w-4" data-icon="inline-start" />
                    {saving ? "Đang lưu..." : "Lưu & chốt ca"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
