"""Image-quality gatekeeper engine (plans/plan.txt Phase 1, plans/prep.txt,
plans/archetechture.txt section 10) -- wraps the QuickQual recipe (see
inference/gates/quality/model.py's docstring for attribution/license context).

Preprocessing MUST match what quickqual_dn121_512.pkl was trained on, since
we're reusing their classifier as-is rather than fitting our own: their
README states inputs are "cropped to square without large black borders" at
512x512+, which is exactly what inference.core.preprocessing.load_and_crop already
produces for the DR pipeline (same dark-border crop, reused here) -- so,
unlike the original plans/prep.txt section 3.1 draft (which assumed a
purpose-built model free to look at the raw upload), this gatekeeper runs
the SAME crop as DR and must not skip it, or the feature vector lands off
the classifier's training distribution.

gate_mode stays a per-call decision, not baked into the engine (plans/
prep.txt section 1.1 wants both fail-open and fail-closed available).
"""
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torchvision.transforms import functional as F

from inference.core.config import QUALITY_CONFIG
from inference.core.preprocessing import load_and_crop
from inference.gates.quality.model import QUALITY_LABELS, load_quality_backbone, load_quality_classifier

GATE_MODES = ("fail_open", "fail_closed")

_NORM_MEAN = (0.5, 0.5, 0.5)
_NORM_STD = (0.5, 0.5, 0.5)
_RESIZE_SHORT_SIDE = 512  # matches QuickQual's `F.resize(img, 512)` (aspect-preserving)


def _preprocess(cropped_rgb: np.ndarray, device: torch.device) -> torch.Tensor:
    img = Image.fromarray(cropped_rgb)
    img = F.resize(img, _RESIZE_SHORT_SIDE)
    tensor = F.to_tensor(img)
    tensor = F.normalize(tensor, _NORM_MEAN, _NORM_STD)
    return tensor.unsqueeze(0).to(device)


def quality_level(label: str, probs: dict[str, float], reject_threshold: float) -> str:
    """What callers should show: the raw argmax `label`, except that
    "reject" needs P(reject) >= reject_threshold -- QuickQual's raw argmax
    flags many readable photos (see config/quality/config.json's
    reject_threshold_note), so a less certain "reject" is shown as
    "usable" instead. Same good/usable/reject vocabulary as `label`."""
    if probs.get("reject", 0.0) >= reject_threshold:
        return "reject"
    return "good" if label == "good" else "usable"


class QualityEngine:
    def __init__(self, device: str | None = None):
        self.device = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
        self.backbone = load_quality_backbone(self.device)
        self.classifier = load_quality_classifier()
        self.default_gate_mode = QUALITY_CONFIG.get("gate_mode", "fail_open")
        self.reject_threshold = float(QUALITY_CONFIG.get("reject_threshold", 0.9))

    def check(self, image_path: str | Path, gate_mode: str | None = None) -> dict:
        gate_mode = gate_mode or self.default_gate_mode
        if gate_mode not in GATE_MODES:
            raise ValueError(f"Unknown gate_mode {gate_mode!r}, expected one of {GATE_MODES}")

        cropped = load_and_crop(image_path)
        tensor = _preprocess(cropped, self.device)

        with torch.no_grad():
            features = self.backbone(tensor).squeeze(0).cpu().reshape(1, -1).numpy()
        probs = self.classifier.predict_proba(features)[0]  # column order: QUALITY_LABELS

        label = QUALITY_LABELS[int(np.argmax(probs))]
        probs_by_label = dict(zip(QUALITY_LABELS, (float(p) for p in probs)))
        level = quality_level(label, probs_by_label, self.reject_threshold)
        # "usable" always passes through regardless of gate_mode (plans/
        # prep.txt 1.2): it's the flagged-but-shown middle tier, not a
        # rejection tier. Blocking follows the thresholded level.
        blocked = gate_mode == "fail_closed" and level == "reject"

        return {
            "label": label,
            "level": level,
            "probs": probs_by_label,
            "gate_mode": gate_mode,
            "blocked": blocked,
        }
