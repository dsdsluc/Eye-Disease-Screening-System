"""Processing-time measurement under ONE controlled setup (reviewer note 4.5).

Two parts, run back to back on the same machine, same software, same photos:

1. Stages (in-process, models loaded once and warmed up, no HTTP):
       modality gate (CLIP) | quality (QuickQual) | DR ensemble | DR Grad-CAM
   timed separately per photo, so "how much do the gates add" is a measured
   number (gate + quality time on top of DR alone), not an inference from
   two runs taken under different conditions.

2. End-to-end over HTTP against the running service (needs it started; run
   with --http-only after starting it): POST /predict with and without the
   quality step (?skip_quality=true; the modality gate always runs), at
   concurrency 1 and 2. Includes multipart upload over loopback and the temp
   file write; EXCLUDES the browser, the internet, Cloudinary and the LLM.

    .venv\\Scripts\\python.exe scripts\\benchmark_latency.py            (service stopped)
    .venv\\Scripts\\python.exe scripts\\benchmark_latency.py --http-only (service running)

Output: data/evaluation/latency.json + latency.md (merged across both runs).
"""
import argparse
import concurrent.futures as cf
import json
import os
import platform
import sys
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

OUT = ROOT / "data" / "evaluation"
IMAGES = sorted((ROOT / "test_images").glob("*/*.png"))  # 20 APTOS photos, 4 per grade
REPEATS = 5   # passes over the 20 photos -> 100 timings per stage
WARMUP = 3


def summary(xs: list[float]) -> dict:
    a = np.array(xs) * 1000
    return {"n": int(len(a)), "median_ms": float(np.median(a)), "p10_ms": float(np.percentile(a, 10)),
            "p90_ms": float(np.percentile(a, 90)), "min_ms": float(a.min()), "max_ms": float(a.max())}


def environment() -> dict:
    import torch

    return {
        "cpu": platform.processor(), "os": platform.platform(), "python": platform.python_version(),
        "torch": torch.__version__, "cuda": torch.version.cuda,
        "gpu": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
        "images": f"{len(IMAGES)} photos from test_images/ (APTOS, 4 per grade)",
    }


def run_stages() -> dict:
    import torch

    from inference.gates.modality_gate import ModalityGate
    from inference.gates.quality.engine import QualityEngine
    from inference.models.dr.engine import InferenceEngine

    print("loading engines ...")
    gate, quality, dr = ModalityGate(), QualityEngine(), InferenceEngine()
    stages = {
        "modality_gate": lambda p: gate.check(p, "fundus"),
        "quality": lambda p: quality.check(p, "fail_open"),
        "dr_predict": dr.predict,
        "dr_explain": dr.explain,
    }
    for fn in stages.values():  # warm-up: cuDNN autotune, lazy inits -- not timed
        for p in IMAGES[:WARMUP]:
            fn(p)
    times: dict[str, list[float]] = {k: [] for k in stages}
    per_photo_total: list[float] = []
    for rep in range(REPEATS):
        for p in IMAGES:
            row = {}
            for name, fn in stages.items():
                if torch.cuda.is_available():
                    torch.cuda.synchronize()
                t = time.perf_counter()
                fn(p)
                if torch.cuda.is_available():
                    torch.cuda.synchronize()
                row[name] = time.perf_counter() - t
                times[name].append(row[name])
            per_photo_total.append(row["modality_gate"] + row["quality"] + row["dr_predict"])
        print(f"  pass {rep + 1}/{REPEATS}")
    res = {k: summary(v) for k, v in times.items()}
    res["predict_pipeline (gate+quality+dr)"] = summary(per_photo_total)
    gates = np.array(times["modality_gate"]) + np.array(times["quality"])
    res["gate_overhead_share"] = float(np.median(gates / np.array(per_photo_total)))
    return res


