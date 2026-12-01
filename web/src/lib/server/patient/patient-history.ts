import "server-only";

import { prisma } from "@/lib/server/db/prisma";
import { followUpDueDate, notePreview } from "@/lib/server/patient/patient-overview";
import { GRADE_COLORS, GRADE_LABELS } from "@/lib/screening/dr";
import { DISEASE_INFO, type DiseaseLabel } from "@/lib/screening/multidisease";
import { getAmdAdvice } from "@/lib/screening/amd";
import { getCataractAdvice } from "@/lib/screening/cataract";

export type HistoryType = "dr" | "multidisease" | "glaucoma" | "amd" | "cataract";

/** One visit on the /patient/history timeline -- plain serializable data
 * (ISO date strings) so it can be handed to the client timeline as props. */
export type HistoryItem = {
  key: string;
  type: HistoryType;
  typeLabel: string;
  href: string;
  date: string;
  imageUrl: string | null;
  /** "clinic" = registered by a doctor at a facility (Scan with clinical
   * data from /doctor/new-case); "online" = self-screened on the site. */
  origin: "clinic" | "online";
  ai: { value: string; detail: string; color: string };
  review:
    | { status: "confirmed"; doctorName: string; verdict: string; verdictColor: string; note: string | null; next: string | null; updatedAt: string }
    | { status: "pending" }
    | { status: "unsupported" };
  clinical: { diabetesYears: number | null; hba1c: number | null; bloodPressure: string | null; note: string | null } | null;
  poorQuality: boolean;
};

const GLAUCOMA_COLOR = DISEASE_INFO.glaucoma.color;
const OK_COLOR = "var(--color-sev-0)";

function diseaseLabel(label: string) {
  return DISEASE_INFO[label as DiseaseLabel]?.label ?? label;
}
function diseaseColor(label: string) {
  return DISEASE_INFO[label as DiseaseLabel]?.color ?? "var(--color-muted-foreground)";
}

/** Every screening of the signed-in patient (newest first) as timeline
 * items, plus the summary strip numbers. Screenings are still keyed by
 * User.id (redesign step 3 pending). */
