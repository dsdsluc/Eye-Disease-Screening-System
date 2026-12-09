"use client";

import { useEffect, useState } from "react";

import { useAuth } from "@/lib/auth/auth-context";
import { BLOOD_TYPE_OPTIONS, GENDER_OPTIONS } from "@/lib/patient/patient";
import { FormMessage } from "@/components/common/form/form-message";
import { Button } from "@/components/ui/button";

const inputClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3.5 text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15";
const labelClass = "text-[13px] font-medium text-foreground/80";

const FIELDS = [
  "fullName",
  "dateOfBirth",
  "gender",
  "occupation",
  "phone",
  "address",
  "emergencyContactName",
  "emergencyContactPhone",
  "nationalId",
  "insuranceNumber",
  "bloodType",
  "allergies",
  "medicalHistory",
] as const;
type Field = (typeof FIELDS)[number];
type Draft = Record<Field, string>;

function toDraft(profile: Record<string, unknown>): Draft {
  const d = {} as Draft;
  for (const f of FIELDS) {
    const v = profile[f];
    // a date input wants "YYYY-MM-DD", the API sends a full ISO datetime
    d[f] = typeof v === "string" ? (f === "dateOfBirth" ? v.slice(0, 10) : v) : "";
  }
  return d;
}

/** /patient/account's Patient-record editor -- every field of the Patient
 * schema, grouped the same way as /patient/setup. Loads from and saves to
 * /api/patient/profile; on save the auth context is refreshed so the header
 * picks up a changed name. */
export function PatientProfileForm({ className }: { className?: string }) {
  const { refreshUser } = useAuth();
  const [saved, setSaved] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/patient/profile", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Không tải được hồ sơ.");
        const d = toDraft(body.profile);
        setSaved(d);
        setDraft(d);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Không tải được hồ sơ."));
  }, []);

  if (loadError) {
    return (
      <div className={className}>
        <FormMessage kind="error">{loadError}</FormMessage>
      </div>
    );
  }
  if (!draft || !saved) {
    return <div className={className}><p className="text-sm text-muted-foreground">Đang tải hồ sơ…</p></div>;
  }

  const dirty = FIELDS.some((f) => draft[f].trim() !== saved[f].trim());
  const set = (f: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setMessage(null);
    setDraft((d) => (d ? { ...d, [f]: e.target.value } : d));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/patient/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Không lưu được hồ sơ.");
      const d = toDraft(body.profile);
      setSaved(d);
      setDraft(d);
      setMessage({ kind: "ok", text: "Đã lưu hồ sơ." });
      await refreshUser();
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Không lưu được hồ sơ." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={className}>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-foreground">Hồ sơ bệnh nhân</h2>
        <p className="text-sm text-muted-foreground">Thông tin giúp bác sĩ đọc kết quả sàng lọc chính xác hơn.</p>
      </div>

      <Section title="Thông tin cá nhân">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className={labelClass}>Họ và tên *</span>
          <input value={draft.fullName} onChange={set("fullName")} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Ngày sinh</span>
          <input type="date" value={draft.dateOfBirth} onChange={set("dateOfBirth")} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Giới tính</span>
          <select value={draft.gender} onChange={set("gender")} className={inputClass}>
            <option value="">Không muốn nêu</option>
            {GENDER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-4">
          <span className={labelClass}>Nghề nghiệp</span>
          <input value={draft.occupation} onChange={set("occupation")} className={inputClass} />
        </label>
      </Section>

      <Section title="Liên hệ">
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Số điện thoại</span>
          <input type="tel" value={draft.phone} onChange={set("phone")} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-3">
          <span className={labelClass}>Địa chỉ</span>
          <input value={draft.address} onChange={set("address")} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className={labelClass}>Người liên hệ khẩn cấp</span>
          <input value={draft.emergencyContactName} onChange={set("emergencyContactName")} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className={labelClass}>SĐT người liên hệ</span>
          <input type="tel" value={draft.emergencyContactPhone} onChange={set("emergencyContactPhone")} className={inputClass} />
        </label>
      </Section>

      <Section title="Giấy tờ">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className={labelClass}>Số CCCD</span>
          <input value={draft.nationalId} onChange={set("nationalId")} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className={labelClass}>Số thẻ BHYT</span>
          <input value={draft.insuranceNumber} onChange={set("insuranceNumber")} className={inputClass} />
        </label>
      </Section>

      <Section title="Thông tin y tế">
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Nhóm máu</span>
          <select value={draft.bloodType} onChange={set("bloodType")} className={inputClass}>
            <option value="">Chưa rõ</option>
            {BLOOD_TYPE_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-3">
          <span className={labelClass}>Dị ứng</span>
          <input value={draft.allergies} onChange={set("allergies")} placeholder="VD: penicillin, hải sản..." className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-4">
          <span className={labelClass}>Tiền sử bệnh</span>
          <textarea
            rows={3}
            value={draft.medicalHistory}
            onChange={set("medicalHistory")}
            placeholder="VD: tiểu đường type 2 từ 2018, tăng huyết áp..."
            className={`${inputClass} h-auto py-2.5`}
          />
        </label>
      </Section>

      {message && (
        <FormMessage kind={message.kind} className={message.kind === "error" ? "rounded-lg bg-destructive/10 px-3 py-2.5" : undefined}>
          {message.text}
        </FormMessage>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || saving}
          onClick={() => {
            setDraft(saved);
            setMessage(null);
          }}
          className="h-10 rounded-full px-5"
        >
          Hoàn tác
        </Button>
        <Button type="submit" disabled={!dirty || saving} className="glossy shadow-bubble h-10 rounded-full px-6">
          {saving ? "Đang lưu…" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}

/** Title on the left, 4-column field grid on the right (lg+); stacks below. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-border/70 pt-6 lg:grid-cols-[9rem_1fr] lg:gap-6">
      <h3 className="text-sm font-semibold text-foreground lg:pt-7">{title}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">{children}</div>
    </section>
  );
}
