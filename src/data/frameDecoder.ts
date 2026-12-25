export const PLAYBACK_MAX_WIDTH = 512;

function abortError(): DOMException {
  return new DOMException('La operación fue abortada', 'AbortError');
}

export interface DecodeSequenceOptions {
  maxWidth?: number;
  signal?: AbortSignal;
  onProgress?: (progress: { done: number; total: number }) => void;
}

/** Decodifica un frame reduciéndolo al ancho pedido (mantiene relación de aspecto). */
export async function decodeFrame(blob: Blob, maxWidth = PLAYBACK_MAX_WIDTH): Promise<ImageBitmap> {
  return createImageBitmap(blob, { resizeWidth: maxWidth, resizeQuality: 'high' });
}

/** Decodifica todos los frames en orden. Si se aborta o falla, libera lo ya decodificado. */
export async function decodeSequence(
  blobs: Blob[],
  options: DecodeSequenceOptions = {},
): Promise<ImageBitmap[]> {
  const { maxWidth = PLAYBACK_MAX_WIDTH, signal, onProgress } = options;
  const total = blobs.length;
  const decoded: ImageBitmap[] = [];
  try {
    for (let i = 0; i < total; i++) {
      if (signal?.aborted) throw abortError();
      const bitmap = await decodeFrame(blobs[i], maxWidth);
      decoded.push(bitmap);
      if (signal?.aborted) throw abortError();
      onProgress?.({ done: i + 1, total });
    }
    return decoded;
  } catch (error) {
    releaseBitmaps(decoded);
    throw error;
  }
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
