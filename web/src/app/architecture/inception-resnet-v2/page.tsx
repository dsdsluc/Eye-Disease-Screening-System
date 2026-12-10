import type { Metadata } from "next";

import { BackboneViewer } from "@/components/architecture/backbone-viewer";
import { INCEPTION_RESNET_V2 } from "@/components/architecture/inception-resnet-v2-data";

export const metadata: Metadata = {
  title: "Inception-ResNet v2 — Kiến trúc · Fundas",
  description: "Mô phỏng từng tầng của Inception-ResNet v2 trong ensemble võng mạc tiểu đường, với kích hoạt thật của mô hình.",
};

export default function InceptionResNetV2Page() {
  return (
    <main className="font-display h-dvh min-h-140">
      <BackboneViewer spec={INCEPTION_RESNET_V2} />
    </main>
  );
}
