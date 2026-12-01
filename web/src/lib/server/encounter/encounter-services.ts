import "server-only";
import type { Encounter, EncounterImage, Prisma } from "@prisma/client";

import { prisma } from "@/lib/server/db/prisma";
import { predictImage, screenAmd, screenCataract, screenGlaucoma, screenMultiDisease } from "@/lib/server/integrations/inference-client";
import { fetchImageBuffer } from "@/lib/server/integrations/fetch-image";
import type { EncounterService } from "@/lib/doctor/encounter";

// Each photo is quality-scored once at upload (api/doctor/encounters/[id]/
// images) -- don't re-run QuickQual for every service run on it.
const SKIP_QUALITY = { skipQuality: true } as const;

type Clinical = Pick<Encounter, "diabetesDurationYears" | "hba1c" | "bloodPressure" | "clinicalNote">;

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

  switch (service) {
    case "dr": {
      const p = await predictImage(buffer, filename, SKIP_QUALITY);
      await prisma.scan.deleteMany({ where: { ...where, doctorReview: { is: null } } });
      const data: Prisma.ScanUncheckedCreateInput = {
        ...link,
        grade: p.grade,
        score: p.score,
        backboneScores: p.backbone_scores,
        perFoldScores: p.per_fold_scores,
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
      const p = await screenMultiDisease(buffer, filename, SKIP_QUALITY);
      await prisma.multidiseaseScreening.deleteMany({ where: { ...where, screeningReview: { is: null } } });
      return prisma.multidiseaseScreening.create({
        data: { ...link, topLabel: p.top_label, topProb: p.top_prob, probs: p.probs, modelVersion: p.model_version },
      });
    }
    case "glaucoma": {
      const p = await screenGlaucoma(buffer, filename, SKIP_QUALITY);
      await prisma.glaucomaScreening.deleteMany({ where: { ...where, glaucomaReview: { is: null } } });
      return prisma.glaucomaScreening.create({
        data: { ...link, label: p.label, probGlaucoma: p.prob_glaucoma, opticDiscCenter: p.optic_disc_center, modelVersion: p.model_version },
      });
    }
    case "amd": {
      const p = await screenAmd(buffer, filename, SKIP_QUALITY);
      await prisma.amdScreening.deleteMany({ where: { ...where, amdReview: { is: null } } });
      return prisma.amdScreening.create({
        data: { ...link, label: p.label, probAmd: p.prob_amd, modelVersion: p.model_version },
      });
    }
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
