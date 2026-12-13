/**
 * Kecilkan gambar ke lebar maks. 1600 px (FR-06) sebelum diunggah.
 * Safari lama tidak bisa membuat WebP dan diam-diam memberi PNG, jadi jatuh ke JPEG.
 */
export async function compressImage(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const encode = (type: string, q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
  const webp = await encode("image/webp", 0.82);
  if (webp?.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpg = await encode("image/jpeg", 0.85);
  if (!jpg) throw new Error("compress");
  return { blob: jpg, ext: "jpg" };
}
