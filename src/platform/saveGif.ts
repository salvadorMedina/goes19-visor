import { Capacitor } from '@capacitor/core';

export type SaveGifResult = 'gallery' | 'download';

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

async function saveNative(blob: Blob, filename: string): Promise<SaveGifResult> {
  const base64 = await blobToBase64(blob);
  let result: SaveGifResult = 'gallery';

  try {
    const { Media } = await import('@capacitor-community/media');
    let albumIdentifier: string | undefined;
    try {
      let albums = await Media.getAlbums();
      let album = albums.albums.find((item) => item.name === 'GOES-19');
      if (!album) {
        try {
          await Media.createAlbum({ name: 'GOES-19' });
        } catch {
          // puede existir ya
        }
        albums = await Media.getAlbums();
        album = albums.albums.find((item) => item.name === 'GOES-19');
      }
      albumIdentifier = album?.identifier;
    } catch {
      // sin identificador de álbum: se guarda en el rollo general
    }
    await Media.savePhoto({
      path: `data:image/gif;base64,${base64}`,
      albumIdentifier,
      fileName: filename.replace(/\.gif$/i, ''),
    });
  } catch {
    result = 'download';
  }

  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    if (result === 'download') {
      try {
        await Filesystem.writeFile({
          path: filename,
          data: base64,
          directory: Directory.Documents,
        });
      } catch {
        // sin acceso a Documentos: al menos queda la copia en caché para compartir
      }
    }
    try {
      await Share.share({ title: 'GOES-19', text: filename, files: [written.uri] });
    } catch {
      // el usuario canceló la hoja de compartir; el GIF ya quedó guardado
    }
  } catch {
    // si falla compartir, el resultado de guardado se mantiene
  }

  return result;
}

/** En Android guarda en Galería (álbum GOES-19) y abre la hoja de compartir; en web descarga. */
export async function saveAndShareGif(blob: Blob, filename: string): Promise<SaveGifResult> {
  if (isNativeAndroid()) return saveNative(blob, filename);
  downloadBlob(blob, filename);
  return 'download';
}
