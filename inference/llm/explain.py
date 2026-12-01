"""LLM explanations (moved here from web/src/lib/server/integrations/llm.ts,
2026-11-26) -- the model service owns every call to an AI model, web/ only
calls these endpoints.

Principle (unchanged from the TS version): the LLM only PHRASES facts it is
given -- it never invents thresholds, a treatment plan or a diagnosis.
CLINICAL_GUIDANCE below is the deterministic source of truth for
grade -> label / follow-up; the model never decides those.

Inputs are structured OUTPUTS of the models (grade, score, per-backbone
scores) -- and, for the clinical explanation only, the Grad-CAM overlay
image. Nothing here reads patient identity.

Config: OPENAI_API_KEY (+ optional OPENAI_MODEL, default gpt-4o-mini) from
the environment / repo-root .env (loaded in inference/core/config.py).
"""
import json
import os

from openai import OpenAI

import inference.core.config  # noqa: F401 -- loads the repo-root .env (OPENAI_API_KEY / OPENAI_MODEL)
from inference.core.config import BEST_THRESHOLDS
from inference.core.settings import LLM_TIMEOUT_SECONDS

MODEL = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")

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


def _structured(messages: list, name: str, schema: dict) -> dict:
    response = _get_client().chat.completions.create(
        model=MODEL,
        messages=messages,
        response_format={"type": "json_schema", "json_schema": {"name": name, "schema": schema, "strict": True}},
    )
    content = response.choices[0].message.content
    if not content:
        raise RuntimeError("OpenAI trả về nội dung rỗng")
    return json.loads(content)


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
- KHÔNG gọi đây là "chẩn đoán" hay viết "bệnh nhân được chẩn đoán/mắc" -- đây là KẾT QUẢ SÀNG LỌC
  CỦA AI; viết "hệ thống AI đánh giá ..." hoặc "kết quả sàng lọc cho thấy ..."."""
    out = _structured([{"role": "user", "content": prompt}], "dr_report", _REPORT_SCHEMA)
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
                "nêu vị trí tương đối (vd: góc trên thái dương, quanh hoàng điểm, cạnh đĩa thị) và loại tổn thương "
                "PHÙ HỢP về mặt thị giác với vùng đó (vd: vi phình mạch, xuất huyết dạng chấm, xuất tiết cứng), "
                "luôn diễn đạt như một khả năng cần bác sĩ xác minh, không khẳng định chắc chắn."
            ),
        },
        "reasoning": {
            "type": "string",
            "description": (
                "Đoạn văn 3-5 câu kết nối vùng AI chú ý với mức độ (grade) đã chấm -- vì sao các vùng này "
                "phù hợp với mức độ đó, viết cho bác sĩ đọc lại ảnh nhanh hơn, không phải bệnh nhân."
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

Nhiệm vụ: nhìn vào vùng màu ấm/đỏ trên bản đồ nhiệt, mô tả vị trí tương đối của các vùng đó
trên ảnh đáy mắt (vd: góc trên thái dương, quanh hoàng điểm, cạnh đĩa thị, góc dưới mũi...),
và loại tổn thương võng mạc tiểu đường PHÙ HỢP về mặt thị giác với hình dạng/vị trí vùng đó
(vi phình mạch, xuất huyết dạng chấm hoặc vệt, xuất tiết cứng, phù hoàng điểm, tân mạch hoá...).

BẮT BUỘC: luôn diễn đạt mỗi quan sát như một khả năng cần bác sĩ tự xác minh lại trên ảnh gốc
(dùng "có thể", "gợi ý khả năng", "cần đối chiếu"...) -- KHÔNG khẳng định chắc chắn đây là tổn
thương gì. KHÔNG chẩn đoán bệnh nào ngoài phạm vi bệnh võng mạc tiểu đường. KHÔNG đề xuất phác
đồ điều trị. Nếu vùng chú ý phân tán không rõ ràng hoặc không có gì bất thường đáng chú ý (vd:
mức độ 0), hãy nói rõ điều đó thay vì cố suy diễn tổn thương."""
    out = _structured(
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
    )
    return {"findings": out["findings"], "reasoning": out["reasoning"], "disclaimer": CLINICAL_DISCLAIMER}
