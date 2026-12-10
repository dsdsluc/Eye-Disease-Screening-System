import type { BackboneSpec } from "@/components/architecture/backbone-spec";

// Inception v4 as it actually runs in the DR ensemble -- every number here was
// read from the model, not copied from the paper:
//  * shapes / parameter counts: timm `inception_v4` (num_classes=0) at the
//    ensemble's 224x224 input, fold 0 checkpoint (models/inception_v4/fold_0_best.pth)
//  * branch layouts: walked from the timm modules (InceptionA/B/C, ReductionA/B)
//  * activation maps (public/architecture/inception-v4/*.png): the 6 strongest
//    channels of each stage's output for public/samples/grade-2.png
//  * score: that fold's output for the same photo (service, fp16: 2.332;
//    this extraction, fp32: 2.3345)
// Regenerate with scripts/extract_backbone_arch.py inception_v4 ...

export const INCEPTION_V4: BackboneSpec = {
  slug: "inception-v4",
  name: "Inception v4",
  mapDir: "/architecture/inception-v4",
  fold: 1,
  totalParams: 41_144_353,
  headParams: 1537,
  pooled: 1536,
  score: 2.33,
  inputNote:
    "Ảnh đáy mắt sau tiền xử lý của hệ thống: cắt viền đen, đưa về 224×224, 3 kênh màu, chuẩn hóa về khoảng [−1, 1] như Inception được huấn luyện.",
  inputFormula: "x = (pixel / 255 − 0.5) / 0.5  ∈ [−1, 1]",
  stages: [
    {
      key: "stem",
      label: "Stem",
      repeat: 1,
      out: [384, 25, 25],
      params: 605_728,
      slab: { face: 84, depth: 20 },
      summary:
        "Thu nhỏ ảnh 224×224 xuống lưới 25×25 nhưng tăng lên 384 kênh. Thay vì một tầng pooling thô, Stem dùng các nhánh song song (pooling và tích chập bước 2) rồi ghép lại, để mất ít thông tin hơn.",
      sequence: [
        { op: "Conv 3×3 /2 · 32", out: "32 × 111 × 111" },
        { op: "Conv 3×3 · 32", out: "32 × 109 × 109" },
        { op: "Conv 3×3 · 64", out: "64 × 109 × 109" },
        { op: "MaxPool /2 ‖ Conv 3×3 /2 · 96", out: "160 × 54 × 54" },
        { op: "1×1→3×3 · 96 ‖ 1×1→1×7→7×1→3×3 · 96", out: "192 × 52 × 52" },
        { op: "Conv 3×3 /2 · 192 ‖ MaxPool /2", out: "384 × 25 × 25" },
      ],
    },
    {
      key: "inception_a",
      label: "Inception-A",
      repeat: 4,
      out: [384, 25, 25],
      params: 1_270_528,
      slab: { face: 84, depth: 20 },
      summary:
        "Bốn nhánh nhìn cùng một vùng với “tầm nhìn” khác nhau — 1×1, 3×3, hai lớp 3×3 (tương đương 5×5) và pooling — rồi ghép kênh lại. Kích thước giữ nguyên 25×25.",
      branches: [
        { ops: ["1×1 · 96"] },
        { ops: ["1×1 · 64", "3×3 · 96"] },
        { ops: ["1×1 · 64", "3×3 · 96", "3×3 · 96"] },
        { ops: ["AvgPool 3×3", "1×1 · 96"] },
      ],
    },
    {
      key: "reduction_a",
      label: "Reduction-A",
      repeat: 1,
      out: [1024, 12, 12],
      params: 2_306_112,
      slab: { face: 66, depth: 34 },
      summary: "Giảm lưới 25×25 → 12×12 bằng các nhánh bước 2 chạy song song, đồng thời mở rộng lên 1024 kênh.",
      branches: [{ ops: ["3×3 /2 · 384"] }, { ops: ["1×1 · 192", "3×3 · 224", "3×3 /2 · 256"] }, { ops: ["MaxPool 3×3 /2"] }],
    },
    {
      key: "inception_b",
      label: "Inception-B",
      repeat: 7,
      out: [1024, 12, 12],
      params: 20_553_792,
      slab: { face: 66, depth: 34 },
      summary:
        "Khối nặng nhất (gần một nửa số tham số). Tích chập 7×7 được tách thành 1×7 rồi 7×1 — cùng tầm nhìn nhưng rẻ hơn nhiều — để bắt các cấu trúc dài như mạch máu.",
      branches: [
        { ops: ["1×1 · 384"] },
        { ops: ["1×1 · 192", "1×7 · 224", "7×1 · 256"] },
        { ops: ["1×1 · 192", "7×1 · 192", "1×7 · 224", "7×1 · 224", "1×7 · 256"] },
        { ops: ["AvgPool 3×3", "1×1 · 128"] },
      ],
    },
    {
      key: "reduction_b",
      label: "Reduction-B",
      repeat: 1,
      out: [1536, 5, 5],
      params: 2_747_392,
      slab: { face: 48, depth: 46 },
      summary: "Lần giảm kích thước cuối: 12×12 → 5×5, lên 1536 kênh. Mỗi ô lúc này “nhìn” gần như cả ảnh.",
      branches: [
        { ops: ["1×1 · 192", "3×3 /2 · 192"] },
        { ops: ["1×1 · 256", "1×7 · 256", "7×1 · 320", "3×3 /2 · 320"] },
        { ops: ["MaxPool 3×3 /2"] },
      ],
    },
    {
      key: "inception_c",
      label: "Inception-C",
      repeat: 3,
      out: [1536, 5, 5],
      params: 13_659_264,
      slab: { face: 48, depth: 46 },
      summary:
        "Các nhánh tự tách đôi thành 1×3 và 3×1 rồi ghép lại — mở rộng số kênh mà không làm phình tham số. Đây là đặc trưng trừu tượng nhất của mạng.",
      branches: [
        { ops: ["1×1 · 256"] },
        { ops: ["1×1 · 384", "1×3 · 256 ‖ 3×1 · 256"] },
        { ops: ["1×1 · 384", "3×1 · 448", "1×3 · 512", "1×3 · 256 ‖ 3×1 · 256"] },
        { ops: ["AvgPool 3×3", "1×1 · 256"] },
      ],
    },
  ],
};
