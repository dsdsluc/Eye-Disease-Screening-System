# Bàn giao: nội dung cần đưa vào báo cáo Word (theo nhận xét GVHD)

**Dành cho:** agent sẽ chỉnh sửa file Word báo cáo tốt nghiệp.
**Báo cáo cần sửa:** `2224802010925_HaMinhPhuong_BaoCaoTotNghiep_Ver1.0.docx` (thư mục gốc repo).
**Nhận xét gốc:** `Nhan_xet_BCTN_Ha_Minh_Phuong.docx`.

**Quy tắc:**
- Mọi số liệu dưới đây đã được chạy và kiểm chứng. **Không chạy lại, không tự thêm số liệu nào khác.**
- Định dạng số theo kiểu Việt Nam (dấu thập phân là dấu phẩy: 0,805). Giữ thuật ngữ thống nhất: QWK, ensemble, mô hình đơn, backbone, fold.
- Giữ giọng văn trung thực: chỉ khẳng định điều có bằng chứng; ghi rõ giới hạn.
- Cuối cùng lập **bảng giải trình** (góp ý → nội dung đã sửa → vị trí sửa), GVHD yêu cầu.

File minh chứng chi tiết (nếu cần trích thêm): `data/evaluation/dr_external/report.md`, `data/evaluation/gates_external.md`, `data/evaluation/latency.md`, `plans/nhan_xet_checklist.md`.

---

## 1. Chương 2 — Nguồn checkpoint và quy trình huấn luyện DR (góp ý 2.2, 2.3)

Thêm một bảng "Nguồn và cấu hình huấn luyện mô hình DR". Toàn bộ 20 checkpoint do sinh viên tự huấn luyện trên Google Colab (GPU A100 40GB); phần kế thừa là trọng số ImageNet của thư viện timm và các bộ dữ liệu công khai. Mã nguồn: notebook `Phase1_Phase2_folding_models.ipynb`.

| Giai đoạn | Dữ liệu | Cách chia | Cấu hình chính | Tiêu chí chọn |
|---|---|---|---|---|
| Phase 1 – tiền huấn luyện | EyePACS 2015 (bản tiền xử lý 224×224), 35.108 ảnh | 80/20 phân tầng theo ảnh, seed 42 (28.086 / 7.022) | Hồi quy 1 đầu ra; ClassBalancedMSELoss (trọng số lớp theo effective number); AdamW (backbone 1e-4, head 1e-3, weight decay 1e-4); 30 epoch, warmup + cosine; batch 32; AMP; tăng cường: lật ngang/dọc, xoay 15°, ColorJitter | Checkpoint QWK validation cao nhất |
| Phase 2 – fine-tune 5 fold | APTOS 2019 (train.csv), 3.662 ảnh | StratifiedKFold 5 fold, shuffle, seed 42 (~2.930 train / ~732 val mỗi fold) | Khởi tạo từ Phase 1; cùng loss/optimizer; 30 epoch, warmup 2, early stopping patience 6 | Mỗi fold: epoch có QWK val cao nhất, ngưỡng tối ưu bằng Nelder-Mead trên chính fold val |
| Phase 3 – kết hợp | Dự đoán ngoài fold (OOF) trên 3.662 ảnh APTOS × 4 backbone | — | Trung bình cộng → tối ưu ngưỡng; tìm trọng số bằng random search | QWK OOF cao nhất |

4 backbone: Inception-v4, Inception-ResNet-v2, SE-ResNeXt50-32x4d, SE-ResNeXt101-32x4d; 5 fold mỗi backbone = 20 mạng; ảnh đầu vào 224×224.

**Ngưỡng và trọng số (góp ý 2.3)** — phải nêu rõ:
- Ngưỡng phân độ cuối: 0,565 / 1,358 / 2,785 / 3,334. Trọng số: Inception-v4 0,201; Inception-ResNet-v2 0,172; SE-ResNeXt50 0,361; SE-ResNeXt101 0,265.
- Cả ngưỡng và trọng số đều được chọn trên **cùng tập OOF APTOS** (mục tiêu: tối đa QWK). Vì vậy QWK OOF là **kết quả chọn mô hình**, không phải đánh giá cuối:
  - Ensemble trung bình cộng: QWK OOF = 0,9261
  - Ensemble có trọng số: QWK OOF = 0,9284 (trọng số chỉ thêm +0,002)
