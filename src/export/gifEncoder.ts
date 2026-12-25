import { GIFEncoder, applyPalette, quantize } from 'gifenc';

export const GIF_DELAY_MS = 330;

export interface GifFrame {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface GifStream {
  addFrame(rgba: Uint8ClampedArray, width: number, height: number): void;
  finish(): Uint8Array;
}

/** Encoder GIF incremental: cuantiza cada frame (paleta local de 256 colores) y lo escribe al toque. */
export function createGifStream(delayMs = GIF_DELAY_MS): GifStream {
  const encoder = GIFEncoder();
  let frames = 0;
  return {
    addFrame(rgba, width, height) {
      // La paleta se calcula en espacio rgb444 (rápido: ~40 ms) y se mapea en rgb565 (~15 ms).
      // Con rgb565 en ambos pasos la cuantización tarda ~1 s por frame con PnnQuant;
      // la calidad final medida es equivalente (PSNR ~35.5 dB vs ~35.4 dB).
      const palette = quantize(rgba, 256, { format: 'rgb444' });
      const indexed = applyPalette(rgba, palette, 'rgb565');
      encoder.writeFrame(indexed, width, height, { palette, delay: delayMs });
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
  const stream = createGifStream(delayMs);
  for (const frame of frames) {
    stream.addFrame(frame.rgba, frame.width, frame.height);
  }
  return stream.finish();
}
