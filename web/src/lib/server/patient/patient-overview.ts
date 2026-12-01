import "server-only";

import { prisma } from "@/lib/server/db/prisma";

/** Everything /patient (overview) shows, in one round of parallel queries.
 * Screenings are still keyed by User.id (redesign step 3 pending). */
export async function loadPatientOverview(userId: string) {
  const byUser = { where: { userId }, orderBy: { createdAt: "desc" as const } };
  const doctor = { select: { fullName: true } };

  const [
    patient,
    scans,
    multidisease,
    glaucoma,
    amd,
    cataract,
    drReview,
    mdReview,
    glReview,
    caReview,
  ] = await Promise.all([
    prisma.patient.findUnique({ where: { userId } }),
    prisma.scan.findMany({ ...byUser, take: 5, select: { id: true, grade: true, qualityLabel: true, createdAt: true } }),
    prisma.multidiseaseScreening.findMany({ ...byUser, take: 5, select: { id: true, topLabel: true, topProb: true, createdAt: true } }),
    prisma.glaucomaScreening.findMany({ ...byUser, take: 5, select: { id: true, label: true, probGlaucoma: true, createdAt: true } }),
    prisma.amdScreening.findMany({ ...byUser, take: 5, select: { id: true, probAmd: true, createdAt: true } }),
    prisma.cataractScreening.findMany({ ...byUser, take: 5, select: { id: true, probCataract: true, createdAt: true } }),
    prisma.doctorReview.findFirst({ where: { scan: { userId } }, orderBy: { updatedAt: "desc" }, include: { doctor } }),
    prisma.screeningReview.findFirst({ where: { screening: { userId } }, orderBy: { updatedAt: "desc" }, include: { doctor } }),
    prisma.glaucomaReview.findFirst({ where: { glaucomaScreening: { userId } }, orderBy: { updatedAt: "desc" }, include: { doctor } }),
    prisma.cataractReview.findFirst({ where: { cataractScreening: { userId } }, orderBy: { updatedAt: "desc" }, include: { doctor } }),
  ]);

  // Newest doctor review across the four review tables (AMD has none yet).
  const reviews = [
    drReview && {
      kind: "Võng mạc tiểu đường",
      doctorName: drReview.doctor.fullName,
      note: drReview.note,
      followUp: drReview.followUp as string | null,
      recommendation: null as string | null,
      updatedAt: drReview.updatedAt,
      href: `/patient/results/${drReview.scanId}`,
    },
    mdReview && {
      kind: "Sàng lọc đa bệnh",
      doctorName: mdReview.doctor.fullName,
      note: mdReview.note,
      followUp: null,
      recommendation: mdReview.recommendation,
      updatedAt: mdReview.updatedAt,
      href: `/patient/multidisease/${mdReview.screeningId}`,
    },
    glReview && {
      kind: "Tăng nhãn áp",
      doctorName: glReview.doctor.fullName,
      note: glReview.note,
      followUp: glReview.followUp,
      recommendation: null,
      updatedAt: glReview.updatedAt,
      href: `/patient/glaucoma/${glReview.glaucomaScreeningId}`,
    },
    caReview && {
      kind: "Đục thủy tinh thể",
      doctorName: caReview.doctor.fullName,
      note: caReview.note,
      followUp: caReview.followUp,
      recommendation: null,
      updatedAt: caReview.updatedAt,
      href: `/patient/cataract/${caReview.cataractScreeningId}`,
    },
  ].filter((r): r is NonNullable<typeof r> => Boolean(r));
  reviews.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return { patient, scans, multidisease, glaucoma, amd, cataract, latestReview: reviews[0] ?? null };
}

export type PatientOverview = Awaited<ReturnType<typeof loadPatientOverview>>;

/** "12 tháng" / "3 tháng" -> due date; "Khẩn cấp (trong tuần)" -> +7 days.
 * Unknown strings -> null (no due date shown). */
export function followUpDueDate(followUp: string, from: Date): Date | null {
  const months = /^(\d+)\s*tháng/.exec(followUp.trim());
  const due = new Date(from);
  if (months) {
    due.setMonth(due.getMonth() + Number(months[1]));
    return due;
  }
  if (/khẩn cấp/i.test(followUp)) {
    due.setDate(due.getDate() + 7);
    return due;
  }
  return null;
}

/** Plain-text preview of a doctor's rich-text note (sanitize-note.ts only
 * allows simple formatting tags). */
export function notePreview(note: string | null, max = 220): string | null {
  if (!note) return null;
  const text = note
    .replace(/<\/(p|li)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
