// Shape of one backbone walkthrough (/architecture/<slug>). Each backbone's
// numbers come from scripts/extract_backbone_arch.py run against a real fold
// checkpoint -- see the per-backbone data files.

export type Branch = { ops: string[] };

export type Stage = {
  key: string;
  label: string;
  /** how many identical blocks in a row */
  repeat: number;
  /** output tensor: channels x height x width */
  out: [number, number, number];
  params: number;
  summary: string;
  /** drawn size: face ~ spatial size, depth ~ channel count */
  slab: { face: number; depth: number };
  /** parallel branches inside one block */
  branches?: Branch[];
  /** residual block: branches -> concat -> 1x1 projection -> x scale -> + input */
  residual?: { projection: number; scale: string; note?: string };
  /** a plain sequence of layers with their output shape (stems, 1x1 convs) */
  sequence?: { op: string; out: string }[];
  /** SE-ResNeXt bottleneck: 1x1 -> grouped 3x3 -> 1x1 -> SE gate -> + shortcut */
  bottleneck?: {
    /** channels inside the block (the grouped 3x3's width) */
    width: number;
    groups: number;
    /** SE squeeze size (out / 16) */
    se: number;
    /** stride of the first block's 3x3 + shortcut (1 or 2) */
    stride: number;
    /** channels coming into the first block */
    inChannels: number;
  };
};

export type BackboneSpec = {
  slug: string;
  name: string;
  /** public/ dir holding input.png and <stage>-<0..5>.png */
  mapDir: string;
  /** 1-based fold number the activations / score come from */
  fold: number;
  totalParams: number;
  headParams: number;
  pooled: number;
  /** this fold's regression output for the sample photo */
  score: number;
  /** what the ensemble's preprocessing does for this backbone */
  inputNote: string;
  inputFormula: string;
  stages: Stage[];
};
