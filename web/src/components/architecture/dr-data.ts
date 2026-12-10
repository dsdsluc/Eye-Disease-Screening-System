// Real outputs of the inference service's /predict for the five sample
// photos in public/samples (captured 2026-12-10 from the running DR ensemble,
// not illustrative numbers). Weights and thresholds are the values in
// config/ensemble/best_weights.npy and best_thresholds.npy.

export const BACKBONES = [
  { key: "inception_v4", name: "Inception v4", norm: "inception" },
  { key: "inception_resnet_v2", name: "Inception-ResNet v2", norm: "inception" },
  { key: "seresnext50_32x4d", name: "SE-ResNeXt50", norm: "imagenet" },
  { key: "seresnext101_32x4d", name: "SE-ResNeXt101", norm: "imagenet" },
] as const;

export type BackboneKey = (typeof BACKBONES)[number]["key"];

/** Ensemble weight per backbone (same order as BACKBONES). */
export const WEIGHTS = [0.2013, 0.1724, 0.361, 0.2652] as const;

/** QWK-optimised cut points on the regression score: grade = how many are <= score. */
export const THRESHOLDS = [0.5655, 1.358, 2.7852, 3.3344] as const;

export type DrSample = {
  id: string;
  src: string;
  grade: number;
  score: number;
  perFold: Record<BackboneKey, number[]>;
  backbone: Record<BackboneKey, number>;
  quality: { label: "good" | "usable" | "reject" | null; probs: Record<string, number> };
};

export const SAMPLES: DrSample[] = [
  {
    "id": "grade-0",
    "src": "/samples/grade-0.png",
    "grade": 0,
    "score": 0.0265,
    "perFold": {
      "inception_v4": [
        -0.011,
        -0.058,
        0.365,
        -0.039,
        0.015
      ],
      "inception_resnet_v2": [
        0.33,
        0.192,
        0.397,
        0.068,
        0.144
      ],
      "seresnext50_32x4d": [
        -0.073,
        -0.043,
        0.121,
        -0.084,
        -0.179
      ],
      "seresnext101_32x4d": [
        0.003,
        0.01,
        0.127,
        -0.155,
        -0.076
      ]
    },
    "backbone": {
      "inception_v4": 0.0544,
      "inception_resnet_v2": 0.226,
      "seresnext50_32x4d": -0.0516,
      "seresnext101_32x4d": -0.018
    },
    "quality": {
      "label": "good",
      "probs": {
        "good": 0.887,
        "usable": 0.101,
        "reject": 0.012
      }
    }
  },
  {
    "id": "grade-1",
    "src": "/samples/grade-1.png",
    "grade": 1,
    "score": 0.9711,
    "perFold": {
      "inception_v4": [
        1.857,
        1.25,
        1.197,
        1.098,
        1.024
      ],
      "inception_resnet_v2": [
        1.13,
        1.177,
        1.507,
        1.484,
        0.982
      ],
      "seresnext50_32x4d": [
        0.608,
        0.62,
        0.354,
        0.893,
        0.557
      ],
      "seresnext101_32x4d": [
        0.941,
        0.966,
        1.355,
        0.915,
        1.043
      ]
    },
    "backbone": {
      "inception_v4": 1.2854,
      "inception_resnet_v2": 1.2561,
      "seresnext50_32x4d": 0.6062,
      "seresnext101_32x4d": 1.044
    },
    "quality": {
      "label": "reject",
      "probs": {
        "good": 0.011,
        "usable": 0.099,
        "reject": 0.89
      }
    }
  },
  {
    "id": "grade-2",
    "src": "/samples/grade-2.png",
    "grade": 2,
    "score": 2.0835,
    "perFold": {
      "inception_v4": [
        2.332,
        2.059,
        2.414,
        2.127,
        2.059
      ],
      "inception_resnet_v2": [
        1.699,
        1.414,
        2.619,
        1.989,
        2.33
      ],
      "seresnext50_32x4d": [
        2.129,
        1.87,
        1.88,
        1.815,
        2.688
      ],
      "seresnext101_32x4d": [
        2.084,
        2.061,
        2.441,
        2.043,
        1.641
      ]
    },
    "backbone": {
      "inception_v4": 2.198,
      "inception_resnet_v2": 2.0104,
      "seresnext50_32x4d": 2.0764,
      "seresnext101_32x4d": 2.0539
    },
    "quality": {
      "label": "good",
      "probs": {
        "good": 0.977,
        "usable": 0.014,
        "reject": 0.009
      }
    }
  },
  {
    "id": "grade-3",
    "src": "/samples/grade-3.png",
    "grade": 3,
    "score": 2.9362,
    "perFold": {
      "inception_v4": [
        3.023,
        3.137,
        3.348,
        3.293,
        3.045
      ],
      "inception_resnet_v2": [
        2.385,
        3.104,
        2.863,
        2.586,
        2.725
      ],
      "seresnext50_32x4d": [
        2.939,
        3.086,
        2.531,
        3.121,
        2.85
      ],
      "seresnext101_32x4d": [
        2.432,
        2.861,
        3.234,
        2.697,
        3.443
      ]
    },
    "backbone": {
      "inception_v4": 3.1691,
      "inception_resnet_v2": 2.7324,
      "seresnext50_32x4d": 2.9055,
      "seresnext101_32x4d": 2.9336
    },
    "quality": {
      "label": "reject",
      "probs": {
        "good": 0.019,
        "usable": 0.06,
        "reject": 0.921
      }
    }
  },
  {
    "id": "grade-4",
    "src": "/samples/grade-4.png",
    "grade": 4,
    "score": 3.9504,
    "perFold": {
      "inception_v4": [
        3.816,
        3.99,
        3.635,
        3.914,
        3.816
      ],
      "inception_resnet_v2": [
        4.18,
        4.383,
        3.807,
        3.988,
        4.258
      ],
      "seresnext50_32x4d": [
        3.945,
        4.008,
        3.809,
        4.203,
        4.023
      ],
      "seresnext101_32x4d": [
        4.039,
        3.865,
        3.961,
        3.701,
        3.742
      ]
    },
    "backbone": {
      "inception_v4": 3.8344,
      "inception_resnet_v2": 4.123,
      "seresnext50_32x4d": 3.9977,
      "seresnext101_32x4d": 3.8617
    },
    "quality": {
      "label": "reject",
      "probs": {
        "good": 0.247,
        "usable": 0.157,
        "reject": 0.596
      }
    }
  }
];

export function scoreToGrade(score: number): number {
  return THRESHOLDS.filter((t) => score >= t).length;
}
