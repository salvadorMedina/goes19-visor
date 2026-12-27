// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeFrame, releaseBitmaps } from './frameDecoder';

function fakeBitmap() {
  return { width: 1581, height: 1296, close: vi.fn() } as unknown as ImageBitmap & {
    close: ReturnType<typeof vi.fn>;
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('frameDecoder', () => {
  it('decodifica el JPEG original sin redimensionar', async () => {
    const bitmap = fakeBitmap();
    const createImageBitmap = vi.fn(async () => bitmap);
    vi.stubGlobal('createImageBitmap', createImageBitmap);
    const blob = new Blob(['x']);
    await expect(decodeFrame(blob)).resolves.toBe(bitmap);
    expect(createImageBitmap).toHaveBeenCalledWith(blob);
  });

  it('libera bitmaps y tolera bitmaps ya cerrados', () => {
    const a = fakeBitmap();
    const b = fakeBitmap();
    b.close.mockImplementation(() => {
      throw new Error('ya cerrado');
    });
    releaseBitmaps([a, b]);
    expect(a.close).toHaveBeenCalledTimes(1);
    expect(b.close).toHaveBeenCalledTimes(1);
  });
});
