"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, ClipboardList, FilePlus2, Hourglass, ImageIcon, Pill, Search, X, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import { ENCOUNTER_STATUS_LABEL, SERVICE_INFO, type EncounterService } from "@/lib/doctor/encounter";

export type EncounterRow = {
  id: string;
  code: string;
  status: "in_progress" | "completed" | "cancelled";
  createdAt: string;
  concludedAt: string | null;
  patient: { fullName: string; patientCode: string; gender: string | null; dateOfBirth: string | null };
  chiefComplaint: string | null;
  services: EncounterService[];
  diagnosis: string | null;
  followUp: string | null;
  followUpDate: string | null;
  doctor: string | null;
  imageCount: number;
  prescriptionCount: number;
};

const STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "in_progress", label: "Đang khám" },
  { value: "completed", label: "Hoàn tất" },
  { value: "cancelled", label: "Đã hủy" },
] as const;

const STATUS_STYLE: Record<EncounterRow["status"], string> = {
  in_progress: "bg-gold/15 text-gold-deep",
  completed: "bg-sev-0/15 text-sev-0",
  cancelled: "bg-secondary text-muted-foreground",
};

const STATUS_STRIP: Record<EncounterRow["status"], string> = {
  in_progress: "var(--color-gold-deep)",
  completed: "var(--color-sev-0)",
  cancelled: "var(--color-border)",
};

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }),
    time: d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
  };
}

