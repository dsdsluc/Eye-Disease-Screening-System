import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { runEncounterService } from "@/lib/server/encounter/encounter-services";
import { SERVICE_INFO, isEncounterService } from "@/lib/doctor/encounter";

/** "Chạy phân tích" -- runs ONE ordered service on ONE photo of the visit
 * ({ service, imageId }). The visit page sends one request per job so its
 * progress dialog can tick each job off as it finishes. Re-running replaces
 * an undiagnosed result (see runEncounterService). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const { id } = await params;

  const body = await req.json().catch(() => null);
  const service = typeof body?.service === "string" ? body.service : "";
  const imageId = typeof body?.imageId === "string" ? body.imageId : "";
  if (!isEncounterService(service)) return NextResponse.json({ error: "Dịch vụ không hợp lệ." }, { status: 400 });

  const encounter = await prisma.encounter.findUnique({
    where: { id },
    include: { patient: { select: { userId: true } } },
  });
  if (!encounter) return NextResponse.json({ error: "Không tìm thấy lượt khám." }, { status: 404 });
  if (encounter.status !== "in_progress") return NextResponse.json({ error: "Lượt khám đã đóng." }, { status: 409 });
  if (!encounter.services.includes(service)) {
    return NextResponse.json({ error: "Dịch vụ chưa được chỉ định cho lượt khám này." }, { status: 400 });
  }
  if (!encounter.patient.userId) {
    return NextResponse.json({ error: "Hồ sơ bệnh nhân thiếu tài khoản liên kết." }, { status: 500 });
  }

  const image = await prisma.encounterImage.findFirst({ where: { id: imageId, encounterId: id } });
  if (!image) return NextResponse.json({ error: "Không tìm thấy ảnh." }, { status: 404 });
  if (image.kind !== SERVICE_INFO[service].image) {
    return NextResponse.json({ error: "Ảnh không phù hợp với dịch vụ." }, { status: 400 });
  }

  try {
    const result = await runEncounterService({ service, encounter, image, userId: encounter.patient.userId });
    return NextResponse.json({ ok: true, resultId: result.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Không thể phân tích ảnh." }, { status: 502 });
  }
}
