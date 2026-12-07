"""LLM explanations (moved here from web/src/lib/server/integrations/llm.ts,
2026-11-26) -- the model service owns every call to an AI model, web/ only
calls these endpoints.

Principle (unchanged from the TS version): the LLM only PHRASES facts it is
given -- it never invents thresholds, a treatment plan or a diagnosis.
CLINICAL_GUIDANCE below is the deterministic source of truth for
grade -> label / follow-up; the model never decides those.

What each function sends to OpenAI (reviewer note 3.1 -- keep in sync with
the report's LLM table):
  generate_report                 grade, score, per-backbone scores -> facts
                                  computed HERE (label, agreement band,
                                  borderline); no image.
  generate_clinical_explanation   grade, score, backbone spread AND the
                                  Grad-CAM overlay (a 512px PNG of the fundus
                                  photo with the heatmap on it) -- the only
                                  call that sends an image.
  conclusion.draft_conclusion     structured results + clinical readings +
                                  age/sex; no image (inference/llm/conclusion.py).
Nothing here sends a patient's name, code or contact details.

Config: OPENAI_API_KEY (+ optional OPENAI_MODEL, default gpt-4o-mini) from
the environment / repo-root .env (loaded in inference/core/config.py).
"""
import json
import logging
import os
import re

from openai import OpenAI

import inference.core.config  # noqa: F401 -- loads the repo-root .env (OPENAI_API_KEY / OPENAI_MODEL)
from inference.core.config import BEST_THRESHOLDS
from inference.core.settings import LLM_TIMEOUT_SECONDS

MODEL = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")

logger = logging.getLogger("fundas.inference")

_client: OpenAI | None = None


class LlmUnavailable(RuntimeError):
    """No API key configured -- the endpoint maps this to 503."""


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        key = os.environ.get("OPENAI_API_KEY")
        if not key:
            raise LlmUnavailable("OPENAI_API_KEY chưa được cấu hình cho dịch vụ inference.")
        _client = OpenAI(api_key=key, timeout=LLM_TIMEOUT_SECONDS)
    return _client


CLINICAL_GUIDANCE: dict[int, dict[str, str]] = {
    0: {
        "label": "Không có dấu hiệu bệnh võng mạc tiểu đường (No DR)",
        "follow_up": "Tái khám định kỳ hàng năm theo lịch tầm soát tiểu đường thông thường.",
    },
    1: {
        "label": "Bệnh võng mạc tiểu đường mức độ nhẹ (Mild NPDR)",
        "follow_up": "Tái khám sau 9-12 tháng để theo dõi tiến triển.",
    },
    2: {
        "label": "Bệnh võng mạc tiểu đường mức độ trung bình (Moderate NPDR)",
        "follow_up": "Tái khám sau 6 tháng; cân nhắc hội chẩn chuyên khoa mắt.",
    },
    3: {
        "label": "Bệnh võng mạc tiểu đường mức độ nặng (Severe NPDR)",
        "follow_up": "Cần khám chuyên khoa mắt trong vòng 1-3 tháng.",
    },
    4: {
        "label": "Bệnh võng mạc tăng sinh (Proliferative DR)",
        "follow_up": "Cần khám chuyên khoa mắt KHẨN, nguy cơ mất thị lực nếu trì hoãn.",
    },
}

DISCLAIMER = (
    "Đây là kết quả từ công cụ hỗ trợ bằng AI, CHỈ mang tính chất tham khảo, "
    "không thay thế chẩn đoán và quyết định điều trị của bác sĩ chuyên khoa."
)

CLINICAL_DISCLAIMER = (
    "Đây là suy luận thị giác của AI dựa trên bản đồ nhiệt, CHỈ mang tính gợi ý hỗ trợ đọc ảnh -- "
    "không phải chẩn đoán xác định. Bác sĩ cần tự đối chiếu trực tiếp trên ảnh gốc trước khi kết luận."
)


def _spread(backbone_scores: dict[str, float]) -> float:
    values = list(backbone_scores.values())
    return (max(values) - min(values)) if values else 0.0


