"""POST /screen: one fundus photo, several tasks, shared gates."""
import threading
import time

import pytest

from conftest import AUTH, image

ALL = ["dr", "multidisease", "glaucoma", "amd"]


def _slow(fake, seconds: float, tracker: dict | None = None):
    """Wraps fake.predict with a sleep (and optional concurrency tracking)."""
    real = fake.predict
    lock = threading.Lock()

    def predict(path):
        if tracker is not None:
            with lock:
                tracker["active"] += 1
                tracker["peak"] = max(tracker["peak"], tracker["active"])
        time.sleep(seconds)
        if tracker is not None:
            with lock:
                tracker["active"] -= 1
        return real(path)

    fake.predict = predict


def _fail(fake, exc: Exception):
    def predict(path):
        raise exc
    fake.predict = predict


def test_default_runs_every_fundus_task_with_gates_once(client, fakes):
    r = client.post("/screen", files=image(), headers=AUTH)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["services"] == ALL
    assert body["errors"] == {}
    assert body["dr"]["grade"] == 2
    assert body["glaucoma"]["optic_disc_center"] == {"x": 0.6, "y": 0.5}
    assert body["multidisease"]["top_label"] == "normal"
    assert body["amd"]["prob_amd"] == 0.1
    assert body["quality"]["level"] == "good"
    # the whole point: one CLIP gate + one QuickQual, not one per task
    assert len(fakes["modality_gate"].calls) == 1
    assert len(fakes["quality"].calls) == 1
    for name in ALL:
        assert len(fakes[name].calls) == 1
    assert fakes["cataract"].calls == []


def test_task_results_do_not_repeat_quality(client):
    body = client.post("/screen", files=image(), headers=AUTH).json()
    for name in ALL:
        assert "quality" not in body[name]


def test_subset_is_deduplicated_case_insensitive_and_ordered(client, fakes):
    r = client.post("/screen?services=AMD, dr,amd,", files=image(), headers=AUTH)
    assert r.status_code == 200
    body = r.json()
    assert body["services"] == ["amd", "dr"]
    assert body["multidisease"] is None and body["glaucoma"] is None
    assert fakes["multidisease"].calls == [] and fakes["glaucoma"].calls == []


@pytest.mark.parametrize("services, fragment", [
    ("dr,nope", "nope"),
    ("cataract", "/cataract-screen"),
    ("", "ít nhất một"),
    (" , ", "ít nhất một"),
])
def test_invalid_service_list_is_422_without_running_anything(client, fakes, services, fragment):
    r = client.post(f"/screen?services={services}", files=image(), headers=AUTH)
    assert r.status_code == 422
    assert fragment in r.json()["detail"]
    assert fakes["modality_gate"].calls == []


def test_missing_engine_is_a_partial_result(make_client):
    c = make_client(broken=("glaucoma",))
    r = c.post("/screen", files=image(), headers=AUTH)
    assert r.status_code == 200
    body = r.json()
    assert body["glaucoma"] is None
    assert body["errors"]["glaucoma"]["status"] == 503
    assert body["dr"] is not None and body["amd"] is not None


def test_one_task_failing_on_the_image_does_not_sink_the_others(client, fakes):
    _fail(fakes["amd"], ValueError("CLAHE failed"))
    body = client.post("/screen", files=image(), headers=AUTH).json()
    assert body["errors"] == {"amd": {"status": 400, "detail": body["errors"]["amd"]["detail"]}}
    assert body["amd"] is None and body["dr"] is not None


def test_errors_follow_request_order(make_client, fakes):
    _fail(fakes["dr"], ValueError("x"))
    c = make_client(broken=("amd",))
    body = c.post("/screen?services=amd,multidisease,dr", files=image(), headers=AUTH).json()
    assert list(body["errors"]) == ["amd", "dr"]


def test_no_requested_engine_available_is_503_before_saving_upload(make_client, fakes, monkeypatch):
    import inference.runtime.uploads as uploads
    saved = []
    real_save = uploads.save_upload_to_temp

    async def spy(file):
        saved.append(1)
        return await real_save(file)

    monkeypatch.setattr(uploads, "save_upload_to_temp", spy)
    c = make_client(broken=("glaucoma", "amd"))
    r = c.post("/screen?services=glaucoma,amd", files=image(), headers=AUTH)
    assert r.status_code == 503
    assert "glaucoma" in r.json()["detail"] and "amd" in r.json()["detail"]
    assert saved == []


def test_every_task_failing_fails_the_call_with_first_status(client, fakes):
    for name in ("dr", "amd"):
        _fail(fakes[name], ValueError("unreadable"))
    r = client.post("/screen?services=dr,amd", files=image(), headers=AUTH)
    assert r.status_code == 400
    assert "dr:" in r.json()["detail"] and "amd:" in r.json()["detail"]


def test_non_fundus_photo_rejects_the_whole_call(client, fakes):
    fakes["modality_gate"].verdict = "external_eye"
    r = client.post("/screen", files=image(), headers=AUTH)
    assert r.status_code == 422
    assert all(fakes[n].calls == [] for n in ALL)


def test_skip_quality(client, fakes):
    body = client.post("/screen?skip_quality=true", files=image(), headers=AUTH).json()
    assert body["quality"] is None
    assert fakes["quality"].calls == []
    assert len(fakes["modality_gate"].calls) == 1


def test_tasks_run_concurrently(make_client, fakes):
    for name in ALL:
        _slow(fakes[name], 0.4)
    c = make_client(concurrency=4)
    t0 = time.perf_counter()
    assert c.post("/screen?skip_quality=true", files=image(), headers=AUTH).status_code == 200
    assert time.perf_counter() - t0 < 1.2  # sequential would be >= 1.6s


def test_tasks_respect_the_gpu_concurrency_cap(make_client, fakes):
    tracker = {"active": 0, "peak": 0}
    for name in ALL:
        _slow(fakes[name], 0.1, tracker)
    c = make_client(concurrency=2)
    assert c.post("/screen?skip_quality=true", files=image(), headers=AUTH).status_code == 200
    assert tracker["peak"] == 2


def test_timeout_of_one_task_is_reported_as_504(make_client, fakes):
    _slow(fakes["glaucoma"], 1.5)
    c = make_client(timeout=1, concurrency=4)
    body = c.post("/screen?services=dr,glaucoma&skip_quality=true", files=image(), headers=AUTH).json()
    assert body["errors"]["glaucoma"]["status"] == 504
    assert body["dr"] is not None


def test_screen_requires_the_api_key(client, fakes):
    assert client.post("/screen", files=image()).status_code == 401
    assert fakes["modality_gate"].calls == []
