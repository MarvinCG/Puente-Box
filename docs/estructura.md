# Cómo está hecho Puente Box

Una sola app web instalable (PWA), sin servidor propio. Hay tres partes:

1. **La app**: este repo (`MarvinCG/Puente-Box`), publicada en GitHub Pages.
2. **Los datos**: el repo privado `MarvinCG/puente-box-data`, que se lee y escribe con la [API de contenidos de GitHub](https://docs.github.com/en/rest/repos/contents).
3. **Dos tareas de GitHub Actions**: `pages.yml` publica la app y `recordatorios.yml` envía los avisos cada hora.

## Archivos de la app (`web/`)

Se cargan en este orden (`index.html`, sin scripts en línea por la política de seguridad):

| Archivo | Qué hace |
|---|---|
| `data-pl.js`, `data-tico.js` | Contenido de los dos cursos: secciones → unidades → niveles → lecciones, frases y diálogos (`window.COURSES`). Lo generan `tools/import_content.py` y `tools/prep.py`. |
| `audio-hd-pl.js` | Qué frases del curso de polaco tienen voz generada (Piper). |
| `sync.js` | **PBSync**: conexión con el repo de datos, lectura con ETag, escritura con reintento si hay conflicto (409), fusión del progreso entre dispositivos, audio y fotos del tutor. |
| `learn.js` | **Learn**: el modo estudiante. Ruta, lecciones (seis tipos de ejercicio), diálogos, repaso por cajas (SRS), Frases, XP, meta, racha, logros y tema navideño. |
| `teach.js` | **Teach**: el panel del tutor. Agregar frases (con LanguageTool), grabar en serie, editar, responder preguntas y ver al estudiante. |
| `social.js` | **Social**: Juntos (avance del otro, duelo semanal, retos, reacciones). |
| `gift.js` | **Gift**: regalos programados. Lee `gifts/index.json` (para quién y desde cuándo, sin texto) en cada sincronización; a la hora baja `gifts/<id>.json` (el mensaje), lo muestra a pantalla completa cuando la app está tranquila (`idleNow`) y marca `opened` en el índice. La música es la cajita (`noel`) o, si el regalo trae `inst`, el instrumento (`SFX.score` dice cuándo suena cada nota, para moverlo al compás). Tarjeta en Juntos para verlo otra vez y, para quien lo mandó, cuándo se abrió. |
| `push.js` | **Push**: configuración de recordatorios y suscripción Web Push. |
| `games.js` | **Games**: los 11 juegos. |
| `calendar.js` | **Cal**: el calendario juntos. Mes, día, próximos 14 días, las dos horas actuales y el formulario. Convierte zonas horarias con `Intl` y guarda en una cola lo que todavía no subió. |
| `recorder.js` | Grabación con el micrófono: espera a que MediaRecorder arranque antes de decir «Grabando», recorta silencios por energía en ventanas de 10 ms (deja 250 ms antes y 300 ms después, para no comerse «cz», «sz», «s»…), normaliza y pasa a 24 kHz. `cancel()` apaga el micrófono sin guardar. |
| `mp3worker.js` | Codifica el MP3 con `vendor/lame.min.js` en un Web Worker. Al parar, el panel muestra la grabación al instante y el MP3 se prepara detrás; «Guardar» espera si aún no está. |
| `fx.js` | **SFX** (sonidos sintetizados con Web Audio; el contexto se suspende en reposo) y **VFX** (confeti y XP que cuenta). Respeta Perfil › Sonidos y «reducir movimiento». |
| `app.js` | El armazón: perfiles, enlace personal, inicio, selector de curso, Perfil, dispositivos conectados, tema y sonido. Une todos los módulos con un objeto `ctx` común. También detecta la versión nueva (`APPV`, que el build estampa igual que `sw.js`). |
| `sw.js` | Service worker. Los archivos de la app van primero por red, revalidando con `no-cache` para no mezclar versiones (caché `pb-<sha>`, instalada con `reload`). Emojis, íconos y audio generado van primero por caché, en una aparte (`pb-media-<huella>`) que sobrevive a las actualizaciones. `pb-meta` anota de qué perfil es el navegador. También recibe los avisos. |
| `style.css` | Estilos, incluidos el diseño ancho (tablet y PC) y el modo oscuro. |

### Cómo se pinta la pantalla
`app.js › render()` arma cuatro partes (barra superior, vista, pestañas y hoja) y solo reemplaza las que cambiaron. Después:
- `growBars()` anima las barras que traen `data-grow` desde su ancho anterior;
- a la hoja recién abierta le pone `.enter`.

Las animaciones que deben correr una sola vez usan banderas que se apagan justo después de pintar: `fbIn` (respuesta) y `fx` (resumen). La vista la produce el módulo del modo activo: `Learn.html()` o `Teach.html()`. Los botones llevan `data-a="acción"` y un solo escuchador por tipo de evento las reparte.

### Cómo se sincroniza
- Cada cambio guarda en el dispositivo al instante. A los 20 s sube al repo, y también al ocultar la app y cada 2 minutos si está abierta.
- Cada perfil escribe solo en sus archivos. Si dos dispositivos del mismo perfil chocan, se fusiona:
  - **Tarjetas:** gana la más avanzada.
  - **Favoritas, ediciones, lecciones y dispositivos:** gana el cambio más reciente.
  - **XP y días:** se guardan por dispositivo y se suman.
- `summary.json` es el resumen que ve la otra persona en Juntos y en los recordatorios. Suma la XP de todos los dispositivos y trae `tz`, para que el otro calcule «hoy» y la racha en el día de esa persona (`Social.peerState`).
- `PBSync.state.dirty` marca la hora del último cambio sin subir: ⟳ muestra un punto y Perfil lo dice. Se sube también al volver la conexión (`online`) y al volver a la app desde la caché de página (`pageshow`).
- Tras un 409 espera un poco (`backoff`) antes de releer, porque GitHub a veces devuelve la versión anterior justo después de escribir.
- **La pantalla al día:** lo que llega de fondo (progreso de otro dispositivo, archivos del curso, calendario, resumen del otro, índices de voz y fotos) llama a `bgCourse()`.
  - Repinta a los 80 ms con `render(true)`, salvo en medio de una lección o con el foco en un campo de texto.
  - `render(true)` no toca la página si las cuatro partes salen iguales que la última vez.
  - Cada aviso (`set`, `peers`, `cal`) solo llega si algo cambió de verdad.
- **Lo del otro, guardado:** `puente.peers` (su resumen, para Juntos y el duelo) y `puente.peerp` (el progreso del estudiante, para el panel del tutor) se ven al abrir sin esperar a la red. Se borran al salir y al cambiar de perfil o de repo.
- **Una sincronización a la vez:** si se pide otra mientras hay una en curso, al terminar se hace una vuelta más, y quien la pidió espera esa vuelta. Así «Sincronizar ahora» siempre trae lo más nuevo.
- **Versión nueva:** al volver a la app, `reg.update()` la busca. Cuando el service worker nuevo toma el control, si `sw.js` trae otra versión que `APPV`:
  - sin nada a medias y recién abierta, se recarga sola;
  - si no, aparece «Actualizar».

## Repo de datos

```
profiles.json                     perfiles, idioma y roles
users/<perfil>/progress.json      progreso (tarjetas, XP por dispositivo, dispositivos, logros…)
users/<perfil>/summary.json       resumen para la otra persona
courses/<pl|tico>/                words, edits, asks, voice.json + voice/*.mp3, img.json + img/*.jpg
social/                           duels, challenges, reactions, calendar
push/<perfil>.json, vapid.json, state.json   recordatorios
```

## Qué guarda cada dispositivo
- **`localStorage`:**
  - `puente.v1` (progreso, con el token del enlace) y `puente.local` (ajustes del dispositivo: modo, idioma, tema, escribir, navidad);
  - copias de lectura: perfiles, social, calendario, índices de voz y fotos, el resumen del otro (`puente.peers`) y el progreso del estudiante para el panel del tutor (`puente.peerp`);
  - `puente.calq`: cambios del calendario sin subir.
- **IndexedDB:**
  - `puentebox`: audio y fotos descargados;
  - `puentebox-outbox`: grabaciones y fotos esperando subirse.
- **Al tocar «Salir»** se borra todo lo anterior, después de avisar si hay algo sin subir.

## Dispositivos conectados
- Cada navegador y cada app instalada tienen su propio identificador. En el iPad, Safari y la app de la pantalla de inicio cuentan como dos.
- En `progress.json › devs` se guardan el sistema, el navegador, el nombre elegido y el último uso de cada uno.
- En Perfil › Sincronización › «Ver dispositivos» se pueden renombrar y quitar, incluso todos los que no se usan hace más de 30 días de una vez.
- Quitar uno lo marca como quitado (y así se entera el resto de dispositivos) y borra su suscripción a recordatorios. Su XP se conserva.
- Si ese dispositivo se vuelve a abrir, aparece otra vez.

## Calendario juntos
- **Formato de cada evento** en `social/calendar.json › ev`: `{ id, by, tz, title, k, all, d0, t0, d1, t1, rep, until, note, t, del }`. La fecha y la hora son **de pared**, en la zona horaria de quien lo creó (`tz`).
- **Mostrar:** cada aparición se convierte a milisegundos UTC (`wall()`) y de ahí a la hora de quien mira. Por eso una clase semanal a las 18:00 en Varsovia se ve a las 11:00 en Costa Rica en invierno y a las 10:00 desde el último domingo de marzo.
- **Todo el día:** dura de medianoche a medianoche en la zona del autor. Para el otro puede cruzar dos días, por ejemplo de 5:00 p. m. a 5:00 p. m.
- **Zonas horarias:** `tz` guarda la zona de cada perfil para mostrar su hora actual.
- **Fusión y eliminación:** se fusiona por evento y gana el cambio más reciente. Eliminar deja `del: 1`.
- **Sin conexión:** los cambios esperan en `puente.calq` y se suben en la siguiente sincronización.

## Recordatorios (Web Push)
```
App (push.js)                 Repo de datos                     GitHub Actions (cada hora, tools/push.mjs)
 Activar en este dispositivo ─▶ push/<perfil>.json  ◀── lee ── perfiles, progreso, resúmenes, preguntas, voz
  (pushManager.subscribe,        { subs, times, tz, lang }       plan(): qué toca a cada perfil, en su hora y su idioma
   clave pública de vapid.json)  push/vapid.json (pública)       dedupe(): un navegador en dos perfiles → solo el más reciente
                                 push/state.json (último envío)  web-push (clave privada en GitHub Secrets) → solo a los navegadores de ese perfil
Service worker (sw.js) ◀──────────────── aviso cifrado { p, title, body, url } ── servicio push del navegador (Google, Mozilla, Apple, Microsoft)
 muestra el aviso solo si p es el perfil anotado en la caché «pb-meta» de ese navegador
```
Un navegador = un perfil. Al cambiar de perfil o salir, `Push.leave()` cancela la suscripción y la quita del archivo del perfil anterior.

## Herramientas (`tools/`)
- **Importación de contenido:** `import_content.py`, `prep.py` e `import_data.py`.
- **Voz polaca:** `piper_audio.py`.
- **Envío de recordatorios:** `push.mjs`.
- **Pruebas:** `test_f0.mjs` … `test_f23.mjs` (Playwright, con un GitHub simulado) y `test_f1.py`. Las que cubren clases enteras de errores:
  - `test_f14`: toca todos los botones de todas las pantallas y revisa el texto de cada una;
  - `test_f16`: accesibilidad y desbordes;
  - `test_f18`: el «veneno». El contenido base se reemplaza por marcadores, los valores reales llegan solo por las ediciones del tutor, y se recorre todo: si algo se salta las ediciones o muestra lo oculto o eliminado, aparece en pantalla y falla;
  - `test_f19`: en vivo, tutor y estudiante a la vez, con red lenta; atrapa cachés viejas, pantallas que no se actualizan solas y repintados que interrumpen.
  - `test_f20`: caos. Cuatro dispositivos (dos por persona) hacen cosas al azar mientras la red falla: sin conexión, errores 500, respuestas que se pierden después de guardar, lecturas viejas justo después de escribir y recargas. Al final todo tiene que coincidir. `FUZZ_SEEDS=1,2,3 FUZZ_OPS=80` cambia las semillas y el largo.
  - `test_f21`: correcciones campo por campo entre tutor y estudiante y entre dispositivos.
  - `test_f23`: regalos programados: nada antes de la hora (ni en pantalla ni descargado), sorpresa a la hora sin interrumpir una lección, una sola vez entre dispositivos; al abrir la caja no se ve la app detrás; el instrumento se mueve con la música y, con la vara al máximo, no se sale de su dibujo.
  - `test_f22`: reloj simulado de tres semanas en cuatro tramos (diciembre, fin de año con la semana 53, cambio a horario de verano y a horario de invierno en Polonia): rachas, protectores, lo que ve el otro y duelos. `F22=<tramo>` corre uno solo.
  - `test_f14` y `test_f18` aceptan `PB_DATA=<clon de puente-box-data>` para recorrer con los datos reales en solo lectura.
  - Cada prueba levanta su propio servidor local en un puerto fijo y lo cierra al terminar, aunque se corte. Si el puerto ya está ocupado, falla con un aviso claro (antes probaba sin avisar la carpeta de un servidor viejo que había quedado corriendo).
- **Contenido efectivo:** toda pantalla que muestra una frase usa `Learn.item(c, k)`, que es el contenido base más las ediciones del tutor y del estudiante, campo por campo y en orden de fecha.
  - Cada corrección guarda solo los campos que se cambiaron, cada uno con su hora (`ft`); los registros de antes, sin `ft`, cuentan con la hora del registro (`t`). En cada campo gana la hora más nueva; con empate, la del estudiante. En una frase del tutor, lo que él cambió después en la frase misma (`words.json › ft`) le gana a una corrección más vieja del estudiante.
  - «Volver al original» borra solo lo de quien lo hace. Su hora queda en `rt` también en las correcciones siguientes, así lo borrado no vuelve desde otro dispositivo que no se había enterado.
  - Entre los dispositivos de una misma persona, `sync.js › mergeEd` junta las correcciones campo por campo con las mismas reglas; el resultado no depende del orden. Las listas de lo que se ve usan `hidOf(c, k) === 0`, `liveLines` o `favKeys`. Las cachés se invalidan con `hidStamp(c)` (cantidad y fecha más nueva de lo oculto) y por referencia de la lista de frases del tutor.
