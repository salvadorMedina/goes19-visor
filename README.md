# GOES-19 Visor

App personal para ver secuencias de imágenes satelitales GOES-19 de SENAMHI, por región, con línea de tiempo, zoom y exportación a GIF. Es una PWA (instalable desde el navegador) y se empaqueta como APK de Android con Capacitor. Sin backend.

## Funciones

- 6 productos: Perú, Perú Norte, Perú Centro, Perú Sur, Sudamérica y Planeta.
- Dos ventanas móviles: `3 horas` (18 slots cada 10 min, **modo por defecto**) y `24 horas` (72 slots cada 20 min, anclados al fin de la ventana). Los usuarios que venían de la versión anterior se migran una vez a `3 horas` conservando producto, tema y velocidad.
- Los frames se verifican contra el servidor (`200` + `image/jpeg`); los que faltan se omiten sin rellenar. Un error de red se informa y permite reintentar.
- Horas del nombre del archivo en UTC; la interfaz y el GIF muestran hora Perú (etiquetada `PERÚ`, UTC-5).
- **Calidad nativa bajo demanda:** cada frame se decodifica del JPEG original a `1581×1296` sin reducir, solo cuando se necesita (actual + siguientes en reproducción y al mover la línea de tiempo), con caché LRU de 8 frames en pantallas táctiles y 12 en PC (~65–100 MB). Carga inicial más rápida y zoom nítido.
- Reproducción: play/pausa, línea de tiempo, ±1 frame, velocidad `1x 2x 4x` (base 3 fps), loop.
- Zoom y paneo `1x–5x` en el visor (pinza de 2 dedos, arrastre, doble toque, rueda del mouse), también mientras se reproduce.
- Botón **despejar pantalla** (ojo tachado/ojo) a la derecha del zoom: oculta hora, contador y zoom sobre la imagen; el resto de controles sigue visible. Se desactiva al cambiar producto, modo, fecha, Reiniciar o recargar.
- **Ayuda (`?`)** a la izquierda del tema: explica qué se ve (GOES-19, Canal 13 infrarrojo, temperatura de brillo y lluvias) con una imagen real anotada; botones **Entendido** (~70%) y **Repetir guía** (~30%) en una fila.
- **Instalar en teléfono:** botón `Download` a la izquierda de `?`, visible solo en teléfonos táctiles (lado menor ≤ 600 px) y si la app no está instalada (standalone). Abre una hoja con pasos por navegador (Android: Chrome, Samsung Internet, Firefox, Edge, Otro; iPhone: Safari, Chrome, Otro), una mini maqueta SVG por navegador y, si el navegador dispara `beforeinstallprompt`, botón nativo **Instalar ahora**. No usa APK.
- **Guía paso a paso** automática en la primera visita (6 pasos con foco sobre los controles reales); se puede saltar y no vuelve a aparecer salvo que se repita desde Ayuda.
- Reiniciar: recalcula la ventana con la hora UTC actual, reconsulta los slots faltantes y salta al último frame.
- Buscar fecha: fecha + hora de fin (hora Perú, pasos de 10 min); muestra las 24 h o 3 h anteriores. Hasta 30 días atrás.
- Exportar GIF: 640×525, fecha/hora Perú impresa. En `3 h` exporta todos los frames (cada 10 min) a 3 fps; en `24 h` exporta todos los frames de la vista (cada 20 min) a 2 fps (≈72 frames, mitad de peso). Optimización por transparencia: los píxeles sin cambios respecto al frame anterior no se recodifican (misma imagen, menos peso). Con zoom permite exportar el cuadro completo o la vista actual; si el recorte mide menos de 640 px se exporta a su resolución real sin agrandar. En web usa Web Share si el navegador lo permite y, si no, descarga; en Android (APK) guarda en Galería/Documentos y comparte.
- Tema Automático / Claro / Oscuro con estética iOS. Recuerda producto, modo, tema y velocidad (y el flag de la guía).
- **Caché de imágenes solo por sesión:** los frames se guardan en IndexedDB mientras la página está abierta, pero `fetch` usa `cache: 'no-store'` y la caché se borra al cerrar (`pagehide`) y siempre al abrir. Las preferencias (producto, modo, tema, velocidad, guía) nunca se borran.
- Footer: `Datos: SENAMHI · Creado por @SalvadorMedina`.

## Desarrollo web

```powershell
npm.cmd install
npm.cmd run dev        # http://localhost:5173
npm.cmd run test:run   # pruebas (Vitest)
npm.cmd run build      # build de producción en dist/
```

## APK de Android (opcional, no se recompila en el flujo web actual)

La PC no necesitaba Android Studio. El toolchain portable vive en `C:\Users\medina\tools`:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-android.ps1   # JDK 21 + Android SDK
powershell -ExecutionPolicy Bypass -File scripts/build-apk.ps1       # build web + Gradle + copia APK
```

Resultado:

- `artifacts\GOES-19-debug.apk`
- `android\app\build\outputs\apk\debug\app-debug.apk`

Para instalar en el teléfono: copiá el APK, habilitá "Instalar apps desconocidas" y abrí el archivo. Por USB con depuración activada: `adb install -r artifacts\GOES-19-debug.apk`.

Si cambias recursos nativos (iconos, splash): `npx.cmd capacitor-assets generate --android` y `npx.cmd cap sync android`.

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
- `src/data/`: caché IndexedDB por sesión, repositorio de frames (fetch + validación), decodificación nativa y `frameImageStore` (LRU de bitmaps bajo demanda).
- `src/export/`: encoder GIF (`gifenc`), worker con `OffscreenCanvas`, overlay de fecha/hora, orquestador.
- `src/platform/saveGif.ts`: guardar/compartir GIF en Android vs. descargar en web.
- `src/ui/`: componentes iOS (top bar, selector de productos, visor con botón despejar, timeline, controles, hojas modales, `HelpSheet`, `GuideOverlay`).
- `src/state/`: preferencias persistentes, flag de la guía y hook `usePlayer`.
- `public/help/canal13-ejemplo.webp`: imagen real anotada de la ayuda (generada con `scripts/generate-help-image.mjs`).
- `scripts/`: deploy a Pages (`deploy-pages.ps1`), toolchain Android opcional, generación de iconos e imagen de ayuda.
- `docs/superpowers/`: diseño y plan de implementación.

## Notas

- El servidor publica con retraso: el slot más reciente puede dar `404` y se omite hasta que exista (Reiniciar lo vuelve a consultar).
- La retención del servidor es de al menos ~20 días; si una fecha no tiene imágenes, la app muestra "Sin imágenes".
- El GIF se genera en un Web Worker; la paleta se cuantiza en `rgb444` y se mapea en `rgb565`, y los píxeles sin cambios se codifican como transparentes (dispose=1) para bajar el peso.
- El visor conserva el JPEG original sin recomprimir; solo se decodifica a resolución nativa cuando hace falta y se liberan los frames viejos.
- La caché de imágenes no sobrevive a la página: al abrir se limpia lo que haya quedado y al cerrar se intenta borrar de inmediato; las preferencias sí persisten.
