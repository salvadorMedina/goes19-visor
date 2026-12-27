import { decodeFrame, releaseBitmaps } from './frameDecoder';

export interface FrameImageStoreOptions {
  /** Cantidad máxima de frames decodificados en memoria (LRU). */
  capacity: number;
  getBlob: (url: string) => Promise<Blob | undefined>;
}

export interface FrameImageStore {
  get(url: string): Promise<ImageBitmap>;
  peek(url: string): ImageBitmap | undefined;
  preload(url: string): void;
  clear(): void;
  size(): number;
}

/**
 * Caché LRU de frames decodificados a resolución nativa. Cada frame ocupa ~8,2 MB,
 * por eso se conservan pocos (8–12) y se decodifican bajo demanda.
 */
export function createFrameImageStore(options: FrameImageStoreOptions): FrameImageStore {
  const capacity = Math.max(1, Math.floor(options.capacity));
  const cache = new Map<string, ImageBitmap>();
  const pending = new Map<string, Promise<ImageBitmap>>();
  let generation = 0;

  const touch = (url: string, bitmap: ImageBitmap) => {
    cache.delete(url);
    cache.set(url, bitmap);
  };

  const evict = () => {
    while (cache.size > capacity) {
      const oldest = cache.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      const bitmap = cache.get(oldest);
      cache.delete(oldest);
      if (bitmap) releaseBitmaps([bitmap]);
    }
  };

  const startLoad = (url: string, gen: number): Promise<ImageBitmap> => {
    let promise!: Promise<ImageBitmap>;
    promise = (async () => {
      const blob = await options.getBlob(url);
      if (gen !== generation) throw new DOMException('Frame descartado', 'AbortError');
      if (!blob) throw new Error('Frame no disponible en caché');
      const bitmap = await decodeFrame(blob);
      if (gen !== generation) {
        releaseBitmaps([bitmap]);
        throw new DOMException('Frame descartado', 'AbortError');
      }
      cache.delete(url);
      cache.set(url, bitmap);
      evict();
      return bitmap;
    })().finally(() => {
      if (pending.get(url) === promise) pending.delete(url);
    });
    pending.set(url, promise);
    return promise;
  };

  return {
    async get(url) {
      const hit = cache.get(url);
      if (hit) {
        touch(url, hit);
        return hit;
      }
      const inFlight = pending.get(url);
      if (inFlight) return inFlight;
      return startLoad(url, generation);
    },

    peek(url) {
      const hit = cache.get(url);
      if (!hit) return undefined;
      touch(url, hit);
      return hit;
    },

    preload(url) {
      if (cache.has(url) || pending.has(url)) return;
      void startLoad(url, generation).catch(() => undefined);
    },

    clear() {
      generation++;
      pending.clear();
      releaseBitmaps(cache.values());
      cache.clear();
    },

    size() {
      return cache.size;
    },
  };
}
