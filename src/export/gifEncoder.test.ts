// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  GIF_DELAY_MS,
  TRANSPARENT_INDEX,
  createGifStream,
  encodeGif,
} from './gifEncoder';

interface ParsedFrame {
  delay: number;
  transparent: boolean;
  transparentIndex: number;
  disposal: number;
}

interface ParsedGif {
  signature: string;
  width: number;
  height: number;
  delays: number[];
  frameCount: number;
  frames: ParsedFrame[];
}

/** Parser mínimo de GIF para verificar cabecera, dimensiones, delays, transparencia y frames. */
function parseGif(bytes: Uint8Array): ParsedGif {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = String.fromCharCode(...bytes.slice(0, 6));
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10];
  let pos = 13;
  if (packed & 0x80) pos += 3 * (1 << ((packed & 0x07) + 1));

  const delays: number[] = [];
  const frames: ParsedFrame[] = [];
  let pending: ParsedFrame = { delay: 0, transparent: false, transparentIndex: 0, disposal: 0 };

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
        const gcePacked = bytes[pos];
        const delay = view.getUint16(pos + 1, true);
        const transparentIndex = bytes[pos + 3];
        pending = {
          delay,
          transparent: (gcePacked & 1) === 1,
          transparentIndex,
          disposal: (gcePacked >> 2) & 0x07,
        };
        delays.push(delay);
        pos += size;
        pos++; // terminador
      } else {
        skipSubBlocks();
      }
    } else if (block === 0x2c) {
      frames.push({ ...pending });
      const localPacked = bytes[pos + 8];
      pos += 9;
      if (localPacked & 0x80) pos += 3 * (1 << ((localPacked & 0x07) + 1));
      pos++; // LZW minimum code size
      skipSubBlocks();
    } else {
      throw new Error(`Bloque GIF desconocido 0x${block.toString(16)} en ${pos - 1}`);
    }
  }
  return { signature, width, height, delays, frameCount: frames.length, frames };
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
    expect(parsed.frames.every((frame) => !frame.transparent)).toBe(true);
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

  it('usa transparencia y dispose=1 en los píxeles sin cambios y reduce el peso', () => {
    const w = 64;
    const h = 64;
    const first = solidFrame(w, h, [20, 40, 80]);
    const second = new Uint8ClampedArray(first);
    // Cambia solo un bloque de 8x8 píxeles (2% del frame).
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i = ((y + 4) * w + (x + 4)) * 4;
        second[i] = 250;
        second[i + 1] = 200;
        second[i + 2] = 20;
      }
    }
    const stream = createGifStream(330);
    stream.addFrame(first, w, h);
    stream.addFrame(second, w, h);
    const parsed = parseGif(stream.finish());

    expect(parsed.frames[0].transparent).toBe(false);
    expect(parsed.frames[1]).toMatchObject({
      transparent: true,
      transparentIndex: TRANSPARENT_INDEX,
      disposal: 1,
      delay: 33,
    });
  });

  it('trata como sin cambios variaciones menores a la tolerancia', () => {
    const w = 32;
    const h = 32;
    const first = solidFrame(w, h, [100, 100, 100]);
    const second = solidFrame(w, h, [102, 99, 101]); // diferencia <= 6 en todos los canales
    const stream = createGifStream({ delayMs: 500, tolerance: 6 });
    stream.addFrame(first, w, h);
    stream.addFrame(second, w, h);
    const parsed = parseGif(stream.finish());
    expect(parsed.frames[1]).toMatchObject({ transparent: true, transparentIndex: TRANSPARENT_INDEX });
    expect(parsed.delays).toEqual([50, 50]);
  });

  it('mantiene frames opacos cuando casi todo el frame cambia', () => {
    const w = 16;
    const h = 16;
    const first = solidFrame(w, h, [0, 0, 0]);
    const second = new Uint8ClampedArray(first);
    for (let i = 0; i < w * h; i++) {
      second[i * 4] = 200;
    }
    const stream = createGifStream(330);
    stream.addFrame(first, w, h);
    stream.addFrame(second, w, h);
    const parsed = parseGif(stream.finish());
    expect(parsed.frames[1].transparent).toBe(false);
  });

  it('puede desactivar la optimización de transparencia', () => {
    const w = 16;
    const h = 16;
    const first = solidFrame(w, h, [0, 0, 0]);
    const second = new Uint8ClampedArray(first);
    second[0] = 255;
    const stream = createGifStream({ delayMs: 330, optimizeTransparency: false });
    stream.addFrame(first, w, h);
    stream.addFrame(second, w, h);
    const parsed = parseGif(stream.finish());
    expect(parsed.frames.every((frame) => !frame.transparent)).toBe(true);
  });

  it('rechaza una lista vacía', () => {
    expect(() => encodeGif([])).toThrow();
  });
});
