"""End-to-end evaluation of every model through the RUNNING inference service
(real HTTP pipeline: CLIP modality gate -> preprocessing -> model), on the
labelled data available locally. Produces numbers for the thesis report.

    .venv\Scripts\python.exe scripts\evaluate_models.py
    INFERENCE_URL=http://127.0.0.1:8011 .venv\Scripts\python.exe scripts\evaluate_models.py

Outputs (data/evaluation/):
    results.json        every metric below
    per_image.csv       one row per image x task (for error analysis)
    report.md           human-readable summary with sample sizes and caveats

Datasets (sizes matter -- small ones are reported as indicative only):
    DR            test_images/<grade>/          20 photos, 4 per grade (APTOS)
    Glaucoma      AIROGS-light-v2 test split    770 photos (385 RG / 385 NRG), held out
    AMD (FP)      same 770 AIROGS photos        screening population, no AMD labels:
                                                 the positive rate is an UPPER bound on
                                                 the false-positive rate (AMD is rare)
    Multidisease  same 770 AIROGS photos        label distribution + glaucoma AUC
    AMD           amd_test/                     10 photos (labels.json), some ODIR-sourced
    Cataract      cataract_test/                10 close-ups, same source as training
    Cataract (FP) data/cataract_face_samples/   16 photos of 4 healthy adults
"""
import concurrent.futures as cf
import csv
import json
import os
import sys
import time
from collections import Counter
from pathlib import Path

import httpx
import numpy as np
from dotenv import load_dotenv
from sklearn.metrics import cohen_kappa_score, confusion_matrix, roc_auc_score

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env", override=False)
URL = os.environ.get("INFERENCE_URL", "http://127.0.0.1:8000")
KEY = os.environ.get("INFERENCE_API_KEY")
OUT = ROOT / "data" / "evaluation"
AIROGS = ROOT / "data" / "glaucoma_validation_raw" / "eyepac-light-v2-512-jpg" / "test"
WORKERS = 4

client = httpx.Client(base_url=URL, headers={"X-API-Key": KEY} if KEY else {}, timeout=300)
rows: list[dict] = []


def post(path: str, image: Path) -> tuple[int, dict]:
    with open(image, "rb") as fh:
        r = client.post(path, files={"file": (image.name, fh, "image/jpeg")})
    return r.status_code, r.json()


def run_all(path: str, images: list[Path]) -> list[tuple[Path, int, dict]]:
    with cf.ThreadPoolExecutor(WORKERS) as pool:
        return list(zip(images, *zip(*pool.map(lambda p: post(path, p), images))))


def binary_metrics(y_true: list[int], y_pred: list[int], scores: list[float] | None = None) -> dict:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    sens = tp / (tp + fn) if tp + fn else None
    spec = tn / (tn + fp) if tn + fp else None
    prec = tp / (tp + fp) if tp + fp else None
    f1 = 2 * prec * sens / (prec + sens) if prec and sens else 0.0
    out = {
        "n": len(y_true), "tp": int(tp), "fp": int(fp), "tn": int(tn), "fn": int(fn),
        "accuracy": (tp + tn) / len(y_true), "sensitivity": sens, "specificity": spec,
        "precision": prec, "f1": f1,
    }
    if scores is not None and len(set(y_true)) == 2:
        out["auc"] = roc_auc_score(y_true, scores)
    return out


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """95% Wilson interval for a proportion -- honest error bars for small n."""
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


# --- DR -------------------------------------------------------------------------

