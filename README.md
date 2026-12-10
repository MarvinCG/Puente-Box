# Puente Box

Una sola app para aprender y enseñar **polaco** y **español de Costa Rica**: une Polski Box y Tico Box, con un perfil por persona y un solo repo de datos privado.

- Web: https://marvincg.github.io/Puente-Box/
- Datos: repo **privado** `MarvinCG/puente-box-data` (se lee y escribe con la [API de contenidos de GitHub](https://docs.github.com/en/rest/repos/contents)).
- Polski Box y Tico Box **no se tocan**: solo se leen como referencia.

## Estado

**Fase 0** — base, perfiles e inicio:

- PWA instalable (JavaScript sin framework, todo en `web/`), funciona sin conexión con su service worker.
- Pantalla inicial con las opciones de cada perfil (Aprender español · Aprender polaco · Enseñar español · Enseñar polaco), selector de curso arriba y la app recuerda la última opción.
- Idioma: al aprender, tu lengua materna o el idioma meta; al enseñar, la lengua del tutor. Solo español y polaco (`T.es` y `T.pl`).
- Sincronización (`web/sync.js`, adaptado de Tico Box) con varios archivos por perfil, lecturas condicionales con ETag, reintento ante 409 y agrupación de cambios (sube 20 s después del último, al ocultar la app o con ⟳).

**Fase 1** — contenido e importación:

- Contenido de los dos cursos, generado a `web/data-pl.js` (29 unidades, 633 palabras y frases, 175 líneas de diálogo) y `web/data-tico.js` (11 situaciones, 246 frases, 72 líneas), con **ruta por niveles**: secciones → unidades → niveles → lecciones de hasta 6 ítems, y al final de cada unidad el nivel «Repaso de unidad» (diálogo + repaso).
- Claves estables, las mismas de las apps de origen: polaco `w###` y `c####`; tico `e<ID>` y `d<situación>_<n>`. `tools/route-<curso>.json` fija en qué lección quedó cada ítem: al regenerar, nada se mueve.
- Voz generada solo en el curso polaco (`web/a/pl/`, eSpeak de Polski Box; el deploy la reemplaza por Piper). El curso tico no tiene voz sintética.
- Datos importados al repo de datos (progreso, grabaciones, ocultas, ediciones y preguntas): informe en `docs/informe-importacion-f1.md`.

**Fase 2** — aprender (`web/learn.js`):

- Pestañas: Ruta · Repaso · Favoritas · Frases · Perfil (teclado: 1–4 elegir, Enter continuar, Espacio escuchar, Esc volver).
- **Ruta** con el mapa de cada unidad, la lección actual, el % de la unidad, la meta diaria con su anillo, la racha y la frase del día.
- **Lecciones** con 6 tipos de ejercicio: significado, escuchar, ¿cómo se dice?, escribir, dictado y ordenar la frase. Sin vidas: lo que falla vuelve al final. **Diálogos** con juego de roles y «Escuchar el diálogo». **Repaso de unidad**.
- **Repaso espaciado único** (cajas 0–6, intervalos 0, 1, 2, 4, 8, 16 y 32 días) con la ficha de Tico Box: revelar y Otra vez / Bien / Fácil.
- **Favoritas** con su repaso; **Frases** con búsqueda, ocultar, modificar, eliminar y «Pregunta al tutor» con motivos rápidos.
- **XP**, meta diaria configurable (10, 20, 30 o 50 XP), **racha con protector** (uno cada 7 días seguidos, máximo 2) y **logros**.
- **Voces**: en el curso polaco, la de Karolina donde grabó y la voz generada donde no; en el curso tico, solo la de Aarón. Descarga de todo el audio para usar sin conexión.
- Tema navideño Costa Rica · Polonia (Perfil › Tema navideño).

**Fase 3** — enseñar (`web/teach.js`): Agregar (LanguageTool + lista local, emoji automático, foto), Grabar en serie con cola de subida (la grabación aparece al instante y el MP3 se codifica en un worker; la misma frase en dos claves se graba una sola vez), Frases con filtros (sin voz, desactualizadas, sin foto, ocultas, por revisar, corregidas por el estudiante, con preguntas, favoritas del estudiante), Preguntas y panel del Estudiante.

**Fase 4** — juntos (`web/social.js`): el avance del otro, duelo semanal (gana quien cumpla más días su meta; desempate por XP), retos con bonus y reacciones rápidas.

**Fase 5** — recordatorios (`web/push.js`, `tools/push.mjs`; la tarea vive en el repo de datos, copia en `tools/recordatorios-datos.yml`). Para activarlos, una sola vez:

1. En la app, como Aarón: Perfil › «Claves de recordatorios» › «Generar claves». La pública queda en el repo de datos.
2. En GitHub › **puente-box-data** › Settings › Secrets and variables › Actions, crea el secreto `VAPID_PRIVATE` (la clave privada que muestra la app). No hace falta `DATA_TOKEN`: la tarea usa el token automático de ese repo. [Guía oficial](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)
3. En cada dispositivo: tocar «Activar» en el aviso 🔔 de la pantalla principal (o Perfil › Recordatorios), y si se quiere, elegir días y hora por curso. En iPhone/iPad, primero instalar la app en la pantalla de inicio ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).

**Fase 6** — juegos (`web/games.js`), en la ruta (🎮 al final de cada unidad) y en Repaso › Juegos: emparejar, escucha y elige, contrarreloj, ordena la frase, registro (formal/informal; en tico «¿Se lo dirías a la suegra?»), deletrear, dictado, polaco ↔ español / tico ↔ neutro, ¿usted, vos o tú?, completa el diálogo y direcciones a la tica. Los de escucha solo usan frases con voz (en tico, desde 8 grabaciones).

**Fase 7** — pulido: accesibilidad revisada con axe-core en todas las pantallas (claro y oscuro), Perfil › Tema (automático, claro, oscuro), CSP sin scripts en línea, todas las pestañas por debajo de 20 ms con CPU x4. Informes: [`docs/rendimiento.md`](docs/rendimiento.md), [`docs/seguridad.md`](docs/seguridad.md) y el plan para retirar las apps viejas, que espera la aprobación de Aarón: [`docs/plan-retiro.md`](docs/plan-retiro.md).

### Actualizar el contenido desde Polski Box y Tico Box

Mientras las apps viejas sigan en uso, su contenido se puede volver a traer (solo lectura sobre ellas):

```
python3 tools/import_content.py <ruta a Polski-Box> <ruta a Tico-Box>
python3 tools/prep.py
python3 tools/import_data.py <polski-box-data> <tico-box-data> <puente-box-data> --informe docs/informe-importacion-f1.md
```

`import_data.py` se puede correr las veces que haga falta: fusiona por clave y por fecha, y no pisa lo que ya se estudió o grabó en Puente Box.

## Primer uso (Aarón)

1. Repo de datos **privado** creado (`MarvinCG/puente-box-data`).
2. Token *fine-grained* con acceso **solo** a ese repo y permiso **Contents: Read and write** ([guía oficial](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)).
3. Abre la web › «Preparar el repo de datos (Aarón)» › pega repo y token › «Revisar y preparar». La app crea los archivos que falten (nunca sobrescribe) y genera **un enlace por persona**.
4. Abre tu enlace en cada dispositivo tuyo y envíale a Karolina el suyo por un canal privado.

Cada enlace lleva el token en el `#` (el navegador nunca lo envía al servidor). Si uno se filtra: revoca el token en GitHub, crea otro y, en Perfil › «Repo de datos y enlaces», pégalo para generar enlaces nuevos.

## Estructura del repo de datos

```
profiles.json                      perfiles, idioma y roles por curso (lo edita Aarón)
users/<perfil>/progress.json       progreso del perfil (se fusiona entre sus dispositivos)
users/<perfil>/summary.json        resumen que ve el otro
courses/<pl|tico>/words.json, edits.json, voice.json, img.json, asks.json
social/duels.json, challenges.json, reactions.json
push/<perfil>.json                 Web Push y horarios de recordatorio
```

Perfiles: `aaron` (aprende polaco, enseña español; administra) y `karolina` (aprende español, enseña polaco).

**Revisión de diciembre**:
- En tablet y PC, la app usa todo el ancho de la pantalla.
- El texto ya no sale grande y en negrita por error.
- El anillo de la meta se lee bien.
- Singular y plural en español y polaco.
- **Dispositivos conectados** (Perfil › Sincronización › Ver dispositivos): renombrar, quitar y quitar todos los que no se usan hace más de 30 días.

**Calendario juntos** (`web/calendar.js`). Se abre desde el inicio o desde el selector de arriba (▾), en cualquier modo:
- Cada uno agrega eventos, clases o tiempo «no disponible» (con hora o todo el día; una vez o cada semana) **en su propia hora**.
- El otro lo ve convertido a la suya, junto con la hora original («Hora de Karolina: 6:00 p. m.»).
- Arriba aparecen las dos horas actuales, la diferencia y las horas buenas para hablar (de 8:00 a 22:00 de cada uno).
- Los eventos semanales siguen la hora de quien los creó, también cuando Polonia cambia al horario de verano y Costa Rica no.
- Funciona sin conexión: lo guardado sube al volver. Solo quien creó un evento puede editarlo o eliminarlo. Lo nuevo del otro aparece con un número en el inicio.
- Datos en `social/calendar.json`.

**Escribir sin teclado polaco** (Perfil › Ajustes de estudio › Escribir; se guarda por dispositivo):
- **Sin teclado: completar** (por defecto):
  - «Escríbelo» pasa a ser **Completa la frase**: eliges la palabra que falta entre 4, incluida una mal escrita como trampa (Dziekuje). En las palabras sueltas, **eliges las letras que faltan** (ę/e/ą, ż/rz/z, ó/u, ł/l…).
  - El dictado se **arma con fichas** escuchando. Si es corto, eliges las letras.
- **Con teclado y ayudas:** una fila con las letras especiales (ą ć ę ł ń ó ś ź ż; á é í ó ú ü ñ ¿ ¡ en el curso tico) y **💡 Pista**, que corrige hasta el primer error y agrega la letra siguiente (sin el XP de primera). Además se acepta lo escrito **por cómo suena** («yenkuye» → *Dziękuję*, «cheshch» → *Cześć*), mostrando cómo se escribe.
- Igual en los juegos Deletrear y Dictado.
- Corregido: en «Arma la frase», cuando una frase fallada volvía al final de la lección, sus fichas seguían bloqueadas.

**La racha a lo grande** (al estilo Duolingo):
- **Celebración:** al terminar la primera lección, repaso, diálogo o juego del día (el que alarga la racha), después del resumen sale una pantalla de racha:
  - la llama animada y el número que sube de N-1 a N, con «¡N días seguidos!»;
  - la semana con un fuego en cada día practicado (🛡️ en los protegidos) y cuánto falta para el siguiente hito (3, 7, 14, 30, 50, 100…);
  - la mejor racha y los protectores;
  - mensajes especiales al empezar una racha, en cada hito, al ganar un protector o si el protector la salvó.
  - En Android vibra. Con «reducir movimiento» se muestra sin animación.
- **Siempre a la vista:** el contador 🔥 N arriba al aprender (gris si hoy todavía no practicaste) y la tarjeta de la ruta. Si hoy falta practicar, la tarjeta pasa a naranja con «¡Haz una lección hoy para no perder tus N días!». Los dos abren la hoja de la racha.

**Recordatorios sin mezclar** (cada uno recibe solo los suyos):
- Las suscripciones de cada persona están en su archivo (`push/aaron.json`, `push/karolina.json`). La tarea de cada hora arma los avisos de cada perfil con su progreso y en su idioma, y los envía solo a ese archivo.
- Un navegador recibe los avisos de un solo perfil:
  - al activar los recordatorios, ese navegador se borra del archivo del otro perfil;
  - al cambiar de perfil o tocar «Salir», se cancela su suscripción y se borra del perfil anterior;
  - si por datos viejos un navegador aparece en los dos archivos, la tarea lo deja solo en el más reciente;
  - cada aviso lleva para quién es, y el service worker no muestra avisos de otro perfil.
- Funciona en Android (Chrome, Firefox, Edge, Samsung Internet), en PC y Mac (Chrome, Edge, Firefox, Safari) y en iPhone/iPad desde iOS 16.4, solo con la app agregada a la pantalla de inicio.
- **Para activarlos:**
  1. Aarón: Perfil › «Claves de recordatorios» › «Generar claves».
  2. Copia la clave privada en GitHub › **puente-box-data** › Settings › Secrets and variables › Actions como `VAPID_PRIVATE`. Es el único paso en GitHub.
  3. En cada dispositivo aparece «🔔 ¿Activo los recordatorios?»: un toque en «Activar».
- **Dónde corre la tarea:** en el repo de datos (`.github/workflows/recordatorios.yml`, copia en `tools/recordatorios-datos.yml`). Allí GitHub le da acceso con su token automático, así que no hace falta `DATA_TOKEN`. Como el repo es privado, la tarea no se desactiva por inactividad.

**Botón «atrás» de Android y X de la lección:**
- La X de la lección vuelve a preguntar «¿Salir de la lección?». La pregunta no se mostraba porque, durante una lección, la app no dibujaba las hojas.
- El botón atrás de Android (y el del navegador) hace lo mismo que Esc:
  - en una lección, pregunta si salir;
  - con una hoja abierta, la cierra;
  - en un juego, sale del juego;
  - en otra pestaña, vuelve a Ruta (o a «Agregar» en el panel del tutor);
  - en un curso o en el calendario, vuelve al inicio.
  - Solo en el inicio sale de la app.

**Revisión a fondo (diciembre)**, con pruebas automáticas que tocan todos los botones de cada pantalla (`test_f14`), comparan dos dispositivos (`test_f15`) y revisan todas las pantallas en claro, oscuro, angosto, horizontal y PC (`test_f16`):
- **Grabaciones y fotos:** la cola de subida se guarda en el dispositivo (IndexedDB), así que sobrevive a cerrar la app y nunca descarta nada. Sube sola al volver la conexión, y «Salir» avisa si queda algo pendiente.
- **Récords de los juegos:** se sincronizan (gana el más alto).
- **Micrófono:** se apaga al cambiar de pestaña o de pantalla y al pasar la app a segundo plano.
- **Juego abierto:** se cierra (con su reloj) al cambiar de curso, ir al inicio o abrir el calendario.
- **Dobles toques:** ya no duplican retos, reacciones, frases del tutor ni suscripciones.
- **Errores:** ninguna acción falla en silencio; los mensajes salen en tu idioma y son claros. «Sin conexión» se distingue de «GitHub pidió esperar» y de «GitHub no responde».
- **Avisos:** salen de uno en uno, y ⟳ confirma «Sincronizado ✓».
- **«Salir»:** no deja en el dispositivo el calendario, el audio descargado ni la cola.
- **Audio sin conexión:** el descargado ya no se borra con cada actualización de la app.
- **Retos y duelos:** una semana sin práctica de nadie ya no cuenta como duelo empatado.
- **Retos, uno por día:** cada tipo de reto se puede enviar una vez al día a la otra persona; después el botón queda «enviado hoy ✓». La lista muestra solo los activos y los cumplidos hoy, sin repetidos ni vencidos.
- **Racha:** el resumen de la primera lección del día ya no repite la racha que enseguida muestra la pantalla grande.
- **Preguntar por chat:** en la hoja de cada frase, «💬 Preguntar por chat» abre el menú de compartir del teléfono (WhatsApp, Instagram…) con solo la palabra. En PC ofrece WhatsApp o copiarla. Ya no hay chat dentro de la app: la pestaña «Preguntas» del tutor solo aparece si quedan preguntas viejas sin responder.
- **Sin «Quitar de mi estudio»:** las frases ya quitadas siguen en Frases › Quitadas, con «Volver a estudiarla».
- **Ajustes de pantalla:** la unidad actual se puede cerrar en la ruta; el foco del teclado se ve en fondo claro; la etiqueta de registro tiene contraste suficiente.

**Sonidos, animaciones y sincronización visible (diciembre)**:
- **Sonidos** (`web/fx.js`, sintetizados con Web Audio, sin archivos): acierto, error, fin de lección o juego, racha, logro, fichas del repaso, reacciones y los últimos 5 s del contrarreloj. Se apagan en Perfil › Tema y sonido, por dispositivo. En Android, el error también vibra.
- **Animaciones** (sin animación si el sistema pide reducir el movimiento):
  - la barra de la lección crece paso a paso y el +XP salta al sumar;
  - la respuesta entra desde abajo y queda fija al pie de la pantalla, con la opción correcta que late y la equivocada que tiembla;
  - el resumen trae confeti, el XP contando, tarjetas de XP, aciertos y tiempo, y la meta del día en palabras;
  - las hojas entran solo al abrirse;
  - los botones se hunden al tocarlos;
  - el emoji de la reacción sube.
- **Sincronización:**
  - un punto naranja en ⟳ avisa si hay cambios sin subir, y Perfil lo dice en palabras;
  - al volver la conexión se sube solo;
  - tras un choque entre dispositivos espera un poco antes de reintentar.
- **Versión nueva:** la app la busca al volver a abrirla. Si no hay nada a medias, se recarga sola; si no, aparece «✨ Versión nueva · Actualizar». El service worker ya no mezcla archivos de dos versiones.
- **El otro, en su día:** «Hoy ya practicó» y la racha se calculan con la zona horaria de esa persona. Una racha perdida ya no se sigue viendo hasta que vuelva a abrir la app.
- **XP de la semana en el panel del tutor:** suma todos los dispositivos (antes, si practicaba en el teléfono y el iPad el mismo día, salía de menos).
- **Textos:** «Vas ganando tú» y «Prowadzisz» (antes «Va ganando Tú»), «nivel 4».
- **Diálogos con las ediciones del tutor:** el juego de roles, «Escuchar el diálogo», el juego «Completa el diálogo» y la hoja de la lección usan la línea editada por el tutor y no muestran las líneas ocultas o eliminadas.
  - Antes salía el texto original: Aarón cambió «Andrés» por «Karolina» y grabó así, y Karolina seguía leyendo «Andrés» con la grabación diciendo «Karolina».
- **Docker en casa:** plan por fases en [`docs/roadmap-docker.md`](docs/roadmap-docker.md) (solo planificación).

**Revisión completa con pruebas automáticas (diciembre)**:
- **Prueba del «veneno»** (`test_f18`): cada campo editable del contenido base se cambia por `RAW·clave`, y el valor real solo vuelve por las ediciones del tutor; lo eliminado dice `DEL·clave` y lo oculto `HID·clave`.
  - Recorre los dos perfiles: todas las lecciones (con y sin teclado), diálogos, repasos, favoritas, frases, hojas, todos los juegos, Juntos, Perfil y el panel del tutor con todos sus filtros y hojas.
  - Un observador revisa cada texto que aparece. Falla si sale algo crudo, eliminado, oculto fuera de «Quitadas», `undefined`, `NaN`, `null` o un `{marcador}`.
  - Con `PB_DATA=<clon>` hace lo mismo con los datos reales, sin veneno.
- **En vivo** (`test_f19`): el tutor edita, oculta, elimina, agrega frases y responde en su dispositivo mientras la estudiante tiene la app abierta. Después de sincronizar, sin recargar, todo lo que ella ve tiene que estar al día, y al revés.
- **El recorrido de todos los botones** (`test_f14`) también revisa el texto de cada pantalla y compara la página entera.
- **Lo que encontraron y se arregló:**
  - el ejemplo editado por el tutor nunca se aplicaba;
  - una edición propia del estudiante borraba las correcciones del tutor en los otros campos (ahora se aplican campo por campo, y «volver al original» vuelve a la versión del tutor);
  - la nota y el ejemplo no se podían vaciar;
  - las favoritas mostraban frases ocultas o eliminadas por el tutor y el número no coincidía con la lista;
  - en el panel del tutor, «Difíciles» y «Qué grabar primero» incluían frases ocultas o eliminadas;
  - cachés que no se enteraban de los cambios: al volver a estudiar una frase, o al ocultar una que ya tenía entrada, juegos y repasos seguían con la lista vieja; si el tutor ocultaba la frase del día, seguía saliendo; una frase del tutor editada podía quedar con el texto viejo;
  - se podía empezar un juego sin frases suficientes;
  - «Invalid Date» en preguntas sin fecha;
  - textos: «Racha de 1 días», «Mejor racha: 1 días», «no perder tus 1 días», «Hay 1 grabaciones»;
  - historial del duelo: «Semana 2026-W49: ganó Tú» ahora dice «Semana del 30 nov – 6 dic: ganaste tú»;
  - botones «Cerrar» repetidos en las hojas de la racha, de «¿Salir de la lección?» y de «Salir»;
  - guardar una edición con el texto vacío, o con un doble toque, ya no hace cosas raras.

**Juntos al día y pantallas que se actualizan solas (diciembre, reporte de Aarón)**:
- **Juntos, el duelo y el panel «Estudiante» del tutor** se actualizan solos al terminar cada sincronización.
  - Antes los datos del otro llegaban, pero la pantalla no se volvía a pintar: salía «todavía sin datos» y Karolina con 0 XP hasta tocar otra pestaña.
- **Lo último que se sabe del otro queda guardado en el dispositivo:** su resumen y, para el tutor, el progreso del estudiante.
  - Al abrir la app se ve enseguida, aunque la red tarde.
  - Se borra al salir y al cambiar de perfil o de repo.
- **La racha y la meta de arriba** también se actualizan solas con lo practicado en otro dispositivo.
- **«Sincronizar ahora»** con otra sincronización ya en curso espera una vuelta nueva. Antes podía decir «Sincronizado ✓» con lo que la otra había leído antes del toque.
- **Sin repintados de fondo innecesarios:**
  - el calendario repintaba la pantalla entera en cada sincronización (cada 2 minutos), también en medio de una lección: se rehacía la pregunta y se perdía el foco;
  - ahora lo que llega de fondo no interrumpe una lección ni lo que se está escribiendo, y si no cambió nada la página no se toca.
- **Pruebas** (`test_f19`):
  - simula una red lenta (cada lectura tarda) y revisa que la pantalla cambie sin tocar nada;
  - al abrir la app con la red tardando 2,5 s, lo último de Karolina tiene que verse igual;
  - toca «Sincronizar ahora» a mitad de otra sincronización;
  - revisa que una sincronización sin cambios, o un cambio del calendario en medio de una lección, no rehaga la pantalla.
  - Cada una se comprobó con el error de vuelta: falla con el código anterior.
- **Prueba de rendimiento** (`test_f2`): mide por separado el pintado (límite de 20 ms con la CPU 4 veces más lenta) y el diseño de la pantalla nueva (40 ms).
  - Antes, en el ciclo de medición, cada pintado cargaba también el diseño de la pantalla anterior, y Perfil rozaba el límite según la carga de la máquina.
  - Mediana de 9; si algo pasa del límite se mide otra vez. Comparado con el commit anterior, la app tarda lo mismo.

**Segunda pasada de errores (diciembre): correcciones, avisos de error, recordatorios y fechas difíciles**:
- **Correcciones del tutor y de la estudiante, campo por campo:**
  - cada corrección guarda solo los campos que se cambiaron, cada uno con su hora;
  - antes copiaba todos los campos con la hora nueva: si el tutor cambiaba solo la nota, su traducción vieja tapaba la que la estudiante había corregido después, y desde un dispositivo sin la última sincronización se borraba lo que el otro dispositivo había cambiado;
  - entre los dispositivos de una persona se juntan campo por campo, y «volver al original» se respeta aunque después se corrija otro campo;
  - guardar sin cambiar nada ya no crea ni borra una corrección, y «Aceptar» del tutor copia solo lo que la estudiante corrigió.
- **Cuando guardar algo directo falla** (frase o edición del tutor, ocultar, responder, reacción o reto), el aviso dice que no se guardó y que hay que intentarlo de nuevo. Antes mostraba el texto de la sincronización («se reintenta solo»), y no era cierto.
- **Recordatorios:**
  - en singular cuando toca: «Tu racha de 1 día», «1 favorita», «1 frase sin voz» (antes «1 días», «1 favoritas», «1 frases»); en polaco, las favoritas van como «etiqueta: n»;
  - «tu racha está en riesgo» solo si la racha sigue viva (antes podía avisar de una racha que ya se había perdido);
  - una zona horaria rota en un perfil no deja sin avisos a los demás.
- **«Navidad en dos países»:** en el curso de polaco, la frase tica de cada tradición ahora sale con las correcciones del tutor (antes mostraba el texto original aunque el tutor la hubiera cambiado o eliminado), y el 24 de diciembre las flechas vuelven a moverse. `test_f18` ahora recorre las 14 tradiciones.
- **Pruebas nuevas:**
  - `test_f20` (caos): cuatro dispositivos hacen cosas al azar con la red fallando, y al final todo coincide;
  - `test_f21`: correcciones campo por campo (cada caso falla con el código anterior);
  - `test_f22`: reloj simulado de tres semanas en diciembre, en el fin de año (2026 tiene semana 53) y en los dos cambios de horario de Polonia. Rachas, protectores, lo que ve el otro y duelos salen bien en todos.

**Regalos programados** (`web/gift.js`):
- Un mensaje sorpresa de una persona para la otra, que aparece a la hora elegida: pantalla completa con una caja para abrir, música (cajita de música o un instrumento que se ve tocar, según el regalo), confeti y la carta en uno o en los dos idiomas.
- El mensaje vive en el repo de datos (`gifts/`), no en el código, y no se descarga antes de la hora. Hasta entonces la app no da ninguna pista, tampoco en el teléfono de quien lo mandó.
- Después queda una tarjeta en Juntos para verlo otra vez, y quien lo mandó ve cuándo se abrió. Prueba: `test_f23`.

Cómo está hecho todo: [`docs/estructura.md`](docs/estructura.md).

## Desarrollo

```
cd tools
npm install
npm test          # Playwright con GitHub simulado (F0 a F23) y pruebas de Python de la ruta y la importación
PB_DATA=../../puente-box-data node test_f18.mjs   # el recorrido completo con los datos reales (no escribe nada)
PB_DATA=../../puente-box-data node test_f14.mjs   # recorre todos los botones con una copia de los datos reales (no escribe nada)
python3 icon.py   # regenera los íconos
```

El deploy lo hace `.github/workflows/pages.yml` en cada push a `main`; estampa la versión de la caché con el SHA del commit.
