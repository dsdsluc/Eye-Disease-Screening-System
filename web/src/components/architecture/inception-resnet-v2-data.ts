import type { BackboneSpec } from "@/components/architecture/backbone-spec";

// Inception-ResNet v2 as it runs in the DR ensemble. Read from the model, not
// the paper: timm `inception_resnet_v2` (num_classes=0) at 224x224, fold 0
// checkpoint (models/inception_resnet_v2/fold_0_best.pth). Block layouts and
// residual scales (0.17 / 0.10 / 0.20, last Block8 1.0 without ReLU) walked
// from the timm modules. Activations: 6 strongest channels per stage for
// public/samples/grade-2.png. Score: service fp16 1.6992, this fp32 1.6988.
// Regenerate: scripts/extract_backbone_arch.py inception_resnet_v2 ...

export const INCEPTION_RESNET_V2: BackboneSpec = {
  slug: "inception-resnet-v2",
  name: "Inception-ResNet v2",
  mapDir: "/architecture/inception-resnet-v2",
  fold: 1,
  totalParams: 54_308_001,
  headParams: 1537,
  pooled: 1536,
  score: 1.7,
  inputNote:
    "Ảnh đáy mắt sau tiền xử lý của hệ thống: cắt viền đen, đưa về 224×224, 3 kênh màu, chuẩn hóa về khoảng [−1, 1] như họ Inception được huấn luyện.",
  inputFormula: "x = (pixel / 255 − 0.5) / 0.5  ∈ [−1, 1]",
  stages: [
    {
      key: "stem",
      label: "Stem",
      repeat: 1,
      out: [320, 25, 25],
      params: 440_992,
      slab: { face: 84, depth: 18 },
      summary:
        "Thu nhỏ ảnh 224×224 xuống lưới 25×25 với 320 kênh. Khác Inception v4, phần đầu dùng các lớp tích chập và pooling tuần tự, rồi kết thúc bằng một khối 4 nhánh (Mixed-5b).",
      sequence: [
        { op: "Conv 3×3 /2 · 32", out: "32 × 111 × 111" },
        { op: "Conv 3×3 · 32", out: "32 × 109 × 109" },
        { op: "Conv 3×3 · 64", out: "64 × 109 × 109" },
        { op: "MaxPool 3×3 /2", out: "64 × 54 × 54" },
        { op: "Conv 1×1 · 80", out: "80 × 54 × 54" },
        { op: "Conv 3×3 · 192", out: "192 × 52 × 52" },
        { op: "MaxPool 3×3 /2", out: "192 × 25 × 25" },
        { op: "Mixed-5b: 1×1 ‖ 5×5 ‖ 3×3·3×3 ‖ pool", out: "320 × 25 × 25" },
      ],
    },
    {
      key: "block35",
      label: "IR-A",
      repeat: 10,
      out: [320, 25, 25],
      params: 1_231_680,
      slab: { face: 84, depth: 18 },
      summary:
        "Khối Inception-ResNet đầu tiên. Ba nhánh nhỏ tìm đặc trưng, rồi kết quả được nhân 0.17 và cộng ngược vào đầu vào qua “đường tắt” — mạng chỉ cần học phần chênh lệch, nên xếp được 10 khối mà vẫn dễ huấn luyện.",
      branches: [{ ops: ["1×1 · 32"] }, { ops: ["1×1 · 32", "3×3 · 32"] }, { ops: ["1×1 · 32", "3×3 · 48", "3×3 · 64"] }],
      residual: { projection: 320, scale: "0.17" },
    },
    {
      key: "reduction_a",
      label: "Reduction-A",
      repeat: 1,
      out: [1088, 12, 12],
      params: 2_664_960,
      slab: { face: 66, depth: 32 },
      summary: "Giảm lưới 25×25 → 12×12 bằng ba nhánh bước 2 chạy song song, mở rộng lên 1088 kênh. Không có đường tắt.",
      branches: [{ ops: ["3×3 /2 · 384"] }, { ops: ["1×1 · 256", "3×3 · 256", "3×3 /2 · 384"] }, { ops: ["MaxPool 3×3 /2"] }],
    },
    {
      key: "block17",
      label: "IR-B",
      repeat: 20,
      out: [1088, 12, 12],
      params: 22_535_680,
      slab: { face: 66, depth: 32 },
      summary:
        "20 khối liên tiếp — phần nặng nhất của mạng (22.5 triệu tham số). Tích chập 7×7 tách thành 1×7 và 7×1 để bắt cấu trúc dài; phần thay đổi chỉ được cộng vào với hệ số 0.10 để giữ mạng ổn định.",
      branches: [{ ops: ["1×1 · 192"] }, { ops: ["1×1 · 128", "1×7 · 160", "7×1 · 192"] }],
      residual: { projection: 1088, scale: "0.10" },
    },
    {
      key: "reduction_b",
      label: "Reduction-B",
      repeat: 1,
      out: [2080, 5, 5],
      params: 3_880_960,
      slab: { face: 48, depth: 48 },
      summary: "Giảm 12×12 → 5×5 bằng bốn nhánh song song, mở rộng lên 2080 kênh — rộng nhất trong mạng.",
      branches: [
        { ops: ["1×1 · 256", "3×3 /2 · 384"] },
        { ops: ["1×1 · 256", "3×3 /2 · 288"] },
        { ops: ["1×1 · 256", "3×3 · 288", "3×3 /2 · 320"] },
        { ops: ["MaxPool 3×3 /2"] },
      ],
    },
    {
      key: "block8",
      label: "IR-C",
      repeat: 10,
      out: [2080, 5, 5],
      params: 20_354_240,
      slab: { face: 48, depth: 48 },
      summary:
        "10 khối cuối trên lưới 5×5: nhánh 1×3 / 3×1 nhìn gần như cả ảnh. Hệ số 0.20 cho 9 khối đầu; khối cuối cộng nguyên (1.0) và bỏ ReLU.",
      branches: [{ ops: ["1×1 · 192"] }, { ops: ["1×1 · 192", "1×3 · 224", "3×1 · 256"] }],
      residual: { projection: 2080, scale: "0.20", note: "khối cuối: × 1.0, không ReLU" },
    },
    {
      key: "conv_7b",
      label: "Conv 1×1",
      repeat: 1,
      out: [1536, 5, 5],
      params: 3_197_952,
      slab: { face: 48, depth: 40 },
      summary: "Một tích chập 1×1 nén 2080 kênh xuống 1536 trước khi lấy trung bình — gom thông tin thành bộ đặc trưng cuối cùng.",
      sequence: [{ op: "Conv 1×1 · 1536", out: "1536 × 5 × 5" }],
    },
  ],
};
