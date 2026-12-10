/* Caché sin conexión de Puente Box. El build reemplaza VERSION con el SHA del commit. */
const VERSION = 'pb-dev';
/* emojis, íconos y audio generado: caché aparte que sobrevive a las actualizaciones de la app; el build le pone la huella
   de esos archivos, así cambia solo si cambian ellos (y lo descargado sin conexión no se pierde en cada versión) */
const MEDIA = 'pb-media-dev';
const CORE = ['./', 'index.html', 'style.css', 'app.js', 'learn.js', 'teach.js', 'social.js', 'gift.js', 'push.js', 'games.js', 'calendar.js', 'recorder.js', 'vendor/lame.min.js', 'mp3worker.js', 'fx.js', 'sync.js', 'data-pl.js', 'data-tico.js', 'audio-hd-pl.js', 'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];
/* «reload»: la versión nueva se guarda con archivos recién bajados, nunca con copias viejas de la caché HTTP del navegador */
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== MEDIA && k !== 'pb-meta').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // API de GitHub: siempre en vivo
  if (/\/(e|icons|a)\//.test(u.pathname)) {   // emojis, íconos y audios generados: primero la caché
    e.respondWith(caches.open(MEDIA).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  /* archivos de la app: primero la red para que lleguen las actualizaciones; la caché cuando no hay conexión.
     «no-cache» revalida con el servidor (304 si no cambió): sin eso, la caché HTTP (10 min en GitHub Pages) podía
     mezclar archivos de dos versiones justo después de publicar */
  const fresh = e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(fetch(fresh).then(n => { if (n.ok) { const copy = n.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return n; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

/* recordatorios (Web Push): el aviso lo manda la tarea programada de GitHub Actions (tools/push.mjs) */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  /* solo se muestra si va dirigido al perfil conectado en este navegador (nunca los avisos de la otra persona) */
  e.waitUntil((async () => {
    let me = null; try { const r = await (await caches.open('pb-meta')).match('__me'); me = r ? await r.text() : null; } catch (x) {}
    if (d.p && me && d.p !== me) return;
    await self.registration.showNotification(d.title || 'Puente Box', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'pb', data: { url: d.url || './' } });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.focus(); return w.navigate ? w.navigate(url) : null; } return self.clients.openWindow(url); }));
});
