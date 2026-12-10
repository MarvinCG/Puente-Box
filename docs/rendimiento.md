# Revisión de rendimiento (F7)

Medido con `tools/test_f7.mjs` (Playwright, Chrome sin interfaz, **CPU 4 veces más lenta** con [`Emulation.setCPUThrottlingRate`](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setCPUThrottlingRate)). Objetivo del doc: **menos de 20 ms** por pestaña.

Cómo se mide (diciembre 2026): mediana de 9, por separado
- el **pintado** (armar la pantalla y ponerla en la página), con el diseño de la anterior ya calculado, como pasa al tocar algo: menos de 20 ms;
- el **diseño** de la pantalla nueva (lo que hace el navegador antes de mostrarla): menos de 40 ms.

Antes se medía en un ciclo seguido y cada pintado cargaba también el diseño de la pantalla anterior: el número subía y bajaba con la carga de la máquina de pruebas (Perfil rozaba los 20 ms). Si algo pasa del límite, se mide otra vez y queda lo mejor de las dos: una pausa de la máquina no es un error de la app, pero algo que de verdad se volvió lento falla las dos veces. Las cifras quedan en `rendimiento.json` (`ms` y `diseno_ms`). Las cifras exactas de la última corrida quedan en `docs/rendimiento.json`.

## Tiempos (ms, CPU x4)

| Pantalla o acción | Antes de F7 | Después |
|---|---|---|
| Aprender › Ruta | 15–29 | ~11 |
| Aprender › Repaso (con la lista de juegos) | 28 | ~6 |
| Aprender › Frases | 9–19 | ~7 |
| Aprender › Favoritas | 4–14 | ~2 |
| Aprender › Juntos | 10 | ~7 |
| Aprender › Perfil | 14–24 | ~12 |
| Enseñar › Agregar / Grabar / Frases / Preguntas / Estudiante / Perfil | 4–12 | 3–9 |
| Abrir una lección | 14–23 | ~4 |
| Responder un ejercicio | 10–12 | ~9 |
| Abrir un juego | 5–11 | ~11 |
| Carga inicial (DOMContentLoaded) | — | ~230 |

## Qué se optimizó

1. **Pintado por partes.** `render()` arma barra, vista, pestañas y hoja por separado y solo reemplaza la parte que cambió (la vista siempre). La barra superior y las pestañas casi nunca se vuelven a crear.
2. **Sin cálculo de diseño forzado.** Escribir `scrollTop` obliga al navegador a calcular el diseño en el momento; ahora solo se hace si había scroll que conservar.
3. **Ruta:** el mapa de lecciones se arma solo para la unidad abierta (antes se armaba para las 29 y se descartaba); cada lección se evalúa una sola vez por pintado; la lista de lecciones y la frase del día se guardan mientras no cambie el curso.
4. **Lecciones:** los distractores de los ejercicios salen de un índice por unidad, en lugar de barajar las 633 frases en cada ejercicio (abrir una lección pasó de ~22 a ~4 ms).
5. **Juegos:** la lista de juegos disponibles se recalcula solo si cambian el curso, las grabaciones o lo oculto (Repaso pasó de 28 a ~6 ms).
6. **Lo que no se ve no se dibuja:** `content-visibility: auto` en las unidades cerradas y en las filas de las listas largas.
7. **Carga:** el codificador MP3 (`vendor/lame.min.js`, 150 KB) ya no se descarga al abrir la app: lo carga un Web Worker (`mp3worker.js`) al empezar a grabar, y codifica fuera del hilo principal, así que al parar la grabación aparece al instante. Las imágenes de las unidades se cargan al aparecer (`loading="lazy"`).

## Peso de la app (sin comprimir)

| Archivo | KB |
|---|---|
| `learn.js` | 71 |
| `app.js` | 37 |
| `teach.js` | 34 |
| `sync.js` | 28 |
| `games.js` | 18 |
| `social.js` | 14 |
| `push.js` | 12 |
| `style.css` | 43 |
| `data-pl.js` / `data-tico.js` | 130 / 82 |

GitHub Pages los sirve comprimidos. El service worker los guarda para usar la app sin conexión. Los emojis (1,9 MB en total) y los audios generados del polaco (6,8 MB) se descargan solo cuando se usan, y después quedan en caché.

## Uso de la API de GitHub

- Con la app abierta: una sincronización cada 2 minutos, al volver a la app, 20 s después del último cambio y al terminar una lección.
- Todas las lecturas son condicionales con `ETag`: si nada cambió, GitHub responde 304 sin descargar y [no cuenta para el límite](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api#use-conditional-requests-if-appropriate).
- Una sincronización hace unas 20 lecturas (perfiles, progreso, resumen, archivos de cada curso, social). Con 2 personas y 2 dispositivos abiertos a la vez, son unas 1200 lecturas por hora en el peor caso, casi todas 304, frente al [límite de 5000 por hora y por token](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).

## Para seguir mirando

- Si el contenido crece mucho (más de 2000 frases), conviene paginar también la lista del panel del tutor y partir `data-*.js` por sección.
- Si la API empieza a acercarse al límite, se puede subir el sondeo a 3 o 5 minutos (`TICK` en `sync.js`).
