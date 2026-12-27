import type { FrameRef } from '../data/frameRepository';
import { formatPeruGifStamp } from '../domain/time';
import type { ProductId } from '../domain/products';
import type { Mode } from '../domain/windows';
import {
  SOURCE_HEIGHT,
  SOURCE_WIDTH,
  visibleSourceRect,
  type SourceRect,
  type Viewport,
} from '../domain/viewport';
import { GIF_DELAY_MS } from './gifEncoder';
import type { EncodeRequest, ExportGifOptions, ExportGifResult, WorkerResponse } from './protocol';

export const GIF_WIDTH = 640;
export const GIF_HEIGHT = 525;
/** En 24 h se exporta un frame cada 20 min a 2 fps para reducir el peso del GIF. */
export const GIF_24H_DELAY_MS = 500;

/** En 24 h toma un frame sí y uno no (siempre conserva el último). En 3 h usa todos. */
export function selectExportFrames(refs: FrameRef[], mode: Mode): FrameRef[] {
  if (mode !== '24h') return refs;
  return refs.filter((_, index) => (refs.length - 1 - index) % 2 === 0);
}

export function gifFilename(productId: ProductId, endUtcMs: number, mode: Mode, zoomed: boolean): string {
  const d = new Date(endUtcMs);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `_${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}`;
  return `GOES19_${productId}_${stamp}_${mode}${zoomed ? '_zoom' : ''}.gif`;
}

/** Rectángulo entero de la imagen original que corresponde a la vista actual (o cuadro completo). */
export function computeExportCrop(
  viewport: Viewport,
  viewerWidth: number,
  viewerHeight: number,
): SourceRect {
  const rect = visibleSourceRect(viewport, viewerWidth, viewerHeight, SOURCE_WIDTH, SOURCE_HEIGHT);
  const isFull =
    viewport.scale <= 1.01 ||
    (rect.w >= SOURCE_WIDTH - 0.5 && rect.h >= SOURCE_HEIGHT - 0.5);
  if (isFull) return { x: 0, y: 0, w: SOURCE_WIDTH, h: SOURCE_HEIGHT };
  const w = Math.max(1, Math.min(SOURCE_WIDTH, Math.round(rect.w)));
  const h = Math.max(1, Math.min(SOURCE_HEIGHT, Math.round(rect.h)));
  const x = Math.min(SOURCE_WIDTH - w, Math.max(0, Math.round(rect.x)));
  const y = Math.min(SOURCE_HEIGHT - h, Math.max(0, Math.round(rect.y)));
  return { x, y, w, h };
}

/**
 * Tamaño de salida del GIF: como máximo 640×525; si el recorte (zoom) mide menos
 * de 640 px de origen se usa su resolución real para no inventar píxeles ni peso.
 */
export function gifOutputSize(crop: SourceRect): { width: number; height: number } {
  const width = Math.max(2, Math.min(GIF_WIDTH, Math.round(crop.w)));
  if (width >= GIF_WIDTH) return { width: GIF_WIDTH, height: GIF_HEIGHT };
  const height = Math.max(2, Math.round((width * crop.h) / crop.w));
  return { width, height };
}

function abortError(): DOMException {
  return new DOMException('Exportación cancelada', 'AbortError');
}

function defaultWorkerFactory(): Worker {
  return new Worker(new URL('./gifWorker.ts', import.meta.url), { type: 'module' });
}

export async function exportGif(options: ExportGifOptions): Promise<ExportGifResult> {
  const { refs, getBlob, crop, productId, endUtcMs, mode, zoomed, onProgress, signal } = options;
  if (refs.length === 0) throw new Error('No hay frames para exportar');
  if (signal?.aborted) throw abortError();

  const selected = selectExportFrames(refs, mode);
  const frames: Array<{ blob: Blob; stamp: string }> = [];
  for (const ref of selected) {
    if (signal?.aborted) throw abortError();
    const blob = await getBlob(ref.url);
    if (!blob) throw new Error('No se encontró un frame en la caché');
    frames.push({ blob, stamp: formatPeruGifStamp(ref.slotUtcMs) });
  }
  if (signal?.aborted) throw abortError();

  const worker = options.workerFactory ? options.workerFactory() : defaultWorkerFactory();
  const { width, height } = gifOutputSize(crop);

  return await new Promise<ExportGifResult>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbort);
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    };
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      action();
    };
    const handleAbort = () => finish(() => reject(abortError()));

    if (signal?.aborted) {
      handleAbort();
      return;
    }
    signal?.addEventListener('abort', handleAbort, { once: true });

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.type === 'progress') {
        onProgress?.({ done: message.done, total: message.total });
      } else if (message.type === 'done') {
        finish(() =>
          resolve({
            blob: new Blob([message.buffer], { type: 'image/gif' }),
            filename: gifFilename(productId, endUtcMs, mode, zoomed),
            width,
            height,
          }),
        );
      } else if (message.type === 'error') {
        finish(() => reject(new Error(message.message)));
      }
    };
    worker.onerror = (event) => {
      finish(() => reject(new Error(event.message || 'Error en el worker de GIF')));
    };

    const request: EncodeRequest = {
      type: 'encode',
      frames,
      width,
      height,
      crop,
      delayMs: mode === '24h' ? GIF_24H_DELAY_MS : GIF_DELAY_MS,
    };
    worker.postMessage(request);
  });
}