def run_http(url: str, key: str | None) -> dict:
    import httpx

    headers = {"X-API-Key": key} if key else {}
    out = {}
    with httpx.Client(base_url=url, headers=headers, timeout=120) as client:
        def call(p: Path, skip: bool) -> float:
            data = p.read_bytes()
            t = time.perf_counter()
            r = client.post("/predict", params={"skip_quality": str(skip).lower()},
                            files={"file": (p.name, data, "image/png")})
            dt = time.perf_counter() - t
            r.raise_for_status()
            return dt

        for p in IMAGES[:WARMUP]:
            call(p, False)
        for skip in (False, True):
            for conc in (1, 2):
                jobs = [p for _ in range(REPEATS) for p in IMAGES]
                t0 = time.perf_counter()
                with cf.ThreadPoolExecutor(conc) as pool:
                    lat = list(pool.map(lambda p: call(p, skip), jobs))
                wall = time.perf_counter() - t0
                name = f"/predict {'gate only' if skip else 'gate+quality'} concurrency={conc}"
                out[name] = {**summary(lat), "throughput_img_per_s": len(jobs) / wall}
                print(f"  {name}: median {out[name]['median_ms']:.0f} ms")
    return out


def write(res: dict) -> None:
    (OUT / "latency.json").write_text(json.dumps(res, indent=2), encoding="utf-8")
    env = res.get("environment", {})
    L = ["# Thời gian xử lý (đo trong một điều kiện thống nhất)", "",
         f"Phần cứng / phần mềm: GPU {env.get('gpu')}, CPU {env.get('cpu')}, {env.get('os')}, "
         f"Python {env.get('python')}, PyTorch {env.get('torch')} (CUDA {env.get('cuda')}).", "",
         f"Ảnh thử: {env.get('images')}; mỗi phép đo lặp {REPEATS} lượt → n lần đo ghi trong bảng; "
         f"{WARMUP} ảnh khởi động không tính. Mô hình đã nạp sẵn vào VRAM trước khi đo.", ""]
    if "stages" in res:
        L += ["## Từng bước (trong tiến trình, không HTTP, không mạng, không LLM)", "",
              "| Bước | n | Trung vị (ms) | p10–p90 (ms) | min–max (ms) |", "|---|---|---|---|---|"]
        for k, v in res["stages"].items():
            if isinstance(v, dict):
                L.append(f"| {k} | {v['n']} | {v['median_ms']:.0f} | {v['p10_ms']:.0f}–{v['p90_ms']:.0f} | {v['min_ms']:.0f}–{v['max_ms']:.0f} |")
        L += ["", f"Cổng loại ảnh + cổng chất lượng chiếm trung vị {res['stages']['gate_overhead_share'] * 100:.0f}% "
              "thời gian của chuỗi /predict (gate + quality + DR) trên cùng ảnh, cùng lần đo.", ""]
    if "http" in res:
        L += ["## Đầu-cuối qua HTTP (localhost; có tải ảnh lên, KHÔNG có Internet, Cloudinary, LLM)", "",
              "| Gọi | n | Trung vị (ms) | p10–p90 (ms) | min–max (ms) | Thông lượng (ảnh/s) |", "|---|---|---|---|---|---|"]
        for k, v in res["http"].items():
            L.append(f"| {k} | {v['n']} | {v['median_ms']:.0f} | {v['p10_ms']:.0f}–{v['p90_ms']:.0f} | "
                     f"{v['min_ms']:.0f}–{v['max_ms']:.0f} | {v['throughput_img_per_s']:.2f} |")
        L += ["", "`gate only` = `?skip_quality=true` (cổng loại ảnh CLIP vẫn chạy); dịch vụ chạy 1 worker, "
              "INFERENCE_MAX_CONCURRENCY mặc định 2, mô hình DR khoá tuần tự nên concurrency 2 chủ yếu chồng phần I/O.", ""]
    (OUT / "latency.md").write_text("\n".join(L), encoding="utf-8")


def main() -> None:
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env", override=False)
    ap = argparse.ArgumentParser()
    ap.add_argument("--http-only", action="store_true")
    ap.add_argument("--url", default=os.environ.get("INFERENCE_URL", "http://127.0.0.1:8000"))
    args = ap.parse_args()
    path = OUT / "latency.json"
    res = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    res["environment"] = environment()
    if args.http_only:
        res["http"] = run_http(args.url, os.environ.get("INFERENCE_API_KEY"))
    else:
        res["stages"] = run_stages()
    write(res)
    print(f"wrote {OUT / 'latency.md'}")


if __name__ == "__main__":
    main()
