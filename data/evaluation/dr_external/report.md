# DR — đánh giá trên tập độc lập (mô hình đơn vs ensemble)

Sinh bởi `scripts/evaluate_dr_external.py`. Không tham số nào (trọng số, ngưỡng, checkpoint) được chọn trên các tập này: tất cả lấy nguyên từ `config/ensemble/` và `models/` (chọn trên APTOS).

- **tuned**: ngưỡng đã tối ưu sẵn (mô hình đơn: ngưỡng lưu trong checkpoint fold; backbone/ensemble: `best_thresholds.npy`).
- **rounding**: ngưỡng 0,5/1,5/2,5/3,5 — không tối ưu trên dữ liệu nào.
- Referable DR = mức ≥ 2. CI 95% bằng bootstrap 2000 lần.
- Mô hình đơn tốt nhất/kém nhất được chọn TRÊN CHÍNH tập test → chỉ là mốc tham chiếu lạc quan.

## idrid (n = 455)

Số ảnh theo mức: mức 0: 129, mức 1: 22, mức 2: 156, mức 3: 84, mức 4: 64

Thời gian engine DR mỗi ảnh (đọc + cắt ảnh gốc + 20 mạng; mô hình đã nạp sẵn; phụ thuộc kích thước ảnh gốc của bộ dữ liệu — xem scripts/benchmark_latency.py cho phép đo có kiểm soát): trung vị 1.319s/ảnh, p10–p90 1.097–1.455s, n = 455.

20 mô hình đơn (ngưỡng tuned): QWK trung bình 0.777, thấp nhất 0.712 (single inception_resnet_v2/fold2), cao nhất 0.839 (single seresnext101_32x4d/fold1).

| Phương pháp | QWK (tuned) | CI 95% | Acc | ±1 mức | Sens ref. | Spec ref. | AUC ref. | QWK (rounding) |
|---|---|---|---|---|---|---|---|---|
| single seresnext101_32x4d/fold1 *(tốt nhất)* | 0.839 | 0.808–0.866 | 0.611 | 0.952 | 0.895 | 0.987 | 0.988 | 0.823 |
| single seresnext50_32x4d/fold4 *(trung vị)* | 0.785 | — | 0.547 | 0.921 | 0.826 | 0.993 | 0.983 | 0.815 |
| single inception_resnet_v2/fold2 *(kém nhất)* | 0.712 | — | 0.527 | 0.881 | 0.865 | 0.980 | 0.976 | 0.747 |
| backbone inception_v4 | 0.776 | 0.741–0.808 | 0.569 | 0.912 | 0.901 | 0.960 | 0.982 | 0.809 |
| backbone inception_resnet_v2 | 0.747 | 0.710–0.781 | 0.534 | 0.903 | 0.816 | 1.000 | 0.983 | 0.751 |
| backbone seresnext50_32x4d | 0.781 | 0.745–0.813 | 0.554 | 0.914 | 0.816 | 1.000 | 0.987 | 0.796 |
| backbone seresnext101_32x4d | 0.831 | 0.800–0.859 | 0.607 | 0.952 | 0.888 | 1.000 | 0.991 | 0.839 |
| ensemble mean | 0.800 | 0.764–0.828 | 0.574 | 0.934 | 0.885 | 1.000 | 0.990 | 0.810 |
| ensemble weighted (deployed) | 0.805 | 0.775–0.835 | 0.580 | 0.936 | 0.878 | 1.000 | 0.990 | 0.809 |

Chênh lệch QWK (ensemble có trọng số − phương pháp khác), bootstrap ghép cặp:

| So với | ΔQWK | CI 95% |
|---|---|---|
| single seresnext101_32x4d/fold1 | -0.033 | -0.056 – -0.011 |
| ensemble mean | +0.006 | +0.000 – +0.013 |
| backbone inception_v4 | +0.029 | +0.008 – +0.051 |
| backbone inception_resnet_v2 | +0.059 | +0.035 – +0.082 |
| backbone seresnext50_32x4d | +0.024 | +0.005 – +0.045 |
| backbone seresnext101_32x4d | -0.025 | -0.044 – -0.007 |
| single seresnext50_32x4d/fold4 | +0.020 | +0.000 – +0.042 |

CI chứa 0 → chưa đủ bằng chứng nói ensemble tốt hơn phương pháp đó trên tập này.

Ma trận nhầm lẫn 5×5 — single seresnext50_32x4d/fold4 (hàng = nhãn thật, cột = dự đoán):

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 107 | 21 | 1 | 0 | 0 |
| 1 | 11 | 11 | 0 | 0 | 0 |
| 2 | 7 | 41 | 102 | 6 | 0 |
| 3 | 0 | 4 | 59 | 19 | 2 |
| 4 | 0 | 1 | 23 | 30 | 10 |

Ma trận nhầm lẫn 5×5 — ensemble mean (hàng = nhãn thật, cột = dự đoán):

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 101 | 28 | 0 | 0 | 0 |
| 1 | 7 | 15 | 0 | 0 | 0 |
| 2 | 1 | 32 | 122 | 1 | 0 |
| 3 | 0 | 2 | 70 | 10 | 2 |
| 4 | 0 | 0 | 27 | 24 | 13 |

Ma trận nhầm lẫn 5×5 — ensemble weighted (deployed) (hàng = nhãn thật, cột = dự đoán):

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 103 | 26 | 0 | 0 | 0 |
| 1 | 7 | 15 | 0 | 0 | 0 |
| 2 | 1 | 34 | 120 | 1 | 0 |
| 3 | 0 | 2 | 67 | 13 | 2 |
| 4 | 0 | 0 | 26 | 25 | 13 |

