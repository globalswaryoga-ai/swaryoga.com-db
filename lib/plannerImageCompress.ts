/**
 * Client-side automatic image compression for Life Planner uploads.
 * Resizes large camera/gallery photos and converts them to compact WebP/JPEG
 * (~120–240 KB) before uploading to Bunny Storage.
 */
export async function compressPlannerImage(
  file: File,
  options?: {
    maxDimension?: number;
    targetBytes?: number;
    initialQuality?: number;
  }
): Promise<File> {
  if (typeof window === 'undefined') return file;
  const mime = (file.type || '').toLowerCase();
  const hasImageExt = /\.(jpe?g|png|webp|avif|bmp|heic|heif)$/i.test(file.name || '');
  if (
    mime === 'image/gif' ||
    mime === 'image/svg+xml' ||
    (!mime.startsWith('image/') && !hasImageExt)
  ) {
    return file;
  }

  const maxDim = options?.maxDimension ?? 1200;
  const targetBytes = options?.targetBytes ?? 240 * 1024;
  const initialQuality = options?.initialQuality ?? 0.82;

  try {
    let sourceWidth = 0;
    let sourceHeight = 0;
    let drawSource: CanvasImageSource;
    let cleanup: (() => void) | null = null;

    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
      cleanup = () => bitmap.close();
    } else {
      const objUrl = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objUrl;
      });
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
      drawSource = img;
      cleanup = () => URL.revokeObjectURL(objUrl);
    }

    try {
      if (!sourceWidth || !sourceHeight) return file;

      const longest = Math.max(sourceWidth, sourceHeight);
      const needsResize = longest > maxDim;

      // Skip re-encoding if already tiny and within max dimensions
      if (!needsResize && file.size <= 140 * 1024) {
        return file;
      }

      const scale = needsResize ? maxDim / longest : 1;
      const targetW = Math.max(1, Math.round(sourceWidth * scale));
      const targetH = Math.max(1, Math.round(sourceHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.drawImage(drawSource, 0, 0, targetW, targetH);

      const encode = (outType: string, quality: number) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outType, quality));

      const outMime = 'image/webp';
      let blob = await encode(outMime, initialQuality);

      // Fallback to JPEG if WebP encoding isn't supported on an older WebView
      let finalMime = outMime;
      if (!blob || blob.type !== 'image/webp') {
        finalMime = 'image/jpeg';
        blob = await encode(finalMime, initialQuality);
      }

      // Step down quality slightly if still above target size
      const qualities = [0.72, 0.6];
      for (const q of qualities) {
        if (!blob || blob.size <= targetBytes) break;
        const smaller = await encode(finalMime, q);
        if (smaller && smaller.size < blob.size) {
          blob = smaller;
        }
      }

      if (!blob || blob.size <= 0) return file;
      if (!needsResize && blob.size >= file.size) return file;

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'planner-image';
      const ext = finalMime === 'image/webp' ? 'webp' : 'jpg';
      return new File([blob], `${baseName}.${ext}`, {
        type: finalMime,
        lastModified: Date.now(),
      });
    } finally {
      cleanup?.();
    }
  } catch {
    return file;
  }
}