def eval_dr() -> dict:
    images, truth = [], []
    for grade_dir in sorted((ROOT / "test_images").iterdir()):
        g = int(grade_dir.name.split("_")[0])
        for img in sorted(grade_dir.iterdir()):
            images.append(img)
            truth.append(g)
    results = run_all("/predict?skip_quality=true", images)
    pred = []
    for (img, status, body), t in zip(results, truth):
        p = body["grade"] if status == 200 else None
        pred.append(p)
        rows.append({"task": "dr", "dataset": "test_images", "image": img.name, "truth": t, "pred": p,
                     "score": body.get("score"), "status": status})
    ok = [(t, p) for t, p in zip(truth, pred) if p is not None]
    t, p = zip(*ok)
    return {
        "dataset": "test_images (APTOS), 4 per grade",
        "n": len(ok), "rejected": len(truth) - len(ok),
        "accuracy": float(np.mean(np.array(t) == np.array(p))),
        "within_one": float(np.mean(np.abs(np.array(t) - np.array(p)) <= 1)),
        "qwk": cohen_kappa_score(t, p, weights="quadratic"),
        "confusion": confusion_matrix(t, p, labels=list(range(5))).tolist(),
    }


# --- AIROGS: glaucoma + AMD false positives + multidisease -----------------------

def eval_airogs() -> dict:
    images, truth = [], []
    for cls, y in (("RG", 1), ("NRG", 0)):
        for img in sorted((AIROGS / cls).iterdir()):
            images.append(img)
            truth.append(y)
    results = run_all("/screen?services=glaucoma,amd,multidisease&skip_quality=true", images)

    g_true, g_pred, g_score = [], [], []
    amd_pos = {0: 0, 1: 0}
    amd_n = {0: 0, 1: 0}
    amd_probs = []
    md_top = Counter()
    md_glauc_score, md_true = [], []
    rejected = Counter()
    for (img, status, body), y in zip(results, truth):
        if status != 200:
            rejected[status] += 1
            rows.append({"task": "airogs", "dataset": "airogs_test", "image": img.name, "truth": y, "status": status,
                         "error": body.get("detail")})
            continue
        gl, amd, md = body["glaucoma"], body["amd"], body["multidisease"]
        if gl:
            g_true.append(y)
            g_pred.append(int(gl["label"] == "glaucoma"))
            g_score.append(gl["prob_glaucoma"])
        if amd:
            amd_n[y] += 1
            amd_pos[y] += int(amd["label"] == "amd")
            amd_probs.append(amd["prob_amd"])
        if md:
            md_top[md["top_label"]] += 1
            md_glauc_score.append(md["probs"].get("glaucoma", 0.0))
            md_true.append(y)
        rows.append({
            "task": "airogs", "dataset": "airogs_test", "image": img.name, "truth": y, "status": status,
            "glaucoma_prob": gl and gl["prob_glaucoma"], "glaucoma_pred": gl and gl["label"],
            "amd_prob": amd and amd["prob_amd"], "amd_pred": amd and amd["label"],
            "md_top": md and md["top_label"], "md_top_prob": md and md["top_prob"],
        })

    total_amd = amd_n[0] + amd_n[1]
    pos_amd = amd_pos[0] + amd_pos[1]
    probs = np.array(amd_probs)
    return {
        "dataset": "EyePACS-AIROGS-light-v2 test split (held out)",
        "rejected_by_gate_or_error": dict(rejected),
        "glaucoma": binary_metrics(g_true, g_pred, g_score),
        "amd_false_positive_check": {
            "n": total_amd,
            "flagged_amd": pos_amd,
            "flagged_rate": pos_amd / total_amd,
            "flagged_rate_95ci": wilson(pos_amd, total_amd),
            "flagged_rate_on_non_glaucoma": amd_pos[0] / amd_n[0],
            "flagged_rate_on_glaucoma": amd_pos[1] / amd_n[1],
            "prob_amd_quantiles": {q: float(np.quantile(probs, q)) for q in (0.25, 0.5, 0.75, 0.9)},
            "share_prob_over_0.9": float(np.mean(probs > 0.9)),
            "note": "No AMD labels: AMD prevalence in a screening population is a few percent at most, "
                    "so any flagged rate well above that is mostly false positives.",
        },
        "multidisease": {
            "n": sum(md_top.values()),
            "top_label_distribution": dict(md_top.most_common()),
            "glaucoma_prob_auc_vs_airogs_label": roc_auc_score(md_true, md_glauc_score),
        },
    }


# --- AMD small labelled set ----------------------------------------------------------

