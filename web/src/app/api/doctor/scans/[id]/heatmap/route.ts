import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { explainImage } from "@/lib/server/integrations/inference-client";
import { uploadImage } from "@/lib/server/integrations/cloudinary";
import { fetchImageBuffer } from "@/lib/server/integrations/fetch-image";

/** "Vùng AI chú ý" for one DR scan (doctor-only): the Grad-CAM overlay from
 * inference/ /explain. Generated on the first request, uploaded to
 * Cloudinary (fundas/heatmap) and cached on Scan.heatmapUrl -- later
 * requests just return the URL. POST so a GET prefetch never triggers the
 * ~1s GPU job. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const { id } = await params;

  const scan = await prisma.scan.findUnique({ where: { id }, select: { id: true, cloudUrl: true, filename: true, heatmapUrl: true } });
  if (!scan) return NextResponse.json({ error: "Không tìm thấy ca." }, { status: 404 });
  if (scan.heatmapUrl) return NextResponse.json({ heatmapUrl: scan.heatmapUrl, cached: true });

  try {
    const buffer = await fetchImageBuffer(scan.cloudUrl);
    const { heatmap_png } = await explainImage(buffer, scan.filename ?? "image.png");
    const png = Buffer.from(heatmap_png.split(",")[1] ?? "", "base64");
    const heatmapUrl = await uploadImage(png, `heatmap-${scan.id}`, "fundas/heatmap");
    await prisma.scan.update({ where: { id }, data: { heatmapUrl } });
    return NextResponse.json({ heatmapUrl, cached: false });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Không tạo được bản đồ chú ý." }, { status: 502 });
  }
}