class LlmBadOutput(RuntimeError):
    """The LLM answered, but the answer can't be used (refused, cut off,
    not JSON, or breaks a content rule) -- the endpoint maps this to 502 so
    the UI shows "no AI draft" instead of half a draft."""


def _structured(messages: list, name: str, schema: dict) -> dict:
    """One JSON-schema call. A schema-valid answer is NOT a correct answer
    (the content can still be wrong) -- callers add their own content checks
    (_check_text) and the doctor reviews everything; this only guarantees the
    shape, and turns every way the call can come back unusable into
    LlmBadOutput rather than a crash or a silently truncated draft."""
    response = _get_client().chat.completions.create(
        model=MODEL,
        messages=messages,
        response_format={"type": "json_schema", "json_schema": {"name": name, "schema": schema, "strict": True}},
    )
    choice = response.choices[0]
    if getattr(choice.message, "refusal", None):
        raise LlmBadOutput(f"LLM từ chối trả lời: {choice.message.refusal}")
    if choice.finish_reason == "length":
        raise LlmBadOutput("Câu trả lời của LLM bị cắt giữa chừng (quá giới hạn độ dài).")
    content = choice.message.content
    if not content:
        raise LlmBadOutput("LLM trả về nội dung rỗng.")
    try:
        out = json.loads(content)
    except json.JSONDecodeError as e:
        raise LlmBadOutput(f"LLM trả về JSON không hợp lệ: {e}") from e
    missing = [k for k in schema.get("required", []) if k not in out]
    if missing:
        raise LlmBadOutput(f"LLM thiếu trường bắt buộc: {', '.join(missing)}")
    return out


def _flatten(value) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "\n".join(_flatten(v) for v in value)
    if isinstance(value, dict):
        return "\n".join(_flatten(v) for v in value.values())
    return ""


def _check_text(out: dict, forbidden: dict[str, str]) -> list[str]:
    """Rule violations in an LLM answer: the label of every forbidden
    pattern found (case-insensitive) anywhere in its text."""
    text = _flatten(out).lower()
    return [label for pattern, label in forbidden.items() if re.search(pattern, text)]


def _structured_checked(messages: list, name: str, schema: dict, forbidden: dict[str, str]) -> dict:
    """_structured + a content check, one retry with the violation named,
    then LlmBadOutput -- out-of-scope text is never passed on to the doctor."""
    out = _structured(messages, name, schema)
    violations = _check_text(out, forbidden)
    if not violations:
        return out
    logger.warning("LLM %s broke content rules (%s); retrying once", name, ", ".join(violations))
    retry = messages + [
        {"role": "assistant", "content": json.dumps(out, ensure_ascii=False)},
        {
            "role": "user",
            "content": "Câu trả lời vi phạm quy tắc: " + "; ".join(violations)
            + ". Viết lại toàn bộ, tuân thủ đúng các quy tắc đã nêu.",
        },
    ]
    out = _structured(retry, name, schema)
    violations = _check_text(out, forbidden)
    if violations:
        raise LlmBadOutput("Câu trả lời của LLM vượt phạm vi cho phép: " + "; ".join(violations))
    return out


# Rules the prompts state, enforced in code (reviewer note 3.4/3.5): the
# Grad-CAM can't identify lesions, agreement isn't accuracy, nothing here
# is a diagnosis. Patterns are on lower-cased Vietnamese text.
_NO_DIAGNOSIS = {
    r"(?<!không )được chẩn đoán": "không được khẳng định bệnh nhân được chẩn đoán",
}
_NO_AGREEMENT_AS_ACCURACY = {
    r"đồng thuận(?:(?!không|chưa)[^.\n]){0,60}(chính xác|đáng tin)": "không được coi độ đồng thuận là bằng chứng chính xác",
}
_NO_LESION_NAMES = {
    r"vi phình|xuất huyết|xuất tiết|tân mạch|phù hoàng điểm|microaneurysm|hemorrhage|exudate|neovascul":
        "không được gọi tên loại tổn thương từ bản đồ nhiệt",
}


# --- 1. Report: numbers only, never sees the image ---------------------------

