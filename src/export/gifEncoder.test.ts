// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GIF_DELAY_MS, createGifStream, encodeGif } from './gifEncoder';

interface ParsedGif {
  signature: string;
  width: number;
  height: number;
  delays: number[];
  frameCount: number;
}

/** Parser mínimo de GIF para verificar cabecera, dimensiones, delays y cantidad de frames. */
function parseGif(bytes: Uint8Array): ParsedGif {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = String.fromCharCode(...bytes.slice(0, 6));
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10];
  let pos = 13;
  if (packed & 0x80) pos += 3 * (1 << ((packed & 0x07) + 1));

  const delays: number[] = [];
  let frameCount = 0;

  const skipSubBlocks = () => {
    while (bytes[pos] !== 0) pos += bytes[pos] + 1;
    pos++;
  };

  while (pos < bytes.length) {
    const block = bytes[pos++];
    if (block === 0x3b) break;
    if (block === 0x21) {
      const label = bytes[pos++];
      if (label === 0xf9) {
        const size = bytes[pos++];
        delays.push(view.getUint16(pos + 1, true));
        pos += size;
        pos++; // terminador
      } else {
        skipSubBlocks();
      }
    } else if (block === 0x2c) {
      frameCount++;
      const localPacked = bytes[pos + 8];
      pos += 9;
      if (localPacked & 0x80) pos += 3 * (1 << ((localPacked & 0x07) + 1));
      pos++; // LZW minimum code size
      skipSubBlocks();
    } else {
      throw new Error(`Bloque GIF desconocido 0x${block.toString(16)} en ${pos - 1}`);
    }
  }
  return { signature, width, height, delays, frameCount };
}

function solidFrame(width: number, height: number, rgb: [number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = rgb[0];
    data[i * 4 + 1] = rgb[1];
    data[i * 4 + 2] = rgb[2];
    data[i * 4 + 3] = 255;
  }
  return data;
}

describe('gifEncoder', () => {
  it('genera un GIF89a con dimensiones, delay de 330 ms y todos los frames', () => {
    const frames = [
      { rgba: solidFrame(16, 12, [255, 0, 0]), width: 16, height: 12 },
      { rgba: solidFrame(16, 12, [0, 255, 0]), width: 16, height: 12 },
      { rgba: solidFrame(16, 12, [0, 0, 255]), width: 16, height: 12 },
    ];
    const parsed = parseGif(encodeGif(frames));
    expect(parsed.signature).toBe('GIF89a');
    expect(parsed.width).toBe(16);
    expect(parsed.height).toBe(12);
    expect(parsed.frameCount).toBe(3);
    expect(parsed.delays).toEqual([33, 33, 33]);
    expect(GIF_DELAY_MS).toBe(330);
  });

  it('soporta el tamaño de exportación 640x525', () => {
    const rgba = new Uint8ClampedArray(640 * 525 * 4);
    for (let i = 0; i < 640 * 525; i++) {
      rgba[i * 4] = i % 256;
      rgba[i * 4 + 1] = (i * 3) % 256;
      rgba[i * 4 + 2] = (i * 7) % 256;
      rgba[i * 4 + 3] = 255;
    }
    const parsed = parseGif(encodeGif([{ rgba, width: 640, height: 525 }], 330));
    expect(parsed.signature).toBe('GIF89a');
    expect(parsed.width).toBe(640);
    expect(parsed.height).toBe(525);
    expect(parsed.frameCount).toBe(1);
    expect(parsed.delays).toEqual([33]);
  });

  it('el stream incremental produce el mismo formato que encodeGif', () => {
    const stream = createGifStream(330);
    stream.addFrame(solidFrame(8, 8, [10, 20, 30]), 8, 8);
    stream.addFrame(solidFrame(8, 8, [200, 100, 50]), 8, 8);
    const parsed = parseGif(stream.finish());
    expect(parsed.frameCount).toBe(2);
    expect(parsed.delays).toEqual([33, 33]);
  });

  it('rechaza una lista vacía', () => {
    expect(() => encodeGif([])).toThrow();
  });
});
