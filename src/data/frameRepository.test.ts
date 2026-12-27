// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { getProduct } from '../domain/products';
import { buildFrameUrl, slotsForWindow } from '../domain/windows';
import { createMemoryFrameCache } from './frameCache';
import { NetworkError, loadFrames } from './frameRepository';

const product = getProduct('Per');
const endUtcMs = Date.UTC(2026, 11, 25, 14, 40);
const slots = slotsForWindow(endUtcMs, '3h');

function jpeg(size = 8): Blob {
  return new Blob([new Uint8Array(size).fill(7)], { type: 'image/jpeg' });
}

function html404(): Response {
  return new Response('<html>404</html>', { status: 404, headers: { 'content-type': 'text/html' } });
}

function okJpeg(): Response {
  return new Response(jpeg(), { status: 200, headers: { 'content-type': 'image/jpeg' } });
}

function slotFromUrl(url: string): number {
  const index = slots.findIndex((slot) => buildFrameUrl(product, slot) === url);
  if (index < 0) throw new Error(`URL inesperada: ${url}`);
  return index;
}

describe('loadFrames', () => {
  it('descarga JPEG válidos, omite 404 y contenido no JPEG, y devuelve refs ascendentes', async () => {
    const cache = createMemoryFrameCache();
    const missing = new Set([2, 5]);
    const notImage = new Set([7]);
    const progress: Array<{ done: number; total: number }> = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const index = slotFromUrl(String(input));
      if (missing.has(index)) return html404();
      if (notImage.has(index)) {
        return new Response('<html>error</html>', { status: 200, headers: { 'content-type': 'text/html' } });
      }
      return okJpeg();
    });

    const refs = await loadFrames({
      product,
      endUtcMs,
      mode: '3h',
      cache,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      onProgress: (p) => progress.push(p),
      concurrency: 4,
    });

    expect(refs).toHaveLength(15);
    expect(refs.map((r) => r.url)).toEqual(
      slots.filter((_, i) => !missing.has(i) && !notImage.has(i)).map((slot) => buildFrameUrl(product, slot)),
    );
    expect(refs[0].slotUtcMs).toBe(slots[0]);
    expect(progress.at(-1)).toEqual({ done: 18, total: 18 });
    expect(progress.every((p) => p.total === 18)).toBe(true);
    expect(fetchImpl.mock.calls[0][1]).toMatchObject({ cache: 'no-store' });
    // Los negativos no se cachean.
    expect(await cache.get(buildFrameUrl(product, slots[2]))).toBeUndefined();
    expect((await cache.stats()).count).toBe(15);
  });

  it('usa la caché y no vuelve a pedir frames ya guardados', async () => {
    const cache = createMemoryFrameCache();
    const slot = slots[3];
    const url = buildFrameUrl(product, slot);
    await cache.put({ url, blob: jpeg(), productId: product.id, slotUtcMs: slot });
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === url) throw new Error('no debía pedir el frame cacheado');
      return html404();
    });

    const refs = await loadFrames({
      product,
      endUtcMs,
      mode: '3h',
      cache,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(refs).toEqual([{ slotUtcMs: slot, url }]);
    expect(fetchImpl).toHaveBeenCalledTimes(17);
  });

  it('un error de red rechaza con NetworkError y no devuelve secuencia parcial', async () => {
    const cache = createMemoryFrameCache();
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const index = slotFromUrl(String(input));
      if (index === 4) throw new TypeError('Failed to fetch');
      return okJpeg();
    });

    await expect(
      loadFrames({ product, endUtcMs, mode: '3h', cache, fetchImpl: fetchImpl as unknown as typeof fetch }),
    ).rejects.toBeInstanceOf(NetworkError);
  });

  it('un 5xx se trata como error de red, no como frame faltante', async () => {
    const cache = createMemoryFrameCache();
    const fetchImpl = vi.fn(async () => new Response('error', { status: 503 }));
    await expect(
      loadFrames({ product, endUtcMs, mode: '3h', cache, fetchImpl: fetchImpl as unknown as typeof fetch }),
    ).rejects.toBeInstanceOf(NetworkError);
  });

  it('respeta la señal de aborto', async () => {
    const cache = createMemoryFrameCache();
    const controller = new AbortController();
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('La operación fue abortada', 'AbortError'));
        });
      });
    });
    const promise = loadFrames({
      product,
      endUtcMs,
      mode: '3h',
      cache,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('limita la concurrencia al valor pedido', async () => {
    const cache = createMemoryFrameCache();
    let inFlight = 0;
    let maxInFlight = 0;
    const fetchImpl = vi.fn(async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight--;
      return okJpeg();
    });

    await loadFrames({
      product,
      endUtcMs,
      mode: '3h',
      cache,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      concurrency: 3,
    });

    expect(maxInFlight).toBeLessThanOrEqual(3);
    expect(maxInFlight).toBeGreaterThan(1);
  });
});
