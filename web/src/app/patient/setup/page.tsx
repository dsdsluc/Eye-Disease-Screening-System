"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";
import { BLOOD_TYPE_OPTIONS, GENDER_OPTIONS } from "@/lib/patient/patient";
import { FormMessage } from "@/components/common/form/form-message";
import { Button } from "@/components/ui/button";

const inputClass =
  "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const labelClass = "text-xs font-medium text-muted-foreground";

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
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 justify-center px-4 py-10 sm:px-6 sm:py-14">
        <div className="relative w-full max-w-5xl overflow-hidden rounded-[2rem] border border-border/60 bg-linear-to-br from-secondary/70 via-background to-background px-6 py-10 sm:rounded-[2.75rem] sm:px-12 sm:py-12">
          <form
            className="flex w-full flex-col gap-10"
            onSubmit={(e) => {
              e.preventDefault();
              create("save");
            }}
          >
            <header className="border-b border-border pb-8">
              <div className="flex flex-col gap-2">
                <p className="font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep">Fundas · Hồ sơ bệnh nhân</p>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Hoàn thiện hồ sơ bệnh nhân</h1>
              </div>
            </header>

            <Section title="Thông tin cá nhân">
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
                <input
                  type="tel"
                  value={draft.emergencyContactPhone}
                  onChange={set("emergencyContactPhone")}
                  className={inputClass}
                />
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
              <FormMessage kind="error" className="rounded-lg bg-destructive/10 px-3 py-2.5">
                {error}
              </FormMessage>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-border pt-8 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={submitting !== null}
                onClick={() => create("skip")}
                className="h-11 rounded-full px-6"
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
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-5 lg:grid-cols-[11rem_1fr] lg:gap-8">
      <h2 className="text-sm font-semibold text-foreground lg:pt-7">{title}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">{children}</div>
    </section>
  );
}
