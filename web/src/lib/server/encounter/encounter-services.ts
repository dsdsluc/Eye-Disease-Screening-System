import "server-only";
import type { Encounter, EncounterImage, Prisma } from "@prisma/client";

import { prisma } from "@/lib/server/db/prisma";
import {
  predictImage,
  screenAmd,
  screenCataract,
  screenFundus,
  screenGlaucoma,
  screenMultiDisease,
  type AmdServerResult,
  type FundusService,
  type GlaucomaServerResult,
  type MultiDiseaseServerResult,
  type PredictResult,
} from "@/lib/server/integrations/inference-client";
import { fetchImageBuffer } from "@/lib/server/integrations/fetch-image";
import type { EncounterService } from "@/lib/doctor/encounter";

// Each photo is quality-scored once at upload (api/doctor/encounters/[id]/
// images) -- don't re-run QuickQual for every service run on it.
const SKIP_QUALITY = { skipQuality: true } as const;

type Clinical = Pick<Encounter, "diabetesDurationYears" | "hba1c" | "bloodPressure" | "clinicalNote">;

type RunContext = {
  encounter: Clinical & { id: string };
  image: EncounterImage;
  userId: string;
};

type FundusResultMap = {
  dr: Omit<PredictResult, "quality">;
  multidisease: Omit<MultiDiseaseServerResult, "quality">;
  glaucoma: Omit<GlaucomaServerResult, "quality">;
  amd: Omit<AmdServerResult, "quality">;
};

const FUNDUS_SERVICES: readonly FundusService[] = ["dr", "multidisease", "glaucoma", "amd"];

export function isFundusService(s: EncounterService): s is FundusService {
  return (FUNDUS_SERVICES as readonly string[]).includes(s);
}

/** Saves one fundus service's model output as its result row, linked to the
 * visit + photo. Any previous result of the same service on the same photo
 * that no doctor has diagnosed yet is replaced (re-running analysis); a
 * diagnosed one is kept as-is. */
async function saveFundusResult<S extends FundusService>(service: S, p: FundusResultMap[S], ctx: RunContext) {
  const { encounter, image, userId } = ctx;
  const filename = image.filename ?? "image.png";
  const link = { userId, encounterId: encounter.id, imageId: image.id, filename, cloudUrl: image.cloudUrl };
  const where = { encounterId: encounter.id, imageId: image.id };

  const kind: FundusService = service;
  switch (kind) {
    case "dr": {
      const r = p as FundusResultMap["dr"];
      await prisma.scan.deleteMany({ where: { ...where, doctorReview: { is: null } } });
      const data: Prisma.ScanUncheckedCreateInput = {
        ...link,
        grade: r.grade,
        score: r.score,
        backboneScores: r.backbone_scores,
        perFoldScores: r.per_fold_scores,
        qualityLabel: image.qualityLabel,
        qualityProbs: (image.qualityProbs ?? undefined) as Prisma.InputJsonValue | undefined,
        // Older DR views still read the clinical data off Scan.
        diabetesDurationYears: encounter.diabetesDurationYears,
        hba1c: encounter.hba1c,
        bloodPressure: encounter.bloodPressure,
        clinicalNote: encounter.clinicalNote,
      };
      return prisma.scan.create({ data });
    }
    case "multidisease": {
      const r = p as FundusResultMap["multidisease"];
      await prisma.multidiseaseScreening.deleteMany({ where: { ...where, screeningReview: { is: null } } });
      return prisma.multidiseaseScreening.create({
        data: { ...link, topLabel: r.top_label, topProb: r.top_prob, probs: r.probs, modelVersion: r.model_version },
      });
    }
    case "glaucoma": {
      const r = p as FundusResultMap["glaucoma"];
      await prisma.glaucomaScreening.deleteMany({ where: { ...where, glaucomaReview: { is: null } } });
      return prisma.glaucomaScreening.create({
        data: { ...link, label: r.label, probGlaucoma: r.prob_glaucoma, opticDiscCenter: r.optic_disc_center, modelVersion: r.model_version },
      });
    }
    case "amd": {
      const r = p as FundusResultMap["amd"];
      await prisma.amdScreening.deleteMany({ where: { ...where, amdReview: { is: null } } });
      return prisma.amdScreening.create({
        data: { ...link, label: r.label, probAmd: r.prob_amd, modelVersion: r.model_version },
      });
    }
    default:
      throw new Error(`Unknown fundus service: ${kind satisfies never}`);
  }
}

