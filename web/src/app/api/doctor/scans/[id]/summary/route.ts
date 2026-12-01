import { NextResponse } from "next/server";

import { prisma } from "@/lib/server/db/prisma";
import { requireRole } from "@/lib/server/auth/guards";
import { llmDrReport } from "@/lib/server/integrations/inference-client";

/** "Tóm tắt AI" for one DR scan (doctor-only): a plain-language summary of
 * the model's NUMBERS (grade, score, agreement across the 20 runs) from
 * inference/ /llm/dr-report. Does NOT look at the photo or the heatmap.
 * Sends only those numbers -- no patient data. Not stored. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const { id } = await params;

  const scan = await prisma.scan.findUnique({ where: { id }, select: { grade: true, score: true, backboneScores: true } });
  if (!scan) return NextResponse.json({ error: "Không tìm thấy ca." }, { status: 404 });

  try {
    const report = await llmDrReport({
      grade: scan.grade,
      score: scan.score,
      backbone_scores: scan.backboneScores as Record<string, number>,
    });
    return NextResponse.json({ report });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Không tạo được tóm tắt." }, { status: 502 });
  }
}