_REPORT_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string", "description": "Tóm tắt ngắn gọn kết quả bằng tiếng Việt, 2-3 câu"},
        "attention_points": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Những điểm bác sĩ nên chú ý khi tự đọc lại ảnh, dựa trên mức độ đồng thuận/lệch giữa các model trong ensemble",
        },
    },
    "required": ["summary", "attention_points"],
    "additionalProperties": False,
}


# Agreement between the 4 backbones' scores (max - min), decided HERE, not by
# the LLM -- left to read raw numbers it confused the score with agreement
# and called a 0.27 spread "inconsistent" (2026-11-26).
_AGREEMENT_BANDS = ((0.3, "cao"), (0.5, "trung bình"))
# How close (in score units) to a grade cut-off counts as "borderline".
_BORDERLINE = 0.15


def _agreement(spread: float) -> str:
    for limit, label in _AGREEMENT_BANDS:
        if spread < limit:
            return label
    return "thấp"


def _borderline(score: float) -> tuple[int, int] | None:
    """(lower grade, upper grade) when the continuous score sits within
    _BORDERLINE of one of the ensemble's own cut-offs, else None."""
    for i, cut in enumerate(BEST_THRESHOLDS):
        if abs(score - float(cut)) <= _BORDERLINE:
            return i, i + 1
    return None


def _report_facts(grade: int, score: float, backbone_scores: dict[str, float]) -> list[str]:
    """The facts the LLM may rephrase -- every judgement already made."""
    label = CLINICAL_GUIDANCE[grade]["label"]
    agreement = _agreement(_spread(backbone_scores))
    facts = [f"Hệ thống AI xếp ảnh vào mức {grade}: {label}."]
    facts.append(
        {
            "cao": "Các mô hình thành phần cho kết quả gần như thống nhất với nhau (độ đồng thuận CAO).",
            "trung bình": "Các mô hình thành phần có chênh lệch nhất định nhưng vẫn cùng xu hướng (độ đồng thuận TRUNG BÌNH).",
            "thấp": "Các mô hình thành phần cho kết quả khá khác nhau (độ đồng thuận THẤP) -- ca này cần bác sĩ xem kỹ.",
        }[agreement]
    )
    edge = _borderline(score)
    if edge:
        lo, hi = edge
        facts.append(f"Điểm nằm sát ranh giới giữa mức {lo} và mức {hi}, nên mức thật có thể là một trong hai.")
    else:
        facts.append("Điểm nằm rõ trong khoảng của mức này, không sát ranh giới với mức khác.")
    return facts


def generate_report(grade: int, score: float, backbone_scores: dict[str, float]) -> dict:
    guidance = CLINICAL_GUIDANCE[grade]
    facts = _report_facts(grade, score, backbone_scores)
    prompt = """Bạn là trợ lý diễn giải kết quả cho một hệ thống AI sàng lọc bệnh võng mạc tiểu đường
(thang 0-4) từ ảnh đáy mắt. Dưới đây là các NHẬN ĐỊNH ĐÃ ĐƯỢC TÍNH SẴN -- chúng là sự thật,
bạn chỉ diễn đạt lại:

""" + "\n".join(f"- {f}" for f in facts) + """

YÊU CẦU:
- summary: diễn đạt lại các nhận định trên thành 2-3 câu tiếng Việt tự nhiên cho bác sĩ đọc nhanh.
- attention_points: 1-3 ý, mỗi ý suy ra TRỰC TIẾP từ một nhận định ở trên (vd độ đồng thuận
  thấp -> cần xem kỹ; sát ranh giới -> cân nhắc cả mức bên cạnh). Không lặp lại y nguyên summary.
- KHÔNG thêm số liệu, ngưỡng, phác đồ hay bệnh nào không có ở trên. KHÔNG nhắc tên mô hình/kiến trúc.
- Độ đồng thuận chỉ cho biết các mô hình thành phần cho kết quả giống nhau hay không; các mô hình
  có thể cùng sai. KHÔNG viết rằng đồng thuận cao cho thấy kết quả chính xác hay đáng tin cậy.
- KHÔNG gọi đây là "chẩn đoán" hay viết "bệnh nhân được chẩn đoán/mắc" -- đây là KẾT QUẢ SÀNG LỌC
  CỦA AI; viết "hệ thống AI đánh giá ..." hoặc "kết quả sàng lọc cho thấy ..."."""
    out = _structured_checked(
        [{"role": "user", "content": prompt}], "dr_report", _REPORT_SCHEMA,
        {**_NO_DIAGNOSIS, **_NO_AGREEMENT_AS_ACCURACY, **_NO_LESION_NAMES},
    )
    return {
        "grade": grade,
        "label": guidance["label"],
        "follow_up": guidance["follow_up"],
        "summary": out["summary"],
        "attention_points": out["attention_points"],
        "disclaimer": DISCLAIMER,
    }


