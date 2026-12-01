import { NextResponse } from "next/server";

import { requireRole } from "@/lib/server/auth/guards";
import { loadEncounterForConclusion } from "@/lib/server/encounter/encounter-findings";
import { llmEncounterDraft } from "@/lib/server/integrations/inference-client";
import { GENDER_LABEL, ageFrom } from "@/lib/patient/patient";
import { SERVICE_INFO } from "@/lib/doctor/encounter";

const QUALITY_TEXT: Record<string, string> = { good: "tốt", usable: "tạm được", reject: "kém" };

/** "Gợi ý bằng AI" on the conclusion page: asks inference/llm for a DRAFT
 * diagnosis / conclusion / advice / follow-up from this visit's structured
 * results. Sends NO name, code, contact or photo -- only age, sex, the
 * clinical readings and each service's result per eye (doctor's verdict
 * when there is one, else the model's, flagged as unconfirmed). Nothing is
 * saved: the doctor reviews the draft and applies it in the form. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole("doctor");
  if (auth.error) return auth.error;
  const { id } = await params;

  const loaded = await loadEncounterForConclusion(id);
  if (!loaded) return NextResponse.json({ error: "Không tìm thấy lượt khám." }, { status: 404 });
  const { encounter: e, findings } = loaded;
  const p = e.patient;

  try {
    const draft = await llmEncounterDraft({
      patient: {
        age: p.dateOfBirth ? ageFrom(p.dateOfBirth) : null,
        sex: p.gender ? GENDER_LABEL[p.gender] : null,
      },
      clinical: {
        chief_complaint: e.chiefComplaint,
        diabetes_years: e.diabetesDurationYears,
        hba1c: e.hba1c,
        blood_pressure: e.bloodPressure,
        iop_right: e.iopRight,
        iop_left: e.iopLeft,
        va_right: e.visualAcuityRight,
        va_left: e.visualAcuityLeft,
        medical_history: p.medicalHistory,
        allergies: p.allergies,
      },
      findings: findings.map((f) => ({
        service: SERVICE_INFO[f.service].label,
        eye: f.eye,
        result: f.doctor ?? f.ai,
        source: f.doctor ? ("doctor" as const) : ("ai" as const),
        quality: f.quality ? (QUALITY_TEXT[f.quality] ?? f.quality) : null,
      })),
    });
    return NextResponse.json({ draft });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Không tạo được gợi ý." }, { status: 502 });
  }
}