- QWK validation từng fold (0,90–0,94) cũng lạc quan vì ngưỡng tối ưu trên chính fold val.
- Đánh giá cuối được làm riêng trên 2 tập độc lập (mục 2 bên dưới); không tham số nào chỉnh trên các tập này.

---

## 2. Chương 3 — Đánh giá DR: mô hình đơn vs ensemble (góp ý 2.1, ưu tiên cao)

### 2.1. Sửa phần QWK 0,9524
20 ảnh `test_images` được lấy ngẫu nhiên từ chính APTOS train.csv → mỗi ảnh nằm trong tập huấn luyện của 4/5 fold và trong tập OOF dùng để chọn trọng số. **QWK 0,9524 chỉ minh họa hệ thống chạy được, không dùng làm bằng chứng hiệu năng hay so sánh với mô hình đơn.** Không so sánh con số này với QWK từng fold.

### 2.2. Thiết lập đánh giá độc lập (viết thành mục mới)
- **IDRiD** (Ấn Độ, máy Kowa): 455 ảnh có nhãn (bản Kaggle). Phân bố mức 0–4: 129 / 22 / 156 / 84 / 64.
- **Messidor-2** (Pháp, máy Topcon TRC NW6), nhãn hội chẩn của Google Brain (Krause et al., 2018): 1.744 ảnh chấm được. Phân bố mức 0–4: 1.017 / 270 / 347 / 75 / 35.
- Không thuộc EyePACS hay APTOS → độc lập với cả 2 giai đoạn huấn luyện.
- So sánh trên **cùng ảnh, cùng tiền xử lý**: 20 mô hình đơn (ngưỡng riêng lưu trong checkpoint), 4 backbone (trung bình 5 fold), ensemble trung bình cộng, ensemble có trọng số (hệ thống đang triển khai).
- Chỉ số: QWK (CI 95% bootstrap 2.000 lần), accuracy, ±1 mức, độ nhạy/độ đặc hiệu/AUC cho "DR cần chuyển khám" (mức ≥ 2), ma trận nhầm lẫn 5×5; so sánh ghép cặp bằng bootstrap.
- Thêm cột ngưỡng làm tròn 0,5/1,5/2,5/3,5 (không tối ưu trên dữ liệu nào) để kiểm tra kết luận không phụ thuộc ngưỡng — kết luận không đổi.

### 2.3. Bảng kết quả chính (ngưỡng đã tối ưu sẵn)

**IDRiD (n = 455)**

| Phương pháp | QWK | CI 95% | Accuracy | ±1 mức | Độ nhạy (≥2) | Độ đặc hiệu (≥2) | AUC (≥2) |
|---|---|---|---|---|---|---|---|
| Mô hình đơn – trung bình 20 mạng | 0,777 | — | — | — | — | — | — |
| Mô hình đơn – trung vị (SE-ResNeXt50 fold 4) | 0,785 | — | 0,547 | 0,921 | 0,826 | 0,993 | 0,983 |
| Mô hình đơn – kém nhất (Inception-ResNet-v2 fold 2) | 0,712 | — | 0,527 | 0,881 | 0,865 | 0,980 | 0,976 |
| Mô hình đơn – tốt nhất* (SE-ResNeXt101 fold 1) | 0,839 | 0,808–0,866 | 0,611 | 0,952 | 0,895 | 0,987 | 0,988 |
| Backbone Inception-v4 (5 fold) | 0,776 | 0,741–0,808 | 0,569 | 0,912 | 0,901 | 0,960 | 0,982 |
| Backbone Inception-ResNet-v2 | 0,747 | 0,710–0,781 | 0,534 | 0,903 | 0,816 | 1,000 | 0,983 |
| Backbone SE-ResNeXt50 | 0,781 | 0,745–0,813 | 0,554 | 0,914 | 0,816 | 1,000 | 0,987 |
| Backbone SE-ResNeXt101 | 0,831 | 0,800–0,859 | 0,607 | 0,952 | 0,888 | 1,000 | 0,991 |
| Ensemble trung bình cộng | 0,800 | 0,764–0,828 | 0,574 | 0,934 | 0,885 | 1,000 | 0,990 |
| **Ensemble có trọng số (triển khai)** | **0,805** | 0,775–0,835 | 0,580 | 0,936 | 0,878 | 1,000 | 0,990 |

