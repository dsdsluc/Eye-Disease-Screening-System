import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  CalendarDays,
  Contact,
  HeartPulse,
  IdCard,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldPlus,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import type { PatientProfile } from "@/lib/doctor/client";
import { CopyButton } from "@/components/common/form/copy-button";
import { ProfileField } from "@/components/doctor/shared/profile-field";

// What counts toward "hồ sơ hoàn thiện" below -- every optional intake field
// on Patient (schema.prisma), not the always-present account basics
// (fullName/email/createdAt).
const PROFILE_FIELDS = [
  "phone",
  "gender",
  "dateOfBirth",
  "nationalId",
  "address",
  "occupation",
  "bloodType",
  "emergencyContactName",
  "emergencyContactPhone",
  "medicalHistory",
  "insuranceNumber",
  "allergies",
] as const;

function emergencyContact(name: string | null, phone: string | null): string | null {
  if (name && phone) return `${name} · ${phone}`;
  return name ?? phone;
}

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  const last = parts[parts.length - 1]?.[0] ?? "";
  const first = parts.length > 1 ? parts[0][0] : "";
  return (first + last).toUpperCase() || "?";
}

/** The patient chart's header card on app/doctor/patients/[id] -- it is
 * also the page's heading (the name is the h1, the back link and the edit
 * button live inside it). Identity strip on top (avatar, name, code, the
 * key facts as chips, completeness meter), then the intake fields grouped
 * into Liên hệ / Giấy tờ / Cá nhân, then the medical notes (allergies
 * highlighted when present). */