/** "Ca đã khám" table (/doctor/encounters). */
export function EncounterList({ rows }: { rows: EncounterRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof STATUS_TABS)[number]["value"]>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === "all" || r.status === status) &&
        (!q ||
          r.code.toLowerCase().includes(q) ||
          r.patient.fullName.toLowerCase().includes(q) ||
          r.patient.patientCode.toLowerCase().includes(q) ||
          (r.diagnosis ?? "").toLowerCase().includes(q))
    );
  }, [rows, query, status]);

  const counts = useMemo(() => {
    const c = { all: rows.length, in_progress: 0, completed: 0, cancelled: 0 };
    for (const r of rows) c[r.status] += 1;
    return c;
  }, [rows]);

  const filtering = query.trim() !== "" || status !== "all";

  return (
    <section className="overflow-hidden rounded-3xl border border-border/70 bg-card">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:p-5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo mã CK, tên, mã bệnh nhân hoặc chẩn đoán…"
            className="h-10 w-full rounded-xl border border-border bg-background pr-4 pl-10 text-sm outline-none transition-shadow focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
        <div className="flex shrink-0 rounded-xl bg-secondary p-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setStatus(t.value)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-all",
                status === t.value ? "bg-card font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
              <span className="font-mono text-xs text-muted-foreground">{counts[t.value]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-3 pr-4 pl-6 font-medium">Thời gian</th>
              <th className="px-4 py-3 font-medium">Mã CK</th>
              <th className="px-4 py-3 font-medium">Bệnh nhân</th>
              <th className="px-4 py-3 font-medium">Dịch vụ</th>
              <th className="px-4 py-3 font-medium">Chẩn đoán</th>
              <th className="px-4 py-3 font-medium">Tái khám</th>
              <th className="py-3 pr-6 pl-4 font-medium">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-16 text-center text-sm text-muted-foreground">
                  {rows.length === 0 ? (
                    <span className="flex flex-col items-center gap-3">
                      Chưa có lượt khám nào.
                      <Link href="/doctor/new-case" className="inline-flex items-center gap-1.5 font-medium text-teal-deep hover:underline">
                        <FilePlus2 className="h-4 w-4" strokeWidth={1.75} />
                        Tạo ca mới
                      </Link>
                    </span>
                  ) : (
                    "Không có lượt khám nào khớp với bộ lọc."
                  )}
                </td>
              </tr>
            )}
            {filtered.map((r) => {
              const when = fmtDateTime(r.createdAt);
              const meta = [r.patient.gender ? GENDER_LABEL[r.patient.gender] : null, r.patient.dateOfBirth ? `${ageFrom(r.patient.dateOfBirth)} tuổi` : null]
                .filter(Boolean)
                .join(" · ");
              return (
                <tr
                  key={r.id}
                  onClick={() => router.push(`/doctor/encounters/${r.id}`)}
                  className="cursor-pointer border-t border-border/60 transition-colors hover:bg-secondary/40"
                >
                  <td className="relative py-4 pr-4 pl-6 align-top">
                    <span aria-hidden="true" className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full" style={{ backgroundColor: STATUS_STRIP[r.status] }} />
                    <p className="font-mono text-[13px] text-foreground">{when.time}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{when.date}</p>
                  </td>
                  <td className="px-4 py-4 align-top">
                    <Link
                      href={`/doctor/encounters/${r.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-mono text-[13px] font-semibold text-foreground hover:text-teal-deep hover:underline"
                    >
                      {r.code}
                    </Link>
                    <p className="mt-1 flex items-center gap-2.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1" title="Số ảnh">
                        <ImageIcon className="h-3 w-3" strokeWidth={1.75} />
                        {r.imageCount}
                      </span>
                      <span className="inline-flex items-center gap-1" title="Số thuốc">
                        <Pill className="h-3 w-3" strokeWidth={1.75} />
                        {r.prescriptionCount}
                      </span>
                    </p>
                  </td>
                  <td className="px-4 py-4 align-top">
                    <p className="font-medium text-foreground">{r.patient.fullName}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-mono">{r.patient.patientCode}</span>
                      {meta && (
                        <>
                          <span className="mx-1.5 text-border">•</span>
                          {meta}
                        </>
                      )}
                    </p>
                  </td>
                  <td className="px-4 py-4 align-top">
                    {r.services.length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      <div className="flex max-w-52 flex-wrap gap-1">
                        {r.services.map((s) => (
                          <span
                            key={s}
                            className="rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                            style={{ backgroundColor: `color-mix(in oklab, ${SERVICE_INFO[s].color} 12%, transparent)`, color: SERVICE_INFO[s].color }}
                          >
                            {SERVICE_INFO[s].short}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="max-w-80 px-4 py-4 align-top">
                    {r.diagnosis ? (
                      <p className="line-clamp-2 text-sm text-foreground">{r.diagnosis}</p>
                    ) : r.chiefComplaint ? (
                      <p className="line-clamp-2 text-xs text-muted-foreground">Lý do: {r.chiefComplaint}</p>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-4 align-top">
                    {r.followUpDate ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
                        <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
                        {new Date(r.followUpDate).toLocaleDateString("vi-VN")}
                      </span>
                    ) : r.followUp ? (
                      <span className="text-xs text-foreground">{r.followUp}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="py-4 pr-6 pl-4 align-top">
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", STATUS_STYLE[r.status])}>
                      {r.status === "completed" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                      ) : r.status === "cancelled" ? (
                        <XCircle className="h-3.5 w-3.5" strokeWidth={2} />
                      ) : (
                        <Hourglass className="h-3.5 w-3.5" strokeWidth={2} />
                      )}
                      {ENCOUNTER_STATUS_LABEL[r.status]}
                    </span>
                    {r.doctor && <p className="mt-1 text-[11px] text-muted-foreground">BS. {r.doctor}</p>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-secondary/40 px-5 py-3 text-xs text-muted-foreground sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <ClipboardList className="h-3.5 w-3.5" strokeWidth={1.75} />
          {filtered.length} / {rows.length} lượt khám
        </span>
        {filtering && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatus("all");
            }}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-teal-deep hover:bg-teal-deep/10"
          >
            <X className="h-3 w-3" strokeWidth={2} />
            Xóa lọc
          </button>
        )}
      </footer>
    </section>
  );
}
