import type { BackboneSpec } from "@/components/architecture/backbone-spec";
import { SERESNEXT50 } from "@/components/architecture/seresnext50-data";

// SE-ResNeXt101 (32x4d) as it runs in the DR ensemble. Same block design as
// SE-ResNeXt50 (verified from timm: same widths, 32 groups, SE out/16) -- the
// only difference is 23 blocks in stage 3 instead of 6. Read from timm
// `seresnext101_32x4d` at 224x224, fold 0 checkpoint. Activations: 6 strongest
// channels per stage for public/samples/grade-2.png. Score: service fp16 2.0840,
// this fp32 2.0923 (the deepest net here, so fp16 rounding accumulates most).
// Regenerate: scripts/extract_backbone_arch.py seresnext101_32x4d ...

const [stem, layer1, layer2, layer3, layer4] = SERESNEXT50.stages;

export const SERESNEXT101: BackboneSpec = {
  ...SERESNEXT50,
  slug: "seresnext101",
  name: "SE-ResNeXt101",
  mapDir: "/architecture/seresnext101",
  totalParams: 46_908_465,
  score: 2.09,
  stages: [
    stem,
    layer1,
    layer2,
    {
      ...layer3,
      repeat: 23,
      params: 29_211_072,
      summary:
        "Điểm khác duy nhất so với SE-ResNeXt50: 23 khối thay vì 6, chiếm 29.2 trong 46.9 triệu tham số. Nhờ đường tắt ở mỗi khối, chồng sâu như vậy vẫn huấn luyện ổn định — mạng có nhiều bước hơn để tinh chỉnh đặc trưng ở lưới 14×14.",
    },
    layer4,
  ],
};
