# Cổng loại ảnh và cổng chất lượng trên dữ liệu độc lập

Sinh bởi `scripts/evaluate_gates_external.py`. Ngưỡng/prompt KHÔNG được chỉnh trên các ảnh này.

| Kiểm tra | n | Kết quả | Tỷ lệ | CI 95% (Wilson) |
|---|---|---|---|---|
| Cổng CLIP cho qua ảnh đáy mắt — idrid | 455 | 455 qua | 1.000 | 0.992–1.000 |
| Cổng CLIP cho qua ảnh đáy mắt — messidor2 | 1744 | 1744 qua | 1.000 | 0.998–1.000 |
| Cổng CLIP từ chối ảnh mắt ngoài/khuôn mặt | 14 | 14 từ chối | 1.000 | 0.785–1.000 |
| Ảnh chuyên gia chấm 'gradable' bị cảnh báo 'reject' (Messidor-2) | 1744 | 4 | 0.002 | 0.001–0.006 |

Ảnh chuyên gia chấm 'ungradable' (Messidor-2): 0 ảnh, 0 bị cảnh báo 'reject', 0 không được xếp 'good'. Bản Kaggle không kèm ảnh 'ungradable' nên CHƯA đo được khả năng phát hiện ảnh kém.

Nếu dùng argmax (P(reject) ≥ 0,5) thay cho ngưỡng 0,9: 46/1744 ảnh gradable bị xếp 'reject'.

Mức chất lượng theo bộ: idrid: {'usable': 232, 'reject': 18, 'good': 205}; messidor2: {'good': 1543, 'usable': 197, 'reject': 4}

Giới hạn: tập âm tính (ảnh không phải đáy mắt) nhỏ và chỉ gồm ảnh mắt ngoài/khuôn mặt → chưa chứng minh cổng nhận biết mọi loại ảnh ngoài phân bố. Hệ thống chỉ CẢNH BÁO chất lượng, không chặn ảnh.
