import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { getProduct, type ProductId } from './domain/products';
import { buildFrameUrl, slotsForWindow, type Mode } from './domain/windows';
import { floorTo10Utc, peruDateTimeToUtc } from './domain/time';
import { openFrameCache } from './data/frameCache';
import { NetworkError, loadFrames, type FrameRef } from './data/frameRepository';
import { exportGif } from './export/exportGif';
import { saveAndShareGif, type SaveGifResult } from './platform/saveGif';
import type { ExportGifResult } from './export/protocol';

vi.mock('./data/frameCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./data/frameCache')>();
  const cache = {
    get: vi.fn(async () => new Blob(['x'], { type: 'image/jpeg' })),
    put: vi.fn(async () => {}),
    evictTo: vi.fn(async () => ({ evicted: 0 })),
    stats: vi.fn(async () => ({ count: 0, bytes: 0 })),
    clear: vi.fn(async () => {}),
    close: vi.fn(),
  };
  return { ...actual, openFrameCache: vi.fn(async () => cache) };
});

vi.mock('./data/frameRepository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./data/frameRepository')>();
  return { ...actual, loadFrames: vi.fn() };
});

vi.mock('./data/frameImageStore', () => ({
  createFrameImageStore: vi.fn(() => {
    const cache = new Map<string, ImageBitmap>();
    const makeBitmap = () =>
      ({ width: 1581, height: 1296, close: vi.fn() }) as unknown as ImageBitmap;
    return {
      get: vi.fn(async (url: string) => {
        if (!cache.has(url)) cache.set(url, makeBitmap());
        return cache.get(url)!;
      }),
      peek: vi.fn((url: string) => cache.get(url)),
      preload: vi.fn((url: string) => {
        if (!cache.has(url)) cache.set(url, makeBitmap());
      }),
      clear: vi.fn(() => cache.clear()),
      size: vi.fn(() => cache.size),
    };
  }),
}));

vi.mock('./export/exportGif', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./export/exportGif')>();
  return {
    ...actual,
    exportGif: vi.fn(async () => ({
      blob: new Blob(['GIF89a'], { type: 'image/gif' }),
      filename: 'GOES19_Per_20261225_1440_24h.gif',
      width: 640,
      height: 525,
    })),
  };
});

vi.mock('./platform/saveGif', () => ({
  saveAndShareGif: vi.fn(async () => ({ status: 'saved', target: 'browser' })),
}));

const T = Date.UTC(2026, 11, 25, 14, 43); // 09:43 hora Perú

const loadFramesMock = vi.mocked(loadFrames);
const openCacheMock = vi.mocked(openFrameCache);
const exportGifMock = vi.mocked(exportGif);
const saveGifMock = vi.mocked(saveAndShareGif);

function refsFor(productId: ProductId, endUtcMs: number, mode: Mode): FrameRef[] {
  const product = getProduct(productId);
  return slotsForWindow(endUtcMs, mode)
    .slice(-3)
    .map((slot) => ({ slotUtcMs: slot, url: buildFrameUrl(product, slot) }));
}

async function waitReady(counter = '3/3') {
  await waitFor(() => expect(screen.getByTestId('frame-counter')).toHaveTextContent(counter));
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('goes19-guide-v1', '1'); // por defecto la guía ya fue vista
  delete document.documentElement.dataset.theme;
  vi.spyOn(Date, 'now').mockReturnValue(T);
  loadFramesMock.mockImplementation(async ({ product, endUtcMs, mode }) =>
    refsFor(product.id, endUtcMs, mode),
  );
});

afterEach(() => {
  cleanup();
});

