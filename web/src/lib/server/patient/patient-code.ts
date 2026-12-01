import "server-only";

import { generateCode, withUniqueCode } from "@/lib/server/common/record-code";

/** "BN-XXXXXX" -- Patient.patientCode. */
export function generatePatientCode(): string {
  return generateCode("BN");
}

/** Runs `create` with a fresh patientCode, retrying on a duplicate (see
 * withUniqueCode in record-code.ts). */
export function withPatientCode<T>(create: (patientCode: string) => Promise<T>): Promise<T> {
  return withUniqueCode({ prefix: "BN", model: "Patient", field: "patientCode" }, create);
}
