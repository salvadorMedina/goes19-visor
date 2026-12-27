import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { Palette } from 'gifenc';

export const GIF_DELAY_MS = 330;
/** Índice reservado para píxeles sin cambios (la paleta se rellena a 256 entradas). */
export const TRANSPARENT_INDEX = 255;
/** Diferencia máxima por canal RGB para considerar un píxel sin cambios. */
export const TRANSPARENT_TOLERANCE = 6;
const OPAQUE_RATIO_LIMIT = 0.9;

export interface GifStreamOptions {
  delayMs?: number;
  /** Marca como transparentes los píxeles que no cambiaron respecto al frame anterior. */
  optimizeTransparency?: boolean;
  tolerance?: number;
}

export interface GifFrame {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface GifStream {
  addFrame(rgba: Uint8ClampedArray, width: number, height: number): void;
  finish(): Uint8Array;
}

function padPalette(palette: Palette): Palette {
  while (palette.length < 256) palette.push([0, 0, 0]);
  return palette;
}

/**
 * Encoder GIF incremental con paleta local por frame.
 * Optimización sin pérdida aparente: si un píxel casi no cambió respecto al frame
 * anterior se codifica como transparente y el visor conserva el píxel previo
 * (dispose=1). Reduce mucho el peso en zonas estáticas (fondo, bordes, escala).
 * La paleta se calcula en rgb444 (rápido) y se mapea en rgb565 (~15 ms).
 */
export function createGifStream(options: number | GifStreamOptions = {}): GifStream {
  const opts = typeof options === 'number' ? { delayMs: options } : options;
  const delayMs = opts.delayMs ?? GIF_DELAY_MS;
  const optimize = opts.optimizeTransparency ?? true;
  const tolerance = opts.tolerance ?? TRANSPARENT_TOLERANCE;
  const encoder = GIFEncoder();
  let frames = 0;
  let previous: Uint8ClampedArray | null = null;

  const writeOpaqueFrame = (rgba: Uint8ClampedArray, width: number, height: number) => {
    const palette = quantize(rgba, 256, { format: 'rgb444' });
    const indexed = applyPalette(rgba, palette, 'rgb565');
    encoder.writeFrame(indexed, width, height, { palette, delay: delayMs });
  };

  return {
    addFrame(rgba, width, height) {
      const pixelCount = width * height;
      if (!optimize || frames === 0 || !previous || previous.length !== rgba.length) {
        writeOpaqueFrame(rgba, width, height);
        if (optimize) previous = new Uint8ClampedArray(rgba);
        frames++;
        return;
      }

      const positions = new Uint32Array(pixelCount);
      let changed = 0;
      for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
        if (
          Math.abs(rgba[i] - previous[i]) > tolerance ||
          Math.abs(rgba[i + 1] - previous[i + 1]) > tolerance ||
          Math.abs(rgba[i + 2] - previous[i + 2]) > tolerance
        ) {
          positions[changed++] = p;
        }
      }

      if (changed > pixelCount * OPAQUE_RATIO_LIMIT) {
        writeOpaqueFrame(rgba, width, height);
      } else if (changed === 0) {
        const palette = padPalette([[0, 0, 0]]);
        const indexed = new Uint8Array(pixelCount).fill(TRANSPARENT_INDEX);
        encoder.writeFrame(indexed, width, height, {
          palette,
          delay: delayMs,
          transparent: true,
          transparentIndex: TRANSPARENT_INDEX,
          dispose: 1,
        });
      } else {
        const changedRgba = new Uint8ClampedArray(changed * 4);
        for (let k = 0; k < changed; k++) {
          const i = positions[k] * 4;
          changedRgba[k * 4] = rgba[i];
          changedRgba[k * 4 + 1] = rgba[i + 1];
          changedRgba[k * 4 + 2] = rgba[i + 2];
          changedRgba[k * 4 + 3] = rgba[i + 3];
        }
        const palette = padPalette(quantize(changedRgba, 255, { format: 'rgb444' }));
        const changedIndexed = applyPalette(changedRgba, palette, 'rgb565');
        const indexed = new Uint8Array(pixelCount).fill(TRANSPARENT_INDEX);
        for (let k = 0; k < changed; k++) {
          indexed[positions[k]] = changedIndexed[k];
        }
        encoder.writeFrame(indexed, width, height, {
          palette,
          delay: delayMs,
          transparent: true,
          transparentIndex: TRANSPARENT_INDEX,
          dispose: 1,
        });
      }

      previous = new Uint8ClampedArray(rgba);
      frames++;
    },

    finish() {
      if (frames === 0) throw new Error('No hay frames para el GIF');
      encoder.finish();
      return encoder.bytes();
    },
  };
}

/** Codifica una lista de frames RGBA a GIF animado en memoria (usado en pruebas y casos chicos). */
export function encodeGif(frames: GifFrame[], delayMs = GIF_DELAY_MS): Uint8Array {
  if (frames.length === 0) throw new Error('No hay frames para el GIF');
  const stream = createGifStream({ delayMs });
  for (const frame of frames) {
    stream.addFrame(frame.rgba, frame.width, frame.height);
  }
  return stream.finish();
}