## messidor2 (n = 1744)

Số ảnh theo mức: mức 0: 1017, mức 1: 270, mức 2: 347, mức 3: 75, mức 4: 35

Thời gian engine DR mỗi ảnh (đọc + cắt ảnh gốc + 20 mạng; mô hình đã nạp sẵn; phụ thuộc kích thước ảnh gốc của bộ dữ liệu — xem scripts/benchmark_latency.py cho phép đo có kiểm soát): trung vị 0.400s/ảnh, p10–p90 0.346–0.539s, n = 1744.

20 mô hình đơn (ngưỡng tuned): QWK trung bình 0.566, thấp nhất 0.468 (single inception_resnet_v2/fold0), cao nhất 0.685 (single seresnext101_32x4d/fold2).

| Phương pháp | QWK (tuned) | CI 95% | Acc | ±1 mức | Sens ref. | Spec ref. | AUC ref. | QWK (rounding) |
|---|---|---|---|---|---|---|---|---|
| single seresnext101_32x4d/fold2 *(tốt nhất)* | 0.685 | 0.649–0.719 | 0.620 | 0.942 | 0.475 | 0.984 | 0.915 | 0.705 |
| single seresnext50_32x4d/fold3 *(trung vị)* | 0.583 | — | 0.612 | 0.876 | 0.403 | 0.980 | 0.865 | 0.594 |
| single inception_resnet_v2/fold0 *(kém nhất)* | 0.468 | — | 0.601 | 0.834 | 0.282 | 0.984 | 0.818 | 0.471 |
| backbone inception_v4 | 0.563 | 0.522–0.602 | 0.565 | 0.895 | 0.361 | 0.986 | 0.870 | 0.572 |
| backbone inception_resnet_v2 | 0.517 | 0.471–0.556 | 0.570 | 0.873 | 0.282 | 0.986 | 0.838 | 0.522 |
| backbone seresnext50_32x4d | 0.603 | 0.563–0.642 | 0.612 | 0.889 | 0.392 | 0.990 | 0.871 | 0.609 |
| backbone seresnext101_32x4d | 0.679 | 0.644–0.711 | 0.630 | 0.929 | 0.440 | 0.989 | 0.917 | 0.670 |
| ensemble mean | 0.610 | 0.571–0.643 | 0.601 | 0.903 | 0.381 | 0.992 | 0.899 | 0.607 |
| ensemble weighted (deployed) | 0.614 | 0.575–0.651 | 0.602 | 0.904 | 0.385 | 0.992 | 0.900 | 0.626 |

Chênh lệch QWK (ensemble có trọng số − phương pháp khác), bootstrap ghép cặp:

| So với | ΔQWK | CI 95% |
|---|---|---|
| single seresnext101_32x4d/fold2 | -0.071 | -0.094 – -0.047 |
| ensemble mean | +0.004 | -0.003 – +0.011 |
| backbone inception_v4 | +0.051 | +0.031 – +0.072 |
| backbone inception_resnet_v2 | +0.098 | +0.077 – +0.118 |
| backbone seresnext50_32x4d | +0.011 | -0.004 – +0.027 |
| backbone seresnext101_32x4d | -0.065 | -0.083 – -0.048 |
| single seresnext50_32x4d/fold3 | +0.032 | +0.013 – +0.050 |

CI chứa 0 → chưa đủ bằng chứng nói ensemble tốt hơn phương pháp đó trên tập này.

Ma trận nhầm lẫn 5×5 — single seresnext50_32x4d/fold3 (hàng = nhãn thật, cột = dự đoán):

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 941 | 53 | 20 | 2 | 1 |
| 1 | 249 | 18 | 3 | 0 | 0 |
| 2 | 173 | 91 | 80 | 2 | 1 |
| 3 | 2 | 6 | 51 | 14 | 2 |
| 4 | 0 | 1 | 10 | 10 | 14 |

Ma trận nhầm lẫn 5×5 — ensemble mean (hàng = nhãn thật, cột = dự đoán):

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 933 | 75 | 7 | 2 | 0 |
| 1 | 245 | 24 | 0 | 1 | 0 |
| 2 | 135 | 139 | 72 | 1 | 0 |
| 3 | 0 | 8 | 57 | 8 | 2 |
| 4 | 0 | 1 | 16 | 6 | 12 |

Ma trận nhầm lẫn 5×5 — ensemble weighted (deployed) (hàng = nhãn thật, cột = dự đoán):

| thật \ dự đoán | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| 0 | 934 | 75 | 6 | 2 | 0 |
| 1 | 247 | 21 | 1 | 1 | 0 |
| 2 | 136 | 137 | 73 | 1 | 0 |
| 3 | 0 | 7 | 57 | 9 | 2 |
| 4 | 0 | 1 | 15 | 6 | 13 |

## Giới hạn

- Nguồn ảnh huấn luyện của các checkpoint được giả định là APTOS 2019; nếu checkpoint từng thấy IDRiD/Messidor-2 thì kết quả này không còn độc lập.
- Nhãn IDRiD/Messidor-2 theo thang ICDR nhưng do nhóm chuyên gia khác chấm → lệch nhãn giữa nguồn là một phần sai số.
- Bản Kaggle của IDRiD có 455 ảnh (không đủ 516 ảnh gốc); Messidor-2 bỏ ảnh không chấm được.
- Đây là kiểm thử hồi cứu trên dữ liệu công khai, không phải đánh giá lâm sàng.