export function PatientProfileCard({ patient, onEdit }: { patient: PatientProfile; onEdit?: () => void }) {
  const age = patient.dateOfBirth ? ageFrom(patient.dateOfBirth) : null;
  const genderLabel = patient.gender ? GENDER_LABEL[patient.gender] : null;
  const dob = patient.dateOfBirth ? new Date(patient.dateOfBirth).toLocaleDateString("vi-VN") : null;
  // Real Patient.patientCode ("BN-XXXXXX"); the id slice is only a fallback
  // for an account with no chart row yet.
  const patientCode = patient.patientCode ?? patient.id.slice(-8).toUpperCase();

  const filledCount = PROFILE_FIELDS.filter((key) => Boolean(patient[key])).length;
  const completeness = filledCount / PROFILE_FIELDS.length;
  const meterColor = completeness >= 1 ? "var(--color-sev-0)" : completeness >= 0.5 ? "var(--color-sev-2)" : "var(--color-sev-3)";

  const facts = [age !== null ? `${age} tuổi` : null, genderLabel, patient.bloodType ? `Nhóm máu ${patient.bloodType}` : null].filter(
    (f): f is string => Boolean(f)
  );

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-72 w-72 rounded-full opacity-15 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--color-teal) 0%, transparent 70%)" }}
      />

      {/* Identity */}
      <div className="relative flex flex-col gap-5 px-6 pt-5 pb-6 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/doctor/patients"
            className="group -ml-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" strokeWidth={1.75} />
            Danh sách bệnh nhân
          </Link>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-secondary"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
              Chỉnh sửa hồ sơ
            </button>
          )}
        </div>

        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-linear-to-br from-teal to-teal-deep font-display text-2xl font-semibold text-white shadow-sm ring-4 ring-teal-deep/10">
            {initials(patient.fullName)}
          </span>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{patient.fullName}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-deep/20 bg-teal-deep/10 py-0.5 pr-1 pl-2.5 font-mono text-xs font-semibold text-teal-deep">
                {patientCode}
                <CopyButton value={patientCode} label="Sao chép mã bệnh nhân" />
              </span>
              {facts.map((f) => (
                <span key={f} className="rounded-full border border-border/70 bg-card px-2.5 py-1 text-xs text-foreground shadow-xs">
                  {f}
                </span>
              ))}
              {patient.allergies && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sev-4/20 bg-sev-4/10 px-2.5 py-1 text-xs font-medium text-sev-4">
                  <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                  Có dị ứng
                </span>
              )}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Mail className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              {patient.email ? (
                <a href={`mailto:${patient.email}`} className="truncate hover:text-teal-deep hover:underline">
                  {patient.email}
                </a>
              ) : (
                <span className="text-muted-foreground/70">Bệnh nhân do bác sĩ nhập — chưa có tài khoản</span>
              )}
            </p>
          </div>

          {/* Completeness */}
          <div className="w-full shrink-0 rounded-xl border border-border/70 bg-secondary/30 px-4 py-3 md:w-56">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-muted-foreground">Hồ sơ đầy đủ</span>
              <span className="font-mono font-semibold text-foreground">
                {filledCount}/{PROFILE_FIELDS.length}
              </span>
            </div>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-border/60">
              <span className="block h-full rounded-full" style={{ width: `${completeness * 100}%`, backgroundColor: meterColor }} />
            </span>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Tham gia {new Date(patient.createdAt).toLocaleDateString("vi-VN")}
            </p>
          </div>
        </div>
      </div>

      {/* Grouped fields */}
      <div className="relative grid grid-cols-1 border-t border-border/60 bg-secondary/20 md:grid-cols-3">
        <FieldGroup title="Liên hệ">
          <ProfileField icon={Phone} label="Số điện thoại" value={patient.phone} href={patient.phone ? `tel:${patient.phone}` : undefined} />
          <ProfileField
            icon={Contact}
            label="Liên hệ khẩn cấp"
            value={emergencyContact(patient.emergencyContactName, patient.emergencyContactPhone)}
            href={patient.emergencyContactPhone ? `tel:${patient.emergencyContactPhone}` : undefined}
          />
          <ProfileField icon={MapPin} label="Địa chỉ" value={patient.address} />
        </FieldGroup>
        <FieldGroup title="Giấy tờ">
          <ProfileField icon={IdCard} label="Số CCCD/CMND" value={patient.nationalId} />
          <ProfileField icon={ShieldPlus} label="Bảo hiểm y tế" value={patient.insuranceNumber} />
        </FieldGroup>
        <FieldGroup title="Cá nhân">
          <ProfileField icon={CalendarDays} label="Ngày sinh" value={dob} />
          <ProfileField icon={Briefcase} label="Nghề nghiệp" value={patient.occupation} />
        </FieldGroup>
      </div>

      {/* Medical notes */}
      <div className="relative grid grid-cols-1 gap-4 border-t border-border/60 px-6 py-6 sm:px-8 md:grid-cols-2">
        <NoteBox icon={HeartPulse} title="Tiền sử bệnh" value={patient.medicalHistory} />
        <NoteBox icon={AlertTriangle} title="Dị ứng" value={patient.allergies} alert />
      </div>
    </section>
  );
}

function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-border/70 px-6 py-5 not-last:border-b sm:px-8 md:not-last:border-r md:not-last:border-b-0">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {children}
    </div>
  );
}

function NoteBox({
  icon: Icon,
  title,
  value,
  alert = false,
}: {
  icon: typeof HeartPulse;
  title: string;
  value: string | null;
  /** Highlight in the warning color when there is a value. */
  alert?: boolean;
}) {
  const on = alert && Boolean(value);
  return (
    <div className={cn("relative overflow-hidden rounded-xl border px-4 py-3.5 pl-5", on ? "border-sev-4/25 bg-sev-4/5" : "border-border/70 bg-secondary/30")}>
      <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-1", on ? "bg-sev-4" : "bg-border")} />
      <p className={cn("flex items-center gap-1.5 text-xs font-medium", on ? "text-sev-4" : "text-muted-foreground")}>
        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        {title}
      </p>
      <p className="mt-1.5 text-sm whitespace-pre-line text-foreground">
        {value || <span className="text-muted-foreground/70">Chưa cập nhật</span>}
      </p>
    </div>
  );
}