**Messidor-2 (n = 1.744)**

| Phương pháp | QWK | CI 95% | Accuracy | ±1 mức | Độ nhạy (≥2) | Độ đặc hiệu (≥2) | AUC (≥2) |
|---|---|---|---|---|---|---|---|
| Mô hình đơn – trung bình 20 mạng | 0,566 | — | — | — | — | — | — |
| Mô hình đơn – trung vị (SE-ResNeXt50 fold 3) | 0,583 | — | 0,612 | 0,876 | 0,403 | 0,980 | 0,865 |
| Mô hình đơn – kém nhất (Inception-ResNet-v2 fold 0) | 0,468 | — | 0,601 | 0,834 | 0,282 | 0,984 | 0,818 |
| Mô hình đơn – tốt nhất* (SE-ResNeXt101 fold 2) | 0,685 | 0,649–0,719 | 0,620 | 0,942 | 0,475 | 0,984 | 0,915 |
| Backbone Inception-v4 | 0,563 | 0,522–0,602 | 0,565 | 0,895 | 0,361 | 0,986 | 0,870 |
| Backbone Inception-ResNet-v2 | 0,517 | 0,471–0,556 | 0,570 | 0,873 | 0,282 | 0,986 | 0,838 |
| Backbone SE-ResNeXt50 | 0,603 | 0,563–0,642 | 0,612 | 0,889 | 0,392 | 0,990 | 0,871 |
| Backbone SE-ResNeXt101 | 0,679 | 0,644–0,711 | 0,630 | 0,929 | 0,440 | 0,989 | 0,917 |
| Ensemble trung bình cộng | 0,610 | 0,571–0,643 | 0,601 | 0,903 | 0,381 | 0,992 | 0,899 |
| **Ensemble có trọng số (triển khai)** | **0,614** | 0,575–0,651 | 0,602 | 0,904 | 0,385 | 0,992 | 0,900 |

\* "Tốt nhất/kém nhất" được xác định trên chính tập kiểm thử → chỉ là mốc tham chiếu lạc quan, không phải mô hình có thể chọn trước.

### 2.4. So sánh ghép cặp: ΔQWK = ensemble có trọng số − phương pháp khác (bootstrap)

| So với | IDRiD ΔQWK (CI 95%) | Messidor-2 ΔQWK (CI 95%) | Diễn giải |
|---|---|---|---|
| Mô hình đơn trung vị | +0,020 (+0,000 – +0,042) | +0,032 (+0,013 – +0,050) | Ensemble tốt hơn một mô hình đơn điển hình (biên mỏng ở IDRiD) |
| Ensemble trung bình cộng | +0,006 (+0,000 – +0,013) | +0,004 (−0,003 – +0,011) | Trọng số gần như không đóng góp |
| Backbone Inception-v4 | +0,029 (+0,008 – +0,051) | +0,051 (+0,031 – +0,072) | Ensemble tốt hơn |
| Backbone Inception-ResNet-v2 | +0,059 (+0,035 – +0,082) | +0,098 (+0,077 – +0,118) | Ensemble tốt hơn |
| Backbone SE-ResNeXt50 | +0,024 (+0,005 – +0,045) | +0,011 (−0,004 – +0,027) | Tốt hơn ở IDRiD, chưa khác biệt ở Messidor-2 |
| **Backbone SE-ResNeXt101** | **−0,025 (−0,044 – −0,007)** | **−0,065 (−0,083 – −0,048)** | **Ensemble KÉM hơn** |
| Mô hình đơn tốt nhất* | −0,033 (−0,056 – −0,011) | −0,071 (−0,094 – −0,047) | Mốc lạc quan, chỉ tham khảo |

