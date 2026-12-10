"""Extract a DR-ensemble backbone's real structure + activations for the web
app's /architecture/<backbone> walkthrough pages.

For one trained fold checkpoint it records, per stage (a group of the timm
model's top-level modules): the output tensor shape, the parameter count, and
the 6 most strongly activated channels for a sample photo (saved as PNGs).
It also re-scores the photo so the page's number can be checked against the
running service's per-fold output (fp32 here vs fp16 there -> tiny diffs).

Runs on CPU so a live GPU inference service is left alone.

Usage (repo root):
    .venv/Scripts/python.exe scripts/extract_backbone_arch.py <backbone> <out_dir> <sample.png> [fold]
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from inference.core.preprocessing import load_and_crop, preprocess_for_backbone  # noqa: E402
from inference.models.dr.model import load_fold_model  # noqa: E402

# stage key -> the timm top-level modules (names, or indices into .features) it covers
GROUPS: dict[str, list[tuple[str, list]]] = {
    "inception_v4": [
        ("stem", list(range(0, 6))),
        ("inception_a", list(range(6, 10))),
        ("reduction_a", [10]),
        ("inception_b", list(range(11, 18))),
        ("reduction_b", [18]),
        ("inception_c", list(range(19, 22))),
    ],
    "inception_resnet_v2": [
        ("stem", ["conv2d_1a", "conv2d_2a", "conv2d_2b", "maxpool_3a", "conv2d_3b", "conv2d_4a", "maxpool_5a", "mixed_5b"]),
        ("block35", ["repeat"]),
        ("reduction_a", ["mixed_6a"]),
        ("block17", ["repeat_1"]),
        ("reduction_b", ["mixed_7a"]),
        ("block8", ["repeat_2", "block8"]),
        ("conv_7b", ["conv2d_7b"]),
    ],
    "seresnext50_32x4d": [
        ("stem", ["conv1", "bn1", "act1", "maxpool"]),
        ("layer1", ["layer1"]),
        ("layer2", ["layer2"]),
        ("layer3", ["layer3"]),
        ("layer4", ["layer4"]),
    ],
}
GROUPS["seresnext101_32x4d"] = GROUPS["seresnext50_32x4d"]


def module(backbone: torch.nn.Module, ref):
    return backbone.features[ref] if isinstance(ref, int) else getattr(backbone, ref)


def main() -> None:
    name, out_dir, sample = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    fold = int(sys.argv[4]) if len(sys.argv) > 4 else 0
    out_dir.mkdir(parents=True, exist_ok=True)

    model = load_fold_model(name, fold, torch.device("cpu"), half=False)
    bb = model.backbone

    outputs: dict[str, torch.Tensor] = {}
    hooks = []
    for key, refs in GROUPS[name]:
        last = module(bb, refs[-1])
        hooks.append(last.register_forward_hook(lambda m, i, o, key=key: outputs.__setitem__(key, o.detach())))

    cropped = load_and_crop(sample)
    x = preprocess_for_backbone(cropped, name).unsqueeze(0)
    with torch.no_grad():
        pooled = bb(x)
        score = model.regressor(pooled).squeeze().item()
    for h in hooks:
        h.remove()

    inp = cv2.resize(cropped, (224, 224), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(out_dir / "input.png"), cv2.cvtColor(inp, cv2.COLOR_RGB2BGR))

    stages = []
    for key, refs in GROUPS[name]:
        t = outputs[key][0].float()
        c, h, w = t.shape
        strength = t.clamp(min=0).mean(dim=(1, 2))
        for j, ch in enumerate(torch.topk(strength, 6).indices.tolist()):
            m = t[ch].clamp(min=0).numpy()
            m = (m - m.min()) / (m.max() - m.min() + 1e-6)
            m = cv2.resize((m * 255).astype(np.uint8), (96, 96), interpolation=cv2.INTER_NEAREST)
            cv2.imwrite(str(out_dir / f"{key}-{j}.png"), cv2.applyColorMap(m, cv2.COLORMAP_INFERNO))
        stages.append(
            {
                "key": key,
                "out": [int(c), int(h), int(w)],
                "params": sum(p.numel() for r in refs for p in module(bb, r).parameters()),
            }
        )

    result = {
        "backbone": name,
        "fold": fold,
        "stages": stages,
        "pooled": int(pooled.shape[1]),
        "head_params": sum(p.numel() for p in model.regressor.parameters()),
        "total_params": sum(p.numel() for p in model.parameters()),
        "score": round(score, 4),
    }
    (out_dir / "structure.json").write_text(json.dumps(result, indent=2))
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
