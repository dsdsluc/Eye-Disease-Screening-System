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


# --- output checks (reviewer note 3.5: schema-valid != usable) ---------------

class _Msg:
    def __init__(self, content, refusal=None):
        self.content, self.refusal = content, refusal


class _Choice:
    def __init__(self, content, finish="stop", refusal=None):
        self.message, self.finish_reason = _Msg(content, refusal), finish


class _FakeOpenAI:
    """Returns the queued answers in order; records every request."""

    def __init__(self, *answers):
        self.answers, self.requests = list(answers), []
        self.chat = self
        self.completions = self

    def create(self, **kw):
        self.requests.append(kw)
        answer = self.answers.pop(0)

        class R:
            choices = [answer]
        return R


@pytest.fixture
def fake_openai(monkeypatch):
    def install(*answers):
        fake = _FakeOpenAI(*answers)
        monkeypatch.setattr(llm, "_get_client", lambda: fake)
        return fake
    return install


GOOD_REPORT = '{"summary": "Hệ thống AI đánh giá mức 2.", "attention_points": ["Xem kỹ ranh giới."]}'


@pytest.mark.parametrize("choice, message", [
    (_Choice(None, refusal="no"), "từ chối"),
    (_Choice('{"summary": "x"', finish="length"), "bị cắt"),
    (_Choice(""), "rỗng"),
    (_Choice("not json"), "JSON không hợp lệ"),
    (_Choice('{"summary": "x"}'), "thiếu trường"),
])
def test_unusable_llm_answer_is_502_not_500(client, fake_openai, choice, message):
    fake_openai(choice)
    r = client.post("/llm/dr-report", json=REPORT, headers=AUTH)
    assert r.status_code == 502
    assert message in r.json()["detail"]


def test_report_retries_once_when_it_calls_agreement_accuracy(client, fake_openai):
    bad = '{"summary": "Độ đồng thuận cao cho thấy kết quả chính xác.", "attention_points": []}'
    fake = fake_openai(_Choice(bad), _Choice(GOOD_REPORT))
    r = client.post("/llm/dr-report", json=REPORT, headers=AUTH)
    assert r.status_code == 200
    assert r.json()["summary"] == "Hệ thống AI đánh giá mức 2."
    assert len(fake.requests) == 2
    assert "vi phạm quy tắc" in fake.requests[1]["messages"][-1]["content"]


def test_negated_agreement_sentence_is_allowed(client, fake_openai):
    ok = '{"summary": "Độ đồng thuận cao không có nghĩa là kết quả chính xác.", "attention_points": []}'
    fake = fake_openai(_Choice(ok))
    assert client.post("/llm/dr-report", json=REPORT, headers=AUTH).status_code == 200
    assert len(fake.requests) == 1


def test_clinical_explanation_naming_lesions_twice_is_rejected(client, fake_openai):
    bad = '{"findings": ["Vùng đỏ cạnh hoàng điểm gợi ý xuất huyết."], "reasoning": "x"}'
    fake_openai(_Choice(bad), _Choice(bad))
    body = {**REPORT, "heatmap_data_uri": "data:image/png;base64,AAAA"}
    r = client.post("/llm/dr-clinical-explanation", json=body, headers=AUTH)
    assert r.status_code == 502
    assert "tổn thương" in r.json()["detail"]
