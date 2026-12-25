import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { Media } from '@capacitor-community/media';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveAndShareGif } from './saveGif';

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: vi.fn(() => false),
    getPlatform: vi.fn(() => 'web'),
  },
}));

vi.mock('@capacitor-community/media', () => ({
  Media: {
    getAlbums: vi.fn(),
    createAlbum: vi.fn(),
    savePhoto: vi.fn(),
  },
}));

vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: vi.fn() },
  Directory: { Cache: 'CACHE', Documents: 'DOCUMENTS' },
}));

vi.mock('@capacitor/share', () => ({
  Share: { share: vi.fn() },
}));

const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/gif' });
const FILENAME = 'GOES19_Per_20261225_1440_24h.gif';

let anchorClick: ReturnType<typeof vi.spyOn>;

function setNavigatorShare(share?: (data: ShareData) => Promise<void>, canShare?: (data: ShareData) => boolean) {
  Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share });
  Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: canShare });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  vi.mocked(Capacitor.getPlatform).mockReturnValue('web');
  setNavigatorShare(undefined, undefined);
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:mock'),
    revokeObjectURL: vi.fn(),
  });
  anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function enableNative() {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  vi.mocked(Capacitor.getPlatform).mockReturnValue('android');
  vi.mocked(Filesystem.writeFile).mockImplementation(async (options) => {
    if (options.directory === Directory.Cache) return { uri: `file:///cache/${options.path}` };
    if (options.directory === Directory.Documents) return { uri: `file:///docs/${options.path}` };
    throw new Error('directorio inesperado');
  });
}

describe('saveAndShareGif en web', () => {
  it('descarga el archivo si no hay Web Share', async () => {
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'saved', target: 'browser' });
    expect(anchorClick).toHaveBeenCalledTimes(1);
  });

  it('usa Web Share con archivo si está disponible', async () => {
    const share = vi.fn(async (_data: ShareData) => {});
    setNavigatorShare(share, () => true);
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'shared' });
    expect(share).toHaveBeenCalledTimes(1);
    const files = share.mock.calls[0][0].files ?? [];
    expect(files[0]).toBeInstanceOf(File);
    expect(files[0].name).toBe(FILENAME);
    expect(files[0].type).toBe('image/gif');
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('mapea AbortError de Web Share a cancelado sin descargar', async () => {
    setNavigatorShare(
      vi.fn(async () => {
        throw new DOMException('cancelado', 'AbortError');
      }),
      () => true,
    );
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'cancelled' });
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('si Web Share falla por falta de activación, descarga', async () => {
    setNavigatorShare(
      vi.fn(async () => {
        throw new DOMException('sin activación', 'NotAllowedError');
      }),
      () => true,
    );
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'saved', target: 'browser' });
    expect(anchorClick).toHaveBeenCalledTimes(1);
  });

  it('no llama a share si canShare rechaza los archivos', async () => {
    const share = vi.fn(async () => {});
    setNavigatorShare(share, () => false);
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'saved', target: 'browser' });
    expect(share).not.toHaveBeenCalled();
  });
});

describe('saveAndShareGif en Android', () => {
  beforeEach(() => {
    enableNative();
    vi.mocked(Media.getAlbums).mockResolvedValue({
      albums: [{ identifier: '/albums/GOES-19', name: 'GOES-19' }],
    });
    vi.mocked(Media.savePhoto).mockResolvedValue({} as never);
    vi.mocked(Share.share).mockResolvedValue({ activityType: '' } as never);
  });

  it('escribe una vez en caché y guarda en Galería usando la ruta local (sin data URL)', async () => {
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'saved', target: 'gallery' });

    expect(Filesystem.writeFile).toHaveBeenCalledTimes(1);
    expect(Filesystem.writeFile).toHaveBeenCalledWith({
      path: FILENAME,
      data: 'AQID',
      directory: Directory.Cache,
    });
    expect(Media.savePhoto).toHaveBeenCalledWith({
      path: `file:///cache/${FILENAME}`,
      albumIdentifier: '/albums/GOES-19',
      fileName: 'GOES19_Per_20261225_1440_24h',
    });
    expect(vi.mocked(Media.savePhoto).mock.calls[0][0]?.path.startsWith('data:')).toBe(false);
    expect(Share.share).toHaveBeenCalledWith({
      title: 'GOES-19',
      text: FILENAME,
      files: [`file:///cache/${FILENAME}`],
    });
  });

  it('crea el álbum GOES-19 si no existe', async () => {
    vi.mocked(Media.getAlbums)
      .mockResolvedValueOnce({ albums: [] })
      .mockResolvedValueOnce({ albums: [{ identifier: '/albums/GOES-19', name: 'GOES-19' }] });
    vi.mocked(Media.createAlbum).mockResolvedValue(undefined);

    const result = await saveAndShareGif(blob, FILENAME);
    expect(Media.createAlbum).toHaveBeenCalledWith({ name: 'GOES-19' });
    expect(Media.savePhoto).toHaveBeenCalledWith(
      expect.objectContaining({ albumIdentifier: '/albums/GOES-19' }),
    );
    expect(result).toEqual({ status: 'saved', target: 'gallery' });
  });

  it('si falla Galería, guarda en Documentos', async () => {
    vi.mocked(Media.savePhoto).mockRejectedValueOnce(new Error('sin permiso'));
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'saved', target: 'documents' });
    expect(Filesystem.writeFile).toHaveBeenCalledWith({
      path: FILENAME,
      data: 'AQID',
      directory: Directory.Documents,
    });
  });

  it('si falla Galería y Documentos pero comparte, devuelve shared', async () => {
    vi.mocked(Media.savePhoto).mockRejectedValueOnce(new Error('sin permiso'));
    vi.mocked(Filesystem.writeFile).mockImplementation(async (options) => {
      if (options.directory === Directory.Cache) return { uri: `file:///cache/${options.path}` };
      throw new Error('sin espacio');
    });
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'shared' });
  });

  it('devuelve cancelled si no guardó nada y el usuario cancela compartir', async () => {
    vi.mocked(Media.savePhoto).mockRejectedValueOnce(new Error('sin permiso'));
    vi.mocked(Filesystem.writeFile).mockImplementation(async (options) => {
      if (options.directory === Directory.Cache) return { uri: `file:///cache/${options.path}` };
      throw new Error('sin espacio');
    });
    vi.mocked(Share.share).mockRejectedValueOnce(new Error('Share canceled'));
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'cancelled' });
  });

  it('devuelve failed si no guardó nada y compartir falla por otra causa', async () => {
    vi.mocked(Media.savePhoto).mockRejectedValueOnce(new Error('sin permiso'));
    vi.mocked(Filesystem.writeFile).mockImplementation(async (options) => {
      if (options.directory === Directory.Cache) return { uri: `file:///cache/${options.path}` };
      throw new Error('sin espacio');
    });
    vi.mocked(Share.share).mockRejectedValueOnce(new Error('Can\'t share while sharing is in progress'));
    const result = await saveAndShareGif(blob, FILENAME);
    expect(result).toEqual({ status: 'failed' });
  });
});
