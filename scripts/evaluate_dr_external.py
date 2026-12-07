"""DR on INDEPENDENT test sets: every single model vs. the ensembles, same
images, same preprocessing (reviewer note 2.1/2.3).

Why: the 20 APTOS photos in test_images/ overlap the data the fold models
were trained/validated on, so the 0.95 QWK there only shows the pipeline
runs. Here the images come from datasets the models never saw (IDRiD,
Messidor-2) and NOTHING is tuned on them -- weights, thresholds and
checkpoints are the ones already shipped in config/ and models/:

    config/ensemble/best_weights.npy      chosen on APTOS (out-of-fold)
    config/ensemble/best_thresholds.npy   chosen on APTOS (out-of-fold, QWK)
    models/<backbone>/fold_k_best.pth     checkpoint with best val QWK of fold k,
                                          each carries its own val thresholds

Methods compared (every one scored on the SAME images):
    single  <backbone>/fold<k>   one network, its own checkpoint thresholds
    backbone <backbone>          mean of that backbone's 5 folds
    ensemble mean                plain mean of the 4 backbones
    ensemble weighted            BEST_WEIGHTS -- what the deployed system does
Each with two threshold sets: the shipped tuned ones and plain rounding
(0.5/1.5/2.5/3.5, tuned on nothing) -- so a difference can't come from
threshold tuning alone.

    .venv\\Scripts\\python.exe scripts\\evaluate_dr_external.py --download
    .venv\\Scripts\\python.exe scripts\\evaluate_dr_external.py

Stop the inference service first (this loads the 20 models itself; both
won't fit the 8GB card). Scores are cached per dataset, so a rerun only
recomputes the metrics.

Outputs (data/evaluation/dr_external/):
    scores_<dataset>.csv   20 raw fold scores per image + true grade
    results.json           every metric + confusion matrices + paired CIs
    report.md              tables for the thesis
"""
import argparse
import csv
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from sklearn.metrics import cohen_kappa_score, confusion_matrix, roc_auc_score

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from inference.core.config import BACKBONES, BEST_THRESHOLDS, BEST_WEIGHTS, NUM_FOLDS, fold_checkpoint_path  # noqa: E402

EXT = ROOT / "data" / "dr_external"
OUT = ROOT / "data" / "evaluation" / "dr_external"
ROUNDING = np.array([0.5, 1.5, 2.5, 3.5])
N_BOOT = 2000
RNG = np.random.default_rng(0)

KAGGLE = {
    "idrid": ["mariaherrerot/idrid-dataset"],
    "messidor2": ["mariaherrerot/messidor2preprocess", "google-brain/messidor2-dr-grades"],
}


# --- datasets ----------------------------------------------------------------