### 2.5. Ma trận nhầm lẫn 5×5 — ensemble có trọng số (hàng = nhãn thật, cột = dự đoán)

IDRiD:

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 103 | 26 | 0 | 0 | 0 |
| 1 | 7 | 15 | 0 | 0 | 0 |
| 2 | 1 | 34 | 120 | 1 | 0 |
| 3 | 0 | 2 | 67 | 13 | 2 |
| 4 | 0 | 0 | 26 | 25 | 13 |

Messidor-2:

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 934 | 75 | 6 | 2 | 0 |
| 1 | 247 | 21 | 1 | 1 | 0 |
| 2 | 136 | 137 | 73 | 1 | 0 |
| 3 | 0 | 7 | 57 | 9 | 2 |
| 4 | 0 | 1 | 15 | 6 | 13 |

Nhận xét: mô hình có xu hướng hạ mức — mức 3, 4 thường bị xếp về 2; ở Messidor-2, 136/347 ảnh mức 2 bị xếp về mức 0 (nguyên nhân độ nhạy thấp).

### 2.6. Kết luận về câu hỏi "ensemble có tốt hơn mô hình đơn không" (thay câu trả lời RQ2)

Viết theo ý sau (có thể dùng nguyên văn):

> "Trên APTOS (dự đoán ngoài fold), ensemble đạt QWK 0,926–0,928; tuy nhiên đây là tập dùng để chọn ngưỡng và trọng số. Trên hai tập độc lập, QWK của ensemble có trọng số là 0,805 (IDRiD) và 0,614 (Messidor-2). Ensemble tốt hơn mô hình đơn điển hình (trung vị) và tốt hơn ba trên bốn backbone, nhưng **kém hơn có ý nghĩa thống kê so với backbone SE-ResNeXt101** dùng riêng (ΔQWK −0,025 và −0,065). Trọng số tối ưu trên APTOS hầu như không cải thiện so với trung bình cộng (+0,002 trên OOF APTOS; +0,006 và +0,004 trên hai tập độc lập). Vì vậy, nghiên cứu chưa chứng minh được ensemble vượt trội mô hình đơn tốt nhất; lợi ích chính của ensemble là giảm rủi ro chọn phải một mô hình đơn yếu. Lưu ý: SE-ResNeXt101 chỉ được xác định là tốt nhất nhờ đánh giá trên các tập kiểm thử này, nên việc chuyển sang dùng riêng mô hình này cần được kiểm chứng trên một tập độc lập khác."

### 2.7. Diễn giải sự suy giảm khi đổi miền dữ liệu

> "QWK giảm từ khoảng 0,93 (APTOS) xuống 0,805 (IDRiD) và 0,614 (Messidor-2) cho thấy mô hình chịu ảnh hưởng của khác biệt miền dữ liệu: thiết bị chụp và điều kiện ảnh khác nhau, quần thể khác nhau, và tiêu chí gán nhãn của nhóm chuyên gia khác nhau (đặc biệt ranh giới mức 1/mức 2 ở Messidor-2). Độ phân giải đầu vào 224×224 cũng có thể làm mất tổn thương nhỏ như vi phình mạch. Khả năng xếp hạng vẫn được duy trì (AUC phát hiện DR cần chuyển khám 0,990 trên IDRiD và 0,900 trên Messidor-2), nhưng ngưỡng chọn trên APTOS không còn phù hợp với Messidor-2 (độ nhạy 0,385 tại độ đặc hiệu 0,992). Hệ thống vì vậy chỉ phù hợp vai trò nguyên mẫu hỗ trợ sàng lọc; cần hiệu chỉnh ngưỡng hoặc huấn luyện bổ sung trên dữ liệu địa phương trước khi sử dụng thực tế."

