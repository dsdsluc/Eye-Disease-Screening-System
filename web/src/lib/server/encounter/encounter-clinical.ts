import "server-only";

function str(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
  return s || null;
}

function num(v: unknown, int = false): number | null {
  const s = str(v);
  if (!s) return null;
  const n = int ? Number.parseInt(s, 10) : Number.parseFloat(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** The clinical fields of a lượt khám, read from a JSON object (create and
 * edit). Anything missing/invalid becomes null. */
export function clinicalFrom(input: unknown) {
  const o = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  return {
    chiefComplaint: str(o.chiefComplaint),
    diabetesDurationYears: num(o.diabetesDurationYears, true),
    hba1c: num(o.hba1c),
    bloodPressure: str(o.bloodPressure),
    iopRight: num(o.iopRight),
    iopLeft: num(o.iopLeft),
    visualAcuityRight: str(o.visualAcuityRight),
    visualAcuityLeft: str(o.visualAcuityLeft),
    clinicalNote: str(o.clinicalNote),
  };
}
