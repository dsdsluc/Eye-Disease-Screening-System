import type { BackboneSpec } from "@/components/architecture/backbone-spec";

// SE-ResNeXt50 (32x4d) as it runs in the DR ensemble. Read from the model, not
// the paper: timm `seresnext50_32x4d` (num_classes=0) at 224x224, fold 0
// checkpoint (models/seresnext50_32x4d/fold_0_best.pth). Bottleneck widths,
// 32 groups, SE squeeze sizes (out/16) and the strided 1x1 shortcuts walked
// from the timm Bottleneck modules. Activations: 6 strongest channels per
// stage for public/samples/grade-2.png. Score: service fp16 2.1289, this fp32 2.1304.
// Regenerate: scripts/extract_backbone_arch.py seresnext50_32x4d ...

export const SERESNEXT50: BackboneSpec = {
  slug: "seresnext50",
  name: "SE-ResNeXt50",
  mapDir: "/architecture/seresnext50",
  fold: 1,
  totalParams: 25_512_945,
  headParams: 2049,
  pooled: 2048,
  score: 2.13,
  inputNote:
    "Ảnh đáy mắt sau tiền xử lý của hệ thống: cắt viền đen, đưa về 224×224, rồi chuẩn hóa theo trung bình và độ lệch chuẩn của ImageNet — cách họ ResNet được huấn luyện (khác họ Inception dùng khoảng [−1, 1]).",
  inputFormula: "x = (pixel / 255 − mean) / std,  mean = (0.485, 0.456, 0.406)",
  stages: [
    {
      key: "stem",
      label: "Stem",
      repeat: 1,
      out: [64, 56, 56],
      params: 9_536,
      slab: { face: 96, depth: 10 },
      summary:
        "Rất gọn so với họ Inception: một tích chập 7×7 bước 2 rồi MaxPool, thu ảnh 224×224 xuống 56×56 với 64 kênh. Phần lớn công việc dồn cho 4 tầng phía sau.",
      sequence: [
        { op: "Conv 7×7 /2 · 64 + BN + ReLU", out: "64 × 112 × 112" },
        { op: "MaxPool 3×3 /2", out: "64 × 56 × 56" },
      ],
    },
    {
      key: "layer1",
      label: "Tầng 1",
      repeat: 3,
      out: [256, 56, 56],
      params: 231_216,
      slab: { face: 96, depth: 18 },
      summary:
        "3 khối bottleneck trên lưới 56×56. Tích chập 3×3 được chia thành 32 nhóm nhỏ chạy độc lập (ResNeXt) — nhiều “góc nhìn” song song với ít tham số. Khối SE sau đó học xem kênh nào đáng tin cho ảnh này.",
      bottleneck: { width: 128, groups: 32, se: 16, stride: 1, inChannels: 64 },
    },
    {
      key: "layer2",
      label: "Tầng 2",
      repeat: 4,
      out: [512, 28, 28],
      params: 1_330_304,
      slab: { face: 74, depth: 26 },
      summary: "4 khối. Khối đầu giảm lưới 56 → 28 (tích chập nhóm bước 2, đường tắt 1×1 bước 2) và tăng lên 512 kênh.",
      bottleneck: { width: 256, groups: 32, se: 32, stride: 2, inChannels: 256 },
    },
    {
      key: "layer3",
      label: "Tầng 3",
      repeat: 6,
      out: [1024, 14, 14],
      params: 7_815_552,
      slab: { face: 56, depth: 36 },
      summary:
        "Tầng nhiều khối nhất của SE-ResNeXt50 (6 khối), lưới 14×14 với 1024 kênh. Khối đầu lại giảm kích thước một nửa; các khối sau giữ nguyên và chỉ tinh chỉnh đặc trưng qua đường tắt.",
      bottleneck: { width: 512, groups: 32, se: 64, stride: 2, inChannels: 512 },
    },
    {
      key: "layer4",
      label: "Tầng 4",
      repeat: 3,
      out: [2048, 7, 7],
      params: 16_124_288,
      slab: { face: 42, depth: 50 },
      summary:
        "3 khối cuối trên lưới 7×7 với 2048 kênh — chiếm gần 2/3 số tham số. Mỗi ô lúc này đại diện cho một vùng lớn của võng mạc.",
      bottleneck: { width: 1024, groups: 32, se: 128, stride: 2, inChannels: 1024 },
    },
  ],
};