### 2.8. Giới hạn của đánh giá (ghi vào cuối mục)
- Đây là đánh giá hồi cứu trên dữ liệu công khai, không phải đánh giá lâm sàng.
- Bản Kaggle của IDRiD có 455 ảnh (bộ gốc 516); Messidor-2 đã loại ảnh không chấm được.
- Nhãn IDRiD/Messidor-2 theo thang ICDR nhưng do nhóm chuyên gia khác chấm → một phần sai số đến từ khác biệt gán nhãn.
- Mức 1 ở IDRiD chỉ có 22 ảnh → chưa đủ để đánh giá riêng mức này.

### 2.9. Phạm vi đề tài (góp ý 2.4)
Ghi rõ: DR là bài toán chính; AMD, glôcôm, đục thủy tinh thể, đa bệnh là **phần mở rộng thử nghiệm**.

---

## 3. LLM (góp ý 3.1–3.5) — sửa nội dung chính + phụ lục prompt cho khớp code hiện tại

### 3.1. Bảng đầu vào/đầu ra từng chức năng LLM (thay các mô tả mâu thuẫn)

| Chức năng | Dữ liệu gửi OpenAI | Phần tính bằng code | Phần LLM sinh | Bác sĩ duyệt |
|---|---|---|---|---|
| Tóm tắt kết quả DR | Mức 0–4, điểm liên tục, điểm 4 backbone (không có ảnh) | Nhãn mức độ, lịch tái khám (bảng cố định), mức đồng thuận, cảnh báo sát ranh giới | Đoạn tóm tắt, các điểm cần chú ý (chỉ diễn đạt lại) | Có |
| Giải thích Grad-CAM (chỉ bác sĩ) | Mức, điểm, độ chênh giữa backbone **và ảnh Grad-CAM chồng lên ảnh đáy mắt (512 px)** — chức năng duy nhất gửi ảnh | Bản đồ nhiệt | Vị trí tương đối và mức tập trung của vùng chú ý (không gọi tên tổn thương) | Có |
| Bản nháp kết luận lượt khám | Kết quả từng dịch vụ theo mắt (ghi rõ nguồn AI hay bác sĩ), chỉ số lâm sàng, nhóm tuổi, giới tính (không ảnh, không tên/mã bệnh nhân) | Danh sách 5 mốc tái khám cho phép | Chẩn đoán nháp, kết luận, lời dặn, mốc tái khám đề xuất, điểm cần kiểm tra | Bắt buộc, sửa trước khi lưu |

Sửa mọi câu "chỉ gửi dữ liệu có cấu trúc" thành đúng như bảng (ngoại lệ là Grad-CAM).

### 3.2. Lịch tái khám
- Tóm tắt DR: lịch lấy từ **bảng cố định trong code** theo mức độ (LLM không quyết định).
- Bản nháp kết luận: LLM **đề xuất** 1 trong 5 mốc cố định (12 tháng / 6 tháng / 3 tháng / 1 tháng / khẩn cấp trong tuần); prompt ghi rõ "chỉ là đề xuất để bác sĩ phê duyệt".
- Bảng cố định là khuyến nghị tham khảo (nêu nguồn chuyên môn nếu báo cáo có; nếu không có thì ghi là bảng tham khảo do nhóm xây dựng, cần chuyên gia xác nhận).

### 3.3. Prompt nhãn áp/glôcôm (đã sửa trong code; cập nhật phụ lục)
Bỏ quy tắc cũ "AI gợi ý glôcôm nhưng nhãn áp ≤ 21 mmHg là mâu thuẫn". Quy tắc mới trong prompt:
> "Khi dữ liệu chưa đủ hoặc có điểm cần đối chiếu giữa kết quả AI và chỉ số lâm sàng, nêu rõ giới hạn đó và đề nghị bác sĩ đánh giá thêm. KHÔNG tự loại trừ hay khẳng định bệnh từ một chỉ số (ví dụ nhãn áp trong giới hạn bình thường không loại trừ glôcôm)."

