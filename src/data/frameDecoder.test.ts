// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeFrame, decodeSequence, releaseBitmaps } from './frameDecoder';

function fakeBitmap() {
  return { width: 512, height: 420, close: vi.fn() } as unknown as ImageBitmap & { close: ReturnType<typeof vi.fn> };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('frameDecoder', () => {
  it('decodifica un frame al ancho máximo pedido', async () => {
    const bitmap = fakeBitmap();
    const createImageBitmap = vi.fn(async () => bitmap);
    vi.stubGlobal('createImageBitmap', createImageBitmap);
    const blob = new Blob(['x']);
    await expect(decodeFrame(blob, 512)).resolves.toBe(bitmap);
    expect(createImageBitmap).toHaveBeenCalledWith(blob, { resizeWidth: 512, resizeQuality: 'high' });
  });

  it('decodifica una secuencia en orden y reporta progreso', async () => {
    const bitmaps = [fakeBitmap(), fakeBitmap(), fakeBitmap()];
    let call = 0;
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => bitmaps[call++]),
    );
    const progress: Array<{ done: number; total: number }> = [];
    const result = await decodeSequence([new Blob(['a']), new Blob(['b']), new Blob(['c'])], {
      maxWidth: 512,
      onProgress: (p) => progress.push(p),
    });
    expect(result).toEqual(bitmaps);
    expect(progress).toEqual([
      { done: 1, total: 3 },
      { done: 2, total: 3 },
      { done: 3, total: 3 },
    ]);
  });

  it('si se aborta cierra los bitmaps ya decodificados y lanza AbortError', async () => {
    const bitmaps = [fakeBitmap(), fakeBitmap(), fakeBitmap()];
    let call = 0;
    const controller = new AbortController();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        const bitmap = bitmaps[call++];
        if (call === 2) controller.abort();
        return bitmap;
      }),
    );
    await expect(
      decodeSequence([new Blob(['a']), new Blob(['b']), new Blob(['c'])], { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(bitmaps[0].close).toHaveBeenCalledTimes(1);
    expect(bitmaps[1].close).toHaveBeenCalledTimes(1);
    expect(bitmaps[2].close).not.toHaveBeenCalled();
  });

  it('libera bitmaps', () => {
    const a = fakeBitmap();
    const b = fakeBitmap();
    releaseBitmaps([a, b]);
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(b.close).toHaveBeenCalledTimes(1);
  });
});
