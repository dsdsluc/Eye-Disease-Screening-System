"""Concurrency regression check against a RUNNING inference service with the
real models (needs the GPU -- not part of the pytest suite).

    .venv\Scripts\python.exe scripts\stress_concurrency.py
    INFERENCE_URL=http://127.0.0.1:8011 .venv\Scripts\python.exe scripts\stress_concurrency.py

Runs /screen on 10 test_images/ photos sequentially to get a baseline, then
every photo 3x in parallel (plus /explain calls mixed in) and fails if any
call errors OR returns a score that differs from the baseline -- races can
corrupt results silently, not only raise. Written after the DR engine's
shared functional_call model was found to break under 2 concurrent calls
(2026-12-01, fixed with a lock in inference/models/dr/engine.py).

Reads INFERENCE_URL (default http://127.0.0.1:8000) and INFERENCE_API_KEY
(env, else the repo-root .env).
"""
import concurrent.futures as cf
import glob
import os
import sys
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env", override=False)
URL = os.environ.get("INFERENCE_URL", "http://127.0.0.1:8000")
KEY = os.environ.get("INFERENCE_API_KEY")

client = httpx.Client(base_url=URL, headers={"X-API-Key": KEY} if KEY else {}, timeout=300)
GRADES = ["0_No_DR", "1_Mild", "2_Moderate", "3_Severe", "4_Proliferative_DR"]
IMAGES = [sorted(glob.glob(str(ROOT / "test_images" / f"{g}*" / "*")))[i] for g in GRADES for i in (0, 1)]


def post(path: str, image: str) -> httpx.Response:
    with open(image, "rb") as fh:
        return client.post(path, files={"file": (Path(image).name, fh, "image/png")})


def screen(image: str) -> tuple[int, dict]:
    r = post("/screen?skip_quality=true", image)
    return r.status_code, r.json()


def signature(body: dict) -> tuple[float, ...]:
    return (body["dr"]["score"], body["multidisease"]["top_prob"], body["glaucoma"]["prob_glaucoma"], body["amd"]["prob_amd"])


def main() -> int:
    if client.get("/ready").status_code != 200:
        print(f"{URL}/ready is not 200 -- start the service with every engine loaded first.")
        return 2

    baseline: dict[str, tuple[float, ...]] = {}
    t0 = time.perf_counter()
    for image in IMAGES:
        status, body = screen(image)
        if status != 200 or body["errors"]:
            print("baseline call failed:", image, status, body)
            return 1
        baseline[image] = signature(body)
    seq = time.perf_counter() - t0
    print(f"baseline: {len(IMAGES)} photos sequentially in {seq:.1f}s ({seq / len(IMAGES):.2f}s/photo)")

    errors = mismatches = 0
    t0 = time.perf_counter()
    with cf.ThreadPoolExecutor(8) as pool:
        screens = {pool.submit(screen, image): image for image in IMAGES * 3}
        explains = [pool.submit(lambda i=image: post("/explain", i).status_code) for image in IMAGES[:6]]
        for fut in cf.as_completed(screens):
            status, body = fut.result()
            image = screens[fut]
            if status != 200 or body["errors"]:
                errors += 1
                print("ERROR", Path(image).name, status, body.get("errors") or body)
            elif any(abs(a - b) > 1e-3 for a, b in zip(signature(body), baseline[image])):
                mismatches += 1
                print("MISMATCH", Path(image).name, signature(body), baseline[image])
        explain_codes = [f.result() for f in explains]
    errors += sum(code != 200 for code in explain_codes)
    print(f"parallel: {len(screens)} /screen + {len(explains)} /explain in {time.perf_counter() - t0:.1f}s "
          f"-> errors={errors} mismatches={mismatches}")
    return 1 if errors or mismatches else 0


if __name__ == "__main__":
    sys.exit(main())
