import type { Metadata } from "next";

import { BackboneViewer } from "@/components/architecture/backbone-viewer";
import { SERESNEXT50 } from "@/components/architecture/seresnext50-data";

export const metadata: Metadata = {
  title: "SE-ResNeXt50 — Kiến trúc · Fundas",
  description: "Mô phỏng từng tầng của SE-ResNeXt50 trong ensemble võng mạc tiểu đường, với kích hoạt thật của mô hình.",
};

export default function SeResNeXt50Page() {
  return (
    <main className="font-display h-dvh min-h-140">
      <BackboneViewer spec={SERESNEXT50} />
    </main>
  );
}
