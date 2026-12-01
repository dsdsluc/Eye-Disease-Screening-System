import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { sanitizeNote } from "@/lib/server/common/sanitize-note";

const LABELS = ["normal", "amd"] as const;

function serialize(review: {
  id: string;
  amdScreeningId: string;
  doctorId: string;
  confirmedLabel: string;
  note: string | null;
  followUp: string;
  createdAt: Date;
  updatedAt: Date;
  doctor: { fullName: string };
}) {
  return {
    id: review.id,
    amdScreeningId: review.amdScreeningId,
    doctorId: review.doctorId,
    doctorName: review.doctor.fullName,
    confirmedLabel: review.confirmedLabel,
    note: review.note,
    followUp: review.followUp,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

export async function GET(_req: Request, { params }: { params: Promise<{ screeningId: string }> }) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;

  const { screeningId } = await params;

  const review = await prisma.amdReview.findUnique({
    where: { amdScreeningId: screeningId },
    include: { doctor: { select: { fullName: true } } },
  });
  if (!review) return NextResponse.json({ error: "Chưa có ghi chú." }, { status: 404 });

  return NextResponse.json({ review: serialize(review) });
}

/** Upsert -- one AmdReview row per AmdScreening (schema.prisma),
 * same shape/behavior as the cataract/glaucoma reviews: confirmedLabel is a
 * single "normal"/"amd" string, this classifier is binary
 * (config/amd/config.json). */
export async function PUT(req: Request, { params }: { params: Promise<{ screeningId: string }> }) {
  const { screeningId } = await params;

  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const user = auth.user;

  const body = await req.json().catch(() => null);
  const confirmedLabel = typeof body?.confirmedLabel === "string" ? body.confirmedLabel : "";
  if (!(LABELS as readonly string[]).includes(confirmedLabel)) {
    return NextResponse.json({ error: "Kết luận không hợp lệ." }, { status: 400 });
  }
  const followUp = typeof body?.followUp === "string" ? body.followUp.trim() : "";
  if (!followUp) return NextResponse.json({ error: "Thiếu đề xuất tái khám." }, { status: 400 });
  const note = sanitizeNote(typeof body?.note === "string" ? body.note : "");

  const screening = await prisma.amdScreening.findUnique({ where: { id: screeningId }, select: { id: true } });
  if (!screening) return NextResponse.json({ error: "Không tìm thấy lượt sàng lọc." }, { status: 404 });

  const review = await prisma.amdReview.upsert({
    where: { amdScreeningId: screeningId },
    create: { amdScreeningId: screeningId, doctorId: user.id, confirmedLabel, note, followUp },
    update: { doctorId: user.id, confirmedLabel, note, followUp },
    include: { doctor: { select: { fullName: true } } },
  });

  return NextResponse.json({ review: serialize(review) });
}
