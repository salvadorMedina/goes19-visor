import { Capacitor } from '@capacitor/core';

export type SaveGifResult =
  | { status: 'saved'; target: 'gallery' | 'browser' | 'documents' }
  | { status: 'shared' }
  | { status: 'cancelled' }
  | { status: 'failed' };

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // 60 s: los GIF de 24 h pesan ~15-20 MB y el navegador necesita tiempo para tomarlos.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError'
  );
}

function isShareCancel(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /cancel/i.test(message);
}

/** Web: Web Share con archivo si el navegador lo permite; si no, descarga directa. */
async function saveWeb(blob: Blob, filename: string): Promise<SaveGifResult> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: blob.type || 'image/gif' });
    let canShareFiles = true;
    if (typeof navigator.canShare === 'function') {
      try {
        canShareFiles = navigator.canShare({ files: [file] });
      } catch {
        canShareFiles = false;
      }
    }
    if (canShareFiles) {
      try {
        await navigator.share({ files: [file], title: filename });
        return { status: 'shared' };
      } catch (error) {
        if (isAbortError(error)) return { status: 'cancelled' };
        // NotAllowedError (sin activación de usuario) u otro: se descarga el archivo.
      }
    }
  }
  downloadBlob(blob, filename);
  return { status: 'saved', target: 'browser' };
}

/**
 * Android: un solo archivo temporal en caché (base64 una sola vez).
 * Galería (álbum GOES-19) recibe la ruta local; si falla, se guarda en Documentos;
 * luego se abre la hoja de compartir con el mismo archivo.
 */
async function saveNative(blob: Blob, filename: string): Promise<SaveGifResult> {
  let base64: string;
  try {
    base64 = await blobToBase64(blob);
  } catch {
    return { status: 'failed' };
  }

  const { Filesystem, Directory } = await import('@capacitor/filesystem');

  let cacheUri: string | null = null;
  try {
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    cacheUri = written.uri;
  } catch {
    cacheUri = null;
  }

  let savedToGallery = false;
  if (cacheUri) {
    try {
      const { Media } = await import('@capacitor-community/media');
      let albumIdentifier: string | undefined;
      try {
        let album = (await Media.getAlbums()).albums.find((item) => item.name === 'GOES-19');
        if (!album) {
          try {
            await Media.createAlbum({ name: 'GOES-19' });
          } catch {
            // puede existir ya
          }
          album = (await Media.getAlbums()).albums.find((item) => item.name === 'GOES-19');
        }
        albumIdentifier = album?.identifier;
      } catch {
        albumIdentifier = undefined;
      }
      if (albumIdentifier) {
        await Media.savePhoto({
          path: cacheUri,
          albumIdentifier,
          fileName: filename.replace(/\.gif$/i, ''),
        });
        savedToGallery = true;
      }
    } catch {
      savedToGallery = false;
    }
  }

  let savedToDocuments = false;
  if (!savedToGallery) {
    try {
      await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory: Directory.Documents,
      });
      savedToDocuments = true;
    } catch {
      savedToDocuments = false;
    }
  }

  let shared = false;
  let shareCancelled = false;
  if (cacheUri) {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title: 'GOES-19', text: filename, files: [cacheUri] });
      shared = true;
    } catch (error) {
      shareCancelled = isShareCancel(error);
    }
  }

  if (savedToGallery) return { status: 'saved', target: 'gallery' };
  if (savedToDocuments) return { status: 'saved', target: 'documents' };
  if (shared) return { status: 'shared' };
  if (shareCancelled) return { status: 'cancelled' };
  return { status: 'failed' };
}

export async function saveAndShareGif(blob: Blob, filename: string): Promise<SaveGifResult> {
  if (isNativeAndroid()) return saveNative(blob, filename);
  return saveWeb(blob, filename);
}
