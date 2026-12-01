// Lượt khám (Encounter) -- shared between the "Ca mới" wizard, the visit
// page and /api/doctor/encounters. Client-safe (no server imports).

export const ENCOUNTER_SERVICES = ["dr", "multidisease", "glaucoma", "amd", "cataract"] as const;
export type EncounterService = (typeof ENCOUNTER_SERVICES)[number];

export type ImageKind = "fundus" | "external_eye";

export const SERVICE_INFO: Record<
  EncounterService,
  { label: string; short: string; image: ImageKind; color: string; experimental: boolean }
> = {
  dr: { label: "Võng mạc tiểu đường", short: "Võng mạc", image: "fundus", color: "var(--color-gold-deep)", experimental: false },
  multidisease: { label: "Sàng lọc đa bệnh", short: "Đa bệnh", image: "fundus", color: "var(--color-maroon-deep)", experimental: true },
  glaucoma: { label: "Tăng nhãn áp (glaucoma)", short: "Glaucoma", image: "fundus", color: "var(--color-teal-deep)", experimental: true },
  amd: { label: "Thoái hóa điểm vàng (AMD)", short: "AMD", image: "fundus", color: "var(--color-sev-3)", experimental: true },
  cataract: { label: "Đục thủy tinh thể", short: "Đục TTT", image: "external_eye", color: "var(--color-sev-1)", experimental: true },
};

export function isEncounterService(v: string): v is EncounterService {
  return (ENCOUNTER_SERVICES as readonly string[]).includes(v);
}

export const ENCOUNTER_STATUS_LABEL = {
  in_progress: "Đang khám",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
} as const;

export const FOLLOW_UP_OPTIONS = ["12 tháng", "6 tháng", "3 tháng", "1 tháng", "Khẩn cấp (trong tuần)"] as const;

export const EYE_LABEL = { right: "Mắt phải", left: "Mắt trái", unknown: "Mắt ngoài" } as const;

/** The photo slots of a lượt khám (one photo per slot; uploading again
 * replaces it). */
export const IMAGE_SLOTS = {
  fundusRight: { kind: "fundus", eye: "right", label: "Đáy mắt phải" },
  fundusLeft: { kind: "fundus", eye: "left", label: "Đáy mắt trái" },
  externalEye: { kind: "external_eye", eye: "unknown", label: "Mắt ngoài" },
} as const satisfies Record<string, { kind: ImageKind; eye: "left" | "right" | "unknown"; label: string }>;
export type ImageSlot = keyof typeof IMAGE_SLOTS;

export function slotOf(kind: ImageKind, eye: string): ImageSlot {
  if (kind === "external_eye") return "externalEye";
  return eye === "left" ? "fundusLeft" : "fundusRight";
}

export type CreateEncounterResult = { encounterId: string; code: string };
