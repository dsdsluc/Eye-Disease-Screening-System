"use client";

import { AlertTriangle, CheckCircle2, Pencil, Sparkles } from "lucide-react";

import { cn, isRichTextEmpty } from "@/lib/utils";
import { FormMessage } from "@/components/common/form/form-message";
import { Button } from "@/components/ui/button";
import { RichNoteEditor } from "@/components/doctor/review/rich-note-editor";

// Shared pieces of the confirmation forms' compact ("embedded") layout on
// the visit page (/doctor/encounters/[id]) -- DR's own grade scale lives in
// doctor-confirmation-form.tsx; the rest use these.

/** Title row of the picker: label + "Đồng ý với AI" link (+ draft badge). */
export function PickerHeader({
  title,
  locked,
  restoredDraft,
  onAgree,
}: {
  title: string;
  locked: boolean;
  restoredDraft: boolean;
  onAgree: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <div className="flex items-center gap-3">
        {restoredDraft && !locked && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-deep" />
            Đã khôi phục bản nháp
          </span>
        )}
        {!locked && (
          <button type="button" onClick={onAgree} className="group/ai inline-flex items-center gap-1.5 rounded-full border border-teal-deep/25 bg-linear-to-r from-teal-deep/10 to-gold/10 px-3 py-1.5 text-xs font-medium text-teal-deep shadow-xs transition-all hover:border-teal-deep/40 hover:shadow-sm">
            <Sparkles className="h-3.5 w-3.5 transition-transform group-hover/ai:rotate-12" strokeWidth={1.75} />
            Đồng ý với AI
          </button>
        )}
      </div>
    </div>
  );
}

/** One option card (binary verdicts, multi-disease labels). */
export function OptionCard({
  label,
  color,
  selected,
  isAi,
  locked,
  multi = false,
  onClick,
}: {
  label: string;
  color: string;
  selected: boolean;
  isAi: boolean;
  locked: boolean;
  /** Checkbox look (multi-select) instead of a radio dot. */
  multi?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={locked}
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "relative flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm transition-all disabled:cursor-default",
        selected
          ? "border-transparent font-medium text-white shadow-[0_6px_16px_-6px_rgba(23,19,16,0.35)]"
          : "border-border bg-card text-foreground shadow-xs hover:-translate-y-0.5 hover:border-foreground/20",
        locked && !selected && "opacity-40"
      )}
      style={selected ? { backgroundColor: color } : undefined}
    >
      <span
        className={cn("grid h-4 w-4 shrink-0 place-items-center border", multi ? "rounded" : "rounded-full", selected ? "border-white/80" : "border-border")}
        style={selected ? undefined : { borderColor: color }}
      >
        {selected && <span className={cn("h-2 w-2 bg-white", multi ? "rounded-[2px]" : "rounded-full")} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {isAi && (
        <span className={cn("shrink-0 rounded-full px-1.5 py-px text-[9px] font-semibold tracking-wide", selected ? "bg-card text-foreground" : "bg-teal-deep text-paper")}>
          AI
        </span>
      )}
    </button>
  );
}

/** "Đồng thuận / Khác AI" line under the picker. */
export function AgreementLine({ picked, agrees, aiText, hint }: { picked: boolean; agrees: boolean; aiText: string; hint: string }) {
  if (!picked) return <p className="text-xs text-muted-foreground">{hint}</p>;
  return (
    <p
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        agrees ? "border-sev-0/20 bg-sev-0/10 text-sev-0" : "border-sev-3/20 bg-sev-3/10 text-sev-3"
      )}
    >
      {agrees ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
      {agrees ? "Đồng thuận với AI" : `Khác AI (AI: ${aiText})`}
    </p>
  );
}

/** Note (left) + a select and the save / locked block (right). */
export function NoteAndSave({
  note,
  onNoteChange,
  notePlaceholder,
  selectLabel,
  selectValue,
  selectOptions,
  onSelectChange,
  locked,
  finalized,
  canSave,
  saving,
  saveError,
  onSave,
  onEdit,
}: {
  note: string;
  onNoteChange: (html: string) => void;
  notePlaceholder: string;
  selectLabel: string;
  selectValue: string;
  selectOptions: readonly string[];
  onSelectChange: (v: string) => void;
  locked: boolean;
  finalized: { doctorName: string; updatedAt: string } | null;
  canSave: boolean;
  saving: boolean;
  saveError: string | null;
  onSave: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-[minmax(0,1fr)_240px]">
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium text-foreground">Ghi chú</p>
        {locked ? (
          isRichTextEmpty(note) ? (
            <p className="text-sm text-muted-foreground/70">Không có ghi chú.</p>
          ) : (
            <div className="rounded-xl border-l-2 border-teal-deep/40 bg-secondary/40 px-4 py-3 text-sm text-foreground [&_p]:my-0.5" dangerouslySetInnerHTML={{ __html: note }} />
          )
        ) : (
          <RichNoteEditor initialContent={note} onChange={onNoteChange} placeholder={notePlaceholder} />
        )}
      </div>

      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">{selectLabel}</span>
          <select
            value={selectValue}
            disabled={locked}
            onChange={(e) => onSelectChange(e.target.value)}
            className="h-10 w-full rounded-xl border border-border bg-card px-3.5 text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 disabled:bg-secondary/40 disabled:opacity-80"
          >
            {selectOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-auto flex flex-col gap-2">
          {locked && finalized ? (
            <>
              <p className="flex items-start gap-2 rounded-xl border border-sev-0/20 bg-sev-0/8 px-3 py-2.5 text-xs text-sev-0">
                <CheckCircle2 className="mt-px h-4 w-4 shrink-0" />
                <span>
                  <span className="font-medium">Đã chốt · BS. {finalized.doctorName}</span>
                  <span className="block font-mono text-[11px] text-muted-foreground">
                    {new Date(finalized.updatedAt).toLocaleString("vi-VN")}
                  </span>
                </span>
              </p>
              <Button type="button" variant="outline" onClick={onEdit} className="h-10 w-full rounded-full bg-card shadow-xs">
                <Pencil className="h-3.5 w-3.5" data-icon="inline-start" />
                Chỉnh sửa
              </Button>
            </>
          ) : (
            <>
              {saveError && <FormMessage kind="error">{saveError}</FormMessage>}
              <Button type="button" onClick={onSave} disabled={!canSave || saving} className="glossy shadow-bubble h-10 w-full rounded-full">
                <CheckCircle2 className="h-4 w-4" data-icon="inline-start" />
                {saving ? "Đang lưu..." : "Lưu & chốt"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
