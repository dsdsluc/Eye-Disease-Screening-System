import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { getSessionUser } from "@/lib/server/auth/auth";
import { predictImage } from "@/lib/server/integrations/inference-client";
import { uploadImage } from "@/lib/server/integrations/cloudinary";
import { rejectIfTooLarge } from "@/lib/server/common/upload-limits";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png"]);

function extOf(filename: string): string {
  const i = filename.lastIndexOf(".");
  return i === -1 ? "" : filename.slice(i).toLowerCase();
}

export async function POST(req: Request) {
  const tooLarge = rejectIfTooLarge(req);
  if (tooLarge) return tooLarge;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Thiếu file ảnh." }, { status: 400 });
  }

  const ext = extOf(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json({ error: `Định dạng không hỗ trợ: ${ext}` }, { status: 400 });
  }

  // Two branches only (no doctor-intake case -- see plans/plan_web.txt Phase 1):
  // logged in -> persisted to the user's own history; anonymous -> nothing
  // saved, /upload shows the result inline and it's gone once they navigate
  // away (see web/src/app/upload/page.tsx).
  const user = await getSessionUser();
  const buffer = Buffer.from(await file.arrayBuffer());

  let prediction;
  try {
    prediction = await predictImage(buffer, file.name);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Không thể phân tích ảnh, vui lòng thử lại." },
      { status: 502 }
    );
  }

  // Quality comes back with /predict itself (never blocks, see inference/
  // main.py _check_fundus). The client keeps its good/usable/reject
  // vocabulary; `label` here is the thresholded level, not the raw argmax.
  const quality = prediction.quality
    ? { label: prediction.quality.level, probs: prediction.quality.probs, gate_mode: "fail_open" as const, blocked: false }
    : null;

  const resultData = {
    grade: prediction.grade,
    score: prediction.score,
    backboneScores: prediction.backbone_scores,
    perFoldScores: prediction.per_fold_scores,
  };

  if (!user) {
    return NextResponse.json({
      imageId: crypto.randomUUID(),
      status: "done",
      cloudUrl: null,
      quality,
      ...resultData,
    });
  }

  // Cloudinary is display-only (the grade doesn't depend on it) -- a failure
  // here shouldn't fail the whole upload.
  let cloudUrl: string | null = null;
  try {
    cloudUrl = await uploadImage(buffer, crypto.randomUUID());
  } catch {
    // leave cloudUrl null
  }

  const scan = await prisma.scan.create({
    data: {
      userId: user.id,
      filename: file.name,
      cloudUrl,
      qualityLabel: quality?.label,
      qualityProbs: quality?.probs,
      ...resultData,
    },
  });

  return NextResponse.json({
    imageId: scan.id,
    status: "done",
    cloudUrl: scan.cloudUrl,
    quality,
    grade: scan.grade,
    score: scan.score,
    backboneScores: scan.backboneScores,
    perFoldScores: scan.perFoldScores,
  });
}