export async function loadPatientHistory(userId: string) {
  const doctor = { select: { fullName: true } };
  const order = { orderBy: { createdAt: "desc" as const } };

  const [scans, multidisease, glaucoma, amd, cataract] = await Promise.all([
    prisma.scan.findMany({ where: { userId }, ...order, include: { doctorReview: { include: { doctor } } } }),
    prisma.multidiseaseScreening.findMany({
      where: { userId },
      ...order,
      include: {
        screeningReview: { include: { doctor } },
        scan: { select: { hba1c: true, bloodPressure: true, diabetesDurationYears: true, clinicalNote: true } },
      },
    }),
    prisma.glaucomaScreening.findMany({ where: { userId }, ...order, include: { glaucomaReview: { include: { doctor } } } }),
    prisma.amdScreening.findMany({ where: { userId }, ...order }),
    prisma.cataractScreening.findMany({ where: { userId }, ...order, include: { cataractReview: { include: { doctor } } } }),
  ]);

  const items: HistoryItem[] = [];

  for (const s of scans) {
    const hasClinical = s.hba1c != null || s.bloodPressure != null || s.diabetesDurationYears != null || Boolean(s.clinicalNote);
    const r = s.doctorReview;
    items.push({
      key: `dr-${s.id}`,
      type: "dr",
      typeLabel: "Võng mạc tiểu đường",
      href: `/patient/results/${s.id}`,
      date: s.createdAt.toISOString(),
      imageUrl: s.cloudUrl,
      origin: hasClinical ? "clinic" : "online",
      ai: { value: `Mức ${s.grade}`, detail: GRADE_LABELS[s.grade], color: GRADE_COLORS[s.grade] },
      review: r
        ? {
            status: "confirmed",
            doctorName: r.doctor.fullName,
            verdict: `Mức ${r.doctorGrade} · ${GRADE_LABELS[r.doctorGrade]}`,
            verdictColor: GRADE_COLORS[r.doctorGrade],
            note: notePreview(r.note, 260),
            next: `Tái khám: ${r.followUp}`,
            updatedAt: r.updatedAt.toISOString(),
          }
        : { status: "pending" },
      clinical: hasClinical
        ? { diabetesYears: s.diabetesDurationYears, hba1c: s.hba1c, bloodPressure: s.bloodPressure, note: notePreview(s.clinicalNote, 200) }
        : null,
      poorQuality: s.qualityLabel === "reject",
    });
  }

  for (const s of multidisease) {
    const r = s.screeningReview;
    const c = s.scan;
    const hasClinical = Boolean(c && (c.hba1c != null || c.bloodPressure != null || c.diabetesDurationYears != null || c.clinicalNote));
    items.push({
      key: `md-${s.id}`,
      type: "multidisease",
      typeLabel: "Sàng lọc đa bệnh",
      href: `/patient/multidisease/${s.id}`,
      date: s.createdAt.toISOString(),
      imageUrl: s.cloudUrl,
      origin: hasClinical ? "clinic" : "online",
      ai: { value: diseaseLabel(s.topLabel), detail: `Tín hiệu mạnh nhất · ${(s.topProb * 100).toFixed(0)}%`, color: diseaseColor(s.topLabel) },
      review: r
        ? {
            status: "confirmed",
            doctorName: r.doctor.fullName,
            verdict: r.confirmedLabels.map(diseaseLabel).join(", ") || "—",
            verdictColor: diseaseColor(r.confirmedLabels[0] ?? "normal"),
            note: notePreview(r.note, 260),
            next: `Hướng xử lý: ${r.recommendation}`,
            updatedAt: r.updatedAt.toISOString(),
          }
        : { status: "pending" },
      clinical: hasClinical && c
        ? { diabetesYears: c.diabetesDurationYears, hba1c: c.hba1c, bloodPressure: c.bloodPressure, note: notePreview(c.clinicalNote, 200) }
        : null,
      poorQuality: false,
    });
  }

  for (const s of glaucoma) {
    const r = s.glaucomaReview;
    const suspect = s.label === "glaucoma";
    items.push({
      key: `gl-${s.id}`,
      type: "glaucoma",
      typeLabel: "Tăng nhãn áp",
      href: `/patient/glaucoma/${s.id}`,
      date: s.createdAt.toISOString(),
      imageUrl: s.cloudUrl,
      origin: "online",
      ai: { value: suspect ? "Nghi ngờ" : "Bình thường", detail: `${(s.probGlaucoma * 100).toFixed(0)}% xác suất`, color: suspect ? GLAUCOMA_COLOR : OK_COLOR },
      review: r
        ? {
            status: "confirmed",
            doctorName: r.doctor.fullName,
            verdict: r.confirmedLabel === "glaucoma" ? "Tăng nhãn áp" : "Bình thường",
            verdictColor: r.confirmedLabel === "glaucoma" ? GLAUCOMA_COLOR : OK_COLOR,
            note: notePreview(r.note, 260),
            next: `Tái khám: ${r.followUp}`,
            updatedAt: r.updatedAt.toISOString(),
          }
        : { status: "pending" },
      clinical: null,
      poorQuality: false,
    });
  }

  for (const s of amd) {
    const advice = getAmdAdvice(s.probAmd);
    items.push({
      key: `am-${s.id}`,
      type: "amd",
      typeLabel: "Thoái hóa điểm vàng",
      href: `/patient/amd/${s.id}`,
      date: s.createdAt.toISOString(),
      imageUrl: s.cloudUrl,
      origin: "online",
      ai: { value: `${(s.probAmd * 100).toFixed(0)}%`, detail: advice.title, color: advice.color },
      // No AmdReview table yet -- doctors can't confirm AMD results.
      review: { status: "unsupported" },
      clinical: null,
      poorQuality: false,
    });
  }

  for (const s of cataract) {
    const r = s.cataractReview;
    const advice = getCataractAdvice(s.probCataract);
    items.push({
      key: `ca-${s.id}`,
      type: "cataract",
      typeLabel: "Đục thủy tinh thể",
      href: `/patient/cataract/${s.id}`,
      date: s.createdAt.toISOString(),
      imageUrl: s.cloudUrl,
      origin: "online",
      ai: { value: `${(s.probCataract * 100).toFixed(0)}%`, detail: advice.title, color: advice.color },
      review: r
        ? {
            status: "confirmed",
            doctorName: r.doctor.fullName,
            verdict: r.confirmedLabel === "cataract" ? "Đục thủy tinh thể" : "Bình thường",
            verdictColor: r.confirmedLabel === "cataract" ? "var(--color-sev-1)" : OK_COLOR,
            note: notePreview(r.note, 260),
            next: `Tái khám: ${r.followUp}`,
            updatedAt: r.updatedAt.toISOString(),
          }
        : { status: "pending" },
      clinical: null,
      poorQuality: false,
    });
  }

  items.sort((a, b) => b.date.localeCompare(a.date));

  // Summary strip: totals + the next follow-up from the newest review that has one.
  const confirmed = items.filter((i) => i.review.status === "confirmed");
  let nextFollowUp: string | null = null;
  const withFollowUp = confirmed
    .map((i) => (i.review.status === "confirmed" ? i.review : null))
    .filter((r): r is Extract<HistoryItem["review"], { status: "confirmed" }> => Boolean(r?.next?.startsWith("Tái khám: ")))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (withFollowUp) {
    const due = followUpDueDate(withFollowUp.next!.replace("Tái khám: ", ""), new Date(withFollowUp.updatedAt));
    nextFollowUp = due ? due.toISOString() : null;
  }

  return {
    items,
    summary: {
      total: items.length,
      confirmed: confirmed.length,
      pending: items.filter((i) => i.review.status === "pending").length,
      latest: items[0]?.date ?? null,
      nextFollowUp,
    },
  };
}

export type PatientHistory = Awaited<ReturnType<typeof loadPatientHistory>>;
