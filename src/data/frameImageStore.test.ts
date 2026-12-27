// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFrameImageStore } from './frameImageStore';

interface FakeBitmap {
  id: number;
  width: number;
  height: number;
  close: ReturnType<typeof vi.fn>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubDecode() {
  let nextId = 1;
  const created: FakeBitmap[] = [];
  const createImageBitmap = vi.fn(async () => {
    const bitmap = {
      id: nextId++,
      width: 1581,
      height: 1296,
      close: vi.fn(),
    } as unknown as FakeBitmap;
    created.push(bitmap);
    return bitmap;
  });
  vi.stubGlobal('createImageBitmap', createImageBitmap);
  return { createImageBitmap, created };
}

function makeStore(capacity = 10) {
  const blobs: Record<string, Blob> = {
    a: new Blob(['a']),
    b: new Blob(['b']),
    c: new Blob(['c']),
  };
  const getBlob = vi.fn(async (url: string) => blobs[url]);
  return { store: createFrameImageStore({ capacity, getBlob }), getBlob };
}

describe('frameImageStore', () => {
  it('decodifica bajo demanda y reutiliza el frame en caché', async () => {
    const { createImageBitmap } = stubDecode();
    const { store } = makeStore();

    const first = await store.get('a');
    expect(first.width).toBe(1581);
    expect(store.peek('a')).toBe(first);
    expect(store.peek('b')).toBeUndefined();
    await expect(store.get('a')).resolves.toBe(first);
    expect(createImageBitmap).toHaveBeenCalledTimes(1);
    expect(store.size()).toBe(1);
  });

  it('preload decodifica en segundo plano y get usa el resultado', async () => {
    const { createImageBitmap } = stubDecode();
    const { store } = makeStore();
    store.preload('a');
    await vi.waitFor(() => expect(store.peek('a')).toBeDefined());
    const bitmap = await store.get('a');
    expect(bitmap.width).toBe(1581);
    expect(createImageBitmap).toHaveBeenCalledTimes(1);
  });

  it('deduplica decodificaciones en curso del mismo URL', async () => {
    let resolveDecode!: (bitmap: ImageBitmap) => void;
    const bitmap = {
      id: 1,
      width: 1581,
      height: 1296,
      close: vi.fn(),
    } as unknown as ImageBitmap;
    const createImageBitmap = vi.fn(
      () =>
        new Promise<ImageBitmap>((resolve) => {
          resolveDecode = resolve;
        }),
    );
    vi.stubGlobal('createImageBitmap', createImageBitmap);
    const { store } = makeStore();

    const p1 = store.get('a');
    const p2 = store.get('a');
    await vi.waitFor(() => expect(createImageBitmap).toHaveBeenCalledTimes(1));
    resolveDecode(bitmap);
    await expect(p1).resolves.toBe(bitmap);
    await expect(p2).resolves.toBe(bitmap);
    expect(createImageBitmap).toHaveBeenCalledTimes(1);
  });

  it('respeta la capacidad LRU y cierra los bitmaps expulsados', async () => {
    const { createImageBitmap, created } = stubDecode();
    const { store } = makeStore(2);

    const a = await store.get('a');
    const b = await store.get('b');
    await store.get('a'); // a pasa a ser el más reciente
    const c = await store.get('c'); // expulsa b
    expect(createImageBitmap).toHaveBeenCalledTimes(3);
    expect(b.close).toHaveBeenCalledTimes(1);
    expect(a.close).not.toHaveBeenCalled();
    expect(store.peek('a')).toBe(a);
    expect(store.peek('c')).toBe(c);
    expect(store.peek('b')).toBeUndefined();
    expect(store.size()).toBe(2);

    const b2 = await store.get('b'); // se vuelve a decodificar
    expect(b2).not.toBe(b);
    expect(createImageBitmap).toHaveBeenCalledTimes(4);
    expect(created.filter((bitmap) => bitmap.close.mock.calls.length > 0).length).toBe(2);
  });

  it('clear cierra todo lo cacheado, descarta decodificaciones en curso y permite seguir usando el store', async () => {
    const { created } = stubDecode();
    const { store } = makeStore();
    const a = await store.get('a');
    store.clear();
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(store.size()).toBe(0);

    const c = await store.get('c');
    expect(c.width).toBe(1581);
    expect(store.peek('c')).toBe(c);
    expect(created.length).toBe(2);
  });

  it('descarta y cierra un bitmap que termina de decodificar después de clear', async () => {
    let resolveDecode!: (bitmap: ImageBitmap) => void;
    const bitmap = {
      width: 1581,
      height: 1296,
      close: vi.fn(),
    } as unknown as ImageBitmap & { close: ReturnType<typeof vi.fn> };
    const createImageBitmap = vi.fn(
      () =>
        new Promise<ImageBitmap>((resolve) => {
          resolveDecode = resolve;
        }),
    );
    vi.stubGlobal('createImageBitmap', createImageBitmap);
    const { store } = makeStore();

    const promise = store.get('a');
    await vi.waitFor(() => expect(createImageBitmap).toHaveBeenCalledTimes(1));
    store.clear();
    resolveDecode(bitmap);
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(bitmap.close).toHaveBeenCalledTimes(1);
    expect(store.size()).toBe(0);
  });

  it('falla si el blob no está en caché', async () => {
    const { createImageBitmap } = stubDecode();
    const { store } = makeStore();
    await expect(store.get('inexistente')).rejects.toThrow('Frame no disponible en caché');
    expect(createImageBitmap).not.toHaveBeenCalled();
  });
});
