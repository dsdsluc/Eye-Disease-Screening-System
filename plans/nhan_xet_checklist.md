# Góp ý GVHD → phần đã làm trong project (không sửa Word)

Nguồn: `Nhan_xet_BCTN_Ha_Minh_Phuong.docx`. Cột "Minh chứng" là file/số liệu để đưa vào báo cáo.

| Mục | Yêu cầu | Đã làm trong project | Minh chứng |
|---|---|---|---|
| 2.1 | Đánh giá DR trên tập độc lập; so sánh mô hình đơn / ensemble trung bình / ensemble có trọng số; ma trận 5×5 | `scripts/evaluate_dr_external.py`: IDRiD (455 ảnh) + Messidor-2 (1.744 ảnh), 20 mô hình đơn + 4 backbone + 2 ensemble, cùng ảnh, cùng tiền xử lý; QWK + CI bootstrap, so sánh ghép cặp, 5×5, referable DR | `data/evaluation/dr_external/report.md`, `results.json`, `scores_*.csv` |
| 2.3 | Không chọn ngưỡng/trọng số trên tập kiểm thử | Không tham số nào chỉnh trên IDRiD/Messidor-2; thêm cột ngưỡng làm tròn 0,5/1,5/2,5/3,5 (không tối ưu) để tách ảnh hưởng của ngưỡng | như trên |
| 2.2 | Nguồn checkpoint DR, notebook huấn luyện | Notebook tìm thấy: `ggcolab/Phase1_Phase2_folding_models (1).ipynb` — tóm tắt ở mục bên dưới | `ggcolab/` |
| 3.1 | Thống nhất đầu vào LLM | Docstring `inference/llm/explain.py` + `inference/routers/llm.py` sửa theo thực tế: chỉ `dr-clinical-explanation` gửi ảnh (Grad-CAM chồng lên ảnh đáy mắt 512px); report & encounter-draft chỉ gửi dữ liệu có cấu trúc; không gửi tên/mã/liên hệ | bảng bên dưới |
| 3.2 | Lịch tái khám | DR report: lịch lấy từ bảng cố định `CLINICAL_GUIDANCE` (LLM không quyết định). Bản nháp kết luận: LLM chọn 1 trong 5 mốc cố định, prompt ghi rõ "chỉ là đề xuất để bác sĩ phê duyệt" | `inference/llm/explain.py`, `inference/llm/conclusion.py` |
| 3.3 | Prompt nhãn áp/glôcôm | Đã thay quy tắc "≤21 mmHg là mâu thuẫn" bằng câu GVHD đề xuất | `inference/llm/conclusion.py` |
| 3.4 | Grad-CAM không gọi tên tổn thương; đồng thuận ≠ chính xác | Prompt sửa + **code kiểm tra đầu ra**: nếu LLM gọi tên tổn thương, viết "được chẩn đoán" hoặc coi đồng thuận là chính xác → yêu cầu viết lại 1 lần, vẫn sai → từ chối (502) | `explain.py` (`_structured_checked`), `tests/test_llm.py` |
| 3.5 | Xử lý lỗi/đầu ra vượt phạm vi | LLM từ chối, bị cắt, JSON sai, thiếu trường → 502 có thông báo rõ thay vì 500 | `tests/test_llm.py` (8 test mới) |
| 4.2 | Làm mờ Gaussian theo nhãn (đục thủy tinh thể) | Kiểm tra: suy luận KHÔNG làm mờ (chỉ Resize + Normalize) → đúng là khác biệt train/thực tế, cần ghi trong báo cáo | `inference/models/cataract/engine.py` |
| 4.4 | Cổng chất lượng 0,9 và cổng CLIP chưa kiểm định độc lập | `scripts/evaluate_gates_external.py` trên 2.199 ảnh độc lập + 14 ảnh không phải đáy mắt | `data/evaluation/gates_external.md` |
| 4.5 | Đo thời gian thống nhất | `scripts/benchmark_latency.py`: cùng máy, cùng phiên bản, cùng 20 ảnh × 5 lượt, mô hình nạp sẵn; trung vị, p10–p90, min–max; tách từng bước và có/không cổng; HTTP ở concurrency 1 và 2 | `data/evaluation/latency.md` |
| 5.1 | Phân biệt test giả lập và test mô hình thật | 106 test dùng mô hình giả lập (`pytest`) + 12 test mô hình thật (`FUNDAS_REAL_MODELS=1`, 12/12 passed) | `tests/test_real_models.py` |
| 5.1 | Test phân quyền API | **Không làm** (quyết định của sinh viên: bản demo cá nhân) | — |

## Đầu vào / đầu ra của từng chức năng LLM (mục 3.1)

