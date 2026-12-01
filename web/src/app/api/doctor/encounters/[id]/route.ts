import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import type { Prisma } from "@prisma/client";

import { sanitizeNote } from "@/lib/server/common/sanitize-note";
import { clinicalFrom } from "@/lib/server/encounter/encounter-clinical";
import { isEncounterService } from "@/lib/doctor/encounter";

/** Update / close a lượt khám:
 *   { action: "update", clinical?, services? }   -> edit while in progress
 *   { action: "conclude", diagnosis, conclusion, advice, followUp,
 *     followUpDate, prescriptions[], complete }  -> save (complete: close)
 *   { action: "cancel" }                         -> status cancelled
 * Per-service diagnoses go through /api/doctor/reviews/* as before; this is
 * the doctor's overall conclusion for the visit. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const { id } = await params;

  const body = await req.json().catch(() => null);
  const action = body?.action;

  const encounter = await prisma.encounter.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!encounter) return NextResponse.json({ error: "Không tìm thấy lượt khám." }, { status: 404 });

  const doctor = await prisma.doctor.findUnique({ where: { userId: auth.user.id }, select: { id: true } });

  // Kết luận (/doctor/encounters/[id]/conclude): diagnosis, prescription,
  // follow-up, advice. `complete: false` just saves a draft; `true` also
  // closes the visit. Per-service diagnoses are NOT required first.
  if (action === "conclude") {
    if (encounter.status === "cancelled") return NextResponse.json({ error: "Lượt khám đã hủy." }, { status: 409 });
    const text = (v: unknown, max = 4000) => {
      const t = typeof v === "string" ? v.trim().slice(0, max) : "";
      return t || null;
    };
    const diagnosis = text(body.diagnosis);
    const conclusion = text(body.conclusion);
    const advice = text(body.advice);
    const followUp = text(body.followUp, 100);
    const followUpDateRaw = text(body.followUpDate, 40);
    const followUpDate = followUpDateRaw ? new Date(followUpDateRaw) : null;
    if (followUpDate && Number.isNaN(followUpDate.getTime())) {
      return NextResponse.json({ error: "Ngày tái khám không hợp lệ." }, { status: 400 });
    }

    const rawItems: unknown[] = Array.isArray(body.prescriptions) ? body.prescriptions.slice(0, 50) : [];
    const items: Prisma.PrescriptionItemCreateManyInput[] = [];
    for (const [i, raw] of rawItems.entries()) {
      const r = (raw ?? {}) as Record<string, unknown>;
      const name = text(r.name, 200);
      const dosage = text(r.dosage, 300);
      if (!name) return NextResponse.json({ error: `Dòng thuốc ${i + 1}: thiếu tên thuốc.` }, { status: 400 });
      if (!dosage) return NextResponse.json({ error: `Dòng thuốc ${i + 1} (${name}): thiếu liều dùng.` }, { status: 400 });
      const int = (v: unknown) => {
        const n = typeof v === "number" ? v : Number.parseInt(String(v ?? ""), 10);
        return Number.isFinite(n) && n > 0 ? Math.min(n, 10000) : null;
      };
      const eye = typeof r.eye === "string" && ["right", "left", "both", "none"].includes(r.eye) ? (r.eye as Prisma.PrescriptionItemCreateManyInput["eye"]) : "none";
      items.push({
        encounterId: id,
        medicationId: text(r.medicationId, 40),
        name,
        strength: text(r.strength, 100),
        unit: text(r.unit, 40),
        eye,
        dosage,
        durationDays: int(r.durationDays),
        quantity: int(r.quantity),
        note: text(r.note, 500),
        sortOrder: i,
      });
    }
    // Only catalogue ids that exist (a stale id becomes a free-text line).
    const ids = [...new Set(items.map((it) => it.medicationId).filter((x): x is string => Boolean(x)))];
    if (ids.length > 0) {
      const known = new Set((await prisma.medication.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((m) => m.id));
      for (const it of items) if (it.medicationId && !known.has(it.medicationId)) it.medicationId = null;
    }

    const complete = body.complete === true;
    if (complete && !diagnosis && !conclusion) {
      return NextResponse.json({ error: "Cần ghi chẩn đoán hoặc kết luận trước khi hoàn tất." }, { status: 400 });
    }

    const [, , updated] = await prisma.$transaction([
      prisma.prescriptionItem.deleteMany({ where: { encounterId: id } }),
      prisma.prescriptionItem.createMany({ data: items }),
      prisma.encounter.update({
        where: { id },
        data: {
          diagnosis,
          conclusion,
          advice,
          followUp,
          followUpDate,
          ...(complete
            ? { status: "completed" as const, concludedByDoctorId: doctor?.id ?? null, concludedAt: new Date() }
            : {}),
        },
      }),
    ]);
    return NextResponse.json({ encounter: { id: updated.id, status: updated.status } });
  }

  if (action === "update") {
    if (encounter.status !== "in_progress") return NextResponse.json({ error: "Lượt khám đã đóng." }, { status: 409 });
    const data: Prisma.EncounterUpdateInput = {};
    if (body.clinical) {
      const clinical = clinicalFrom(body.clinical);
      Object.assign(data, clinical, { clinicalNote: sanitizeNote(clinical.clinicalNote ?? "") });
    }
    if (Array.isArray(body.services)) {
      const services = [...new Set<string>(body.services.map(String))].filter(isEncounterService);
      if (services.length === 0) return NextResponse.json({ error: "Cần ít nhất một dịch vụ." }, { status: 400 });
      data.services = services;
    }
    const updated = await prisma.encounter.update({ where: { id }, data });
    return NextResponse.json({ encounter: { id: updated.id, status: updated.status, services: updated.services } });
  }

  // No "reopen": a visit is closed by completing (or cancelling) it; the
  // conclusion can still be edited after completion.
  if (action === "cancel") {
    if (encounter.status !== "in_progress") return NextResponse.json({ error: "Lượt khám đã đóng." }, { status: 409 });
    const updated = await prisma.encounter.update({
      where: { id },
      data: { status: "cancelled" },
    });
    return NextResponse.json({ encounter: { id: updated.id, status: updated.status } });
  }

  return NextResponse.json({ error: "Thao tác không hợp lệ." }, { status: 400 });
}
