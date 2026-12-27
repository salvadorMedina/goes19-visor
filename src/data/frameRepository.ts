import type { Product } from '../domain/products';
import { buildFrameUrl, slotsForWindow, type Mode } from '../domain/windows';
import { MAX_CACHE_BYTES, type FrameCache } from './frameCache';

export interface FrameRef {
  slotUtcMs: number;
  url: string;
}

export interface LoadFramesOptions {
  product: Product;
  endUtcMs: number;
  mode: Mode;
  cache: FrameCache;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  onProgress?: (progress: { done: number; total: number }) => void;
  concurrency?: number;
}

export class NetworkError extends Error {
  constructor(message = 'No hay conexión con el servidor') {
    super(message);
    this.name = 'NetworkError';
  }
}

function abortError(): DOMException {
  return new DOMException('La operación fue abortada', 'AbortError');
}

function isAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError';
}

const MISSING_STATUSES = new Set([403, 404, 410]);

/**
 * Verifica y descarga los frames existentes de la ventana. Acepta solo 200 + image/jpeg;
 * 404/403/410/contenido no JPEG se omiten; error de red o 5xx rechaza con NetworkError.
 * Los negativos no se guardan en caché.
 */
export async function loadFrames(options: LoadFramesOptions): Promise<FrameRef[]> {
  const { product, endUtcMs, mode, cache, signal, onProgress } = options;
  const fetchImpl = options.fetchImpl ?? fetch;
  const concurrency = Math.max(1, options.concurrency ?? 6);

  if (signal?.aborted) throw abortError();

  const slots = slotsForWindow(endUtcMs, mode);
  const total = slots.length;
  const results: Array<FrameRef | null> = new Array<FrameRef | null>(total).fill(null);

  // Controlador interno para abortar las peticiones hermanas cuando una falla.
  const inner = new AbortController();
  const forwardAbort = () => inner.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });

  let nextIndex = 0;
  let done = 0;
  let failure: unknown = null;
  let failed = false;

  async function processSlot(index: number): Promise<void> {
    if (signal?.aborted) throw abortError();
    const slot = slots[index];
    const url = buildFrameUrl(product, slot);

    const cached = await cache.get(url);
    if (signal?.aborted) throw abortError();
    if (cached && cached.size > 0) {
      results[index] = { slotUtcMs: slot, url };
      return;
    }

    let response: Response;
    try {
      // no-store: las imágenes no deben quedar en la caché HTTP del navegador.
      response = await fetchImpl(url, {
        method: 'GET',
        cache: 'no-store',
        signal: inner.signal,
      });
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw abortError();
      throw new NetworkError();
    }

    if (MISSING_STATUSES.has(response.status)) return;
    if (!response.ok) throw new NetworkError(`El servidor respondió ${response.status}`);

    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    if (!contentType.startsWith('image/jpeg')) return;

    let blob: Blob;
    try {
      blob = await response.blob();
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw abortError();
      throw new NetworkError();
    }
    if (!blob || blob.size === 0) return;

    await cache.put({ url, blob, productId: product.id, slotUtcMs: slot });
    results[index] = { slotUtcMs: slot, url };
  }

  async function worker(): Promise<void> {
    while (!failed) {
      if (signal?.aborted) throw abortError();
      const index = nextIndex++;
      if (index >= total) return;
      try {
        await processSlot(index);
      } catch (error) {
        if (!failed && !isAbortError(error)) {
          failed = true;
          failure = error;
          inner.abort();
        } else if (!failed && isAbortError(error) && !signal?.aborted) {
          // Un hermano fue abortado por el fallo de otro; no es un error propio.
        }
        throw error;
      }
      done++;
      onProgress?.({ done, total });
    }
  }

  try {
    const workers = Array.from({ length: Math.min(concurrency, total) }, () => worker());
    await Promise.allSettled(workers);
  } finally {
    signal?.removeEventListener('abort', forwardAbort);
  }

  if (failure !== null) {
    if (signal?.aborted || isAbortError(failure)) throw abortError();
    throw failure;
  }
  if (signal?.aborted) throw abortError();

  await cache.evictTo(MAX_CACHE_BYTES).catch(() => undefined);
  return results.filter((ref): ref is FrameRef => ref !== null);
}
