import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import {
  InferenceError,
  checkImageQuality,
  previewCataractCrop,
  type QualityResult,
} from "@/lib/server/integrations/inference-client";
import { uploadImage } from "@/lib/server/integrations/cloudinary";
import { rejectIfTooLarge } from "@/lib/server/common/upload-limits";
import { IMAGE_SLOTS, type ImageKind, type ImageSlot } from "@/lib/doctor/encounter";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png"]);

/** Upload one photo of a lượt khám into a slot (multipart: `slot` =
 * fundusRight | fundusLeft | externalEye, `file`). One photo per slot:
 * uploading again replaces it -- the old photo's results that no doctor has
 * diagnosed are dropped, diagnosed ones are kept (their imageId becomes
 * null). The photo's KIND is checked here, before anything is stored: a
 * fundus photo in the external-eye slot (or the reverse, or a non-eye
 * photo) is refused with a message naming the right slot. Nothing is
 * analyzed here; the doctor runs that separately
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

  // Kind check first, so a refused photo never reaches Cloudinary.
  const check = await checkPhotoKind(kind, buffer, file.name, IMAGE_SLOTS[slot as ImageSlot].label);
  if (check.refused) return check.refused;
  const quality = check.quality;

  const cloudUrl = await uploadImage(buffer, crypto.randomUUID()).catch(() => null);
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

/** What the CLIP gate thinks the photo is, parsed from FastAPI's 422 detail
 * ("... -- có vẻ giống: external_eye. ..."). */
function predictedKind(detail: string | null): string | null {
  return detail?.match(/có vẻ giống: (\w+)/)?.[1] ?? null;
}

/** A refused upload, split for the UI: a short `title`, one-sentence
 * `error` (what's wrong -- kept as the field name older callers read), and
 * a `hint` (what to do instead). */
type RefusalBody = { error: string; title: string; hint: string; code: "wrong_kind" | "unreadable" };

function wrongKindMessage(kind: ImageKind, predicted: string | null, slotLabel: string): RefusalBody {
  const title = "Ảnh không đúng loại";
  if (kind === "fundus") {
    return predicted === "external_eye"
      ? {
          code: "wrong_kind",
          title,
          error: `Ảnh này giống ảnh chụp mắt ngoài — ô "${slotLabel}" cần ảnh từ máy chụp đáy mắt.`,
          hint: `Nếu đây là ảnh mắt ngoài, hãy tải vào ô "Mắt ngoài".`,
        }
      : {
          code: "wrong_kind",
          title,
          error: `Ảnh này không phải ảnh chụp đáy mắt.`,
          hint: `Ô "${slotLabel}" cần ảnh từ máy chụp đáy mắt.`,
        };
  }
  return predicted === "fundus"
    ? {
        code: "wrong_kind",
        title,
        error: `Đây là ảnh chụp đáy mắt — ô "Mắt ngoài" cần ảnh chụp cận mắt bằng máy ảnh hoặc điện thoại.`,
        hint: `Tải ảnh này vào ô "Đáy mắt phải" hoặc "Đáy mắt trái".`,
      }
    : {
        code: "wrong_kind",
        title,
        error: `Ảnh này không giống ảnh chụp mắt ngoài.`,
        hint: `Chụp cận mắt, thấy rõ mống mắt và đồng tử — ảnh nửa người hoặc chụp xa thường không được nhận.`,
      };
}

/** Runs the inference service's modality gate for the slot's kind: fundus
 * slots via /quality-check (gate + QuickQual in one call, as before), the
 * external-eye slot via /cataract-crop-preview (gate + a cheap eye crop;
 * QuickQual is fundus-only). Refuses on 422 (wrong kind of photo) and 400
 * (unreadable file). If the service itself is down or errors otherwise the
 * upload goes through unchecked -- the same gate runs again at analysis
 * time, so a wrong photo still can't produce a result. */
async function checkPhotoKind(
  kind: ImageKind,
  buffer: Buffer,
  filename: string,
  slotLabel: string
): Promise<{ refused: NextResponse; quality?: never } | { refused?: never; quality: QualityResult | null }> {
  try {
    if (kind === "fundus") return { quality: await checkImageQuality(buffer, filename) };
    await previewCataractCrop(buffer, filename);
    return { quality: null };
  } catch (e) {
    if (e instanceof InferenceError && e.status === 422) {
      const body = wrongKindMessage(kind, predictedKind(e.rawDetail), slotLabel);
      return { refused: NextResponse.json(body, { status: 422 }) };
    }
    if (e instanceof InferenceError && e.status === 400) {
      const body: RefusalBody = {
        code: "unreadable",
        title: "Không đọc được ảnh",
        error: "File bị hỏng hoặc không phải ảnh.",
        hint: "Chọn một file JPG hoặc PNG khác.",
      };
      return { refused: NextResponse.json(body, { status: 400 }) };
    }
    console.warn("[encounter images] photo kind check skipped -- inference service unavailable:", e);
    return { quality: null };
  }
}
