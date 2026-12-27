// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { IDENTITY_VIEWPORT } from '../domain/viewport';
import { computeExportCrop, exportGif, gifFilename, gifOutputSize } from './exportGif';

describe('gifFilename', () => {
  const end = Date.UTC(2026, 11, 25, 14, 40);
  it('usa producto, fin UTC, modo y sufijo de zoom', () => {
    expect(gifFilename('Per', end, '24h', false)).toBe('GOES19_Per_20261225_1440_24h.gif');
    expect(gifFilename('NPe', end, '3h', true)).toBe('GOES19_NPe_20261225_1440_3h_zoom.gif');
  });
});

describe('computeExportCrop', () => {
  const W = 400;
  const H = 328;

  it('sin zoom devuelve la imagen completa', () => {
    expect(computeExportCrop(IDENTITY_VIEWPORT, W, H)).toEqual({ x: 0, y: 0, w: 1581, h: 1296 });
    expect(computeExportCrop({ scale: 1.001, tx: 0, ty: 0 }, W, H)).toEqual({ x: 0, y: 0, w: 1581, h: 1296 });
  });

  it('con zoom devuelve un rectángulo entero dentro de la imagen', () => {
    const crop = computeExportCrop({ scale: 2, tx: 0, ty: 0 }, W, H);
    expect(crop).toEqual({ x: 0, y: 0, w: 791, h: 648 });

    const derecha = computeExportCrop({ scale: 2, tx: -W, ty: -H }, W, H);
    expect(derecha.x + derecha.w).toBeLessThanOrEqual(1581);
    expect(derecha.y + derecha.h).toBeLessThanOrEqual(1296);
    expect(derecha.x).toBe(790);
    expect(derecha.y).toBe(648);
  });

  it('sin dimensiones de visor devuelve la imagen completa', () => {
    expect(computeExportCrop({ scale: 2, tx: -10, ty: -10 }, 0, 0)).toEqual({
      x: 0,
      y: 0,
      w: 1581,
      h: 1296,
    });
  });
});

describe('gifOutputSize', () => {
  it('usa 640×525 para el cuadro completo o recortes grandes', () => {
    expect(gifOutputSize({ x: 0, y: 0, w: 1581, h: 1296 })).toEqual({ width: 640, height: 525 });
    expect(gifOutputSize({ x: 0, y: 0, w: 791, h: 648 })).toEqual({ width: 640, height: 525 });
  });

  it('con zoom profundo usa la resolución real del recorte sin agrandar', () => {
    expect(gifOutputSize({ x: 0, y: 0, w: 632, h: 518 })).toEqual({ width: 632, height: 518 });
    expect(gifOutputSize({ x: 10, y: 20, w: 400, h: 328 })).toEqual({ width: 400, height: 328 });
    expect(gifOutputSize({ x: 100, y: 100, w: 316, h: 259 })).toEqual({ width: 316, height: 259 });
  });
});

class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  posted: unknown = null;
  terminated = false;
  mode: 'ok' | 'error' | 'silent' = 'ok';

  postMessage(message: unknown) {
    this.posted = message;
    if (this.mode === 'silent') return;
    queueMicrotask(() => {
      if (this.mode === 'error') {
        this.onmessage?.({ data: { type: 'error', message: 'falló el worker' } } as MessageEvent);
        return;
      }
      const total = (message as { frames: unknown[] }).frames.length;
      this.onmessage?.({ data: { type: 'progress', done: 1, total } } as MessageEvent);
      this.onmessage?.({ data: { type: 'progress', done: total, total } } as MessageEvent);
      const buffer = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]).buffer;
      this.onmessage?.({ data: { type: 'done', buffer, frameCount: total } } as MessageEvent);
    });
  }

  terminate() {
    this.terminated = true;
  }
}

const refs = [
  { slotUtcMs: Date.UTC(2026, 11, 25, 14, 20), url: 'u1' },
  { slotUtcMs: Date.UTC(2026, 11, 25, 14, 30), url: 'u2' },
];

