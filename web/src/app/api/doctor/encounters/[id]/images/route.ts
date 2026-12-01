import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { checkImageQuality } from "@/lib/server/integrations/inference-client";
import { uploadImage } from "@/lib/server/integrations/cloudinary";
import { rejectIfTooLarge } from "@/lib/server/common/upload-limits";
import { IMAGE_SLOTS, type ImageSlot } from "@/lib/doctor/encounter";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png"]);

/** Upload one photo of a lượt khám into a slot (multipart: `slot` =
 * fundusRight | fundusLeft | externalEye, `file`). One photo per slot:
 * uploading again replaces it -- the old photo's results that no doctor has
 * diagnosed are dropped, diagnosed ones are kept (their imageId becomes
 * null). Nothing is analyzed here; the doctor runs that separately
 * (POST ../analyze). The Cloudinary copy is REQUIRED here (unlike the
 * one-shot screens) because the analysis reads the photo back from it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const tooLarge = rejectIfTooLarge(req);
  if (tooLarge) return tooLarge;

  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const { id } = await params;

  const encounter = await prisma.encounter.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!encounter) return NextResponse.json({ error: "Không tìm thấy lượt khám." }, { status: 404 });
  if (encounter.status !== "in_progress") {
    return NextResponse.json({ error: "Lượt khám đã đóng, không thể thêm ảnh." }, { status: 409 });
  }

  const form = await req.formData().catch(() => null);
  const slot = form?.get("slot");
  const file = form?.get("file");
  if (typeof slot !== "string" || !(slot in IMAGE_SLOTS)) {
    return NextResponse.json({ error: "Vị trí ảnh không hợp lệ." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Thiếu ảnh." }, { status: 400 });
  const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase() : "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json({ error: `Định dạng không hỗ trợ: ${ext || file.name}` }, { status: 400 });
  }

  const { kind, eye } = IMAGE_SLOTS[slot as ImageSlot];
  const buffer = Buffer.from(await file.arrayBuffer());

  const [cloudUrl, quality] = await Promise.all([
    uploadImage(buffer, crypto.randomUUID()).catch(() => null),
    kind === "fundus" ? checkImageQuality(buffer, file.name).catch(() => null) : Promise.resolve(null),
  ]);
  if (!cloudUrl) {
    return NextResponse.json({ error: "Không lưu được ảnh lên kho ảnh, vui lòng thử lại." }, { status: 502 });
  }

  // Replace the slot's previous photo.
  const previous = await prisma.encounterImage.findMany({ where: { encounterId: id, kind, eye }, select: { id: true } });
  if (previous.length > 0) {
    const ids = previous.map((p) => p.id);
    const where = { imageId: { in: ids } };
    await prisma.$transaction([
      prisma.scan.deleteMany({ where: { ...where, doctorReview: { is: null } } }),
      prisma.multidiseaseScreening.deleteMany({ where: { ...where, screeningReview: { is: null } } }),
      prisma.glaucomaScreening.deleteMany({ where: { ...where, glaucomaReview: { is: null } } }),
      prisma.amdScreening.deleteMany({ where: { ...where, amdReview: { is: null } } }),
      prisma.cataractScreening.deleteMany({ where: { ...where, cataractReview: { is: null } } }),
      prisma.encounterImage.deleteMany({ where: { id: { in: ids } } }),
    ]);
  }

  const image = await prisma.encounterImage.create({
    data: {
      encounterId: id,
      kind,
      eye,
      cloudUrl,
      filename: file.name,
      qualityLabel: quality?.level ?? null,
      qualityProbs: quality?.probs ?? undefined,
    },
  });

  return NextResponse.json({
    image: { id: image.id, slot, kind, eye, cloudUrl, qualityLabel: image.qualityLabel, createdAt: image.createdAt.toISOString() },
  });
}
