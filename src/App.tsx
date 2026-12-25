import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock, FileDown, Image as ImageIcon, Maximize2 } from 'lucide-react';
import { ProductPicker } from './ui/ProductPicker';
import { TopBar } from './ui/TopBar';
import { Viewer, formatScaleLabel, type ExportProgress, type ViewerStatus } from './ui/Viewer';
import { ModeSwitch } from './ui/ModeSwitch';
import { Timeline } from './ui/Timeline';
import { Controls } from './ui/Controls';
import { SearchSheet } from './ui/SearchSheet';
import { ThemeSheet } from './ui/ThemeSheet';
import { ActionSheet } from './ui/ActionSheet';
import { Toast, type ToastMessage } from './ui/Toast';
import { useElementSize } from './ui/useElementSize';
import { useViewportGestures } from './ui/useViewportGestures';
import { getProduct } from './domain/products';
import { SLOT_COUNTS } from './domain/windows';
import { formatPeruDayMonth, formatPeruTime, floorTo10Utc } from './domain/time';
import { SOURCE_HEIGHT, SOURCE_WIDTH } from './domain/viewport';
import { loadSettings, resolveTheme, saveSettings, type Settings } from './state/settings';
import { usePlayer } from './state/usePlayer';
import { createMemoryFrameCache, openFrameCache, type FrameCache } from './data/frameCache';
import { NetworkError, loadFrames, type FrameRef } from './data/frameRepository';
import { decodeSequence, releaseBitmaps } from './data/frameDecoder';
import { computeExportCrop, exportGif } from './export/exportGif';
import { saveAndShareGif, type SaveGifResult } from './platform/saveGif';

function isAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError';
}

