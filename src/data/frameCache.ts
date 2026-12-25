export const MAX_CACHE_BYTES = 300 * 1024 * 1024;

export interface FrameCacheEntryInput {
  url: string;
  blob: Blob;
  productId: string;
  slotUtcMs: number;
}

export interface FrameCache {
  get(url: string, now?: number): Promise<Blob | undefined>;
  put(entry: FrameCacheEntryInput, now?: number): Promise<void>;
  evictTo(maxBytes: number): Promise<{ evicted: number }>;
  stats(): Promise<{ count: number; bytes: number }>;
  clear(): Promise<void>;
  close(): void;
}

interface FrameMeta {
  url: string;
  productId: string;
  slotUtcMs: number;
  size: number;
  lastUsed: number;
}

interface BlobRecord {
  url: string;
  blob: Blob;
}

const DB_VERSION = 1;
const META = 'meta';
const BLOBS = 'blobs';

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error de IndexedDB'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Error de transacción IndexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('Transacción IndexedDB abortada'));
  });
}

export async function openFrameCache(
  dbName = 'goes19-frames',
  factory: IDBFactory = indexedDB,
): Promise<FrameCache> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(dbName, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(META)) {
        const meta = database.createObjectStore(META, { keyPath: 'url' });
        meta.createIndex('lastUsed', 'lastUsed');
      }
      if (!database.objectStoreNames.contains(BLOBS)) {
        database.createObjectStore(BLOBS, { keyPath: 'url' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB'));
  });

  return {
    async get(url, now = Date.now()) {
      const tx = db.transaction([META, BLOBS], 'readwrite');
      const metaStore = tx.objectStore(META);
      const blobStore = tx.objectStore(BLOBS);
      const meta = (await requestToPromise(metaStore.get(url))) as FrameMeta | undefined;
      if (!meta) {
        await transactionDone(tx);
        return undefined;
      }
      const record = (await requestToPromise(blobStore.get(url))) as BlobRecord | undefined;
      meta.lastUsed = now;
      metaStore.put(meta);
      await transactionDone(tx);
      return record?.blob;
    },

    async put(entry, now = Date.now()) {
      const tx = db.transaction([META, BLOBS], 'readwrite');
      const meta: FrameMeta = {
        url: entry.url,
        productId: entry.productId,
        slotUtcMs: entry.slotUtcMs,
        size: entry.blob.size,
        lastUsed: now,
      };
      tx.objectStore(META).put(meta);
      tx.objectStore(BLOBS).put({ url: entry.url, blob: entry.blob } satisfies BlobRecord);
      await transactionDone(tx);
    },

    async evictTo(maxBytes) {
      const tx = db.transaction([META, BLOBS], 'readwrite');
      const metaStore = tx.objectStore(META);
      const blobStore = tx.objectStore(BLOBS);
      const all = (await requestToPromise(metaStore.getAll())) as FrameMeta[];
      let total = all.reduce((sum, m) => sum + m.size, 0);
      if (total <= maxBytes) {
        await transactionDone(tx);
        return { evicted: 0 };
      }
      all.sort((a, b) => a.lastUsed - b.lastUsed);
      let evicted = 0;
      for (const meta of all) {
        if (total <= maxBytes) break;
        metaStore.delete(meta.url);
        blobStore.delete(meta.url);
        total -= meta.size;
        evicted++;
      }
      await transactionDone(tx);
      return { evicted };
    },

    async stats() {
      const tx = db.transaction(META, 'readonly');
      const all = (await requestToPromise(tx.objectStore(META).getAll())) as FrameMeta[];
      await transactionDone(tx);
      return { count: all.length, bytes: all.reduce((sum, m) => sum + m.size, 0) };
    },

    async clear() {
      const tx = db.transaction([META, BLOBS], 'readwrite');
      tx.objectStore(META).clear();
      tx.objectStore(BLOBS).clear();
      await transactionDone(tx);
    },

    close() {
      db.close();
    },
  };
}

interface MemoryRecord {
  blob: Blob;
  size: number;
  lastUsed: number;
}

/** Caché en memoria con el mismo contrato que IndexedDB (fallback y pruebas). */
export function createMemoryFrameCache(): FrameCache {
  const records = new Map<string, MemoryRecord>();

  return {
    async get(url, now = Date.now()) {
      const record = records.get(url);
      if (!record) return undefined;
      record.lastUsed = now;
      return record.blob;
    },
    async put(entry, now = Date.now()) {
      records.set(entry.url, { blob: entry.blob, size: entry.blob.size, lastUsed: now });
    },
    async evictTo(maxBytes) {
      let total = [...records.values()].reduce((sum, r) => sum + r.size, 0);
      if (total <= maxBytes) return { evicted: 0 };
      const ordered = [...records.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed);
      let evicted = 0;
      for (const [url, record] of ordered) {
        if (total <= maxBytes) break;
        records.delete(url);
        total -= record.size;
        evicted++;
      }
      return { evicted };
    },
    async stats() {
      const values = [...records.values()];
      return { count: values.length, bytes: values.reduce((sum, r) => sum + r.size, 0) };
    },
    async clear() {
      records.clear();
    },
    close() {
      records.clear();
    },
  };
}
