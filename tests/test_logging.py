"""Structured logs: request id propagation, access lines, privacy."""
import io
import json
import logging

import pytest

from conftest import AUTH, image
from inference.core.log import JsonFormatter, RequestIdFilter, TextFormatter


@pytest.fixture
def json_logs():
    """Captures everything the app logs, formatted exactly as in production."""
    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(JsonFormatter())
    handler.addFilter(RequestIdFilter())
    root = logging.getLogger()
    old_level = root.level
    root.addHandler(handler)
    root.setLevel(logging.INFO)

    def lines() -> list[dict]:
        return [json.loads(line) for line in stream.getvalue().splitlines() if line.strip()]

    yield lines
    root.removeHandler(handler)
    root.setLevel(old_level)


def test_response_carries_generated_request_id(client):
    r = client.get("/health")
    assert len(r.headers["x-request-id"]) == 32


def test_caller_request_id_is_echoed(client):
    r = client.post("/predict", files=image(), headers={**AUTH, "X-Request-ID": "web-abc-123"})
    assert r.headers["x-request-id"] == "web-abc-123"


@pytest.mark.parametrize("bad", ["x" * 200, "a\tb"])
def test_unsafe_caller_request_id_is_replaced(client, bad):
    r = client.get("/health", headers={"X-Request-ID": bad})
    assert r.headers["x-request-id"] != bad


def test_access_line_and_engine_logs_share_the_request_id(client, json_logs):
    r = client.post("/predict", files=image(), headers={**AUTH, "X-Request-ID": "req-1"})
    assert r.status_code == 200
    entries = [e for e in json_logs() if e.get("request_id") == "req-1"]
    access = [e for e in entries if e["logger"] == "fundas.access"]
    assert len(access) == 1
    assert access[0]["status"] == 200 and access[0]["path"] == "/predict"
    assert access[0]["duration_ms"] >= 0
    # logged from inside the to_thread worker -> context was carried over
    calls = {e["engine_call"] for e in entries if "engine_call" in e}
    assert {"FakeGate.check", "FakeQuality.check", "FakeDr.predict"} <= calls


def test_rejected_requests_are_logged_with_their_status(client, json_logs):
    client.post("/predict", files=image())  # no key
    access = [e for e in json_logs() if e["logger"] == "fundas.access"]
    assert access[-1]["status"] == 401


def test_probes_are_not_access_logged(client, json_logs):
    client.get("/health")
    client.get("/ready")
    assert not [e for e in json_logs() if e["logger"] == "fundas.access"]


def test_upload_filename_never_reaches_the_logs(client, fakes, json_logs):
    name = "Nguyen_Van_A_BN0042.jpg"
    fakes["dr"].error = ValueError("decode failed")  # error path logs a traceback too
    client.post("/predict", files=image(name=name), headers=AUTH)
    raw = json.dumps(json_logs(), ensure_ascii=False)
    assert "Nguyen_Van_A" not in raw and "BN0042" not in raw


def test_engine_failure_is_logged_with_traceback(client, fakes, json_logs):
    fakes["dr"].error = ValueError("decode failed")
    client.post("/predict", files=image(), headers={**AUTH, "X-Request-ID": "req-err"})
    errors = [e for e in json_logs() if e["level"] == "ERROR" and e.get("request_id") == "req-err"]
    assert errors and "ValueError: decode failed" in errors[0]["exc"]


def test_json_formatter_keeps_unicode_and_extras():
    record = logging.makeLogRecord({"name": "t", "levelname": "INFO", "msg": "Ảnh mờ", "status": 422})
    out = json.loads(JsonFormatter().format(record))
    assert out["msg"] == "Ảnh mờ" and out["status"] == 422


def test_text_formatter_works_without_request_context():
    record = logging.makeLogRecord({"name": "t", "levelname": "INFO", "msg": "hello"})
    assert "hello" in TextFormatter().format(record)