function notifySaveResult(
  result: SaveGifResult,
  showToast: (text: string, tone?: ToastMessage['tone']) => void,
): void {
  if (result.status === 'saved') {
    if (result.target === 'gallery') showToast('GIF guardado en Galería');
    else if (result.target === 'documents') showToast('GIF guardado en Documentos');
    else showToast('GIF descargado');
  } else if (result.status === 'shared') {
    showToast('GIF compartido');
  } else if (result.status === 'failed') {
    showToast('No se pudo guardar el GIF', 'error');
  }
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pastEndUtcMs, setPastEndUtcMs] = useState<number | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [cache, setCache] = useState<FrameCache | null>(null);
  const [frames, setFrames] = useState<FrameRef[]>([]);
  const [bitmaps, setBitmaps] = useState<ImageBitmap[]>([]);
  const [sequenceToken, setSequenceToken] = useState(0);
  const [status, setStatus] = useState<ViewerStatus>(() => ({
    kind: 'loading',
    progress: { phase: 'frames', done: 0, total: SLOT_COUNTS[settings.mode] },
  }));
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const bitmapsRef = useRef<ImageBitmap[]>([]);
  const exportControllerRef = useRef<AbortController | null>(null);
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const toastIdRef = useRef(0);

  const product = getProduct(settings.productId);
  const endUtcMs = pastEndUtcMs ?? floorTo10Utc(nowMs);
  const isPast = pastEndUtcMs !== null;

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Tema claro/oscuro/automático.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = resolveTheme(settings.theme, media.matches);
      document.documentElement.dataset.theme = resolved;
      const color = resolved === 'dark' ? '#000000' : '#F2F2F7';
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((meta) => meta.setAttribute('content', color));
    };
    apply();
    if (settings.theme === 'auto' && typeof media.addEventListener === 'function') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
    return undefined;
  }, [settings.theme]);

  // Abre la caché de frames (IndexedDB con fallback en memoria).
  useEffect(() => {
    let alive = true;
    let opened: FrameCache | null = null;
    (async () => {
      try {
        opened = await openFrameCache();
      } catch {
        opened = createMemoryFrameCache();
      }
      if (!alive) {
        opened.close();
        return;
      }
      setCache(opened);
    })();
    return () => {
      alive = false;
      opened?.close();
    };
  }, []);

  const replaceBitmaps = useCallback((next: ImageBitmap[]) => {
    const previous = bitmapsRef.current;
    bitmapsRef.current = next;
    setBitmaps(next);
    if (previous.length > 0) releaseBitmaps(previous);
  }, []);

  useEffect(
    () => () => {
      releaseBitmaps(bitmapsRef.current);
      bitmapsRef.current = [];
      exportControllerRef.current?.abort();
    },
    [],
  );

  // Carga de la secuencia: valida/descarga frames y los decodifica.
  useEffect(() => {
    if (!cache) return;
    const controller = new AbortController();
    let disposed = false;

    replaceBitmaps([]);
    setFrames([]);
    setStatus({
      kind: 'loading',
      progress: { phase: 'frames', done: 0, total: SLOT_COUNTS[settings.mode] },
    });

    (async () => {
      try {
        const refs = await loadFrames({
          product,
          endUtcMs,
          mode: settings.mode,
          cache,
          signal: controller.signal,
          onProgress: (p) => {
            if (!disposed) {
              setStatus({
                kind: 'loading',
                progress: { phase: 'frames', done: p.done, total: p.total },
              });
            }
          },
        });
        if (disposed) return;
        if (refs.length === 0) {
          replaceBitmaps([]);
          setFrames([]);
          setStatus({ kind: 'empty' });
          return;
        }

        const blobs: Blob[] = [];
        for (const ref of refs) {
          const blob = await cache.get(ref.url);
          if (disposed) return;
          if (!blob) throw new Error('Frame no disponible en caché');
          blobs.push(blob);
        }

        setStatus({
          kind: 'loading',
          progress: { phase: 'decoding', done: 0, total: refs.length },
        });
        const decoded = await decodeSequence(blobs, {
          signal: controller.signal,
          onProgress: (p) => {
            if (!disposed) {
              setStatus({
                kind: 'loading',
                progress: { phase: 'decoding', done: p.done, total: p.total },
              });
            }
          },
        });
        if (disposed) {
          releaseBitmaps(decoded);
          return;
        }

        replaceBitmaps(decoded);
        setFrames(refs);
        setSequenceToken((n) => n + 1);
        setStatus({ kind: 'ready' });
      } catch (error) {
        if (disposed || isAbortError(error)) return;
        replaceBitmaps([]);
        setFrames([]);
        setStatus({
          kind: 'error',
          message:
            error instanceof NetworkError
              ? 'Sin conexión con el servidor'
              : 'No se pudieron cargar las imágenes',
        });
      }
    })();

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [cache, product, settings.mode, endUtcMs, reloadToken, replaceBitmaps]);

  const player = usePlayer(frames.length, sequenceToken, {
    initialSpeed: settings.speed,
    onSpeedChange: (speed) =>
      setSettings((prev) => (prev.speed === speed ? prev : { ...prev, speed })),
  });

  const viewerSize = useElementSize(viewerRef);
  const gestures = useViewportGestures({
    width: viewerSize.width,
    height: viewerSize.height,
    resetKey: settings.productId,
    targetRef: viewerRef,
  });

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current && current.id === toast.id ? null : current));
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const { pause, toggle: togglePlayback, stepBy } = player;
  const { zoomBy, reset: resetZoom } = gestures;

  // Atajos de teclado para PC: Espacio (play/pausa), ← → (frame), + − (zoom), 0 (reset zoom).
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (searchOpen || themeSheetOpen || exportSheetOpen) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('input, select, textarea, [contenteditable="true"], [role="dialog"]')) {
        return;
      }
      if (event.code === 'Space' || event.key === ' ') {
        if (target?.closest('button, a, [role="button"]')) return;
        event.preventDefault();
        togglePlayback();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepBy(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepBy(1);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomBy(1.25);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomBy(1 / 1.25);
      } else if (event.key === '0') {
        event.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [searchOpen, themeSheetOpen, exportSheetOpen, togglePlayback, stepBy, zoomBy, resetZoom]);

  const goToNow = useCallback(() => {
    pause();
    setPastEndUtcMs(null);
    setNowMs(Date.now());
    setReloadToken((n) => n + 1);
  }, [pause]);

  const handleRetry = useCallback(() => {
    setReloadToken((n) => n + 1);
  }, []);

  const handleSearchApply = (endUtc: number) => {
    player.pause();
    setPastEndUtcMs(endUtc);
  };

  async function runExport(fullFrame: boolean) {
    setExportSheetOpen(false);
    if (!cache || frames.length === 0 || exportControllerRef.current) return;
    const zoomed = !fullFrame && gestures.isZoomed;
    const crop = zoomed
      ? computeExportCrop(gestures.viewport, viewerSize.width, viewerSize.height)
      : { x: 0, y: 0, w: SOURCE_WIDTH, h: SOURCE_HEIGHT };
    const controller = new AbortController();
    exportControllerRef.current = controller;
    setExportProgress({ phase: 'encoding', done: 0, total: frames.length });
    try {
      const result = await exportGif({
        refs: frames,
        getBlob: (url) => cache.get(url),
        crop,
        productId: product.id,
        endUtcMs,
        mode: settings.mode,
        zoomed,
        signal: controller.signal,
        onProgress: (p) =>
          setExportProgress({ phase: 'encoding', done: p.done, total: p.total }),
      });
      // Si se canceló justo al terminar la codificación, no se guarda ni comparte.
      if (controller.signal.aborted) return;
      setExportProgress({ phase: 'saving', done: frames.length, total: frames.length });
      const saved = await saveAndShareGif(result.blob, result.filename);
      if (!controller.signal.aborted) notifySaveResult(saved, showToast);
    } catch (error) {
      if (!isAbortError(error)) showToast('No se pudo generar el GIF', 'error');
    } finally {
      exportControllerRef.current = null;
      setExportProgress(null);
    }
  }

  function handleExportClick() {
    if (gestures.isZoomed) {
      setExportSheetOpen(true);
    } else {
      void runExport(true);
    }
  }

  const zoomLabel = formatScaleLabel(gestures.viewport.scale);
  const controlsDisabled = status.kind !== 'ready';

  return (
    <div className="app">
      <TopBar
        theme={settings.theme}
        busy={status.kind === 'loading'}
        onThemeClick={() => setThemeSheetOpen(true)}
        onReset={goToNow}
      />

      {isPast && pastEndUtcMs !== null ? (
        <div className="past-banner" role="status">
          <span className="past-banner__info">
            <Clock size={14} aria-hidden="true" />
            Hasta {formatPeruDayMonth(pastEndUtcMs)} · {formatPeruTime(pastEndUtcMs)} PET
          </span>
          <button type="button" className="past-banner__btn" onClick={goToNow}>
            Volver a ahora
          </button>
        </div>
      ) : null}

      <main className="stage">
        <section className="stage__main">
          <div className="stage__visual">
            <ProductPicker
              value={settings.productId}
              onChange={(productId) => setSettings((prev) => ({ ...prev, productId }))}
            />

            <Viewer
              surfaceRef={viewerRef}
              bitmaps={bitmaps}
              frames={frames}
              index={player.index}
              viewport={gestures.viewport}
              status={status}
              exportProgress={exportProgress}
              onZoomBy={gestures.zoomBy}
              onResetZoom={gestures.reset}
              onRetry={handleRetry}
              onCancelExport={() => exportControllerRef.current?.abort()}
            />
          </div>
        </section>

        <aside className="stage__side">
          <div className="panel">
            <ModeSwitch
              value={settings.mode}
              onChange={(mode) => setSettings((prev) => ({ ...prev, mode }))}
            />
            <Timeline
              frames={frames}
              index={player.index}
              onSeek={(index) => {
                player.pause();
                player.setIndex(index);
              }}
            />
            <Controls
              isPlaying={player.isPlaying}
              speed={player.speed}
              disabled={controlsDisabled}
              onToggle={player.toggle}
              onStep={player.stepBy}
              onSpeed={player.setSpeed}
            />
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleExportClick}
              disabled={controlsDisabled || exportProgress !== null || frames.length === 0}
            >
              <FileDown size={18} aria-hidden="true" />
              Exportar GIF
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setSearchOpen(true)}
            >
              <CalendarDays size={18} aria-hidden="true" />
              Buscar fecha
            </button>
          </div>

          <p className="shortcut-hint" aria-hidden="true">
            <span>
              <kbd>Espacio</kbd> play/pausa
            </span>
            <span>
              <kbd>←</kbd>
              <kbd>→</kbd> frame
            </span>
            <span>
              <kbd>+</kbd>
              <kbd>−</kbd> zoom
            </span>
            <span>
              <kbd>0</kbd> reset zoom
            </span>
          </p>
        </aside>
      </main>

      <ThemeSheet
        open={themeSheetOpen}
        value={settings.theme}
        onChange={(theme) => setSettings((prev) => ({ ...prev, theme }))}
        onClose={() => setThemeSheetOpen(false)}
      />

      <SearchSheet
        open={searchOpen}
        initialEndUtcMs={pastEndUtcMs}
        onApply={handleSearchApply}
        onClose={() => setSearchOpen(false)}
      />

      <ActionSheet
        open={exportSheetOpen}
        title={`Exportar GIF (${zoomLabel})`}
        message="Hay zoom aplicado. ¿Qué parte querés exportar?"
        onClose={() => setExportSheetOpen(false)}
        options={[
          {
            key: 'full',
            label: 'Cuadro completo',
            sublabel: '640×525, toda la imagen',
            icon: <ImageIcon size={19} aria-hidden="true" />,
            onSelect: () => {
              void runExport(true);
            },
          },
          {
            key: 'current',
            label: `Vista actual (${zoomLabel})`,
            sublabel: 'Recorta lo que ves en pantalla',
            icon: <Maximize2 size={19} aria-hidden="true" />,
            onSelect: () => {
              void runExport(false);
            },
          },
        ]}
      />

      <Toast toast={toast} />
    </div>
  );
}
