"""/llm/* routing and error mapping -- the OpenAI calls themselves are stubbed."""
import pytest

from conftest import AUTH
from inference.llm import conclusion as llm_conclusion
from inference.llm import explain as llm

REPORT = {"grade": 2, "score": 1.8, "backbone_scores": {"inception_v4": 1.7}}


@pytest.fixture
def stub_report(monkeypatch):
    calls = []

    def fake(grade, score, backbone_scores):
        calls.append((grade, score, backbone_scores))
        return {"grade": grade, "label": "x", "follow_up": "y", "summary": "z",
                "attention_points": ["a"], "disclaimer": "d"}

    monkeypatch.setattr(llm, "generate_report", fake)
    return calls


def test_dr_report_passes_numbers_through(client, stub_report):
    r = client.post("/llm/dr-report", json=REPORT, headers=AUTH)
    assert r.status_code == 200
    assert stub_report == [(2, 1.8, {"inception_v4": 1.7})]


@pytest.mark.parametrize("grade", [-1, 5])
def test_dr_report_rejects_out_of_range_grade(client, stub_report, grade):
    r = client.post("/llm/dr-report", json={**REPORT, "grade": grade}, headers=AUTH)
    assert r.status_code == 422
    assert stub_report == []


def test_missing_openai_key_is_503(client, monkeypatch):
    def unavailable(*_):
        raise llm.LlmUnavailable("OPENAI_API_KEY chưa được cấu hình")
    monkeypatch.setattr(llm, "generate_report", unavailable)
    assert client.post("/llm/dr-report", json=REPORT, headers=AUTH).status_code == 503


def test_upstream_failure_is_502(client, monkeypatch):
    def broken(*_):
        raise ConnectionError("network down")
    monkeypatch.setattr(llm, "generate_report", broken)
    assert client.post("/llm/dr-report", json=REPORT, headers=AUTH).status_code == 502


def test_clinical_explanation_requires_data_uri(client, monkeypatch):
    monkeypatch.setattr(llm, "generate_clinical_explanation", lambda *a: {"findings": [], "reasoning": "", "disclaimer": ""})
    bad = client.post("/llm/dr-clinical-explanation", json={**REPORT, "heatmap_data_uri": "https://x/y.png"}, headers=AUTH)
    assert bad.status_code == 422
    ok = client.post("/llm/dr-clinical-explanation",
                     json={**REPORT, "heatmap_data_uri": "data:image/png;base64,AA"}, headers=AUTH)
    assert ok.status_code == 200


def test_encounter_draft_sends_structured_data_only(client, monkeypatch):
    seen = {}

    def fake(patient, clinical, findings):
        seen.update(patient=patient, clinical=clinical, findings=findings)
        return {"diagnosis": "d", "conclusion": "c", "advice": [], "follow_up": "6 tháng",
                "follow_up_reason": "r", "cautions": []}

    monkeypatch.setattr(llm_conclusion, "draft_conclusion", fake)
    body = {
        "patient": {"age": 60, "sex": "female", "name": "should be dropped"},
        "clinical": {"hba1c": 7.5},
        "findings": [{"service": "dr", "eye": "right", "result": "grade 2", "source": "ai"}],
    }
    r = client.post("/llm/encounter-draft", json=body, headers=AUTH)
    assert r.status_code == 200
    assert seen["patient"] == {"age": 60, "sex": "female"}
    assert seen["findings"][0]["source"] == "ai"
