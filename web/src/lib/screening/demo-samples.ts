// Public demo photos for "try without your own image" (judges / visitors with
// no fundus photo on hand). These are the same public sample images the
// landing and /architecture pages use (public/samples/grade-*.png), uploaded
// to their own Cloudinary folder fundas/demo/ -- deliberately NOT anything
// from fundas/raw/, which holds patients' uploads.
//
// Cloudinary serves them with `Access-Control-Allow-Origin: *`, so the browser
// can fetch the original and hand it to the normal upload flow.

export type DemoSample = { id: string; url: string; label: string; hint: string };

const BASE = "https://res.cloudinary.com/doefdrjbz/image/upload";

/** Fundus photos labelled with their diabetic-retinopathy grade -- used by
 * every fundus screen (DR, multi-disease, AMD). */
export const FUNDUS_DEMO_SAMPLES: DemoSample[] = [
  { id: "grade-0", url: `${BASE}/v1796874993/fundas/demo/dr-sample-grade-0.png`, label: "Mẫu 1", hint: "Võng mạc tiểu đường mức 0 · không có dấu hiệu" },
  { id: "grade-1", url: `${BASE}/v1796874996/fundas/demo/dr-sample-grade-1.png`, label: "Mẫu 2", hint: "Võng mạc tiểu đường mức 1 · nhẹ" },
  { id: "grade-2", url: `${BASE}/v1796874998/fundas/demo/dr-sample-grade-2.png`, label: "Mẫu 3", hint: "Võng mạc tiểu đường mức 2 · trung bình" },
  { id: "grade-3", url: `${BASE}/v1796875001/fundas/demo/dr-sample-grade-3.png`, label: "Mẫu 4", hint: "Võng mạc tiểu đường mức 3 · nặng" },
  { id: "grade-4", url: `${BASE}/v1796875003/fundas/demo/dr-sample-grade-4.png`, label: "Mẫu 5", hint: "Võng mạc tiểu đường mức 4 · tăng sinh" },
];

/** Glaucoma screen: public research-dataset photos (RIM-ONE, ORIGA, ACRIMA;
 * data/glaucoma_test_samples). Picked among the 10 test samples as the ones
 * the live model reads correctly and confidently (2026-12-10: 0.88, 0.67
 * glaucoma; 0.22, 0.36 normal) -- that set as a whole scores 5/10, see the
 * home page's "~77%" note for the model's measured accuracy. */
export const GLAUCOMA_DEMO_SAMPLES: DemoSample[] = [
  { id: "glaucoma-1", url: `${BASE}/v1796875211/fundas/demo/glaucoma-sample-1.png`, label: "Mẫu 1", hint: "Có tăng nhãn áp · RIM-ONE" },
  { id: "glaucoma-2", url: `${BASE}/v1796875212/fundas/demo/glaucoma-sample-2.jpg`, label: "Mẫu 2", hint: "Có tăng nhãn áp · ORIGA" },
  { id: "glaucoma-3", url: `${BASE}/v1796875214/fundas/demo/glaucoma-sample-3.png`, label: "Mẫu 3", hint: "Bình thường · RIM-ONE" },
  { id: "glaucoma-4", url: `${BASE}/v1796875216/fundas/demo/glaucoma-sample-4.jpg`, label: "Mẫu 4", hint: "Bình thường · ACRIMA" },
];

/** Small square preview via a Cloudinary transformation (the original is only
 * downloaded when a sample is actually run). */
export function demoThumb(url: string, size = 112): string {
  return url.replace("/image/upload/", `/image/upload/c_fill,w_${size},h_${size},q_auto,f_auto/`);
}