Nguồn: National Eye Institute, "Glaucoma and Eye Pressure".

### 3.4. Grad-CAM và độ đồng thuận (đã sửa trong code; cập nhật phụ lục, ảnh minh họa, phần diễn giải)
- Prompt Grad-CAM mới: chỉ mô tả vị trí tương đối và mức tập trung/phân tán của vùng màu ấm; **không gọi tên tổn thương** (vi phình mạch, xuất huyết, xuất tiết…), không suy ra mức độ bệnh, không chẩn đoán. Nêu rõ: bản đồ nhiệt chỉ cho biết vùng ảnh ảnh hưởng đến dự đoán, không xác nhận vị trí hay loại tổn thương.
- Prompt tóm tắt DR thêm: "độ đồng thuận chỉ cho biết các mô hình thành phần cho kết quả giống nhau; các mô hình có thể cùng sai — không được viết rằng đồng thuận cao cho thấy kết quả chính xác".
- **Xoá/sửa câu "đồng thuận cao cho thấy tính chính xác"** trong báo cáo.
- Nếu ảnh minh họa cũ có LLM gọi tên tổn thương → cần chụp lại hoặc ghi chú là phiên bản cũ.

### 3.5. Kiểm soát đầu ra LLM (mới bổ sung trong code)
- JSON đúng cấu trúc **không bảo đảm** nội dung đúng.
- Code xử lý: LLM từ chối trả lời, câu trả lời bị cắt do quá dài, JSON không hợp lệ, thiếu trường bắt buộc → trả lỗi 502 với thông báo rõ ràng, giao diện không hiển thị bản nháp dở dang.
- Code kiểm tra nội dung sau khi LLM trả lời: nếu có tên tổn thương (với Grad-CAM), cụm "được chẩn đoán", hoặc coi độ đồng thuận là bằng chứng chính xác → yêu cầu LLM viết lại 1 lần; vẫn vi phạm → từ chối kết quả.
- Có 8 kiểm thử tự động cho các tình huống trên.
- Thống nhất gọi hệ thống là **"nguyên mẫu hỗ trợ sàng lọc, chưa được đánh giá lâm sàng"** ở mọi chương; bỏ các câu suy ra "đủ điều kiện sử dụng trong khám chữa bệnh".

---

## 4. Dữ liệu và thực nghiệm khác

### 4.1. Glôcôm (Bảng 3.6) — chỉ sửa diễn giải
Số liệu đúng (accuracy 0,770 ở hai ngưỡng không phải lỗi). Sửa: mức giảm F1 từ ~0,873 xuống 0,788 xảy ra trên hai điều kiện khác cả nguồn dữ liệu lẫn dạng ảnh → không quy toàn bộ cho bước định vị/cắt ảnh; nêu thêm khả năng khác biệt nguồn, nhãn, phân bố. Diễn đạt nhãn AIROGS đúng: "cần chuyển khám (RG) / không cần chuyển khám (NRG)", không phải "glôcôm / bình thường".

### 4.2. Đục thủy tinh thể — biến đổi phụ thuộc nhãn
Từ notebook huấn luyện: làm mờ Gaussian σ = 1 áp dụng cho **mọi ảnh nhãn "normal" ở cả tập train và validation** (1.014 / 178 ảnh; không có tập test riêng). **Lúc suy luận hệ thống không làm mờ ảnh** → dữ liệu đánh giá khác đầu vào thực tế. Đổi câu "F1 bằng 1 xác nhận học lối tắt" thành "F1 = 1,000 ngay từ epoch 3 là **dấu hiệu cảnh báo** nguy cơ học lối tắt; chưa đủ để xác định chắc chắn nguyên nhân".

