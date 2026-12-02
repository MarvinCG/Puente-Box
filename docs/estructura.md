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
| `push.js` | **Push**: configuración de recordatorios y suscripción Web Push. |
| `games.js` | **Games**: los 11 juegos. |
| `recorder.js` | Grabación con el micrófono y conversión a MP3 (carga `vendor/lame.min.js` solo al grabar). |
| `app.js` | El armazón: perfiles, enlace personal, inicio, selector de curso, Perfil, dispositivos conectados, tema. Une todos los módulos con un objeto `ctx` común. |
| `sw.js` | Service worker. Los archivos de la app van primero por red; emojis, íconos y audio van primero por caché. También recibe los avisos. |
| `style.css` | Estilos, incluidos el diseño ancho (tablet y PC) y el modo oscuro. |

### Cómo se pinta la pantalla
`app.js › render()` arma cuatro partes (barra superior, vista, pestañas y hoja) y solo reemplaza las que cambiaron. La vista la produce el módulo del modo activo: `Learn.html()` o `Teach.html()`. Los botones llevan `data-a="acción"` y un solo escuchador por tipo de evento las reparte.

### Cómo se sincroniza
- Cada cambio guarda en el dispositivo al instante. A los 20 s sube al repo, y también al ocultar la app y cada 2 minutos si está abierta.
- Cada perfil escribe solo en sus archivos. Si dos dispositivos del mismo perfil chocan, se fusiona:
  - **Tarjetas:** gana la más avanzada.
  - **Favoritas, ediciones, lecciones y dispositivos:** gana el cambio más reciente.
  - **XP y días:** se guardan por dispositivo y se suman.
- `summary.json` es el resumen que ve la otra persona en Juntos y en los recordatorios.

## Repo de datos

```
profiles.json                     perfiles, idioma y roles
users/<perfil>/progress.json      progreso (tarjetas, XP por dispositivo, dispositivos, logros…)
users/<perfil>/summary.json       resumen para la otra persona
courses/<pl|tico>/                words, edits, asks, voice.json + voice/*.mp3, img.json + img/*.jpg
social/                           duels, challenges, reactions
push/<perfil>.json, vapid.json, state.json   recordatorios
```

## Dispositivos conectados
- Cada navegador y cada app instalada tienen su propio identificador. En el iPad, Safari y la app de la pantalla de inicio cuentan como dos.
- En `progress.json › devs` se guardan el sistema, el navegador, el nombre elegido y el último uso de cada uno.
- En Perfil › Sincronización › «Ver dispositivos» se pueden renombrar y quitar, incluso todos los que no se usan hace más de 30 días de una vez.
- Quitar uno lo marca como quitado (y así se entera el resto de dispositivos) y borra su suscripción a recordatorios. Su XP se conserva.
- Si ese dispositivo se vuelve a abrir, aparece otra vez.

## Herramientas (`tools/`)
- **Importación de contenido:** `import_content.py`, `prep.py` e `import_data.py`.
- **Voz polaca:** `piper_audio.py`.
- **Envío de recordatorios:** `push.mjs`.
- **Pruebas:** `test_f0.mjs` … `test_f8.mjs` (Playwright, con un GitHub simulado) y `test_f1.py`.
