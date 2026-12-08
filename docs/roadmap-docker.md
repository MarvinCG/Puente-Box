# Roadmap: Puente Box en Docker en casa

Este documento es **solo planificación**: hoy no se cambia nada de la arquitectura. Puente Box sigue en GitHub Pages con el repo de datos privado. Cada fase se hace por separado, cuando Aarón la pida, y cierra con pruebas y una verificación real, igual que las fases F0–F7.

## Por qué y qué cambia

**Hoy:**
- La app es estática (GitHub Pages).
- La base de datos es el repo privado `puente-box-data`, al que se accede con la Contents API.
- Los recordatorios salen de una tarea programada de GitHub Actions.

**En casa, con Docker:**
- Un solo servicio sirve la app y una API propia; los datos quedan en un volumen local.
- Se gana:
  - control y privacidad;
  - sin límite de 5000 solicitudes por hora, así que el avance del otro se puede ver en vivo y no cada 2 minutos;
  - recordatorios a la hora exacta;
  - la clave privada VAPID queda en un secreto de Docker y nunca en un repo, lo que resuelve el bloqueo pendiente;
  - un token por dispositivo, que se puede revocar.
- Se pierde, o hay que cuidar:
  - **Disponibilidad:** si la máquina está apagada, nadie sincroniza. La app sigue funcionando sin conexión y sube al volver, pero Karolina está 7 horas adelante y estudia cuando Aarón duerme.
  - **HTTPS obligatorio:** el service worker, el micrófono, Web Push y compartir solo funcionan en un contexto seguro: https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts/features_restricted_to_secure_contexts. Entrar por `http://192.168.x.x` desde el teléfono o el iPad rompe todo eso.
  - **Respaldos:** pasan a ser responsabilidad nuestra.

## Dónde correrlo

- **Recomendado:** el servidor Ubuntu 24.04 de la casa. Está siempre encendido y con 16 GB alcanza de sobra; la app con la API usa menos de 100 MB de RAM.
- **No recomendado:** la PC de escritorio, que se apaga o suspende.
- **Ojo:** el servidor va por Wi-Fi. Si se puede, conviene cable. Una caída del Wi-Fi corta la sincronización hasta que vuelve (no se pierde nada).

## Cómo se entra desde fuera de la casa (y desde Polonia)

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| **Tailscale Serve** (recomendado para empezar) | `tailscale serve --bg 8080` → `https://<máquina>.<tailnet>.ts.net` con certificado válido | Privado: solo dispositivos del tailnet; HTTPS automático; ya se usa Tailscale | Karolina instala Tailscale y se le comparte la máquina |
| Tailscale Funnel | La misma URL, pero pública en internet | Karolina no instala nada | Queda expuesto a internet: la API tiene que estar bien protegida con tokens |
| Dominio propio + Cloudflare Tunnel o Caddy | URL propia | URL bonita | Hay que comprar un dominio y configurar más |

Docs:
- Serve: https://tailscale.com/docs/features/tailscale-serve
- Funnel: https://tailscale.com/docs/features/tailscale-funnel
- Certificados HTTPS: https://tailscale.com/docs/how-to/set-up-https-certificates
- Compartir una máquina: https://tailscale.com/kb/1084/sharing
- Guía de Tailscale para Docker: https://tailscale.com/docs/solutions/host-private-server-docker

**Cambiar de dirección es empezar de cero en cada dispositivo** (el almacenamiento del navegador es por dominio): hay que abrir un enlace nuevo. El progreso no se pierde porque vive en el servidor; solo hay que volver a descargar los audios.

## Fases

### D0 — Contenedor estático (½ día, sin cambiar la app)
- `Dockerfile` que sirve `web/` con un servidor estático pequeño, y `compose.yaml` con `restart: unless-stopped` y healthcheck.
- HTTPS con Tailscale Serve.
- La app sigue usando GitHub como base de datos: solo cambia de dónde se descarga.
- **Sirve para probar** en el dominio nuevo la instalación de la PWA, el micrófono y los recordatorios, antes de tocar los datos.
- **Lista cuando:** Aarón y Karolina abren la app por la URL `ts.net` en Android, el iPad y la PC, y graban y sincronizan como hoy.

### D1 — Capa de almacenamiento intercambiable (1–2 días)
- En `web/sync.js`, todo lo que hoy llama a la Contents API (`gh`, `getFile`, `getCached`, `putRaw`, `putBin`, `check`, `size`) pasa a un «driver» con la misma interfaz.
- Dos drivers:
  - `github`: el actual;
  - `local`: `fetch('/api/…')` al mismo origen.
