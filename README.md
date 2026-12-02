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

## Primer uso (Aaron)

1. Repo de datos **privado** creado (`MarvinCG/puente-box-data`).
2. Token *fine-grained* con acceso **solo** a ese repo y permiso **Contents: Read and write** ([guía oficial](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)).
3. Abre la web › «Preparar el repo de datos (Aaron)» › pega repo y token › «Revisar y preparar». La app crea los archivos que falten (nunca sobrescribe) y genera **un enlace por persona**.
4. Abre tu enlace en cada dispositivo tuyo y envíale a Karolina el suyo por un canal privado.

Cada enlace lleva el token en el `#` (el navegador nunca lo envía al servidor). Si uno se filtra: revoca el token en GitHub, crea otro y, en Perfil › «Repo de datos y enlaces», pégalo para generar enlaces nuevos.

## Estructura del repo de datos

```
profiles.json                      perfiles, idioma y roles por curso (lo edita Aaron)
users/<perfil>/progress.json       progreso del perfil (se fusiona entre sus dispositivos)
users/<perfil>/summary.json        resumen que ve el otro
courses/<pl|tico>/words.json, edits.json, voice.json, img.json, asks.json
social/duels.json, challenges.json, reactions.json
push/<perfil>.json                 Web Push y horarios de recordatorio
```

Perfiles: `aaron` (aprende polaco, enseña español; administra) y `karolina` (aprende español, enseña polaco).

## Desarrollo

```
cd tools
npm install
npm test          # Playwright con GitHub simulado; nada sale de la máquina
python3 icon.py   # regenera los íconos
```

El deploy lo hace `.github/workflows/pages.yml` en cada push a `main`; estampa la versión de la caché con el SHA del commit.