describe('App', () => {
  it('carga por defecto Perú en modo 3 horas, muestra el último frame y el footer', async () => {
    render(<App />);
    await waitReady();

    expect(loadFramesMock).toHaveBeenCalledTimes(1);
    const options = loadFramesMock.mock.calls[0][0];
    expect(options.product.id).toBe('Per');
    expect(options.mode).toBe('3h');
    expect(options.endUtcMs).toBe(floorTo10Utc(T));

    expect(screen.getByTestId('frame-time')).toHaveTextContent('09:40 PERÚ');
    expect(screen.getByTestId('frame-time')).toHaveTextContent('25/12/2026');
    expect(screen.getByRole('button', { name: 'Perú' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '3 horas' })).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByText('Datos: SENAMHI · Creado por @SalvadorMedina'),
    ).toBeInTheDocument();
  });

  it('cambia de producto y de modo, y recarga con la ventana pedida', async () => {
    render(<App />);
    await waitReady();

    fireEvent.click(screen.getByRole('button', { name: 'Perú Norte' }));
    await waitFor(() => {
      const last = loadFramesMock.mock.calls.at(-1)![0];
      expect(last.product.id).toBe('NPe');
      expect(last.mode).toBe('3h');
    });
    await waitReady();

    fireEvent.click(screen.getByRole('button', { name: '24 horas' }));
    await waitFor(() => {
      const last = loadFramesMock.mock.calls.at(-1)![0];
      expect(last.product.id).toBe('NPe');
      expect(last.mode).toBe('24h');
    });
    await waitReady();
    expect(screen.getByRole('button', { name: '24 horas' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('Reiniciar recalcula la ventana con la hora más actual', async () => {
    render(<App />);
    await waitReady();
    expect(loadFramesMock).toHaveBeenCalledTimes(1);

    const later = T + 15 * 60_000; // 14:58 UTC → piso 14:50
    vi.mocked(Date.now).mockReturnValue(later);
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar a la hora más actual' }));

    await waitFor(() => {
      expect(loadFramesMock.mock.calls.at(-1)![0].endUtcMs).toBe(floorTo10Utc(later));
    });
    await waitReady();
  });

  it('busca una fecha y hora pasada y permite volver a ahora', async () => {
    render(<App />);
    await waitReady();

    fireEvent.click(screen.getByRole('button', { name: /Buscar fecha/ }));
    expect(screen.getByRole('dialog', { name: 'Buscar fecha y hora' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText('Hora de fin (Perú)'), { target: { value: '09:40' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }));

    const expectedEnd = peruDateTimeToUtc('2026-12-20', '09:40');
    await waitFor(() => {
      expect(loadFramesMock.mock.calls.at(-1)![0].endUtcMs).toBe(expectedEnd);
    });
    expect(await screen.findByText(/Hasta 20 dic · 09:40 PERÚ/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitReady();

    const callsBefore = loadFramesMock.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Volver a ahora' }));
    await waitFor(() => {
      expect(loadFramesMock.mock.calls.length).toBeGreaterThan(callsBefore);
      expect(loadFramesMock.mock.calls.at(-1)![0].endUtcMs).toBe(floorTo10Utc(T));
    });
    expect(screen.queryByText(/Hasta 20 dic/)).not.toBeInTheDocument();
  });

  it('rechaza fechas futuras y mayores a 30 días sin recargar', async () => {
    render(<App />);
    await waitReady();
    fireEvent.click(screen.getByRole('button', { name: /Buscar fecha/ }));
    const callsBefore = loadFramesMock.mock.calls.length;

    fireEvent.change(screen.getByLabelText('Hora de fin (Perú)'), { target: { value: '23:50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La fecha y hora no puede ser futura.',
    );
    expect(loadFramesMock.mock.calls.length).toBe(callsBefore);

    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('Hora de fin (Perú)'), { target: { value: '10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Solo se pueden consultar los últimos 30 días.',
    );
    expect(loadFramesMock.mock.calls.length).toBe(callsBefore);
    expect(screen.getByRole('dialog', { name: 'Buscar fecha y hora' })).toBeInTheDocument();
  });

  it('cambia el tema a oscuro desde la hoja y lo persiste', async () => {
    render(<App />);
    await waitReady();
    expect(document.documentElement.dataset.theme).toBe('light');

    fireEvent.click(screen.getByRole('button', { name: 'Tema: Automático' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oscuro' }));

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(screen.getByRole('button', { name: 'Tema: Oscuro' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('goes19-settings-v2')!).theme).toBe('dark');
  });

  it('muestra Sin imágenes y permite reintentar tras un error de red', async () => {
    loadFramesMock.mockResolvedValueOnce([]);
    render(<App />);
    expect(await screen.findByText('Sin imágenes')).toBeInTheDocument();

    loadFramesMock.mockRejectedValueOnce(new NetworkError());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Sin conexión con el servidor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('la píldora de zoom acerca, muestra la escala y restablece a 1x', async () => {
    render(<App />);
    await waitReady();
    const resetBtn = () => screen.getByRole('button', { name: 'Restablecer zoom a 1x' });
    expect(resetBtn()).toHaveTextContent('1.0×');

    fireEvent.click(screen.getByRole('button', { name: 'Acercar' }));
    expect(resetBtn()).toHaveTextContent('1.3×');

    fireEvent.click(resetBtn());
    expect(resetBtn()).toHaveTextContent('1.0×');
  });

  it('el botón de despejar oculta solo los overlays del visor y deja solo ese botón', async () => {
    render(<App />);
    await waitReady();

    fireEvent.click(screen.getByRole('button', { name: 'Despejar pantalla' }));
    expect(screen.queryByTestId('frame-time')).not.toBeInTheDocument();
    expect(screen.queryByTestId('frame-counter')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Acercar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Alejar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Restablecer zoom a 1x' })).not.toBeInTheDocument();

    const showBtn = screen.getByRole('button', { name: 'Mostrar controles de la imagen' });
    expect(showBtn).toHaveAttribute('aria-pressed', 'true');
    // El resto de controles sigue visible.
    expect(screen.getByRole('button', { name: 'Reproducir' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar GIF/ })).toBeInTheDocument();

    fireEvent.click(showBtn);
    expect(screen.getByTestId('frame-counter')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Acercar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Despejar pantalla' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('el modo despejado se quita al cambiar producto, modo, fecha o Reiniciar', async () => {
    render(<App />);
    await waitReady();
    const clean = () => fireEvent.click(screen.getByRole('button', { name: 'Despejar pantalla' }));

    clean();
    fireEvent.click(screen.getByRole('button', { name: 'Perú Norte' }));
    await waitReady();
    expect(screen.getByTestId('frame-counter')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Despejar pantalla' })).toBeInTheDocument();

    clean();
    fireEvent.click(screen.getByRole('button', { name: '24 horas' }));
    await waitReady();
    expect(screen.getByTestId('frame-counter')).toBeInTheDocument();

    clean();
    fireEvent.click(screen.getByRole('button', { name: /Buscar fecha/ }));
    fireEvent.change(screen.getByLabelText('Fecha de fin'), { target: { value: '2026-12-20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver' }));
    await waitReady();
    expect(screen.getByTestId('frame-counter')).toBeInTheDocument();

    clean();
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar a la hora más actual' }));
    await waitReady();
    expect(screen.getByTestId('frame-counter')).toBeInTheDocument();
  });

  it('exporta GIF directo cuando no hay zoom', async () => {
    render(<App />);
    await waitReady();

    fireEvent.click(screen.getByRole('button', { name: /Exportar GIF/ }));
    await waitFor(() => expect(exportGifMock).toHaveBeenCalledTimes(1));
    expect(exportGifMock.mock.calls[0][0]).toMatchObject({
      zoomed: false,
      productId: 'Per',
      mode: '3h',
    });
    expect(await screen.findByText('GIF descargado')).toBeInTheDocument();
    expect(saveGifMock).toHaveBeenCalledTimes(1);
  });

  it('con zoom pregunta si exportar cuadro completo o la vista actual', async () => {
    render(<App />);
    await waitReady();

    fireEvent.click(screen.getByRole('button', { name: 'Acercar' }));
    fireEvent.click(screen.getByRole('button', { name: /Exportar GIF/ }));
    expect(await screen.findByRole('dialog', { name: /Exportar GIF/ })).toBeInTheDocument();
    expect(exportGifMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Vista actual/ }));
    await waitFor(() => expect(exportGifMock).toHaveBeenCalledTimes(1));
    expect(exportGifMock.mock.calls[0][0]).toMatchObject({ zoomed: true });
    expect(await screen.findByText('GIF descargado')).toBeInTheDocument();
  });

  it('muestra Guardando sin Cancelar mientras guarda y luego avisa Galería', async () => {
    let resolveExport!: (value: ExportGifResult) => void;
    let resolveSave!: (value: SaveGifResult) => void;
    exportGifMock.mockImplementationOnce(
      () =>
        new Promise<ExportGifResult>((resolve) => {
          resolveExport = resolve;
        }),
    );
    saveGifMock.mockImplementationOnce(
      () =>
        new Promise<SaveGifResult>((resolve) => {
          resolveSave = resolve;
        }),
    );

    render(<App />);
    await waitReady();
    fireEvent.click(screen.getByRole('button', { name: /Exportar GIF/ }));

    expect(await screen.findByText('Generando GIF')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();

    await act(async () => {
      resolveExport({
        blob: new Blob(['GIF89a'], { type: 'image/gif' }),
        filename: 'x.gif',
        width: 640,
        height: 525,
      });
    });

    expect(await screen.findByText('Guardando GIF')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
    expect(saveGifMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSave({ status: 'saved', target: 'gallery' });
    });

    expect(await screen.findByText('GIF guardado en Galería')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Guardando GIF')).not.toBeInTheDocument());
  });

  it('si se cancela durante la codificación no guarda ni muestra toast', async () => {
    let resolveExport!: (value: ExportGifResult) => void;
    exportGifMock.mockImplementationOnce(
      () =>
        new Promise<ExportGifResult>((resolve) => {
          resolveExport = resolve;
        }),
    );

    render(<App />);
    await waitReady();
    fireEvent.click(screen.getByRole('button', { name: /Exportar GIF/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));

    await act(async () => {
      resolveExport({
        blob: new Blob(['GIF89a'], { type: 'image/gif' }),
        filename: 'x.gif',
        width: 640,
        height: 525,
      });
    });

    await waitFor(() => expect(screen.queryByText('Generando GIF')).not.toBeInTheDocument());
    expect(saveGifMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/GIF (descargado|guardado|compartido)/)).not.toBeInTheDocument();
  });

  it('avisa error si el GIF no se pudo guardar', async () => {
    saveGifMock.mockResolvedValueOnce({ status: 'failed' });
    render(<App />);
    await waitReady();
    fireEvent.click(screen.getByRole('button', { name: /Exportar GIF/ }));
    expect(await screen.findByText('No se pudo guardar el GIF')).toBeInTheDocument();
  });

  it('no muestra toast si se cancela el compartir', async () => {
    saveGifMock.mockResolvedValueOnce({ status: 'cancelled' });
    render(<App />);
    await waitReady();
    fireEvent.click(screen.getByRole('button', { name: /Exportar GIF/ }));
    await waitFor(() => expect(saveGifMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/GIF (descargado|guardado|compartido)/)).not.toBeInTheDocument();
    expect(screen.queryByText('No se pudo guardar el GIF')).not.toBeInTheDocument();
  });

  it('atajos de teclado: Espacio, flechas, zoom y reset; ignora si hay diálogo', async () => {
    render(<App />);
    await waitReady();
    const zoomReset = () => screen.getByRole('button', { name: 'Restablecer zoom a 1x' });

    fireEvent.keyDown(window, { key: '+', code: 'Equal' });
    expect(zoomReset()).toHaveTextContent('1.3×');
    fireEvent.keyDown(window, { key: '-', code: 'Minus' });
    expect(zoomReset()).toHaveTextContent('1.0×');
    fireEvent.keyDown(window, { key: '+', code: 'Equal' });
    fireEvent.keyDown(window, { key: '0', code: 'Digit0' });
    expect(zoomReset()).toHaveTextContent('1.0×');

    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.getByRole('button', { name: 'Reproducir' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(screen.getByTestId('frame-counter')).toHaveTextContent('2/3');
    fireEvent.keyDown(window, { key: 'ArrowLeft', code: 'ArrowLeft' });
    expect(screen.getByTestId('frame-counter')).toHaveTextContent('1/3');

    fireEvent.click(screen.getByRole('button', { name: /Buscar fecha/ }));
    fireEvent.keyDown(window, { key: '+', code: 'Equal' });
    expect(zoomReset()).toHaveTextContent('1.0×');
  });

  it('la guía aparece sola la primera visita, avanza, se salta y no vuelve a salir', async () => {
    localStorage.removeItem('goes19-guide-v1');
    const { unmount } = render(<App />);
    await waitReady();

    const guide = await screen.findByRole('dialog', { name: 'Guía rápida' });
    expect(within(guide).getByText('Paso 1 de 6')).toBeInTheDocument();
    expect(within(guide).getByText('Mirá el satélite GOES-19')).toBeInTheDocument();
    expect(localStorage.getItem('goes19-guide-v1')).toBe('1');

    fireEvent.click(within(guide).getByRole('button', { name: /Siguiente/ }));
    expect(within(guide).getByText('Paso 2 de 6')).toBeInTheDocument();
    expect(within(guide).getByText('Elegí la región')).toBeInTheDocument();

    fireEvent.click(within(guide).getByRole('button', { name: /Anterior/ }));
    expect(within(guide).getByText('Paso 1 de 6')).toBeInTheDocument();

    fireEvent.click(within(guide).getByRole('button', { name: 'Saltar' }));
    expect(screen.queryByRole('dialog', { name: 'Guía rápida' })).not.toBeInTheDocument();

    unmount();
    render(<App />);
    await waitReady();
    expect(screen.queryByRole('dialog', { name: 'Guía rápida' })).not.toBeInTheDocument();
  });

  it('la guía llega al último paso y se cierra con Listo', async () => {
    localStorage.removeItem('goes19-guide-v1');
    render(<App />);
    await waitReady();
    const guide = await screen.findByRole('dialog', { name: 'Guía rápida' });
    for (let i = 1; i < 6; i++) {
      fireEvent.click(within(guide).getByRole('button', { name: /Siguiente/ }));
    }
    expect(within(guide).getByText('Paso 6 de 6')).toBeInTheDocument();
    expect(within(guide).queryByRole('button', { name: /Siguiente/ })).not.toBeInTheDocument();
    fireEvent.click(within(guide).getByRole('button', { name: 'Listo' }));
    expect(screen.queryByRole('dialog', { name: 'Guía rápida' })).not.toBeInTheDocument();
  });

  it('el botón de ayuda muestra la explicación con imagen y permite repetir la guía', async () => {
    render(<App />);
    await waitReady();

    fireEvent.click(screen.getByRole('button', { name: 'Ayuda: qué estás viendo' }));
    const help = screen.getByRole('dialog', { name: '¿Qué estás viendo?' });
    expect(within(help).getByText('¿Qué estás viendo?')).toBeInTheDocument();
    expect(
      within(help).getByRole('img', { name: /Ejemplo de imagen GOES-19 Canal 13 anotada/ }),
    ).toBeInTheDocument();
    expect(within(help).getByText('Canal 13 infrarrojo')).toBeInTheDocument();
    expect(within(help).getByText(/consultá SENAMHI/)).toBeInTheDocument();

    fireEvent.click(within(help).getByRole('button', { name: 'Repetir guía' }));
    expect(screen.queryByRole('dialog', { name: '¿Qué estás viendo?' })).not.toBeInTheDocument();
    const guide = screen.getByRole('dialog', { name: 'Guía rápida' });
    expect(within(guide).getByText('Paso 1 de 6')).toBeInTheDocument();

    fireEvent.click(within(guide).getByRole('button', { name: 'Saltar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ayuda: qué estás viendo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByRole('dialog', { name: '¿Qué estás viendo?' })).not.toBeInTheDocument();
  });

  it('limpia la caché de imágenes al abrir la página y al cerrarla', async () => {
    render(<App />);
    await waitReady();
    const cache = await openCacheMock.mock.results[0].value;
    expect(cache.clear).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(cache.clear).toHaveBeenCalledTimes(2);
  });
});