- La fusión (`merge`, 409 → leer, fusionar y reintentar) no cambia: es lo más probado.
- Código de vinculación nuevo `#PBX2.{u: url, t: token, p: perfil}`; `PBX1` sigue funcionando.
- `sw.js`: no cachear nunca `/api/` (hoy cachea todo lo del mismo origen).
- CSP: `connect-src 'self'` alcanza para el driver local.
- **Lista cuando:** todas las pruebas pasan con los dos drivers, usando el GitHub falso de las pruebas y un servidor local de prueba.

### D2 — API propia con los mismos archivos (2–3 días)
- **Servidor:** Node 22 sin dependencias pesadas (`node:http` + `fs`), que sirve la app y `/api/files/<ruta>`.
- **Mismo comportamiento que la Contents API:**
  - `GET` con `ETag` y 304;
  - `PUT` con `sha` y 409 si cambió;
  - `DELETE`.
- **Datos:** la misma estructura de carpetas que `puente-box-data` (sección 4 del doc del proyecto) en un volumen `/data`. La migración consiste en copiar el clon.
- **Historial:** cada escritura hace un commit en un repo git local dentro del volumen, como hoy, así se puede ver y deshacer.
- **Acceso:**
  - un token por dispositivo, guardado con hash en el servidor;
  - Aarón crea y revoca tokens desde Perfil, junto a la lista de dispositivos;
  - tamaño máximo por archivo y límite de solicitudes por token.
- **Lista cuando:** los dos perfiles sincronizan contra el contenedor en Android, el iPad y la PC; con dos dispositivos a la vez no se pierde nada; y las pruebas de `test_f15` pasan contra el servidor real.

### D3 — Recordatorios desde el contenedor (1 día)
- `tools/push.mjs` pasa a ser un módulo del servidor, con un temporizador interno cada 5–15 minutos, sin GitHub Actions.
- Claves VAPID en un secreto de Docker: https://docs.docker.com/compose/how-tos/use-secrets/
- Las suscripciones se registran con `POST /api/push`, en lugar de escribir `push/<perfil>.json` desde el navegador.
- Se mantiene la regla de no mezclar: cada aviso lleva el perfil y el service worker lo filtra.
- **Lista cuando:** llegan a la hora elegida en Android, la PC y el iPad (iOS 16.4 o posterior, con la app en la pantalla de inicio).

### D4 — En vivo (1 día)
- Server-Sent Events (`/api/events`) para avisar al instante de:
  - reto o reacción nueva;
  - cambio en el resumen del otro;
  - evento nuevo en el calendario;
  - grabación o frase nueva del tutor.
- Si la conexión se corta, se vuelve a la lectura periódica.
- Docs: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events
- **Lista cuando:** un reto enviado desde un teléfono aparece en el otro en menos de 2 segundos.

### D5 — Respaldo, actualización y monitoreo (1 día)
- **Respaldo:**
  - cada noche, `git push` del volumen a `puente-box-data` en GitHub, que queda como copia fuera de casa;
  - opcionalmente, una copia cifrada aparte.
  - Se practica restaurar desde cero.
- **Actualizar:**
  - GitHub Actions construye la imagen y la publica en GHCR: https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
  - En el servidor, `docker compose pull && docker compose up -d`, a mano o con un temporizador de systemd.
- **Monitoreo:** si el healthcheck falla, aviso al teléfono (por ejemplo con ntfy).
- **Lista cuando:** se borra el volumen de prueba, se restaura del respaldo y la app sigue igual.

### D6 — Opcional: servicios propios
- **LanguageTool local** para revisar las frases nuevas sin depender de `api.languagetool.org`: https://dev.languagetool.org/http-server. Necesita 1–2 GB de RAM.
- **Voz generada** del polaco (Piper) en una etapa de construcción de la imagen, con caché, en lugar del paso de GitHub Actions.

## El cambio de verdad (cuando D0–D5 estén listas)

1. Congelar escrituras en GitHub: avisar y esperar a que los dos sincronicen.
2. Copiar `puente-box-data` al volumen y revisar los conteos con un script.
3. Generar los enlaces `PBX2` y abrirlos en cada dispositivo.
4. La versión de GitHub Pages muestra un aviso con el enlace nuevo, como el plan de retiro de las apps viejas. Desde ahí, el repo de GitHub queda solo como respaldo nocturno, sin escrituras desde la app, para no tener dos fuentes de verdad.
5. **Vuelta atrás:** reabrir los enlaces `PBX1`. El repo de GitHub tiene la copia de la última noche.

## Decisiones pendientes para Aarón

- La máquina: el servidor de casa (recomendado) o la PC.
- El acceso de Karolina: Tailscale Serve compartiendo la máquina (recomendado) o Funnel.
- Si GitHub queda como respaldo nocturno (recomendado) o se usa otro.
- Si se hace D4 (en vivo) antes o después de los recordatorios.