def eval_amd_small() -> dict:
    labels = json.loads((ROOT / "amd_test" / "labels.json").read_text(encoding="utf-8"))
    images = [ROOT / "amd_test" / x["filename"] for x in labels]
    results = run_all("/amd-screen?skip_quality=true", images)
    y_true, y_pred, scores, odir = [], [], [], 0
    for (img, status, body), lab in zip(results, labels):
        t = int(lab["true_label"] == "amd")
        p = int(body["label"] == "amd") if status == 200 else None
        rows.append({"task": "amd", "dataset": "amd_test", "image": img.name, "truth": t, "pred": p,
                     "score": body.get("prob_amd"), "status": status, "likely_odir_source": lab.get("likely_odir_source")})
        if p is not None:
            y_true.append(t), y_pred.append(p), scores.append(body["prob_amd"])
        odir += int(bool(lab.get("likely_odir_source")))
    return {"dataset": "amd_test", "likely_odir_sourced": odir, **binary_metrics(y_true, y_pred, scores)}


# --- Cataract -------------------------------------------------------------------------

def eval_cataract() -> dict:
    labels = json.loads((ROOT / "cataract_test" / "labels.json").read_text(encoding="utf-8"))
    images = [ROOT / "cataract_test" / x["filename"] for x in labels]
    results = run_all("/cataract-screen?side=both", images)
    y_true, y_pred, scores = [], [], []
    for (img, status, body), lab in zip(results, labels):
        t = int(lab["true_label"] == "cataract")
        if status != 200:
            rows.append({"task": "cataract", "dataset": "cataract_test", "image": img.name, "truth": t, "status": status})
            continue
        # a close-up has no face -> one "whole" result
        r = body["results"][0]
        y_true.append(t), y_pred.append(int(r["label"] == "cataract")), scores.append(r["prob_cataract"])
        rows.append({"task": "cataract", "dataset": "cataract_test", "image": img.name, "truth": t,
                     "pred": r["label"], "score": r["prob_cataract"], "status": status})
    in_dist = binary_metrics(y_true, y_pred, scores)

    faces = sorted((ROOT / "data" / "cataract_face_samples").rglob("*.jpg"))
    face_results = run_all("/cataract-screen?side=both", faces)
    eyes = flagged = rejected = 0
    for img, status, body in face_results:
        if status != 200:
            rejected += 1
            rows.append({"task": "cataract_fp", "dataset": "face_samples", "image": img.name, "truth": 0, "status": status,
                         "error": body.get("detail")})
            continue
        for r in body["results"]:
            eyes += 1
            flagged += int(r["label"] == "cataract")
            rows.append({"task": "cataract_fp", "dataset": "face_samples", "image": f"{img.name}:{r['side']}", "truth": 0,
                         "pred": r["label"], "score": r["prob_cataract"], "status": status})
    return {
        "in_distribution": {"dataset": "cataract_test (same Kaggle source as training)", **in_dist},
        "healthy_faces": {
            "dataset": "4 healthy adults, 16 photos (full face / upper face / eyes crops)",
            "photos": len(faces), "rejected_by_gate": rejected, "eyes_classified": eyes,
            "flagged_cataract": flagged, "false_positive_rate": flagged / eyes if eyes else None,
            "false_positive_rate_95ci": wilson(flagged, eyes),
        },
    }


# --- report -----------------------------------------------------------------------------

def pct(x) -> str:
    return "—" if x is None else f"{100 * x:.1f}%"


