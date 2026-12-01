import "server-only";
import type { Gender } from "@prisma/client";

import { BLOOD_TYPE_OPTIONS } from "@/lib/patient/patient";

const GENDERS: readonly string[] = ["female", "male", "other"];

function str(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s || null;
}

function dateOrNull(v: unknown): Date | null {
  const s = str(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** The editable Patient chart fields, read from either a FormData
 * (app/doctor/new-case) or a JSON body (api/doctor/patients/[id]) via
 * `get`. Everything is optional except fullName; an unknown gender or blood
 * type is dropped to null rather than failing the whole intake. */
export function patientFieldsFrom(get: (key: string) => unknown) {
  const gender = str(get("gender"));
  const bloodType = str(get("bloodType"));
  return {
    fullName: str(get("fullName")),
    phone: str(get("phone")),
    dateOfBirth: dateOrNull(get("dateOfBirth")),
    gender: gender && GENDERS.includes(gender) ? (gender as Gender) : null,
    nationalId: str(get("nationalId")),
    insuranceNumber: str(get("insuranceNumber")),
    address: str(get("address")),
    occupation: str(get("occupation")),
    bloodType: bloodType && (BLOOD_TYPE_OPTIONS as readonly string[]).includes(bloodType) ? bloodType : null,
    emergencyContactName: str(get("emergencyContactName")),
    emergencyContactPhone: str(get("emergencyContactPhone")),
    medicalHistory: str(get("medicalHistory")),
    allergies: str(get("allergies")),
  };
}
