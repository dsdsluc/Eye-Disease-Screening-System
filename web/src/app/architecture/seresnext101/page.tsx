import type { Metadata } from "next";

import { BackboneViewer } from "@/components/architecture/backbone-viewer";
import { SERESNEXT101 } from "@/components/architecture/seresnext101-data";

export const metadata: Metadata = {
  title: "SE-ResNeXt101 — Kiến trúc · Fundas",
  description: "Mô phỏng từng tầng của SE-ResNeXt101 trong ensemble võng mạc tiểu đường, với kích hoạt thật của mô hình.",
};

export default function SeResNeXt101Page() {
  return (
    <main className="font-display h-dvh min-h-140">
      <BackboneViewer spec={SERESNEXT101} />
    </main>
  );
}
