import type { SourceRect } from '../domain/viewport';
import type { FrameRef } from '../data/frameRepository';
import type { Mode } from '../domain/windows';
import type { ProductId } from '../domain/products';

export interface WorkerFrame {
  blob: Blob;
  stamp: string;
}

export interface EncodeRequest {
  type: 'encode';
  frames: WorkerFrame[];
  width: number;
  height: number;
  crop: SourceRect;
  delayMs: number;
}

export type WorkerResponse =
  | { type: 'progress'; done: number; total: number }
  | { type: 'done'; buffer: ArrayBuffer; frameCount: number }
  | { type: 'error'; message: string };

export interface ExportGifOptions {
  refs: FrameRef[];
  getBlob: (url: string) => Promise<Blob | undefined>;
  crop: SourceRect;
  productId: ProductId;
  endUtcMs: number;
  mode: Mode;
  zoomed: boolean;
  onProgress?: (progress: { done: number; total: number }) => void;
  signal?: AbortSignal;
  workerFactory?: () => Worker;
}

export interface ExportGifResult {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
}
