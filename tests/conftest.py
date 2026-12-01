"""Shared fixtures: the real FastAPI app with every engine swapped for a fast
fake, so the suite runs in seconds without a GPU, model weights or torch."""
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from inference.core import settings
from inference.main import app
from inference.runtime import engines as registry

API_KEY = "test-key"
AUTH = {"X-API-Key": API_KEY}


def image(name: str = "eye.jpg", data: bytes = b"\xff\xd8fake-jpeg") -> dict:
    return {"file": (name, data, "image/jpeg")}


class Recorder:
    """Base for fakes: remembers every call and the temp path it saw."""

    def __init__(self):
        self.calls: list[tuple] = []

    def _record(self, method: str, *args):
        self.calls.append((method, *args))
        for a in args:
            if isinstance(a, Path):
                assert a.exists(), "engine must receive a temp file that still exists"


class FakeGate(Recorder):
    """Passes whatever kind the endpoint expects, unless `verdict` forces
    a different prediction (-> the endpoint must 422)."""

    def __init__(self):
        super().__init__()
        self.verdict: str | None = None  # force a prediction

    def check(self, path: Path, expected: str) -> dict:
        self._record("check", path, expected)
        predicted = self.verdict or expected
        return {"passed": predicted == expected, "predicted": predicted}


class FakeQuality(Recorder):
    def __init__(self):
        super().__init__()
        self.level = "good"

    def check(self, path: Path, gate_mode: str | None) -> dict:
        self._record("check", path, gate_mode)
        return {
            "label": self.level,
            "level": self.level,
            "probs": {"good": 0.8, "usable": 0.15, "reject": 0.05},
            "gate_mode": gate_mode or "fail_open",
            "blocked": False,
        }


class FakeDr(Recorder):
    def __init__(self):
        super().__init__()
        self.delay = 0.0
        self.error: Exception | None = None

    def predict(self, path: Path) -> dict:
        self._record("predict", path)
        if self.delay:
            time.sleep(self.delay)
        if self.error:
            raise self.error
        return {"grade": 2, "score": 1.8, "backbone_scores": {"inception_v4": 1.7}, "per_fold_scores": {"inception_v4": [1.7]}}

    def explain(self, path: Path) -> dict:
        self._record("explain", path)
        if self.delay:
            time.sleep(self.delay)
        return {"heatmap_png": "data:image/png;base64,AAAA"}


class FakeMultiDisease(Recorder):
    def predict(self, path: Path) -> dict:
        self._record("predict", path)
        return {
            "top_label": "normal", "top_prob": 0.7,
            "top3": [{"label": "normal", "prob": 0.7}, {"label": "amd", "prob": 0.2}, {"label": "other", "prob": 0.1}],
            "probs": {"normal": 0.7, "amd": 0.2, "other": 0.1},
            "model_version": "test", "is_experimental": True,
        }


class FakeGlaucoma(Recorder):
    def predict(self, path: Path) -> dict:
        self._record("predict", path)
        return {"label": "normal", "prob_glaucoma": 0.2, "optic_disc_center": {"x": 0.6, "y": 0.5},
                "model_version": "test", "is_experimental": True}


class FakeAmd(Recorder):
    def predict(self, path: Path) -> dict:
        self._record("predict", path)
        return {"label": "normal", "prob_amd": 0.1, "model_version": "test", "is_experimental": True}


class FakeCataract(Recorder):
    @staticmethod
    def _eye(side: str) -> dict:
        return {"side": side, "label": "normal", "prob_cataract": 0.1, "eye_crop_applied": side != "whole"}

    def _response(self, results: list[dict]) -> dict:
        return {**results[0], "model_version": "test", "is_experimental": True, "results": results}

    def detect_crop(self, path: Path) -> dict:
        self._record("detect_crop", path)
        crops = [{"side": "image_left", "cropped_png": "L"}, {"side": "image_right", "cropped_png": "R"}]
        return {"cropped_png": "L", "eye_crop_applied": True, "crops": crops}

    def predict(self, path: Path, side: str) -> dict:
        self._record("predict", path, side)
        sides = ["image_left", "image_right"] if side == "both" else [side]
        return self._response([self._eye(s) for s in sides])

    def predict_precropped(self, path: Path, eye_crop_applied: bool, side: str) -> dict:
        self._record("predict_precropped", path, eye_crop_applied, side)
        return self._response([{**self._eye(side), "eye_crop_applied": eye_crop_applied}])


@pytest.fixture
def fakes() -> dict[str, Recorder]:
    return {
        "dr": FakeDr(),
        "quality": FakeQuality(),
        "multidisease": FakeMultiDisease(),
        "glaucoma": FakeGlaucoma(),
        "amd": FakeAmd(),
        "cataract": FakeCataract(),
        "modality_gate": FakeGate(),
    }


@pytest.fixture
def make_client(monkeypatch, fakes):
    """Builds a started TestClient. `broken` engines raise while loading;
    `enabled` restricts INFERENCE_ENGINES; other kwargs override settings."""
    clients: list[TestClient] = []

    def factory(*, broken: tuple[str, ...] = (), enabled: tuple[str, ...] | None = None,
                api_key: str | None = API_KEY, timeout: int = 30, concurrency: int = 2) -> TestClient:
        for name, fake in fakes.items():
            if name in broken:
                def fail(name=name):
                    raise RuntimeError(f"{name} checkpoint missing")
                monkeypatch.setitem(registry.ENGINE_FACTORIES, name, fail)
            else:
                monkeypatch.setitem(registry.ENGINE_FACTORIES, name, lambda fake=fake: fake)
        monkeypatch.setattr(settings, "API_KEY", api_key)
        monkeypatch.setattr(settings, "ENABLED_ENGINES", enabled or settings.ENGINE_NAMES)
        monkeypatch.setattr(settings, "TIMEOUT_SECONDS", timeout)
        monkeypatch.setattr(settings, "MAX_CONCURRENCY", concurrency)
        client = TestClient(app)
        client.__enter__()
        clients.append(client)
        return client

    yield factory
    for c in clients:
        c.__exit__(None, None, None)


@pytest.fixture
def client(make_client) -> TestClient:
    return make_client()
