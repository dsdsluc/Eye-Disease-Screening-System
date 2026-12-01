import "server-only";

import { generateCode, withUniqueCode } from "@/lib/server/common/record-code";

/** "CK-XXXXXX" -- Encounter.code (CK = ca khám). */
export function generateEncounterCode(): string {
  return generateCode("CK");
}

/** Runs `create` with a fresh Encounter.code, retrying on a duplicate (see
 * withUniqueCode in record-code.ts). Usage:
 *   withEncounterCode((code) => prisma.encounter.create({ data: { code, ... } }))
 */
export function withEncounterCode<T>(create: (code: string) => Promise<T>): Promise<T> {
  return withUniqueCode({ prefix: "CK", model: "Encounter", field: "code" }, create);
}
