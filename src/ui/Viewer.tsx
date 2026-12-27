import { useEffect, useRef, type RefObject } from 'react';
import { Eye, EyeOff, Minus, Plus } from 'lucide-react';
import type { FrameRef } from '../data/frameRepository';
import { formatPeruDate, formatPeruTime } from '../domain/time';
import {
  MAX_SCALE,
  MIN_SCALE,
  SOURCE_HEIGHT,
  SOURCE_WIDTH,
  type Viewport,
} from '../domain/viewport';

export interface ViewerProgress {
  phase: 'frames' | 'decoding';
  done: number;
  total: number;
}

export type ViewerStatus =
  | { kind: 'loading'; progress: ViewerProgress }
  | { kind: 'ready' }
  | { kind: 'empty' }
  | { kind: 'error'; message: string };

export interface ExportProgress {
  phase: 'encoding' | 'saving';
  done: number;
  total: number;
}

interface ViewerProps {
  surfaceRef: RefObject<HTMLDivElement | null>;
  bitmap: ImageBitmap | null;
  frames: FrameRef[];
  index: number;
  viewport: Viewport;
  status: ViewerStatus;
  cleanView: boolean;
  exportProgress: ExportProgress | null;
  onZoomBy: (factor: number) => void;
  onResetZoom: () => void;
  onToggleCleanView: () => void;
  onRetry: () => void;
  onCancelExport: () => void;
}

export function formatScaleLabel(scale: number): string {
  return `${(Math.round(scale * 10) / 10).toFixed(1)}×`;
}

export function Viewer({
  surfaceRef,
  bitmap,
  frames,
  index,
  viewport,
  status,
  cleanView,
  exportProgress,
  onZoomBy,
  onResetZoom,
  onToggleCleanView,
  onRetry,
  onCancelExport,
}: ViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frame = frames[index];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;
    if (!bitmap) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    ctx.drawImage(bitmap, 0, 0);
  }, [bitmap]);

  const canZoomOut = viewport.scale > MIN_SCALE + 0.001;
  const canZoomIn = viewport.scale < MAX_SCALE - 0.001;
  const label = frame
    ? `Imagen satelital GOES-19, ${formatPeruDate(frame.slotUtcMs)} ${formatPeruTime(frame.slotUtcMs)} hora Perú`
    : 'Visor de imágenes satelitales GOES-19';
  const progressPercent = (done: number, total: number) => (total > 0 ? (done / total) * 100 : 0);

  return (
    <section className="viewer" aria-label="Visor de imágenes satelitales">
      <div className="viewer__surface" ref={surfaceRef} data-testid="viewer-surface">
        <canvas
          ref={canvasRef}
          width={SOURCE_WIDTH}
          height={SOURCE_HEIGHT}
          className="viewer__canvas"
          role="img"
          aria-label={label}
          style={{
            transform: `translate3d(${viewport.tx}px, ${viewport.ty}px, 0) scale(${viewport.scale})`,
          }}
        />
      </div>

      {frame && status.kind === 'ready' ? (
        <>
          {!cleanView ? (
            <>
              <div className="viewer__badge viewer__time" data-testid="frame-time">
                <span className="viewer__time-main">{formatPeruTime(frame.slotUtcMs)} PERÚ</span>
                <span className="viewer__time-date">{formatPeruDate(frame.slotUtcMs)}</span>
              </div>
              <div className="viewer__badge viewer__counter" data-testid="frame-counter">
                {index + 1}/{frames.length}
              </div>
            </>
          ) : null}

          <div className="viewer__tools">
            {!cleanView ? (
              <div className="viewer__zoom" role="group" aria-label="Zoom">
                <button
                  type="button"
                  className="viewer__zoom-btn"
                  aria-label="Alejar"
                  onClick={() => onZoomBy(1 / 1.25)}
                  disabled={!canZoomOut}
                >
                  <Minus size={18} strokeWidth={2.4} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="viewer__zoom-btn viewer__zoom-label"
                  aria-label="Restablecer zoom a 1x"
                  onClick={onResetZoom}
                  disabled={!canZoomOut}
                >
                  {formatScaleLabel(viewport.scale)}
                </button>
                <button
                  type="button"
                  className="viewer__zoom-btn"
                  aria-label="Acercar"
                  onClick={() => onZoomBy(1.25)}
                  disabled={!canZoomIn}
                >
                  <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
                </button>
              </div>
            ) : null}
            <button
              type="button"
              className={`viewer__clean-btn${cleanView ? ' viewer__clean-btn--active' : ''}`}
              aria-label={cleanView ? 'Mostrar controles de la imagen' : 'Despejar pantalla'}
              aria-pressed={cleanView}
              onClick={onToggleCleanView}
            >
              {cleanView ? (
                <Eye size={20} strokeWidth={2.1} aria-hidden="true" />
              ) : (
                <EyeOff size={20} strokeWidth={2.1} aria-hidden="true" />
              )}
            </button>
          </div>
        </>
      ) : null}

      {status.kind === 'loading' ? (
        <div className="viewer__overlay" role="status" aria-live="polite">
          <div className="viewer__spinner" aria-hidden="true" />
          <div className="viewer__overlay-title">
            {status.progress.phase === 'decoding' ? 'Preparando imagen' : 'Cargando imágenes'}
          </div>
          {status.progress.phase === 'frames' ? (
            <>
              <div
                className="progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={status.progress.total}
                aria-valuenow={status.progress.done}
              >
                <div
                  className="progress__bar"
                  style={{
                    width: `${progressPercent(status.progress.done, status.progress.total)}%`,
                  }}
                />
              </div>
              <div className="viewer__overlay-sub">
                {status.progress.done} de {status.progress.total}
              </div>
            </>
          ) : (
            <div className="viewer__overlay-sub">Resolución completa</div>
          )}
        </div>
      ) : null}

      {status.kind === 'empty' ? (
        <div className="viewer__overlay" role="status">
          <div className="viewer__overlay-title">Sin imágenes</div>
          <div className="viewer__overlay-sub">No hay frames disponibles para esta ventana.</div>
          <button
            type="button"
            className="viewer__overlay-btn viewer__overlay-btn--ghost"
            onClick={onRetry}
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {status.kind === 'error' ? (
        <div className="viewer__overlay" role="alert">
          <div className="viewer__overlay-title">{status.message}</div>
          <div className="viewer__overlay-sub">Revisa tu conexión e intenta de nuevo.</div>
          <button type="button" className="viewer__overlay-btn" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      ) : null}

      {exportProgress ? (
        <div className="viewer__overlay" role="status" aria-live="polite">
          <div className="viewer__overlay-title">
            {exportProgress.phase === 'saving' ? 'Guardando GIF' : 'Generando GIF'}
          </div>
          {exportProgress.phase === 'encoding' ? (
            <>
              <div className="progress">
                <div
                  className="progress__bar"
                  style={{
                    width: `${progressPercent(exportProgress.done, exportProgress.total)}%`,
                  }}
                />
              </div>
              <div className="viewer__overlay-sub">
                {exportProgress.done} de {exportProgress.total} frames
              </div>
              <button
                type="button"
                className="viewer__overlay-btn viewer__overlay-btn--ghost"
                onClick={onCancelExport}
              >
                Cancelar
              </button>
            </>
          ) : (
            <>
              <div className="viewer__spinner" aria-hidden="true" />
              <div className="viewer__overlay-sub">Guardando el archivo…</div>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