### 4.3. ODIR (6.392 ảnh) và loại trùng
Bổ sung quy trình tạo tập, cách chuyển nhãn đa bệnh thành một nhãn, xử lý ca nhiều bệnh, số mẫu từng lớp trong từng tập (lấy từ notebook multidisease của sinh viên). Ghi rõ: MD5 chỉ phát hiện tệp giống hệt nhau, không phát hiện ảnh đã nén/cắt/đổi kích thước; khác nhãn giữa nguồn không mặc định là sai nhãn.

### 4.4. Cổng chất lượng và cổng loại ảnh — thay số liệu cũ bằng kiểm định độc lập
Sửa câu cũ thành: "ngưỡng 0,9 làm giảm số ảnh bị xếp vào nhóm chất lượng loại bỏ từ 13 xuống 2 trên 20 ảnh khảo sát" và nói rõ 20 ảnh này cũng là ảnh dùng để chọn ngưỡng (chưa phải kiểm định). Bổ sung kiểm định trên dữ liệu **không dùng để chọn ngưỡng/prompt**:

| Kiểm tra | n | Kết quả | Tỷ lệ | CI 95% (Wilson) |
|---|---|---|---|---|
| Cổng CLIP cho qua ảnh đáy mắt — IDRiD | 455 | 455 qua | 1,000 | 0,992–1,000 |
| Cổng CLIP cho qua ảnh đáy mắt — Messidor-2 | 1.744 | 1.744 qua | 1,000 | 0,998–1,000 |
| Cổng CLIP từ chối ảnh mắt ngoài/khuôn mặt | 14 | 14 bị từ chối | 1,000 | 0,785–1,000 |
| Ảnh chuyên gia chấm "chấm được" bị cảnh báo "reject" (Messidor-2, ngưỡng 0,9) | 1.744 | 4 | 0,002 | 0,001–0,006 |

- Nếu dùng argmax (P(reject) ≥ 0,5) thay ngưỡng 0,9: 46/1.744 ảnh chấm được bị xếp "reject" → ngưỡng 0,9 giảm cảnh báo sai.
- Giới hạn: bản Kaggle Messidor-2 không kèm ảnh "không chấm được" nên **chưa đo được khả năng phát hiện ảnh kém**; tập ảnh không phải đáy mắt nhỏ (14 ảnh) → chưa chứng minh cổng nhận biết mọi ảnh ngoài phân bố. Hệ thống chỉ cảnh báo chất lượng, không chặn ảnh.

### 4.5. Thời gian xử lý — thay số liệu cũ
Điều kiện đo thống nhất: GPU NVIDIA RTX 5050 Laptop (8 GB), Windows 11, Python 3.10, PyTorch 2.9.1 (CUDA 12.8); 20 ảnh APTOS × 5 lượt = 100 lần đo mỗi bước; 3 ảnh khởi động không tính; mô hình đã nạp sẵn vào VRAM.

Từng bước (trong tiến trình, không HTTP, không mạng, không LLM):

| Bước | n | Trung vị (ms) | p10–p90 (ms) | min–max (ms) |
|---|---|---|---|---|
| Cổng loại ảnh (CLIP) | 100 | 95 | 41–150 | 34–228 |
| Cổng chất lượng (QuickQual) | 100 | 154 | 57–238 | 47–409 |
| Ensemble DR (20 mạng) | 100 | 646 | 389–845 | 354–1.266 |
| Grad-CAM DR | 100 | 968 | 731–1.189 | 634–1.795 |
| Chuỗi /predict (cổng + chất lượng + DR) | 100 | 903 | 486–1.225 | 441–1.831 |

Đầu-cuối qua HTTP (localhost; có tải ảnh lên; **không** gồm Internet, Cloudinary, LLM):

| Gọi | n | Trung vị (ms) | p10–p90 (ms) | Thông lượng (ảnh/s) |
|---|---|---|---|---|
| /predict có cổng chất lượng, đồng thời 1 | 100 | 1.205 | 685–1.471 | 0,87 |
| /predict có cổng chất lượng, đồng thời 2 | 100 | 1.817 | 1.364–2.024 | 1,12 |
| /predict bỏ cổng chất lượng, đồng thời 1 | 100 | 936 | 604–1.125 | 1,11 |
| /predict bỏ cổng chất lượng, đồng thời 2 | 100 | 1.477 | 1.150–1.666 | 1,36 |

