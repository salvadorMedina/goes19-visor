import { createGifStream } from './gifEncoder';
import { drawStampOverlay } from './overlay';
import type { EncodeRequest, WorkerResponse } from './protocol';

interface WorkerScope {
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<EncodeRequest>) => void) | null;
}

const scope = self as unknown as WorkerScope;

scope.onmessage = async (event: MessageEvent<EncodeRequest>) => {
  const { frames, width, height, crop, delayMs } = event.data;
  try {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No se pudo crear el canvas para el GIF');

    const stream = createGifStream({ delayMs, optimizeTransparency: true });
    const needsResize = width !== crop.w || height !== crop.h;
    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      const bitmap = needsResize
        ? await createImageBitmap(frame.blob, crop.x, crop.y, crop.w, crop.h, {
            resizeWidth: width,
            resizeHeight: height,
            resizeQuality: 'high',
          })
        : await createImageBitmap(frame.blob, crop.x, crop.y, crop.w, crop.h);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();

      drawStampOverlay(ctx, frame.stamp, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      stream.addFrame(imageData.data, width, height);
      scope.postMessage({ type: 'progress', done: i + 1, total: frames.length });
    }

    const bytes = stream.finish();
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    scope.postMessage({ type: 'done', buffer, frameCount: frames.length }, [buffer]);
  } catch (error) {
    scope.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Error al generar el GIF',
    });
  }
};
