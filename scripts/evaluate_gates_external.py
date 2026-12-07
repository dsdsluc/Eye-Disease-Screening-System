"""Modality gate (CLIP) and quality threshold (QuickQual, P(reject) >= 0.9)
on photos that were NOT used to choose them (reviewer note 4.4).

The 0.9 threshold and the gate prompts were checked on test_images/ (20
APTOS photos) -- the same photos, so that was selection, not validation.
Here:
    IDRiD (455) + Messidor-2 (1,748)  real fundus photos from two other
                                      cameras/countries -> the gate should pass
                                      them; Messidor-2 carries an expert
                                      "adjudicated_gradable" label, so for those
                                      the quality warning can be scored against
                                      a reference (gradable vs not)
    cataract_test/, data/cataract_face_samples/  external-eye / face photos
                                      -> a fundus gate must refuse them

    .venv\\Scripts\\python.exe scripts\\evaluate_gates_external.py   (service stopped)

Output: data/evaluation/gates_external.json + gates_external.md
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from scripts.evaluate_dr_external import EXT, load_idrid  # noqa: E402

OUT = ROOT / "data" / "evaluation"


def messidor_all() -> list[tuple[Path, bool]]:
    root = EXT / "messidor2"
    images = {p.name.lower(): p for p in root.rglob("*") if p.suffix.lower() in {".png", ".jpg", ".jpeg"}}
    out = []
    with open(next(root.rglob("messidor_data.csv")), encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            p = images.get(row["image_id"].lower()) or images.get(Path(row["image_id"]).stem.lower() + ".png") or images.get(Path(row["image_id"]).stem.lower() + ".jpg")
            if p:
                out.append((p, row["adjudicated_gradable"].strip() == "1"))
    return out


def wilson(k: int, n: int, z: float = 1.96) -> list[float]:
    if n == 0:
        return [0.0, 0.0]
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * ((p * (1 - p) / n + z * z / (4 * n * n)) ** 0.5) / d
    return [max(0.0, c - h), min(1.0, c + h)]


def main() -> None:
    from inference.gates.modality_gate import ModalityGate
    from inference.gates.quality.engine import QualityEngine

    gate, quality = ModalityGate(), QualityEngine()
    res: dict = {}

    fundus = [("idrid", p, None) for p, _ in load_idrid()] + [("messidor2", p, g) for p, g in messidor_all()]
    rows = []
    for i, (ds, p, gradable) in enumerate(fundus, 1):
        g = gate.check(p, "fundus")
        q = quality.check(p, "fail_open")
        rows.append({"dataset": ds, "image": p.name, "gradable": gradable, "gate": g["predicted"],
                     "passed": g["passed"], "level": q["level"], "p_reject": q["probs"]["reject"]})
        if i % 200 == 0:
            print(f"  fundus {i}/{len(fundus)}")

    for ds in ("idrid", "messidor2"):
        r = [x for x in rows if x["dataset"] == ds]
        k = sum(x["passed"] for x in r)
        res[f"gate_pass_{ds}"] = {"n": len(r), "passed": k, "rate": k / len(r), "ci95": wilson(k, len(r)),
                                  "predicted": dict(Counter(x["gate"] for x in r))}
        res[f"quality_levels_{ds}"] = dict(Counter(x["level"] for x in r))

    m = [x for x in rows if x["dataset"] == "messidor2"]
    grad = [x for x in m if x["gradable"]]
    ungrad = [x for x in m if not x["gradable"]]
    k = sum(x["level"] == "reject" for x in grad)
    res["quality_vs_expert_gradable"] = {
        "gradable_n": len(grad), "gradable_flagged_reject": k, "rate": k / len(grad) if grad else None,
        "ci95": wilson(k, len(grad)),
        "ungradable_n": len(ungrad), "ungradable_flagged_reject": sum(x["level"] == "reject" for x in ungrad),
        "ungradable_flagged_not_good": sum(x["level"] != "good" for x in ungrad),
        "note": "reference = Messidor-2 adjudicated_gradable (Krause et al. 2018); 'reject' = P(reject) >= 0.9",
    }
    # How the 0.9 cut-off compares with argmax on the same photos.
    res["quality_argmax_reject_on_gradable"] = sum(x["p_reject"] >= 0.5 for x in grad)

    photos = lambda d: sorted(p for p in d.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"})  # noqa: E731
    neg = [(p, "external_eye") for p in photos(ROOT / "cataract_test")]
    neg += [(p, "face") for p in photos(ROOT / "data" / "cataract_face_samples")]
    nrows = [{"image": p.name, "kind": kind, **gate.check(p, "fundus")} for p, kind in neg]
    k = sum(not x["passed"] for x in nrows)
    res["gate_refuse_non_fundus"] = {"n": len(nrows), "refused": k, "rate": k / len(nrows) if nrows else None,
                                     "ci95": wilson(k, len(nrows)),
                                     "predicted": dict(Counter(x["predicted"] for x in nrows))}

    (OUT / "gates_external.json").write_text(json.dumps(res, indent=2), encoding="utf-8")
    q = res["quality_vs_expert_gradable"]
    L = ["# Cổng loại ảnh và cổng chất lượng trên dữ liệu độc lập", "",
         "Sinh bởi `scripts/evaluate_gates_external.py`. Ngưỡng/prompt KHÔNG được chỉnh trên các ảnh này.", "",
         "| Kiểm tra | n | Kết quả | Tỷ lệ | CI 95% (Wilson) |", "|---|---|---|---|---|"]
    for ds in ("idrid", "messidor2"):
        g = res[f"gate_pass_{ds}"]
        L.append(f"| Cổng CLIP cho qua ảnh đáy mắt — {ds} | {g['n']} | {g['passed']} qua | {g['rate']:.3f} | {g['ci95'][0]:.3f}–{g['ci95'][1]:.3f} |")
    g = res["gate_refuse_non_fundus"]
    L.append(f"| Cổng CLIP từ chối ảnh mắt ngoài/khuôn mặt | {g['n']} | {g['refused']} từ chối | {g['rate']:.3f} | {g['ci95'][0]:.3f}–{g['ci95'][1]:.3f} |")
    L.append(f"| Ảnh chuyên gia chấm 'gradable' bị cảnh báo 'reject' (Messidor-2) | {q['gradable_n']} | {q['gradable_flagged_reject']} | "
             f"{q['rate']:.3f} | {q['ci95'][0]:.3f}–{q['ci95'][1]:.3f} |")
    L += ["", f"Ảnh chuyên gia chấm 'ungradable' (Messidor-2): {q['ungradable_n']} ảnh, {q['ungradable_flagged_reject']} bị cảnh báo 'reject', "
          f"{q['ungradable_flagged_not_good']} không được xếp 'good'. Bản Kaggle không kèm ảnh 'ungradable' nên CHƯA đo được khả năng phát hiện ảnh kém.", "",
          f"Nếu dùng argmax (P(reject) ≥ 0,5) thay cho ngưỡng 0,9: {res['quality_argmax_reject_on_gradable']}/{q['gradable_n']} ảnh gradable bị xếp 'reject'.", "",
          "Mức chất lượng theo bộ: " + "; ".join(f"{ds}: {res[f'quality_levels_{ds}']}" for ds in ('idrid', 'messidor2')), "",
          "Giới hạn: tập âm tính (ảnh không phải đáy mắt) nhỏ và chỉ gồm ảnh mắt ngoài/khuôn mặt → chưa chứng minh cổng "
          "nhận biết mọi loại ảnh ngoài phân bố. Hệ thống chỉ CẢNH BÁO chất lượng, không chặn ảnh."]
    (OUT / "gates_external.md").write_text("\n".join(L) + "\n", encoding="utf-8")
    print("\n".join(L))


if __name__ == "__main__":
    main()
