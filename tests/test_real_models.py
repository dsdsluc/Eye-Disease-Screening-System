"""End-to-end with the REAL models (reviewer note 5.1) -- the rest of the
suite swaps every engine for a fake, which proves routing and error
handling but says nothing about the models. These load the actual
checkpoints (GPU, ~6 GB VRAM, ~1 min startup) and send real photos through
the real app: modality gate -> quality -> model -> response.

Skipped unless asked for, and the inference service must be stopped (both
won't fit in VRAM):

    set FUNDAS_REAL_MODELS=1 && .venv\\Scripts\\python.exe -m pytest tests\\test_real_models.py

These are smoke tests on a handful of photos, NOT an accuracy evaluation
(see scripts/evaluate_models.py and scripts/evaluate_dr_external.py).
"""
import os
from pathlib import Path

import pytest

pytestmark = pytest.mark.skipif(
    os.environ.get("FUNDAS_REAL_MODELS") != "1", reason="set FUNDAS_REAL_MODELS=1 to run against the real models"
)

ROOT = Path(__file__).resolve().parent.parent
DR_IMAGES = {g: sorted((ROOT / "test_images").glob(f"{g}_*/*.png"))[0] for g in range(5)}
AIROGS = ROOT / "data" / "glaucoma_validation_raw" / "eyepac-light-v2-512-jpg" / "test"
FACE = sorted((ROOT / "data" / "cataract_face_samples").glob("*.jpg"))[0]
CATARACT = sorted(p for p in (ROOT / "cataract_test").iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png"})


@pytest.fixture(scope="module")
def real():
    from fastapi.testclient import TestClient

    from inference.core import settings
    from inference.main import app

    headers = {"X-API-Key": settings.API_KEY} if settings.API_KEY else {}
    with TestClient(app) as c:  # runs the lifespan -> loads every real engine
        c.headers.update(headers)
        yield c


def post(client, path: str, image: Path, **params):
    with open(image, "rb") as fh:
        return client.post(path, params=params, files={"file": (image.name, fh, "image/jpeg")})


def test_all_engines_loaded(real):
    r = real.get("/ready")
    assert r.status_code == 200, r.text


@pytest.mark.parametrize("grade", range(5))
def test_dr_grades_a_real_photo_within_one_grade(real, grade):
    r = post(real, "/predict", DR_IMAGES[grade])
    assert r.status_code == 200, r.text
    body = r.json()
    assert abs(body["grade"] - grade) <= 1
    assert len(body["per_fold_scores"]) == 4 and all(len(v) == 5 for v in body["per_fold_scores"].values())
    assert body["quality"]["level"] in {"good", "usable", "reject"}


def test_dr_explain_returns_png_heatmap(real):
    r = post(real, "/explain", DR_IMAGES[3])
    assert r.status_code == 200, r.text
    assert r.json()["heatmap_png"].startswith("data:image/png;base64,")


def test_face_photo_is_refused_by_fundus_endpoints(real):
    for path in ("/predict", "/glaucoma-screen", "/screen"):
        r = post(real, path, FACE)
        assert r.status_code == 422, (path, r.text)
        assert "đáy mắt" in r.json()["detail"]


def test_screen_runs_every_fundus_task_on_one_photo(real):
    r = post(real, "/screen", DR_IMAGES[2], services="dr,glaucoma,multidisease,amd")
    assert r.status_code == 200, r.text
    body = r.json()
    for task in ("dr", "glaucoma", "multidisease", "amd"):
        assert body[task] is not None, (task, body.get("errors"))


@pytest.mark.skipif(not AIROGS.exists(), reason="AIROGS test split not downloaded")
def test_glaucoma_scores_referable_eyes_higher_on_average(real):
    rg = sorted((AIROGS / "RG").glob("*.jpg"))[:5]
    nrg = sorted((AIROGS / "NRG").glob("*.jpg"))[:5]
    p_rg = [post(real, "/glaucoma-screen", p).json()["prob_glaucoma"] for p in rg]
    p_nrg = [post(real, "/glaucoma-screen", p).json()["prob_glaucoma"] for p in nrg]
    assert sum(p_rg) / len(p_rg) > sum(p_nrg) / len(p_nrg)


def test_fundus_photo_is_refused_by_cataract_endpoint(real):
    r = post(real, "/cataract-screen", DR_IMAGES[0])
    assert r.status_code == 422, r.text


@pytest.mark.skipif(not CATARACT, reason="cataract_test/ empty")
def test_cataract_classifies_an_eye_photo(real):
    r = post(real, "/cataract-screen", CATARACT[0])
    assert r.status_code == 200, r.text
    assert 0.0 <= r.json()["prob_cataract"] <= 1.0
