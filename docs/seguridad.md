# Revisión de seguridad (F7)

Alcance: la app (`web/`), la sincronización con el repo de datos, los recordatorios (GitHub Actions) y los scripts de importación. Lo comprueba `tools/test_f7.mjs` (sección 3) junto con las pruebas de F0–F6.

## Modelo

- Una sola app entre dos personas, sin servidor: GitHub Pages sirve la app (repo **público**, sin datos) y un repo **privado** guarda los datos. No hay datos sensibles; quien tiene el enlace de vinculación puede leer y escribir todo el repo de datos.
- El token es *fine-grained*, con acceso **solo** al repo de datos y permiso Contents de lectura y escritura ([guía oficial](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)). Si se filtra, no da acceso a ningún otro repo ni a la cuenta.

## Revisado

| Tema | Estado |
|---|---|
| Token en el repo público o en commits | ✅ No está. La prueba busca patrones `github_pat_` y `ghp_` en todo lo que se publica. |
| Token en la barra de direcciones | ✅ El código va en el `#` (el navegador no lo envía al servidor) y la app lo borra al conectarse. |
| Token en pantalla | ✅ Solo aparece si Aarón abre «Repo de datos y enlaces». Karolina no lo ve nunca. |
| Repo de datos público por error | ✅ «Preparar» rechaza un repo público. |
| XSS (nombres, preguntas, respuestas, frases del tutor, ediciones, reacciones, retos, resúmenes) | ✅ Todo pasa por `esc()` antes de pintarse. La prueba siembra `<img onerror>` en cada lugar y comprueba que se muestra como texto. |
| Política de seguridad de contenido (CSP) | ✅ Nueva en F7: `script-src 'self'` (el script en línea de `index.html` se pasó a `app.js`); solo se conecta con `api.github.com` y `api.languagetool.org`; `object-src`, `base-uri` y `form-action` en `'none'`. La prueba verifica que nada de la app quede bloqueado. Los atributos `style=""` necesitan `'unsafe-inline'` en `style-src`. |
| Referer | ✅ `no-referrer`: los enlaces externos (documentación, LanguageTool) no reciben la URL de la app. |
| Caché sin conexión | ✅ El service worker guarda solo archivos de la app; nunca las respuestas de la API, que traen los datos. |
| Datos de otro perfil en el mismo navegador | ✅ Un navegador = un perfil: si se abre el enlace de otro perfil, el progreso local empieza de cero. Si otra pestaña cambia de perfil, esta se recarga. |
| Claves de los recordatorios | ✅ Las claves VAPID se generan en el navegador de Aarón. La pública va al repo de datos; la privada solo se muestra para copiarla a GitHub Secrets y no se guarda en ningún archivo. La tarea programada vive en el repo de datos privado, entra con el token automático de GitHub (solo ese repo, solo mientras corre) y lee el secreto `VAPID_PRIVATE`; sin él, termina sin hacer nada. |
| Avisos (Web Push) | ✅ El contenido va cifrado (`aes128gcm`) y firmado con VAPID. Las suscripciones vencidas (404/410) se quitan solas. |
| Importación desde las apps viejas | ✅ Se leyó desde clones sin permiso de escritura y sin dirección de push. Los scripts solo escriben en Puente Box y en su repo de datos. |
| Servicios externos | LanguageTool recibe solo el texto que el tutor manda a revisar. Fuera de eso, la app solo habla con GitHub. |

## Riesgos que quedan (aceptados)

1. **Quien tenga un enlace de vinculación tiene acceso completo al repo de datos.** Mitigación: compartirlos solo por un canal privado; si uno se filtra, revocar el token en GitHub, crear otro y generar enlaces nuevos (Perfil › «Repo de datos y enlaces»).
2. **El token vive en `localStorage`** de cada dispositivo. Un script malicioso en la misma página podría leerlo; la CSP y el escapado de todo el texto reducen ese riesgo.
3. **Vencimiento del token:** los tokens *fine-grained* vencen (el máximo es un año). Cuando venza, la app muestra «GitHub rechazó el token» y hay que crear uno nuevo y generar enlaces nuevos. También hay que actualizar el secreto `DATA_TOKEN` de las Actions.
