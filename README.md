# GOES-19 Visor

App personal para ver secuencias de imágenes satelitales GOES-19 de SENAMHI, por región, con línea de tiempo, zoom y exportación a GIF. Es una PWA (instalable desde el navegador) y se empaqueta como APK de Android con Capacitor. Sin backend.

## Funciones

- 6 productos: Perú, Perú Norte, Perú Centro, Perú Sur, Sudamérica y Planeta.
- Dos ventanas móviles: `3 horas` (18 slots) y `24 horas` (144 slots), frames cada 10 minutos.
- Los frames se verifican contra el servidor (`200` + `image/jpeg`); los que faltan se omiten sin rellenar. Un error de red se informa y permite reintentar.
- Horas del nombre del archivo en UTC; la interfaz y el GIF muestran hora Perú (UTC-5).
- Reproducción: play/pausa, línea de tiempo, ±1 frame, velocidad `1x 2x 4x` (base 3 fps), loop.
- Zoom y paneo `1x–5x` en el visor (pinza de 2 dedos, arrastre, doble toque, rueda del mouse), también mientras se reproduce.
- Reiniciar: recalcula la ventana con la hora UTC actual, reconsulta los slots faltantes y salta al último frame.
- Buscar fecha: fecha + hora de fin (hora Perú, pasos de 10 min); muestra las 24 h o 3 h anteriores. Hasta 30 días atrás.
- Exportar GIF: 640×525, 3 fps, fecha/hora Perú impresa. Con zoom permite exportar el cuadro completo o la vista actual (recortada desde la imagen original). En Android escribe un archivo temporal en caché, lo guarda en Galería (álbum `GOES-19`) y abre la hoja de compartir; si falla Galería, cae a Documentos. En web usa Web Share si el navegador lo permite y, si no, descarga el archivo.
- Tema Automático / Claro / Oscuro con estética iOS. Recuerda producto, modo, tema y velocidad.
- Caché en IndexedDB con límite de 300 MB (LRU).

## Desarrollo web

```powershell
npm.cmd install
npm.cmd run dev        # http://localhost:5173
npm.cmd run test:run   # pruebas (Vitest)
npm.cmd run build      # build de producción en dist/
```

## APK de Android (compilación local)

La PC no necesitaba Android Studio. El toolchain portable vive en `C:\Users\medina\tools`:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-android.ps1   # JDK 21 + Android SDK
powershell -ExecutionPolicy Bypass -File scripts/build-apk.ps1       # build web + Gradle + copia APK
```

Resultado:

- `artifacts\GOES-19-debug.apk`
- `android\app\build\outputs\apk\debug\app-debug.apk`

Para instalar en el teléfono: copiá el APK, habilitá "Instalar apps desconocidas" y abrí el archivo. Por USB con depuración activada: `adb install -r artifacts\GOES-19-debug.apk`.

Si cambiás recursos nativos (iconos, splash): `npx.cmd capacitor-assets generate --android` y `npx.cmd cap sync android`.

## Web responsive

La interfaz se adapta a tres tamaños:

- **Teléfonos (< 640 px):** una columna, visor a ancho completo y controles debajo.
- **Tablets verticales (640–899 px):** una columna más ancha (hasta 700 px) con visor más grande.
- **PC y tablets horizontales (≥ 900 px):** dos columnas; a la izquierda el selector de región y el visor (crece con el ancho disponible sin superar el alto de la ventana) y a la derecha los controles, acciones y atajos de teclado.

Atajos de teclado en PC:

- `Espacio`: play/pausa
- `←` / `→`: frame anterior / siguiente
- `+` / `-`: acercar / alejar
- `0`: restablecer zoom

## Publicar en GitHub Pages

Sitio publicado: **https://salvadormedina.github.io/goes19-visor/** (repo: https://github.com/salvadorMedina/goes19-visor).

La cuenta de GitHub tiene Actions bloqueado por un tema de facturación, así que el deploy no usa Actions: se publica la rama `gh-pages` (compilada con `VITE_BASE=/goes19-visor/`) y Pages sirve desde esa rama con `.nojekyll`.

Para publicar cambios:

```powershell
npm.cmd run deploy:pages
```

`scripts/deploy-pages.ps1` compila con la ruta base del repo (`/<repo>/`, o `/` si el repo es `<usuario>.github.io`), crea un commit con el contenido de `dist/` en la rama `gh-pages` y la empuja. GitHub Pages reconstruye el sitio en ~1 minuto. Requiere `gh` autenticado (`gh auth setup-git`) o credenciales git con permiso de push.

Configuración de Pages en el repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `gh-pages` / root**.

Si en el futuro se habilita GitHub Actions, se puede volver a un workflow que publique `dist/`; `vite.config.ts` ya toma `VITE_BASE` y el build acepta cualquier ruta base.

En local: `npm.cmd run build` genera `dist/` estático. El servidor de SENAMHI envía `Access-Control-Allow-Origin: *`, así que también se puede alojar en cualquier hosting estático (HTTPS) sin proxy. La app incluye manifest y service worker (PWA); en el APK de Capacitor el service worker no se registra.

## Estructura

- `src/domain/`: productos, tiempo UTC/Perú, ventanas de slots, viewport de zoom, lógica del reproductor.
- `src/data/`: caché IndexedDB, repositorio de frames (fetch + validación), decodificación de imágenes.
- `src/export/`: encoder GIF (`gifenc`), worker con `OffscreenCanvas`, overlay de fecha/hora, orquestador.
- `src/platform/saveGif.ts`: guardar/compartir GIF en Android vs. descargar en web.
- `src/ui/`: componentes iOS (top bar, selector de productos, visor, timeline, controles, hojas modales).
- `src/state/`: preferencias persistentes y hook `usePlayer`.
- `scripts/`: toolchain Android, build de APK, generación de iconos.
- `docs/superpowers/`: diseño y plan de implementación.

## Notas

- El servidor publica con retraso: el slot más reciente puede dar `404` y se omite hasta que exista (Reiniciar lo vuelve a consultar).
- La retención del servidor es de al menos ~20 días; si una fecha no tiene imágenes, la app muestra "Sin imágenes".
- El GIF se genera en un Web Worker; la paleta se cuantiza en `rgb444` y se mapea en `rgb565` para mantener calidad y velocidad.