# --- 2. Clinical explanation: looks at the Grad-CAM overlay (doctor-only) ----

_CLINICAL_SCHEMA = {
    "type": "object",
    "properties": {
        "findings": {
            "type": "array",
            "items": {"type": "string"},
            "description": (
                "Từng quan sát riêng biệt về vùng ảnh mà AI tập trung chú ý (vùng màu ấm/đỏ trên bản đồ nhiệt) -- "
                "CHỈ nêu vị trí tương đối (vd: góc trên thái dương, quanh hoàng điểm, cạnh đĩa thị) và mức độ tập "
                "trung/phân tán của vùng đó. KHÔNG gọi tên loại tổn thương."
            ),
        },
        "reasoning": {
            "type": "string",
            "description": (
                "Đoạn văn 2-4 câu tóm tắt phân bố vùng AI chú ý và gợi ý bác sĩ nên xem kỹ những vùng nào "
                "trên ảnh gốc; nhắc rằng bản đồ nhiệt không xác nhận vị trí hay loại tổn thương. Viết cho bác sĩ."
            ),
        },
    },
    "required": ["findings", "reasoning"],
    "additionalProperties": False,
}


def generate_clinical_explanation(heatmap_data_uri: str, grade: int, score: float, backbone_scores: dict[str, float]) -> dict:
    guidance = CLINICAL_GUIDANCE[grade]
    spread = _spread(backbone_scores)
    prompt = f"""Bạn là trợ lý hỗ trợ bác sĩ nhãn khoa đọc lại ảnh đáy mắt trong một hệ thống sàng lọc
bệnh võng mạc tiểu đường bằng AI. Ảnh đính kèm là bản đồ nhiệt Grad-CAM: vùng màu ấm/đỏ là nơi
mô hình AI tập trung chú ý nhiều nhất khi ra quyết định, chồng lên ảnh đáy mắt gốc.

Kết quả AI đã chấm:
- Mức độ (grade): {grade} - {guidance["label"]}
- Điểm ensemble liên tục: {score:.3f}
- Độ chênh lệch giữa các kiến trúc: {spread:.3f}

Nhiệm vụ: nhìn vào vùng màu ấm/đỏ trên bản đồ nhiệt và CHỈ mô tả vị trí tương đối của các vùng
đó trên ảnh đáy mắt (vd: góc trên thái dương, quanh hoàng điểm, cạnh đĩa thị, góc dưới mũi...)
cùng mức độ tập trung hay phân tán của chúng, để bác sĩ biết nên xem kỹ vùng nào trên ảnh gốc.

BẮT BUỘC: bản đồ nhiệt chỉ cho biết vùng ảnh ảnh hưởng đến dự đoán của mô hình, KHÔNG xác nhận
vị trí hay loại tổn thương. Vì vậy KHÔNG gọi tên loại tổn thương (vi phình mạch, xuất huyết, xuất
tiết...), KHÔNG suy ra mức độ bệnh từ bản đồ nhiệt, KHÔNG chẩn đoán, KHÔNG đề xuất phác đồ điều
trị. Nếu vùng chú ý phân tán hoặc không rõ ràng, hãy nói rõ điều đó."""
    out = _structured_checked(
        [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": heatmap_data_uri}},
                ],
            }
        ],
        "clinical_explanation",
        _CLINICAL_SCHEMA,
        {**_NO_DIAGNOSIS, **_NO_LESION_NAMES},
    )
    return {"findings": out["findings"], "reasoning": out["reasoning"], "disclaimer": CLINICAL_DISCLAIMER}