def write_report(res: dict) -> str:
    dr, air, amd, cat = res["dr"], res["airogs"], res["amd_small"], res["cataract"]
    g, fpa, md = air["glaucoma"], air["amd_false_positive_check"], air["multidisease"]
    hf = cat["healthy_faces"]
    lines = [
        "# Fundas -- end-to-end model evaluation",
        "",
        f"Generated {res['generated_at']} against `{res['service']}` (full HTTP pipeline incl. CLIP modality gate).",
        "Script: `scripts/evaluate_models.py`. Per-image results: `per_image.csv`.",
        "",
        "| Model | Dataset | n | Main result | Reliability |",
        "|---|---|---|---|---|",
        f"| DR (grade 0-4) | {dr['dataset']} | {dr['n']} | QWK {dr['qwk']:.3f}, exact {pct(dr['accuracy'])}, ±1 grade {pct(dr['within_one'])} | indicative only (n=20) |",
        f"| Glaucoma | {air['dataset']} | {g['n']} | AUC {g['auc']:.3f}, sens {pct(g['sensitivity'])}, spec {pct(g['specificity'])}, F1 {g['f1']:.3f} | solid (held-out, n=770) |",
        f"| AMD -- false positives | same AIROGS photos (no AMD labels) | {fpa['n']} | flagged AMD on {pct(fpa['flagged_rate'])} (95% CI {pct(fpa['flagged_rate_95ci'][0])}-{pct(fpa['flagged_rate_95ci'][1])}) | expected true rate: a few % |",
        f"| AMD | amd_test ({amd['likely_odir_sourced']} of {amd['n']} likely ODIR-sourced) | {amd['n']} | sens {pct(amd['sensitivity'])}, spec {pct(amd['specificity'])} | too small / possible leakage |",
        f"| Multidisease | AIROGS photos | {md['n']} | glaucoma-prob AUC {md['glaucoma_prob_auc_vs_airogs_label']:.3f}; top label: {', '.join(f'{k} {v}' for k, v in list(md['top_label_distribution'].items())[:4])} | supplementary |",
        f"| Cataract | {cat['in_distribution']['dataset']} | {cat['in_distribution']['n']} | acc {pct(cat['in_distribution']['accuracy'])} | in-distribution only |",
        f"| Cataract -- false positives | {hf['dataset']} | {hf['eyes_classified']} eyes | flagged cataract on {pct(hf['false_positive_rate'])} (95% CI {pct(hf['false_positive_rate_95ci'][0])}-{pct(hf['false_positive_rate_95ci'][1])}) | all subjects healthy |",
        "",
        "## Notes",
        f"- DR confusion matrix (rows = true grade 0-4, cols = predicted): `{dr['confusion']}`.",
        f"- Glaucoma confusion: TP {g['tp']}, FP {g['fp']}, TN {g['tn']}, FN {g['fn']} at the deployed threshold.",
        f"- AMD flagged rate: {pct(fpa['flagged_rate_on_non_glaucoma'])} on non-glaucoma photos, {pct(fpa['flagged_rate_on_glaucoma'])} on glaucoma photos; "
        f"{pct(fpa['share_prob_over_0.9'])} of all photos get P(AMD) > 0.9 (median P = {fpa['prob_amd_quantiles'][0.5]:.3f}).",
        f"- Photos refused by the modality gate / errors on AIROGS: {air['rejected_by_gate_or_error'] or 'none'}; on face samples: {hf['rejected_by_gate']}.",
        "- Small sets (n <= 20) are indicative only; confidence intervals are 95% Wilson intervals.",
        "",
    ]
    return "\n".join(lines)


def main() -> int:
    if client.get("/ready").status_code != 200:
        print(f"{URL}/ready is not 200 -- start the inference service with every engine loaded first.")
        return 2
    t0 = time.perf_counter()
    res = {"generated_at": time.strftime("%Y-%m-%d %H:%M"), "service": URL}
    for name, fn in (("dr", eval_dr), ("amd_small", eval_amd_small), ("cataract", eval_cataract), ("airogs", eval_airogs)):
        t = time.perf_counter()
        res[name] = fn()
        print(f"{name}: done in {time.perf_counter() - t:.0f}s", flush=True)
    res["seconds"] = round(time.perf_counter() - t0)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(res, indent=2, ensure_ascii=False, default=float), encoding="utf-8")
    keys = sorted({k for r in rows for k in r})
    with open(OUT / "per_image.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=keys)
        w.writeheader()
        w.writerows(rows)
    report = write_report(res)
    (OUT / "report.md").write_text(report, encoding="utf-8")
    print(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
