/** Decodifica un JPEG a su resolución original (1581×1296) en un ImageBitmap. */
export async function decodeFrame(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob);
}

export function releaseBitmaps(bitmaps: Iterable<ImageBitmap>): void {
  for (const bitmap of bitmaps) {
    try {
      bitmap.close();
    } catch {
      // bitmap ya cerrado
    }
  }
}