function baseOptions(worker: FakeWorker) {
  return {
    refs,
    getBlob: async () => new Blob(['x'], { type: 'image/jpeg' }),
    crop: { x: 0, y: 0, w: 1581, h: 1296 },
    productId: 'Per' as const,
    endUtcMs: refs[1].slotUtcMs,
    mode: '3h' as const,
    zoomed: false,
    workerFactory: () => worker as unknown as Worker,
  };
}

describe('exportGif', () => {
  it('orquesta el worker, reporta progreso y devuelve blob + filename', async () => {
    const worker = new FakeWorker();
    const progress: Array<{ done: number; total: number }> = [];
    const result = await exportGif({ ...baseOptions(worker), onProgress: (p) => progress.push(p) });

    expect(result.filename).toBe('GOES19_Per_20261225_1430_3h.gif');
    expect(result.width).toBe(640);
    expect(result.height).toBe(525);
    expect(result.blob.type).toBe('image/gif');
    expect(result.blob.size).toBe(6);
    expect(progress).toEqual([
      { done: 1, total: 2 },
      { done: 2, total: 2 },
    ]);
    const posted = worker.posted as {
      frames: Array<{ blob: Blob; stamp: string }>;
      width: number;
      height: number;
      crop: unknown;
      delayMs: number;
    };
    expect(posted.frames).toHaveLength(2);
    expect(posted.frames[0].stamp).toBe('25/12/2026 · 09:20 PERÚ');
    expect(posted.width).toBe(640);
    expect(posted.height).toBe(525);
    expect(posted.delayMs).toBe(330);
  });

  it('con zoom profundo pide al worker el tamaño real del recorte', async () => {
    const worker = new FakeWorker();
    const result = await exportGif({
      ...baseOptions(worker),
      crop: { x: 100, y: 100, w: 316, h: 259 },
      zoomed: true,
    });
    const posted = worker.posted as { width: number; height: number };
    expect(posted.width).toBe(316);
    expect(posted.height).toBe(259);
    expect(result.width).toBe(316);
    expect(result.height).toBe(259);
    expect(result.filename).toBe('GOES19_Per_20261225_1430_3h_zoom.gif');
  });

  it('en 24 h exporta todos los frames de la vista (cada 20 min) a 2 fps', async () => {
    const worker = new FakeWorker();
    const refs24 = [0, 1, 2, 3, 4].map((i) => ({
      slotUtcMs: Date.UTC(2026, 11, 24, 13, 50) + i * 20 * 60_000,
      url: `u${i}`,
    }));
    const result = await exportGif({
      ...baseOptions(worker),
      refs: refs24,
      mode: '24h',
      endUtcMs: refs24[4].slotUtcMs,
    });
    const posted = worker.posted as {
      frames: Array<{ blob: Blob; stamp: string }>;
      delayMs: number;
    };
    expect(posted.frames).toHaveLength(5);
    expect(posted.frames.map((frame) => frame.stamp)).toEqual([
      '24/12/2026 · 08:50 PERÚ',
      '24/12/2026 · 09:10 PERÚ',
      '24/12/2026 · 09:30 PERÚ',
      '24/12/2026 · 09:50 PERÚ',
      '24/12/2026 · 10:10 PERÚ',
    ]);
    expect(posted.delayMs).toBe(500);
    expect(result.filename).toBe('GOES19_Per_20261224_1510_24h.gif');
  });

  it('rechaza si el worker informa error', async () => {
    const worker = new FakeWorker();
    worker.mode = 'error';
    await expect(exportGif(baseOptions(worker))).rejects.toThrow('falló el worker');
  });

  it('al cancelar termina el worker y rechaza con AbortError', async () => {
    const worker = new FakeWorker();
    worker.mode = 'silent';
    const controller = new AbortController();
    const promise = exportGif({ ...baseOptions(worker), signal: controller.signal });
    await new Promise((resolve) => setTimeout(resolve, 0));
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminated).toBe(true);
  });

  it('falla si no hay frames', async () => {
    const worker = new FakeWorker();
    await expect(exportGif({ ...baseOptions(worker), refs: [] })).rejects.toThrow();
  });

  it('propaga el error si falta un blob en caché', async () => {
    const worker = new FakeWorker();
    const getBlob = vi.fn(async () => undefined);
    await expect(exportGif({ ...baseOptions(worker), getBlob })).rejects.toThrow();
  });
});
