"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, HeartPulse, IdCard, Phone, UserRound, UserRoundPen, type LucideIcon } from "lucide-react";
import { FundasMark } from "@/components/common/layout/site-header";

import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";
import { BLOOD_TYPE_OPTIONS, GENDER_OPTIONS } from "@/lib/patient/patient";
import { FormMessage } from "@/components/common/form/form-message";
import { Button } from "@/components/ui/button";

const inputClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3.5 text-sm text-foreground shadow-[0_1px_2px_rgba(23,19,16,0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15";
const labelClass = "text-[13px] font-medium text-foreground/80";

const EMPTY = {
  fullName: "",
  dateOfBirth: "",
  gender: "",
  phone: "",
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
type Draft = typeof EMPTY;

/** First-login patient setup: a patient account with no Patient record yet
 * lands here right after logging in (app/login). Every field is optional;
 * both buttons create the record via POST /api/patient/setup -- "Lưu thông
 * tin" with what was filled in, "Bỏ qua" with nothing (name falls back to
 * the account's). Anyone who doesn't belong here (logged out, not a
 * patient, already has a record) is sent on to where they do. */
export default function PatientSetupPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [nameTouched, setNameTouched] = useState(false);
  const [submitting, setSubmitting] = useState<"save" | "skip" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (user.role !== "patient" || user.patientCode) router.replace(routeForRole(user.role));
  }, [loading, user, router]);

  if (loading || !user || user.role !== "patient" || user.patientCode) return null;

  // Prefilled with the account's name until the visitor edits it.
  const fullName = nameTouched ? draft.fullName : user.fullName;
  const set = (key: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    if (key === "fullName") setNameTouched(true);
    setDraft((d) => ({ ...d, [key]: e.target.value }));
  };

  async function create(mode: "save" | "skip") {
    setSubmitting(mode);
    setError(null);
    try {
      const res = await fetch("/api/patient/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "save" ? { ...draft, fullName } : {}),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Không tạo được hồ sơ, vui lòng thử lại.");
      }
      // Full navigation (not router.push) so the auth context reloads with
      // the new patientCode instead of still thinking there's no record.
      window.location.assign(routeForRole("patient"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra, thử lại nhé.");
      setSubmitting(null);
    }
  }

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#faf8f4]">
      {/* Slim onboarding bar: brand on the left, where this step sits on the right */}
      <header className="border-b border-border/60 bg-card/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="flex items-center gap-2.5 font-display text-[17px] font-semibold tracking-tight text-foreground">
            <FundasMark className="h-8 w-8" />
            Fundas
          </span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-teal-deep text-paper">
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
              <span className="hidden sm:inline">Tạo tài khoản</span>
            </span>
            <span className="h-px w-6 bg-teal-deep" />
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-teal-deep font-mono text-[10px] text-paper ring-4 ring-teal-deep/15">
                2
              </span>
              Hồ sơ
            </span>
          </span>
        </div>
      </header>

      <main className="flex flex-1 justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="relative w-full max-w-5xl overflow-hidden rounded-[1.75rem] border border-border/70 bg-card px-6 py-8 shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)] sm:px-12 sm:py-10">
          <form
            className="flex w-full flex-col gap-10"
            onSubmit={(e) => {
              e.preventDefault();
              create("save");
            }}
          >
            <header className="flex flex-col gap-5 border-b border-border/60 pb-8 sm:flex-row sm:items-center">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-teal to-teal-deep text-white shadow-sm ring-4 ring-teal-deep/10">
                <UserRoundPen className="h-6 w-6" strokeWidth={1.75} />
              </span>
              <div className="flex min-w-0 flex-col gap-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Hoàn thiện hồ sơ bệnh nhân</h1>
                <p className="max-w-2xl text-sm text-muted-foreground">
                  Thông tin giúp bác sĩ đọc kết quả sàng lọc chính xác hơn. Chỉ mất khoảng một phút — bạn có thể bỏ qua và
                  bổ sung sau trong mục Hồ sơ.
                </p>
              </div>
            </header>

            <Section title="Thông tin cá nhân" icon={UserRound}>
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={labelClass}>Họ và tên</span>
                <input value={fullName} onChange={set("fullName")} className={inputClass} />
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
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={labelClass}>Nghề nghiệp</span>
                <input value={draft.occupation} onChange={set("occupation")} className={inputClass} />
              </label>
            </Section>

            <Section title="Liên hệ" icon={Phone}>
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
                <input
                  type="tel"
                  value={draft.emergencyContactPhone}
                  onChange={set("emergencyContactPhone")}
                  className={inputClass}
                />
              </label>
            </Section>

            <Section title="Giấy tờ" icon={IdCard}>
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={labelClass}>Số CCCD</span>
                <input value={draft.nationalId} onChange={set("nationalId")} className={inputClass} />
              </label>
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={labelClass}>Số thẻ BHYT</span>
                <input value={draft.insuranceNumber} onChange={set("insuranceNumber")} className={inputClass} />
              </label>
            </Section>

            <Section title="Thông tin y tế" icon={HeartPulse}>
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
                <input
                  value={draft.allergies}
                  onChange={set("allergies")}
                  placeholder="VD: penicillin, hải sản..."
                  className={inputClass}
                />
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

            {error && (
              <FormMessage kind="error" className="rounded-xl border border-destructive/20 bg-destructive/10 px-3.5 py-2.5">
                {error}
              </FormMessage>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-border/60 pt-8 sm:flex-row sm:items-center sm:justify-end">
              <p className="text-xs text-muted-foreground sm:mr-auto">Mọi trường đều không bắt buộc.</p>
              <Button
                type="button"
                variant="outline"
                disabled={submitting !== null}
                onClick={() => create("skip")}
                className="h-11 rounded-full bg-card px-6 shadow-xs"
              >
                {submitting === "skip" ? "Đang tạo…" : "Bỏ qua"}
              </Button>
              <Button
                type="submit"
                disabled={submitting !== null}
                className="glossy shadow-bubble group h-11 gap-2 rounded-full px-6"
              >
                {submitting === "save" ? "Đang lưu…" : "Lưu thông tin"}
                {submitting !== "save" && (
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                )}
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

/** One titled group of fields: title on the left, a 4-column field grid on
 * the right (lg+); stacks on smaller screens. */
function Section({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <section className="grid gap-5 lg:grid-cols-[12rem_1fr] lg:gap-8">
      <h2 className="flex items-center gap-2.5 text-sm font-semibold text-foreground lg:items-start lg:pt-6">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-deep/10 text-teal-deep">
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <span className="lg:pt-1.5">{title}</span>
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">{children}</div>
    </section>
  );
}
