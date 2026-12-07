# Thời gian xử lý (đo trong một điều kiện thống nhất)

Phần cứng / phần mềm: GPU NVIDIA GeForce RTX 5050 Laptop GPU, CPU Intel64 Family 6 Model 186 Stepping 2, GenuineIntel, Windows-10-10.0.26300-SP0, Python 3.10.0, PyTorch 2.9.1+cu128 (CUDA 12.8).

Ảnh thử: 20 photos from test_images/ (APTOS, 4 per grade); mỗi phép đo lặp 5 lượt → n lần đo ghi trong bảng; 3 ảnh khởi động không tính. Mô hình đã nạp sẵn vào VRAM trước khi đo.

## Từng bước (trong tiến trình, không HTTP, không mạng, không LLM)

| Bước | n | Trung vị (ms) | p10–p90 (ms) | min–max (ms) |
|---|---|---|---|---|
| modality_gate | 100 | 95 | 41–150 | 34–228 |
| quality | 100 | 154 | 57–238 | 47–409 |
| dr_predict | 100 | 646 | 389–845 | 354–1266 |
| dr_explain | 100 | 968 | 731–1189 | 634–1795 |
| predict_pipeline (gate+quality+dr) | 100 | 903 | 486–1225 | 441–1831 |

Cổng loại ảnh + cổng chất lượng chiếm trung vị 28% thời gian của chuỗi /predict (gate + quality + DR) trên cùng ảnh, cùng lần đo.

## Đầu-cuối qua HTTP (localhost; có tải ảnh lên, KHÔNG có Internet, Cloudinary, LLM)

| Gọi | n | Trung vị (ms) | p10–p90 (ms) | min–max (ms) | Thông lượng (ảnh/s) |
|---|---|---|---|---|---|
| /predict gate+quality concurrency=1 | 100 | 1205 | 685–1471 | 610–1635 | 0.87 |
| /predict gate+quality concurrency=2 | 100 | 1817 | 1364–2024 | 932–2387 | 1.12 |
| /predict gate only concurrency=1 | 100 | 936 | 604–1125 | 525–1222 | 1.11 |
| /predict gate only concurrency=2 | 100 | 1477 | 1150–1666 | 657–2072 | 1.36 |

`gate only` = `?skip_quality=true` (cổng loại ảnh CLIP vẫn chạy); dịch vụ chạy 1 worker, INFERENCE_MAX_CONCURRENCY mặc định 2, mô hình DR khoá tuần tự nên concurrency 2 chủ yếu chồng phần I/O.
