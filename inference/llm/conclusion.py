"""Draft of a lượt khám's conclusion for the doctor ("Gợi ý bằng AI" on
/doctor/encounters/[id]/conclude).

Input = STRUCTURED results only: each service's result per eye (the
doctor's own diagnosis when there is one, otherwise the model's output,
flagged as such), the visit's clinical readings, the patient's age band and
sex. No photo, no name or code. The LLM only WRITES a draft from those
facts -- it may not add findings, drugs or doses, and the follow-up it
suggests must be one of the fixed options the app uses. The doctor edits
everything before saving.
"""
import re

from inference.llm.explain import _structured

FOLLOW_UP_OPTIONS = ["12 tháng", "6 tháng", "3 tháng", "1 tháng", "Khẩn cấp (trong tuần)"]

_SCHEMA = {
    "type": "object",
    "properties": {
        "diagnosis": {
            "type": "string",
            "description": "Chẩn đoán, mỗi ý một dòng (đánh số 1., 2., ...), theo mắt nếu có. Kết quả chỉ do AI gợi ý (chưa bác sĩ xác nhận) phải ghi rõ '(AI gợi ý, chưa xác nhận)'.",
        },
        "conclusion": {
            "type": "string",
            "description": "Nhận xét chung 2-4 câu cho bác sĩ: tổng hợp kết quả, mức độ ưu tiên, việc cần làm tiếp (khám chuyên khoa, xét nghiệm) nếu dữ liệu cho thấy cần.",
        },
        "advice": {
            "type": "array",
            "items": {"type": "string"},
            "description": "3-6 lời dặn ngắn gọn cho bệnh nhân, dễ hiểu, liên quan trực tiếp tới kết quả và chỉ số lâm sàng đã cho.",
        },
        "follow_up": {"type": "string", "enum": FOLLOW_UP_OPTIONS},
        "follow_up_reason": {"type": "string", "description": "Một câu giải thích vì sao chọn mốc tái khám đó."},
        "cautions": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Những điểm bác sĩ cần tự kiểm tra lại trước khi dùng bản nháp: kết quả chưa xác nhận, ảnh chất lượng kém, dữ liệu thiếu. Rỗng nếu không có.",
        },
    },
    "required": ["diagnosis", "conclusion", "advice", "follow_up", "follow_up_reason", "cautions"],
    "additionalProperties": False,
}


def _fmt_findings(findings: list[dict]) -> str:
    if not findings:
        return "(chưa có kết quả sàng lọc nào)"
    lines = []
    for f in findings:
        src = "nguồn: bác sĩ đã xác nhận" if f.get("source") == "doctor" else "nguồn: AI gợi ý, chưa xác nhận"
        quality = f"; chất lượng ảnh: {f['quality']}" if f.get("quality") else ""
        lines.append(f"- {f['service']}, {f['eye'].lower()}: {f['result']} ({src}{quality})")
    return "\n".join(lines)


def _fmt_clinical(c: dict) -> str:
    rows = [
        ("Lý do khám", c.get("chief_complaint")),
        ("Số năm tiểu đường", c.get("diabetes_years")),
        ("HbA1c (%)", c.get("hba1c")),
        ("Huyết áp (mmHg)", c.get("blood_pressure")),
        ("Nhãn áp MP / MT (mmHg)", f"{c.get('iop_right') or '—'} / {c.get('iop_left') or '—'}" if c.get("iop_right") or c.get("iop_left") else None),
        ("Thị lực MP / MT", f"{c.get('va_right') or '—'} / {c.get('va_left') or '—'}" if c.get("va_right") or c.get("va_left") else None),
        ("Tiền sử", c.get("medical_history")),
        ("Dị ứng", c.get("allergies")),
    ]
    present = [f"- {k}: {v}" for k, v in rows if v not in (None, "")]
    return "\n".join(present) if present else "(không có chỉ số lâm sàng)"


def draft_conclusion(patient: dict, clinical: dict, findings: list[dict]) -> dict:
    who = ", ".join(x for x in [patient.get("sex"), f"{patient['age']} tuổi" if patient.get("age") else None] if x) or "không rõ"
    prompt = f"""Bạn là trợ lý soạn thảo cho bác sĩ nhãn khoa. Hãy soạn BẢN NHÁP kết luận cho một lượt
khám từ dữ liệu có cấu trúc dưới đây. Bác sĩ sẽ đọc, sửa và tự quyết định trước khi lưu.

Bệnh nhân: {who}

Chỉ số lâm sàng:
{_fmt_clinical(clinical)}

Kết quả sàng lọc theo từng mắt:
{_fmt_findings(findings)}

QUY TẮC BẮT BUỘC:
- CHỈ dùng dữ liệu ở trên. KHÔNG thêm phát hiện, bệnh hay chỉ số nào không có trong dữ liệu.
- diagnosis: MỖI Ý MỘT DÒNG, đánh số "1.", "2.", ...; gộp hai mắt vào một ý nếu cùng kết quả.
  KHÔNG chép nhãn "nguồn: ..." vào văn bản. Chỉ ý nào CHƯA được bác sĩ xác nhận mới thêm
  hậu tố " (AI gợi ý, chưa xác nhận)". Kết quả "Bình thường" thì ghi ngắn gọn hoặc gộp lại.
- conclusion: KHÔNG khẳng định kết quả chưa xác nhận; chỉ nói "AI gợi ý ..., cần đánh giá
  thêm". Ưu tiên kết quả bác sĩ đã xác nhận khi có mâu thuẫn.
- Khi dữ liệu chưa đủ hoặc có điểm cần đối chiếu giữa kết quả AI và chỉ số lâm sàng, nêu rõ giới
  hạn đó trong cautions và đề nghị bác sĩ đánh giá thêm. KHÔNG tự loại trừ hay khẳng định bệnh từ
  một chỉ số (vd nhãn áp trong giới hạn bình thường KHÔNG loại trừ glaucoma).
- cautions: kết quả chưa xác nhận, ảnh chất lượng kém (nói rõ ảnh nào), dữ liệu thiếu.
- KHÔNG kê thuốc, KHÔNG nêu tên thuốc hay liều dùng (bác sĩ tự kê ở phần đơn thuốc).
- KHÔNG đưa ra ngưỡng hay phác đồ ngoài thông lệ chung; nếu cần khám chuyên khoa / xét nghiệm
  thêm thì chỉ nêu là "đề nghị", không khẳng định.
- Lời dặn viết cho bệnh nhân, câu ngắn, dễ hiểu. Có thể nhắc kiểm soát đường huyết / huyết áp
  nếu chỉ số tương ứng cao.
- follow_up chọn đúng một trong: {", ".join(FOLLOW_UP_OPTIONS)}. Mức bệnh càng nặng / càng
  nhiều kết quả bất thường thì tái khám càng sớm. Đây chỉ là đề xuất để bác sĩ phê duyệt.
- Viết tiếng Việt, văn phong y khoa, ngắn gọn."""
    out = _structured([{"role": "user", "content": prompt}], "encounter_draft", _SCHEMA)
    # The model sometimes writes a literal "\n" instead of a line break, or keeps
    # a numbered list on one line -- normalise to one item per line.
    diagnosis = out["diagnosis"].replace("\\n", "\n").strip()
    out["diagnosis"] = re.sub(r"\s+(?=\d+\.\s)", "\n", diagnosis)
    return out