| Chức năng | Dữ liệu gửi OpenAI | Tính bằng code | LLM sinh | Bác sĩ duyệt |
|---|---|---|---|---|
| Tóm tắt DR (`/llm/dr-report`) | mức 0–4, điểm, điểm 4 backbone (không ảnh) | nhãn mức, lịch tái khám (bảng cố định), mức đồng thuận, sát ranh giới | `summary`, `attention_points` (diễn đạt lại) | có |
| Giải thích Grad-CAM (`/llm/dr-clinical-explanation`) | mức, điểm, độ chênh backbone + **ảnh Grad-CAM chồng lên ảnh đáy mắt (512px)** | bản đồ nhiệt | vị trí vùng chú ý, mức tập trung (không tên tổn thương) | có, chỉ bác sĩ thấy |
| Bản nháp kết luận (`/llm/encounter-draft`) | kết quả từng dịch vụ theo mắt (+ nguồn AI/bác sĩ), chỉ số lâm sàng, tuổi, giới (không ảnh, không tên/mã) | danh sách 5 mốc tái khám | chẩn đoán nháp, kết luận, lời dặn, mốc tái khám đề xuất, cảnh báo | bắt buộc, sửa trước khi lưu |

Dữ liệu khác: ảnh gốc lưu Cloudinary (`fundas/raw/<uuid>`, URL công khai nhưng khó đoán); kết quả + chỉ số lâm sàng lưu Postgres (Neon).

## Nguồn checkpoint DR (mục 2.2, 2.3) — đọc từ `ggcolab/Phase1_Phase2_folding_models (1).ipynb`

Toàn bộ do sinh viên tự huấn luyện trên Colab (A100 40GB); phần kế thừa: trọng số ImageNet của timm, bộ dữ liệu công khai.

| Giai đoạn | Dữ liệu | Cách chia | Cấu hình | Tiêu chí chọn |
|---|---|---|---|---|
| Phase 1 (tiền huấn luyện) | EyePACS 2015 bản tiền xử lý 224px (`preprocessed-diabetic-retinopathy`, 35.108 ảnh) | `train_test_split` 80/20 theo **ảnh**, stratify, seed 42 (28.086 / 7.022) — mắt trái/phải cùng bệnh nhân có thể rơi vào 2 phía | hồi quy 1 đầu ra, ClassBalancedMSELoss (trọng số lớp theo effective number, tính trên EyePACS), AdamW (backbone 1e-4, head 1e-3, wd 1e-4), 30 epoch, warmup + cosine, batch 32, AMP, augment flip/xoay 15°/ColorJitter | `phase1_best.pth` theo QWK val (kết quả số không còn lưu trong notebook) |
| Phase 2 (fine-tune 5 fold) | APTOS 2019 `train.csv`, 3.662 ảnh | `StratifiedKFold(5, shuffle=True, random_state=42)` → ~2.930 train / ~732 val mỗi fold | khởi tạo từ phase1_best; cùng loss/optimizer; 30 epoch, warmup 2, early stopping patience 6 | `fold_k_best.pth` = epoch có QWK val cao nhất, **ngưỡng tối ưu (Nelder-Mead) trên chính fold val đó** → QWK 0,90–0,94 mỗi fold là lạc quan |
| Phase 3 (ensemble) | dự đoán ngoài fold (OOF) 3.662 ảnh × 4 backbone | — | trung bình 4 backbone: OOF QWK **0,9261**; random search trọng số + tối ưu ngưỡng: OOF QWK **0,9284** (trọng số 0,201/0,172/0,361/0,265) | trọng số **và** ngưỡng chọn trên CÙNG tập OOF → 0,928 là kết quả chọn mô hình, không phải đánh giá cuối |

Hệ quả cho báo cáo:
- 20 ảnh `test_images/` được lấy ngẫu nhiên từ chính APTOS `train.csv` (cell [82], random_state=42) → mỗi ảnh nằm trong tập train của 4/5 fold và trong tập OOF dùng để chọn trọng số → QWK 0,9524 bị rò rỉ hoàn toàn, chỉ minh họa.
- Trên OOF APTOS, trọng số chỉ tăng QWK 0,926 → 0,928 (+0,002); trên IDRiD/Messidor-2 tăng +0,005/+0,004 → nhất quán: trọng số gần như không đóng góp.
- IDRiD và Messidor-2 không thuộc EyePACS hay APTOS → đánh giá ngoài vẫn độc lập.
- Cataract (`ggcolab/Fundas_Cataract_Training.ipynb`): Gaussian blur σ=1 áp cho MỌI ảnh nhãn normal ở cả train lẫn val (không có tập test riêng); lúc suy luận không làm mờ → val F1 = 1,000 từ epoch 3 là dấu hiệu cảnh báo học lối tắt.
