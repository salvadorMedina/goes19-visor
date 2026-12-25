# Visor GOES-19 (PWA + APK) — Diseño

## Objetivo

App personal para ver secuencias animadas de imágenes satelitales GOES-19 publicadas por SENAMHI, por región, con línea de tiempo y zoom. Android (APK) ahora y web después desde el mismo código, sin backend ni nube. Diseño estilo iOS con tema claro y oscuro.

## Alcance

- Productos (6): Perú `Per/PerC13CP`, Perú Norte `NPe/NPeC13CP`, Perú Centro `CPe/CPeC13CP`, Perú Sur `SPe/SPeC13CP`, Sudamérica `Sud/SudC13CP`, Planeta `Fdk/FdkC13CP`.
- URL: `https://servicios.senamhi.gob.pe/api/remote-sensing/sat/G16D/{carpeta}/{prefijo}{YYYYMMDDHHmm}.jpg`; fecha/hora en UTC. En pantalla y GIF se muestra hora Perú (UTC-5).
- Modos: `3 horas` = 18 slots; `24 horas` = 144 slots. Ventana semiabierta `(fin - ventana, fin]`, cada 10 min. Por defecto `24 horas`.
- Ventana actual: `fin` = ahora UTC redondeado hacia abajo a múltiplo de 10 min. Frames faltantes (404 o contenido no JPEG) se omiten. Error de red no es frame faltante: muestra error y Reintentar.
- Reiniciar: vuelve a "ahora", recalcula la ventana, recarga lo faltante y salta al último frame disponible. Sale del modo fecha pasada.
- Buscar fecha (B): fecha + hora de fin en pasos de 10 min, hora Perú; muestra las 24 h o 3 h anteriores a ese fin convertido a UTC. Rango: últimos 30 días; no permite futuro. Si no hay frames: "Sin imágenes". Badge "Hasta 20/12 · 09:40 PET" y "Volver a ahora".
- Reproducción: play/pausa, slider, ±1 frame, velocidades `1x 2x 4x` con base 3 fps, loop. Al cargar muestra el último frame.
- Zoom y paneo en el visor (pausa o reproducción): `1x–5x`, pinza de 2 dedos anclada al punto medio, 1 dedo panea, doble toque alterna `1x ↔ 2.5x`, rueda/drag/doble clic en web, píldora `− 2.3× +` (tocar el valor vuelve a 1.0×). El arrastre se limita al área de la imagen. Se conserva al cambiar de modo, Reiniciar y buscar fecha; se resetea al cambiar de producto. Badges y controles no se escalan.
- GIF: 640×525, 3 fps (delay 330 ms), overlay con fecha/hora Perú, secuencia actual (18 o 144 frames). Si hay zoom (> 1), hoja "Cuadro completo" / "Vista actual (Nx)". "Vista actual" recorta desde el original 1581×1296 según `visibleSourceRect`. APK: guarda en Galería (álbum "GOES-19") y comparte; web: descarga y Web Share si existe.
- Tema Auto/Claro/Oscuro; persiste producto, modo y tema.
- Fuera de alcance: otros satélites/canales, MP4, backend, cuentas, notificaciones.

## Hallazgos del servidor

- `200 image/jpeg` ~320 KB, `1581x1296`; `404 text/html` para slots inexistentes o futuros.
- `HEAD` funciona; `access-control-allow-origin: *`.
- Hay retraso de generación (el último slot puede dar 404). Hay imágenes de al menos 20 días atrás.

## Enfoque elegido

TypeScript + React 19 + Vite 8 + PWA (`vite-plugin-pwa`) + Capacitor 9 → APK. GIF con `gifenc` en Web Worker. Caché de frames en IndexedDB (LRU 300 MB). CSS propio con tokens iOS, Inter empaquetada, iconos `lucide-react`.

Descartado: Kotlin nativo (web sería reescritura) y Flutter (toolchain más pesado, web más lenta para este uso).

## Flujo de datos

- Validación: `GET` directo con concurrencia 6 y `AbortController`; se acepta solo `200` + `content-type: image/jpeg`. No se cachean negativos; Reiniciar reconsulta.
- Caché: IndexedDB por URL con `Blob`, `lastUsed`, metadatos; expulsión LRU a 300 MB. URLs inmutables.
- Memoria: reproducción con `createImageBitmap` a ancho máximo 512 px, dibujado en `<canvas>`; se liberan los bitmaps al cambiar de secuencia. GIF: decodificar cada frame a 640 px, procesar de a uno en el worker.
- GIF: `OffscreenCanvas` + `gifenc`, paleta local de 256 colores, delay 330 ms, progreso y cancelación. Nombre `GOES19_{region}_{YYYYMMDD_HHmm}_{3h|24h}{_zoom}.gif`.

## Pantalla principal

```
GOES-19                    [tema] [↻]
Satélite · SENAMHI
[Perú] [Norte] [Centro] [Sur] [Sudamérica] [Planeta]
┌─────────────────────────────────┐
│  IMAGEN (fondo negro)           │
│  08:20 PET              48/144  │
│                    [− 1.0× +]   │
└─────────────────────────────────┘
[ 3 horas | 24 horas ]
┌─────────────────────────────────┐
│  ●━━━━━━━━━━━━━━━━━━━           │
│  06:50        08:20       09:40 │
│  ⏮   ( ▶ )   ⏭        1x 2x 4x │
└─────────────────────────────────┘
[ Exportar GIF ]   [ Buscar fecha ]
```

Estilo iOS: fondo `#F2F2F7` / `#000000`, tarjetas `#FFFFFF` / `#1C1C1E`, azul `#007AFF` / `#0A84FF`, títulos grandes, segmentados, sliders redondos, hojas modales inferiores, bordes 16–20 px, safe areas, botones de 44 px. `theme-color` sigue el tema.

## Estructura

- `src/domain/`: `products`, `time`, `windows`, `viewport`, `player`.
- `src/data/`: `frameCache`, `frameRepository`, `frameDecoder`.
- `src/state/`: `usePlayer`, settings.
- `src/export/`: `overlay`, `gifWorker`, `exportGif`.
- `src/platform/`: guardar/compartir GIF (web vs Capacitor).
- `src/ui/`: App, TopBar, ProductPicker, Viewer, ModeSwitch, Timeline, Controls, SearchSheet, ThemeSheet, ActionSheet, Toast.
- `scripts/`: `setup-android.ps1`, `build-apk.ps1`.

## Toolchain local

JDK 21 portable + Android cmdline-tools en `C:\Users\medina\tools\`; `ANDROID_HOME` local; `platform-tools`, plataforma y build-tools que pida Capacitor 9. `npm.cmd run build` → `cap sync android` → `gradlew assembleDebug`. ID `app.goes19.visor`, nombre "GOES-19". PowerShell bloquea `npm.ps1`: usar `npm.cmd`.

## Pruebas

Vitest para dominio, repositorio (fake-indexeddb), viewport, player, GIF (cabecera/dimensiones/frames) y componentes. Manual en navegador contra el servidor real y build del APK.

## Riesgos

- Memoria del WebView en 24 h: frames a 512 px para pantalla y procesamiento secuencial del GIF.
- GIF de 144 frames puede pesar 20–40 MB: progreso y cancelación.
- Retención del servidor más allá de 30 días: desconocida; si no hay frames, se informa.
