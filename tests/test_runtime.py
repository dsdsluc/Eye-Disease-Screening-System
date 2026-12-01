"""Startup resilience, auth, upload limits, GPU slots and timeouts."""
import threading
import time

import pytest

from conftest import API_KEY, AUTH, image
from inference.core import settings
from inference.runtime.uploads import MAX_UPLOAD_BYTES


# --- auth ---------------------------------------------------------------------

@pytest.mark.parametrize("headers", [{}, {"X-API-Key": "wrong"}, {"X-API-Key": ""}])
def test_protected_endpoints_need_the_key(client, fakes, headers):
    for path in ["/predict", "/cataract-screen"]:
        assert client.post(path, files=image(), headers=headers).status_code == 401
    assert client.post("/llm/dr-report", json={}, headers=headers).status_code == 401
    assert client.get("/version", headers=headers).status_code == 401
    assert fakes["modality_gate"].calls == []


def test_probes_do_not_need_the_key(client):
    assert client.get("/health").status_code == 200
    assert client.get("/ready").status_code == 200


def test_no_key_configured_means_open(make_client):
    c = make_client(api_key=None)
    assert c.post("/predict", files=image()).status_code == 200


# --- startup / readiness ------------------------------------------------------

def test_ready_when_everything_loaded(client):
    body = client.get("/ready").json()
    assert body["ready"] is True
    assert body["failed"] == [] and body["disabled"] == []
    assert set(body["loaded"]) == set(settings.ENGINE_NAMES)


def test_one_broken_engine_does_not_take_the_service_down(make_client):
    c = make_client(broken=("amd",))
    r = c.get("/ready")
    assert r.status_code == 503
    assert r.json()["failed"] == ["amd"]
    assert c.post("/amd-screen", files=image(), headers=AUTH).status_code == 503
    assert c.post("/predict", files=image(), headers=AUTH).status_code == 200


def test_missing_engine_503s_before_saving_the_upload(make_client, fakes, monkeypatch):
    import inference.runtime.uploads as uploads
    saved = []
    real_save = uploads.save_upload_to_temp

    async def spy(file):
        saved.append(file.filename)
        return await real_save(file)

    monkeypatch.setattr(uploads, "save_upload_to_temp", spy)
    c = make_client(broken=("glaucoma",))
    r = c.post("/glaucoma-screen", files=image(), headers=AUTH)
    assert r.status_code == 503
    assert "glaucoma" in r.json()["detail"]
    assert saved == []


def test_disabled_engines_are_reported_and_503(make_client):
    c = make_client(enabled=("dr", "modality_gate"))
    body = c.get("/ready").json()
    assert body["ready"] is True
    assert "cataract" in body["disabled"]
    r = c.post("/cataract-screen", files=image(), headers=AUTH)
    assert r.status_code == 503
    assert "INFERENCE_ENGINES" in r.json()["detail"]


def test_missing_quality_engine_degrades_to_null_quality(make_client):
    c = make_client(broken=("quality",))
    r = c.post("/predict", files=image(), headers=AUTH)
    assert r.status_code == 200
    assert r.json()["quality"] is None
    assert c.post("/quality-check", files=image(), headers=AUTH).status_code == 503


def test_missing_modality_gate_is_never_skipped(make_client):
    c = make_client(broken=("modality_gate",))
    assert c.post("/predict", files=image(), headers=AUTH).status_code == 503
    assert c.post("/cataract-screen", files=image(), headers=AUTH).status_code == 503


# --- upload limits ------------------------------------------------------------

def test_oversized_content_length_is_413(client):
    r = client.post("/predict", content=b"x", headers={**AUTH, "Content-Length": str(MAX_UPLOAD_BYTES + 1)})
    assert r.status_code == 413


def test_malformed_content_length_is_400(client):
    r = client.post("/predict", content=b"x", headers={**AUTH, "Content-Length": "abc"})
    assert r.status_code == 400


def test_streamed_size_cap_without_content_length(monkeypatch, tmp_path):
    """Second layer for chunked uploads the middleware can't see: the cap
    inside save_upload_to_temp, which must also clean up its partial file."""
    import asyncio
    import io
    import tempfile

    from fastapi import HTTPException, UploadFile

    import inference.runtime.uploads as uploads
    monkeypatch.setattr(uploads, "MAX_UPLOAD_BYTES", 10)
    monkeypatch.setattr(uploads, "_UPLOAD_CHUNK_BYTES", 4)
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    upload = UploadFile(file=io.BytesIO(b"x" * 11), filename="a.jpg")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(uploads.save_upload_to_temp(upload))
    assert exc.value.status_code == 413
    assert list(tmp_path.iterdir()) == []


# --- GPU slots and timeouts -----------------------------------------------------

def test_slow_model_call_times_out_with_504(make_client, fakes):
    fakes["dr"].delay = 1.5
    c = make_client(timeout=1)
    t0 = time.perf_counter()
    r = c.post("/explain", files=image(), headers=AUTH)
    assert r.status_code == 504
    assert time.perf_counter() - t0 < 1.4


def test_timed_out_call_keeps_its_gpu_slot_until_the_thread_ends(make_client, fakes):
    fakes["dr"].delay = 1.5
    c = make_client(timeout=1, concurrency=1)
    assert c.post("/explain", files=image(), headers=AUTH).status_code == 504
    fakes["dr"].delay = 0
    t0 = time.perf_counter()
    assert c.post("/predict", files=image(), headers=AUTH).status_code == 200
    # had to wait for the abandoned explain() thread (~0.5s left) first
    assert time.perf_counter() - t0 >= 0.3


def test_concurrency_cap_serializes_model_calls(make_client, fakes):
    active = 0
    peak = 0
    lock = threading.Lock()
    real_predict = fakes["dr"].predict

    def tracked(path):
        nonlocal active, peak
        with lock:
            active += 1
            peak = max(peak, active)
        time.sleep(0.2)
        with lock:
            active -= 1
        return real_predict(path)

    fakes["dr"].predict = tracked
    c = make_client(concurrency=1)
    threads = [threading.Thread(target=lambda: c.post("/predict?skip_quality=true", files=image(), headers=AUTH))
               for _ in range(3)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert peak == 1


# --- /version -------------------------------------------------------------------

def test_version_lists_every_task(client):
    r = client.get("/version", headers={"X-API-Key": API_KEY})
    assert r.status_code == 200
    assert set(r.json()["models"]) == {"dr", "multidisease", "glaucoma", "amd", "cataract"}


# --- settings parsing -------------------------------------------------------------

def test_settings_reject_unknown_engine(monkeypatch):
    monkeypatch.setenv("INFERENCE_ENGINES", "dr,nope")
    with pytest.raises(RuntimeError, match="nope"):
        settings._enabled_engines()


def test_settings_parse_engine_subset(monkeypatch):
    monkeypatch.setenv("INFERENCE_ENGINES", " dr , modality_gate ")
    assert settings._enabled_engines() == ("dr", "modality_gate")


@pytest.mark.parametrize("raw", ["abc", "0", "-1"])
def test_settings_reject_bad_ints(monkeypatch, raw):
    monkeypatch.setenv("INFERENCE_MAX_CONCURRENCY", raw)
    with pytest.raises(RuntimeError):
        settings._int_env("INFERENCE_MAX_CONCURRENCY", 2)
