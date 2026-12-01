import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { isFundusService, runEncounterFundusBatch, runEncounterService } from "@/lib/server/encounter/encounter-services";
import { SERVICE_INFO, isEncounterService, type EncounterService } from "@/lib/doctor/encounter";

/** "Chạy phân tích" on ONE photo of the visit. Two body shapes:
 *
 *  - { service, imageId }       one service -> { ok, resultId }
 *  - { services: [...], imageId } several FUNDUS services in one inference
 *    /screen call (one download, one modality gate) -> { outcomes: [{ service,
 *    ok, resultId | error }] }. A service failing on its own is reported in
 *    its outcome (status 200); the request only fails as a whole when the
 *    photo can't be analysed at all.
 *
 * The visit page groups its jobs per photo and ticks each one off from the
 * outcomes. Re-running replaces an undiagnosed result (see
 * encounter-services.ts). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const { id } = await params;

  const body = await req.json().catch(() => null);
  const imageId = typeof body?.imageId === "string" ? body.imageId : "";
  const batch = Array.isArray(body?.services);
  const requested: unknown[] = batch ? body.services : [body?.service];
  if (requested.length === 0 || !requested.every((s): s is EncounterService => typeof s === "string" && isEncounterService(s))) {
    return NextResponse.json({ error: "Dịch vụ không hợp lệ." }, { status: 400 });
  }
  const services = [...new Set(requested as EncounterService[])];
  if (batch && !services.every(isFundusService)) {
    return NextResponse.json({ error: "Chỉ gộp được các dịch vụ dùng ảnh đáy mắt." }, { status: 400 });
  }

  const encounter = await prisma.encounter.findUnique({
    where: { id },
    include: { patient: { select: { userId: true } } },
  });
  if (!encounter) return NextResponse.json({ error: "Không tìm thấy lượt khám." }, { status: 404 });
  if (encounter.status !== "in_progress") return NextResponse.json({ error: "Lượt khám đã đóng." }, { status: 409 });
  if (!services.every((s) => encounter.services.includes(s))) {
    return NextResponse.json({ error: "Dịch vụ chưa được chỉ định cho lượt khám này." }, { status: 400 });
  }
  const userId = encounter.patient.userId;
  if (!userId) {
    return NextResponse.json({ error: "Hồ sơ bệnh nhân thiếu tài khoản liên kết." }, { status: 500 });
  }

  const image = await prisma.encounterImage.findFirst({ where: { id: imageId, encounterId: id } });
  if (!image) return NextResponse.json({ error: "Không tìm thấy ảnh." }, { status: 404 });
  if (!services.every((s) => image.kind === SERVICE_INFO[s].image)) {
    return NextResponse.json({ error: "Ảnh không phù hợp với dịch vụ." }, { status: 400 });
  }

  try {
    if (batch) {
      const outcomes = await runEncounterFundusBatch({
        services: services.filter(isFundusService),
        encounter,
        image,
        userId,
      });
      return NextResponse.json({ outcomes });
    }
    const result = await runEncounterService({ service: services[0], encounter, image, userId });
    return NextResponse.json({ ok: true, resultId: result.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Không thể phân tích ảnh." }, { status: 502 });
  }
}
