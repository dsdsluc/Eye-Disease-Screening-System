import "server-only";
import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";

// Shared by every human-readable record code (patient "BN-", encounter
// "CK-"). No 0/O/1/I/L -- codes get read aloud and typed in by staff.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_LENGTH = 6;
const MAX_ATTEMPTS = 5;

/** "<PREFIX>-XXXXXX": 31^6 ≈ 887M combinations, cryptographically random. */
export function generateCode(prefix: string): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${code}`;
}

/** P2002 on exactly this model's unique `field`. Depending on the driver,
 * meta.target is either the field list or the constraint name
 * ("<Model>_<field>_key"). */
function isCodeClash(e: unknown, model: string, field: string): boolean {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== "P2002") return false;
  const target = e.meta?.target;
  if (Array.isArray(target)) return target.includes(field);
  return String(target ?? "") === `${model}_${field}_key`;
}

/** Runs `create` with a fresh random code, retrying with a new code only
 * when the DB rejects THAT code as a duplicate (P2002 on `model.field`).
 * No "check first, then insert": two requests could both see a code as free
 * and both insert it -- the unique constraint itself is the referee, so the
 * write is attempted directly. Any other error (including a P2002 on a
 * different unique field) is rethrown untouched. */
export async function withUniqueCode<T>(
  opts: { prefix: string; model: string; field: string },
  create: (code: string) => Promise<T>
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await create(generateCode(opts.prefix));
    } catch (e) {
      if (!isCodeClash(e, opts.model, opts.field) || attempt >= MAX_ATTEMPTS) throw e;
    }
  }
}
