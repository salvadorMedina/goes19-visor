// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createMemoryFrameCache, openFrameCache } from './frameCache';

function blobOf(size: number, text = 'x'): Blob {
  return new Blob([text.padEnd(size, 'x')], { type: 'image/jpeg' });
}

async function exerciseCache(cache: Awaited<ReturnType<typeof openFrameCache>>) {
  await cache.put({ url: 'a', blob: blobOf(3), productId: 'Per', slotUtcMs: 1 }, 1000);
  await cache.put({ url: 'b', blob: blobOf(3), productId: 'Per', slotUtcMs: 2 }, 2000);
  await cache.put({ url: 'c', blob: blobOf(3), productId: 'Per', slotUtcMs: 3 }, 3000);

  const a = await cache.get('a', 4000);
  expect(a).toBeInstanceOf(Blob);
  expect(a?.size).toBe(3);
  expect(await cache.get('inexistente')).toBeUndefined();

  const before = await cache.stats();
  expect(before).toEqual({ count: 3, bytes: 9 });

  const { evicted } = await cache.evictTo(6);
  expect(evicted).toBe(1);
  expect(await cache.stats()).toEqual({ count: 2, bytes: 6 });
  expect(await cache.get('a')).toBeDefined();
  expect(await cache.get('b')).toBeUndefined();
  expect(await cache.get('c')).toBeDefined();

  expect((await cache.evictTo(100)).evicted).toBe(0);
  await cache.clear();
  expect(await cache.stats()).toEqual({ count: 0, bytes: 0 });
}

describe('frameCache (IndexedDB)', () => {
  it('guarda, lee, expulsa por LRU y limpia', async () => {
    const cache = await openFrameCache('test-frames', new IDBFactory());
    try {
      await exerciseCache(cache);
    } finally {
      cache.close();
    }
  });

  it('persiste entre aperturas de la misma base', async () => {
    const factory = new IDBFactory();
    const first = await openFrameCache('persist-frames', factory);
    await first.put({ url: 'u1', blob: blobOf(4), productId: 'NPe', slotUtcMs: 10 }, 100);
    first.close();
    const second = await openFrameCache('persist-frames', factory);
    const blob = await second.get('u1');
    expect(blob?.size).toBe(4);
    second.close();
  });
});

describe('frameCache (memoria)', () => {
  it('cumple el mismo contrato LRU', async () => {
    await exerciseCache(createMemoryFrameCache());
  });
});
