import type { Metadata } from "next";

import { BackboneViewer } from "@/components/architecture/backbone-viewer";
import { INCEPTION_V4 } from "@/components/architecture/inception-v4-data";

export const metadata: Metadata = {
  title: "Inception v4 — Kiến trúc · Fundas",
  description: "Mô phỏng từng tầng của Inception v4 trong ensemble võng mạc tiểu đường, với kích hoạt thật của mô hình.",
};

/** One backbone of the DR ensemble, opened from the ensemble diagram on
 * /architecture. Full viewport, same stage as that page. */
export default function InceptionV4Page() {
  return (
    <main className="font-display h-dvh min-h-140">
      <BackboneViewer spec={INCEPTION_V4} />
    </main>
  );
}