**Sửa kết luận cũ "cổng kiểm soát không làm tăng thời gian"** thành: "trong cùng điều kiện đo, cổng loại ảnh và cổng chất lượng chiếm trung vị khoảng 28% thời gian của chuỗi /predict (khoảng 250 ms/ảnh)".

---

## 5. Kiểm thử và dữ liệu (góp ý 5.1)

- **Kiểm thử phần mềm (mô hình giả lập):** 106 ca pytest, tất cả đạt; thay mô hình bằng bản giả để kiểm tra định tuyến, xác thực API key, xử lý lỗi, giới hạn kích thước tệp, timeout, cổng loại ảnh, LLM (đã gọi giả). (Cập nhật con số 66 cũ nếu báo cáo còn ghi 66.)
- **Kiểm thử với mô hình thật (mới):** 12 ca chạy toàn bộ chuỗi thật (cổng CLIP → chất lượng → mô hình) trên ảnh thật, tất cả đạt: nạp đủ mô hình; DR chấm 5 ảnh mức 0–4 lệch không quá 1 mức; Grad-CAM trả ảnh PNG; ảnh khuôn mặt bị 3 endpoint đáy mắt từ chối (422); /screen chạy đủ DR + glôcôm + đa bệnh + AMD trên 1 ảnh; glôcôm cho điểm nhóm cần chuyển khám cao hơn nhóm không cần; ảnh đáy mắt bị endpoint đục thủy tinh thể từ chối; đục thủy tinh thể phân loại được ảnh mắt ngoài. Ghi rõ đây là kiểm thử chạy thông (smoke test), không phải đánh giá độ chính xác.
- **Đánh giá mô hình thật** là mục 2 (DR độc lập) và mục 4.4 (cổng).
- **Dữ liệu gửi ra ngoài:** OpenAI — xem bảng 3.1 (không gửi tên/mã/thông tin liên hệ; chỉ Grad-CAM có ảnh); Cloudinary — ảnh gốc lưu tại thư mục `fundas/raw/` với tên ngẫu nhiên (UUID), URL công khai nhưng khó đoán; Cơ sở dữ liệu PostgreSQL (Neon) — kết quả sàng lọc, chỉ số lâm sàng, đánh giá của bác sĩ.
- **Phân quyền API:** sinh viên quyết định không bổ sung kiểm thử phân quyền trong phạm vi bản demo — không viết là đã có kiểm thử phân quyền.
- **Giấy phép:** ghi riêng giấy phép mã nguồn, trọng số và từng bộ dữ liệu (APTOS, EyePACS: điều khoản cuộc thi Kaggle; IDRiD; Messidor-2; ORIGA, RIM-ONE: điều khoản nghiên cứu/phi thương mại; bộ ảnh đục thủy tinh thể lấy từ Google Image Search — bản quyền không chắc chắn). Không mặc định "phi thương mại" là đủ điều kiện sử dụng.

---

## 6. Hình thức (góp ý 5.2) — làm trực tiếp trong Word
- Thay bìa "BÁO CÁO ĐỒ ÁN" theo mẫu BM09; sửa "CNTT0" và các trường trống.
- Thêm tóm tắt (mục tiêu, phương pháp, kết quả có căn cứ, giới hạn; khoảng 200–300 từ) — dùng số liệu mục 2 (không dùng 0,9524).
- Thêm bìa phụ; đặt lại tên chương/mục còn dạng "hoặc…"; cập nhật mục lục, danh mục bảng/hình, dẫn chiếu.
- Chuẩn hóa thuật ngữ, dấu thập phân, công thức, trích dẫn, phiên bản dữ liệu.
- Bổ sung tài liệu tham khảo: IDRiD (Porwal et al., 2018), Messidor-2 (Decencière et al., 2014; nhãn Krause et al., 2018), NEI "Glaucoma and Eye Pressure".