export type BatchOutcome = { service: FundusService; ok: true; resultId: string } | { service: FundusService; ok: false; error: string };

/** Runs several fundus services on ONE photo with a single /screen call
 * (one download, one CLIP gate, models run concurrently server-side) and
 * saves each result. A service that failed comes back as ok:false with the
 * inference service's message; the others are still saved. Throws only
 * when the whole call failed (not a fundus photo, every service failed,
 * service unreachable). */
export async function runEncounterFundusBatch(
  opts: RunContext & { services: FundusService[]; buffer?: Buffer }
): Promise<BatchOutcome[]> {
  const { services, image } = opts;
  const buffer = opts.buffer ?? (await fetchImageBuffer(image.cloudUrl));
  const res = await screenFundus(buffer, image.filename ?? "image.png", services, SKIP_QUALITY);

  const outcomes: BatchOutcome[] = [];
  for (const service of services) {
    const result = res[service];
    if (!result) {
      outcomes.push({ service, ok: false, error: res.errors[service]?.detail ?? "Không có kết quả." });
      continue;
    }
    try {
      const row = await saveFundusResult(service, result as FundusResultMap[typeof service], opts);
      outcomes.push({ service, ok: true, resultId: row.id });
    } catch (e) {
      outcomes.push({ service, ok: false, error: e instanceof Error ? e.message : "Không lưu được kết quả." });
    }
  }
  return outcomes;
}

/** Runs one service of a lượt khám on one of its photos and saves the
 * result row, linked to the visit + photo. Any previous result of the same
 * service on the same photo that no doctor has diagnosed yet is replaced
 * (re-running analysis); a diagnosed one is kept as-is. */
export async function runEncounterService(opts: {
  service: EncounterService;
  encounter: Clinical & { id: string };
  image: EncounterImage;
  userId: string;
  buffer?: Buffer;
}) {
  const { service, encounter, image, userId } = opts;
  const buffer = opts.buffer ?? (await fetchImageBuffer(image.cloudUrl));
  const filename = image.filename ?? "image.png";
  const link = { userId, encounterId: encounter.id, imageId: image.id, filename, cloudUrl: image.cloudUrl };
  const where = { encounterId: encounter.id, imageId: image.id };

  const ctx = { encounter, image, userId };
  switch (service) {
    case "dr":
      return saveFundusResult("dr", await predictImage(buffer, filename, SKIP_QUALITY), ctx);
    case "multidisease":
      return saveFundusResult("multidisease", await screenMultiDisease(buffer, filename, SKIP_QUALITY), ctx);
    case "glaucoma":
      return saveFundusResult("glaucoma", await screenGlaucoma(buffer, filename, SKIP_QUALITY), ctx);
    case "amd":
      return saveFundusResult("amd", await screenAmd(buffer, filename, SKIP_QUALITY), ctx);
    case "cataract": {
      // A face photo gives one result per eye. Default mapping assumes a
      // normal (non-mirrored) photo: the eye on the image's left is the
      // patient's RIGHT eye (verified YuNet behaviour, see inference/
      // cataract_engine.py SIDES). No face -> one "whole" result, eye unknown.
      const p = await screenCataract(buffer, filename, { side: "both" });
      await prisma.cataractScreening.deleteMany({ where: { ...where, cataractReview: { is: null } } });
      const EYE_FOR_SIDE = { image_left: "right", image_right: "left", whole: "unknown" } as const;
      const rows = await prisma.$transaction(
        p.results.map((r) =>
          prisma.cataractScreening.create({
            data: {
              ...link,
              label: r.label,
              probCataract: r.prob_cataract,
              eyeCropApplied: r.eye_crop_applied,
              modelVersion: p.model_version,
              eye: EYE_FOR_SIDE[r.side],
              imageSide: r.side,
            },
          })
        )
      );
      return rows[0];
    }
  }
}