def load_idrid() -> list[tuple[Path, int]]:
    """IDRiD (Indian Diabetic Retinopathy Image Dataset, Nanded, Kowa
    camera) -- Kaggle mirror with 455 graded photos (train + test)."""
    root = EXT / "idrid"
    images = {p.stem: p for p in root.rglob("*.jpg")}
    out = []
    with open(root / "idrid_labels.csv", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            if row["id_code"] in images and row["diagnosis"].strip() != "":
                out.append((images[row["id_code"]], int(row["diagnosis"])))
    return out


def load_messidor2() -> list[tuple[Path, int]]:
    """Messidor-2 (France, Topcon TRC NW6), grades from the Google Brain
    adjudication (Krause et al. 2018); ungradable photos are dropped."""
    root = EXT / "messidor2"
    images = {p.name.lower(): p for p in root.rglob("*") if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".tif"}}
    stems = {p.stem.lower(): p for p in images.values()}
    out = []
    with open(next(root.rglob("messidor_data.csv")), encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            if row.get("adjudicated_gradable", "1").strip() != "1" or row["adjudicated_dr_grade"].strip() == "":
                continue
            name = row["image_id"].lower()
            path = images.get(name) or stems.get(Path(name).stem)
            if path:
                out.append((path, int(float(row["adjudicated_dr_grade"]))))
    return out


DATASETS = {"idrid": load_idrid, "messidor2": load_messidor2}


def download() -> None:
    kaggle = ROOT / ".venv" / "Scripts" / "kaggle.exe"
    for name, refs in KAGGLE.items():
        for ref in refs:
            (EXT / name).mkdir(parents=True, exist_ok=True)
            subprocess.run([str(kaggle), "datasets", "download", "-d", ref, "-p", str(EXT / name), "--unzip", "-q"], check=True)


# --- scoring -------------------------------------------------------------------

COLUMNS = [f"{b}/fold{k}" for b in BACKBONES for k in range(NUM_FOLDS)]


def score_dataset(name: str, items: list[tuple[Path, int]], engine) -> Path:
    path = OUT / f"scores_{name}.csv"
    done = set()
    if path.exists():
        with open(path, encoding="utf-8") as fh:
            done = {r["image"] for r in csv.DictReader(fh)}
    todo = [(p, g) for p, g in items if p.name not in done]
    if not todo:
        return path
    new = not path.exists()
    with open(path, "a", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        if new:
            w.writerow(["image", "true_grade", *COLUMNS, "seconds"])
        t_all = time.perf_counter()
        for i, (p, g) in enumerate(todo, 1):
            t = time.perf_counter()
            try:
                r = engine.predict(p)
            except Exception as e:  # unreadable photo -> skipped, counted in the report
                print(f"  skip {p.name}: {e}")
                continue
            folds = [s for b in BACKBONES for s in r["per_fold_scores"][b]]
            w.writerow([p.name, g, *[f"{s:.5f}" for s in folds], f"{time.perf_counter() - t:.3f}"])
            if i % 50 == 0:
                fh.flush()
                rate = i / (time.perf_counter() - t_all)
                print(f"  {name}: {i}/{len(todo)}  ({rate:.1f} img/s)")
    return path


def read_scores(path: Path) -> tuple[np.ndarray, np.ndarray, list[str]]:
    with open(path, encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    y = np.array([int(r["true_grade"]) for r in rows])
    s = np.array([[float(r[c]) for c in COLUMNS] for r in rows])  # (n, 20)
    return y, s, [r["image"] for r in rows]


def fold_thresholds() -> dict[str, np.ndarray]:
    import torch

    out = {}
    for b in BACKBONES:
        for k in range(NUM_FOLDS):
            ck = torch.load(fold_checkpoint_path(b, k), map_location="cpu", weights_only=False, mmap=True)
            out[f"{b}/fold{k}"] = np.asarray(ck["thresholds"], dtype=float)
    return out


# --- metrics -------------------------------------------------------------------

def to_grade(score: np.ndarray, thresholds: np.ndarray) -> np.ndarray:
    return (score[:, None] >= np.asarray(thresholds)[None, :]).sum(1)


def qwk(y, p) -> float:
    return float(cohen_kappa_score(y, p, weights="quadratic", labels=[0, 1, 2, 3, 4]))


def metrics(y: np.ndarray, score: np.ndarray, thresholds: np.ndarray) -> dict:
    p = to_grade(score, thresholds)
    ref_true, ref_pred = y >= 2, p >= 2  # referable DR = moderate or worse
    tp = int((ref_true & ref_pred).sum()); fn = int((ref_true & ~ref_pred).sum())
    tn = int((~ref_true & ~ref_pred).sum()); fp = int((~ref_true & ref_pred).sum())
    return {
        "qwk": qwk(y, p),
        "accuracy": float((p == y).mean()),
        "within_one": float((np.abs(p - y) <= 1).mean()),
        "referable_sensitivity": tp / (tp + fn) if tp + fn else None,
        "referable_specificity": tn / (tn + fp) if tn + fp else None,
        "referable_auc": float(roc_auc_score(ref_true, score)) if 0 < ref_true.sum() < len(y) else None,
        "confusion": confusion_matrix(y, p, labels=[0, 1, 2, 3, 4]).tolist(),
    }


def boot_ci(y, preds: np.ndarray) -> tuple[float, float]:
    n = len(y)
    vals = []
    for _ in range(N_BOOT):
        i = RNG.integers(0, n, n)
        vals.append(qwk(y[i], preds[i]))
    return float(np.percentile(vals, 2.5)), float(np.percentile(vals, 97.5))


def paired_diff(y, pa: np.ndarray, pb: np.ndarray) -> dict:
    """QWK(a) - QWK(b) on the same bootstrap resamples."""
    n = len(y)
    d = []
    for _ in range(N_BOOT):
        i = RNG.integers(0, n, n)
        d.append(qwk(y[i], pa[i]) - qwk(y[i], pb[i]))
    return {"diff": qwk(y, pa) - qwk(y, pb), "ci95": [float(np.percentile(d, 2.5)), float(np.percentile(d, 97.5))]}


def evaluate(y: np.ndarray, s: np.ndarray, fold_thr: dict[str, np.ndarray]) -> dict:
    by_backbone = {b: s[:, i * NUM_FOLDS:(i + 1) * NUM_FOLDS].mean(1) for i, b in enumerate(BACKBONES)}
    mean_ens = np.mean([by_backbone[b] for b in BACKBONES], axis=0)
    weighted = np.sum([by_backbone[b] * w for b, w in zip(BACKBONES, BEST_WEIGHTS)], axis=0)

    methods: dict[str, tuple[str, np.ndarray, np.ndarray]] = {}  # name -> (kind, score, tuned thresholds)
    for j, col in enumerate(COLUMNS):
        methods[f"single {col}"] = ("single", s[:, j], fold_thr[col])
    for b in BACKBONES:
        methods[f"backbone {b}"] = ("backbone", by_backbone[b], BEST_THRESHOLDS)
    methods["ensemble mean"] = ("ensemble", mean_ens, BEST_THRESHOLDS)
    methods["ensemble weighted (deployed)"] = ("ensemble", weighted, BEST_THRESHOLDS)

    res = {"n": int(len(y)), "class_counts": {g: int((y == g).sum()) for g in range(5)}, "methods": {}}
    for name, (kind, score, thr) in methods.items():
        res["methods"][name] = {
            "kind": kind,
            "tuned_thresholds": [float(t) for t in thr],
            "tuned": metrics(y, score, thr),
            "rounding": metrics(y, score, ROUNDING),
        }

    singles = [k for k, v in res["methods"].items() if v["kind"] == "single"]
    single_q = np.array([res["methods"][k]["tuned"]["qwk"] for k in singles])
    best_single = singles[int(single_q.argmax())]
    res["single_summary"] = {
        "best": best_single, "worst": singles[int(single_q.argmin())],
        "qwk_mean": float(single_q.mean()), "qwk_min": float(single_q.min()), "qwk_max": float(single_q.max()),
        "note": "best/worst single is picked ON THIS TEST SET -- an optimistic reference, not a model one could have chosen in advance",
    }

    deployed = "ensemble weighted (deployed)"
    key = [best_single, *[f"backbone {b}" for b in BACKBONES], "ensemble mean", deployed]
    for k in key:
        _, score, thr = methods[k]
        res["methods"][k]["tuned"]["qwk_ci95"] = boot_ci(y, to_grade(score, thr))
    pw = to_grade(methods[deployed][1], BEST_THRESHOLDS)
    res["paired_vs_deployed"] = {
        k: paired_diff(y, pw, to_grade(methods[k][1], methods[k][2]))
        for k in [best_single, "ensemble mean", *[f"backbone {b}" for b in BACKBONES]]
    }
    # Median single model too (the fair "one network" reference).
    med = singles[int(np.argsort(single_q)[len(single_q) // 2])]
    res["single_summary"]["median"] = med
    res["paired_vs_deployed"][med] = paired_diff(y, pw, to_grade(methods[med][1], methods[med][2]))
    return res


# --- report --------------------------------------------------------------------

def fmt(x, nd=3):
    return "—" if x is None else f"{x:.{nd}f}"


def write_report(all_res: dict, timing: dict) -> None:
    L = ["# DR — đánh giá trên tập độc lập (mô hình đơn vs ensemble)", "",
         "Sinh bởi `scripts/evaluate_dr_external.py`. Không tham số nào (trọng số, ngưỡng, checkpoint) được "
         "chọn trên các tập này: tất cả lấy nguyên từ `config/ensemble/` và `models/` (chọn trên APTOS).",
         "", "- **tuned**: ngưỡng đã tối ưu sẵn (mô hình đơn: ngưỡng lưu trong checkpoint fold; backbone/ensemble: "
         "`best_thresholds.npy`).", "- **rounding**: ngưỡng 0,5/1,5/2,5/3,5 — không tối ưu trên dữ liệu nào.",
         "- Referable DR = mức ≥ 2. CI 95% bằng bootstrap " f"{N_BOOT} lần.",
         "- Mô hình đơn tốt nhất/kém nhất được chọn TRÊN CHÍNH tập test → chỉ là mốc tham chiếu lạc quan.", ""]
    for ds, r in all_res.items():
        m = r["methods"]
        L += [f"## {ds} (n = {r['n']})", "", "Số ảnh theo mức: " + ", ".join(f"mức {g}: {c}" for g, c in r["class_counts"].items()), ""]
        if ds in timing:
            L += [f"Thời gian engine DR mỗi ảnh (đọc + cắt ảnh gốc + 20 mạng; mô hình đã nạp sẵn; phụ thuộc "
                  f"kích thước ảnh gốc của bộ dữ liệu — xem scripts/benchmark_latency.py cho phép đo có kiểm soát): trung vị {timing[ds]['median']:.3f}s/ảnh, "
                  f"p10–p90 {timing[ds]['p10']:.3f}–{timing[ds]['p90']:.3f}s, n = {timing[ds]['n']}.", ""]
        ss = r["single_summary"]
        L += [f"20 mô hình đơn (ngưỡng tuned): QWK trung bình {ss['qwk_mean']:.3f}, thấp nhất {ss['qwk_min']:.3f} "
              f"({ss['worst']}), cao nhất {ss['qwk_max']:.3f} ({ss['best']}).", ""]
        L += ["| Phương pháp | QWK (tuned) | CI 95% | Acc | ±1 mức | Sens ref. | Spec ref. | AUC ref. | QWK (rounding) |",
              "|---|---|---|---|---|---|---|---|---|"]
        rows = [ss["best"], ss["median"], ss["worst"], *[f"backbone {b}" for b in BACKBONES], "ensemble mean", "ensemble weighted (deployed)"]
        for k in rows:
            t, rd = m[k]["tuned"], m[k]["rounding"]
            ci = t.get("qwk_ci95")
            tag = " *(tốt nhất)*" if k == ss["best"] else " *(trung vị)*" if k == ss["median"] else " *(kém nhất)*" if k == ss["worst"] else ""
            L.append(f"| {k}{tag} | {fmt(t['qwk'])} | {f'{ci[0]:.3f}–{ci[1]:.3f}' if ci else '—'} | {fmt(t['accuracy'])} | "
                     f"{fmt(t['within_one'])} | {fmt(t['referable_sensitivity'])} | {fmt(t['referable_specificity'])} | "
                     f"{fmt(t['referable_auc'])} | {fmt(rd['qwk'])} |")
        L += ["", "Chênh lệch QWK (ensemble có trọng số − phương pháp khác), bootstrap ghép cặp:", "",
              "| So với | ΔQWK | CI 95% |", "|---|---|---|"]
        for k, d in r["paired_vs_deployed"].items():
            L.append(f"| {k} | {d['diff']:+.3f} | {d['ci95'][0]:+.3f} – {d['ci95'][1]:+.3f} |")
        L += ["", "CI chứa 0 → chưa đủ bằng chứng nói ensemble tốt hơn phương pháp đó trên tập này.", ""]
        for k in [ss["median"], "ensemble mean", "ensemble weighted (deployed)"]:
            cm = m[k]["tuned"]["confusion"]
            L += [f"Ma trận nhầm lẫn 5×5 — {k} (hàng = nhãn thật, cột = dự đoán):", "",
                  "| thật \\ dự đoán | 0 | 1 | 2 | 3 | 4 |", "|---|---|---|---|---|---|"]
            L += [f"| {g} | " + " | ".join(str(v) for v in row) + " |" for g, row in enumerate(cm)]
            L.append("")
    L += ["## Giới hạn", "",
          "- Nguồn ảnh huấn luyện của các checkpoint được giả định là APTOS 2019; nếu checkpoint từng thấy IDRiD/Messidor-2 "
          "thì kết quả này không còn độc lập.",
          "- Nhãn IDRiD/Messidor-2 theo thang ICDR nhưng do nhóm chuyên gia khác chấm → lệch nhãn giữa nguồn là một phần sai số.",
          "- Bản Kaggle của IDRiD có 455 ảnh (không đủ 516 ảnh gốc); Messidor-2 bỏ ảnh không chấm được.",
          "- Đây là kiểm thử hồi cứu trên dữ liệu công khai, không phải đánh giá lâm sàng."]
    (OUT / "report.md").write_text("\n".join(L) + "\n", encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--download", action="store_true")
    ap.add_argument("--datasets", nargs="*", default=list(DATASETS))
    args = ap.parse_args()
    if args.download:
        download()
    OUT.mkdir(parents=True, exist_ok=True)

    items = {}
    for ds in args.datasets:
        try:
            items[ds] = DATASETS[ds]()
        except (StopIteration, FileNotFoundError) as e:
            print(f"{ds}: not downloaded ({e}) -- skipped")
            continue
        print(f"{ds}: {len(items[ds])} labelled images")

    engine = None
    for ds, it in items.items():
        cached = OUT / f"scores_{ds}.csv"
        n_cached = sum(1 for _ in open(cached, encoding="utf-8")) - 1 if cached.exists() else 0
        if n_cached < len(it):
            if engine is None:
                from inference.models.dr.engine import InferenceEngine
                print("loading the 20 DR models ...")
                engine = InferenceEngine()
                engine.predict(it[0][0])  # warm-up (cuDNN autotune) -- not timed
            score_dataset(ds, it, engine)

    fold_thr = fold_thresholds()
    all_res, timing = {}, {}
    for ds in items:
        path = OUT / f"scores_{ds}.csv"
        y, s, _ = read_scores(path)
        all_res[ds] = evaluate(y, s, fold_thr)
        with open(path, encoding="utf-8") as fh:
            secs = np.array([float(r["seconds"]) for r in csv.DictReader(fh)])
        timing[ds] = {"n": int(len(secs)), "median": float(np.median(secs)),
                      "p10": float(np.percentile(secs, 10)), "p90": float(np.percentile(secs, 90))}
        w = all_res[ds]["methods"]["ensemble weighted (deployed)"]["tuned"]
        print(f"{ds}: n={len(y)}  deployed QWK={w['qwk']:.3f}  single mean={all_res[ds]['single_summary']['qwk_mean']:.3f}")

    (OUT / "results.json").write_text(json.dumps({"datasets": all_res, "timing": timing}, indent=2), encoding="utf-8")
    write_report(all_res, timing)
    print(f"wrote {OUT / 'report.md'}")


if __name__ == "__main__":
    main()
