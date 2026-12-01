import "server-only";

/** Downloads a stored photo (Cloudinary URL) so a model can run on it
 * later -- e.g. "Chạy phân tích" on a lượt khám, after the upload request
 * has long finished. */
export async function fetchImageBuffer(url: string | null): Promise<Buffer> {
  if (!url) throw new Error("Ảnh chưa được lưu lên kho ảnh, vui lòng tải lại ảnh.");
  const res = await fetch(url).catch(() => null);
  if (!res || !res.ok) throw new Error("Không tải được ảnh từ kho ảnh.");
  return Buffer.from(await res.arrayBuffer());
}
