(function () {
'use strict';
/* Puente Box — recordatorios (Fase 5). Web Push desde la PWA: https://developer.mozilla.org/es/docs/Web/API/Push_API
   - Las suscripciones y los horarios de cada perfil van en push/<perfil>.json del repo de datos.
   - La clave pública VAPID está en push/vapid.json; la privada SOLO en GitHub Secrets (la genera aquí Aarón, una vez).
   - Una tarea programada de GitHub Actions (tools/push.mjs) envía los avisos cada hora a quien le toque.
   - iPhone/iPad: solo con la app en la pantalla de inicio (iOS 16.4+), y el permiso se pide tras un toque:
     https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ */
let X = null;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LT = {
es: {
 title: 'Recordatorios', sub: 'Un aviso al día como máximo por curso (los retos llegan aparte). Elige días y hora; llegan aproximados (pueden atrasarse unos minutos).',
 on: 'Activar en este dispositivo', onOk: 'Recordatorios activos en este dispositivo.', denied: 'El permiso de notificaciones está bloqueado. Actívalo en los ajustes del navegador.', unsupported: 'Este navegador no admite notificaciones push.',
 ios: 'En iPhone o iPad: primero agrega la app a la pantalla de inicio (Safari › Compartir ⬆️ › «Añadir a pantalla de inicio») y ábrela desde ahí. Después activa los recordatorios.',
 nokey: 'Falta preparar las claves de los recordatorios (Aarón, en Perfil › «Claves de recordatorios»).', hour: 'Hora', pause: 'Pausar todos', paused: 'En pausa', saved: 'Guardado.', devs: 'Dispositivos con avisos: {n}', test: 'Esto es una prueba de Puente Box.',
 days: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], o_learn: 'Aprendiendo {c}', o_teach: 'Enseñando {c}', c_pl: 'polaco', c_tico: 'español', last: 'Último envío programado: {t}', lastOld: '⚠️ La tarea de recordatorios no corre desde {t}. GitHub la desactiva tras 60 días sin actividad en el repo: entra a Actions › «Recordatorios» y actívala.', lastNever: 'La tarea de recordatorios todavía no ha corrido.',
 keyT: 'Claves de recordatorios', keySub: 'Se hace una sola vez. La clave pública se guarda en el repo de datos; la privada va SOLO en GitHub Secrets del repo de datos.', bnT: '¿Activo los recordatorios en este dispositivo?', bnS: 'Un aviso al día a la hora que elijas, para tu racha y lo que te toque como tutor. Solo te llegan los tuyos. Los cambias en Perfil.', bnOn: 'Activar', bnNo: 'Ahora no', bnIos: 'Para recibir recordatorios en el iPhone o iPad, agrega Puente Box a la pantalla de inicio (Compartir › Agregar a inicio) y ábrela desde ahí.', keyGen: 'Generar claves', keyHave: 'Claves listas (pública guardada).', keyPriv: 'Clave privada: cópiala ahora en GitHub › puente-box-data › Settings › Secrets and variables › Actions › «New repository secret», con el nombre VAPID_PRIVATE. No se vuelve a mostrar. Es el único paso en GitHub.', copy: 'Copiar', copied: 'Copiado', keyRegen: 'Generar otras claves (habrá que activar los avisos de nuevo)'
},
pl: {
 title: 'Przypomnienia', sub: 'Najwyżej jedno przypomnienie dziennie na kurs (wyzwania przychodzą osobno). Wybierz dni i godzinę; przychodzą w przybliżeniu (mogą się spóźnić kilka minut).',
 on: 'Włącz na tym urządzeniu', onOk: 'Przypomnienia działają na tym urządzeniu.', denied: 'Powiadomienia są zablokowane. Włącz je w ustawieniach przeglądarki.', unsupported: 'Ta przeglądarka nie obsługuje powiadomień push.',
 ios: 'Na iPhonie lub iPadzie: najpierw dodaj aplikację do ekranu początkowego (Safari › Udostępnij ⬆️ › „Do ekranu początkowego”) i otwórz ją stamtąd. Potem włącz przypomnienia.',
 nokey: 'Klucze przypomnień nie są jeszcze przygotowane (Aaron, w Profil › „Klucze przypomnień”).', hour: 'Godzina', pause: 'Wstrzymaj wszystkie', paused: 'Wstrzymane', saved: 'Zapisano.', devs: 'Urządzenia z przypomnieniami: {n}', test: 'To jest test Puente Box.',
 days: ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'], o_learn: 'Nauka: {c}', o_teach: 'Uczenie: {c}', c_pl: 'polski', c_tico: 'hiszpański', last: 'Ostatnie zaplanowane wysłanie: {t}', lastOld: '⚠️ Zadanie przypomnień nie działa od {t}. GitHub wyłącza je po 60 dniach bez aktywności w repozytorium: wejdź w Actions › „Recordatorios” i włącz je.', lastNever: 'Zadanie przypomnień jeszcze nie działało.',
 keyT: 'Klucze przypomnień', keySub: 'Robi się to raz. Klucz publiczny zapisuje się w repozytorium danych; prywatny trafia TYLKO do GitHub Secrets repozytorium danych.', bnT: 'Włączyć przypomnienia na tym urządzeniu?', bnS: 'Jedno przypomnienie dziennie o wybranej godzinie: o serii i o tym, co masz do zrobienia jako nauczycielka. Dostajesz tylko swoje. Zmienisz to w Profilu.', bnOn: 'Włącz', bnNo: 'Nie teraz', bnIos: 'Aby dostawać przypomnienia na iPhonie lub iPadzie, dodaj Puente Box do ekranu początkowego (Udostępnij › Do ekranu początkowego) i otwieraj stamtąd.', keyGen: 'Wygeneruj klucze', keyHave: 'Klucze gotowe (publiczny zapisany).', keyPriv: 'Klucz prywatny: skopiuj go teraz do GitHub › puente-box-data › Settings › Secrets and variables › Actions › „New repository secret” pod nazwą VAPID_PRIVATE. Nie pokaże się ponownie. To jedyny krok na GitHubie.', copy: 'Kopiuj', copied: 'Skopiowano', keyRegen: 'Wygeneruj nowe klucze (trzeba będzie ponownie włączyć przypomnienia)'
}};
const t = (k, p) => { const D = LT[X.lang()] || LT.es; let s = (p && p.n != null && D[k + PBF(X.lang(), p.n)]) || D[k]; if (s == null) s = LT.es[k] || k; if (p && typeof s === 'string') for (const x in p) s = s.split('{' + x + '}').join(p[x]); return s; };
const PV = { data: null, vapid: undefined, state: null, msg: '', priv: '' };
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const isIOS = () => /iPad|iPhone/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const path = () => `push/${X.me().id}.json`;
const blank = () => ({ v: 1, subs: [], times: {}, tz: '', lang: {}, pause: false });

async function load() {
  if (!PBSync.conf()) return;
  try {
    const [d, v, s] = await Promise.all([PBSync.readJSON(path()), PBSync.readJSON('push/vapid.json'), PBSync.readJSON('push/state.json')]);
    PV.data = Object.assign(blank(), d || {}); PV.vapid = v && v.pub ? v.pub : null; PV.state = s || null;
  } catch (e) { PV.msg = e.message; }
  (X.bg || X.render)();   /* llega de fondo: no rehace una lección ni lo que se está escribiendo */
}
async function save(fn) {
  const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || '';
  const d = await PBSync.update(path(), x => { const cur = Object.assign(blank(), x); Object.assign(x, cur); fn(x); x.tz = tz; x.lang = x.lang || {}; X.myOpts().forEach(o => { x.lang[o.id] = X.langFor ? X.langFor(o) : X.lang(); }); x.t = Date.now(); }, 'recordatorios de ' + X.me().id, blank());
  PV.data = d; return d;
}
const defTime = o => ({ on: true, h: o.r === 'learn' ? 19 : 20, days: [0, 1, 2, 3, 4, 5, 6] });
function card() {
  if (!X.me()) return '';
  if (PV.data === null && !PV.loading) { PV.loading = true; load().finally(() => { PV.loading = false; }); }
  const d = PV.data || blank(), opts = X.myOpts(), perm = 'Notification' in window ? Notification.permission : 'denied';
  const devHas = d.subs.some(s => s.dev === X.S().dev);
  let act = '';
  if (!supported() && !(isIOS() && !standalone())) act = `<p class="small">${esc(t('unsupported'))}</p>`;
  else if (isIOS() && !standalone()) act = `<p class="small">📲 ${esc(t('ios'))}</p>`;
  else if (PV.vapid === null) act = `<p class="small">${esc(t('nokey'))}</p>`;
  else if (perm === 'denied') act = `<p class="small">${esc(t('denied'))}</p>`;
  else act = devHas ? `<p class="small">✅ ${esc(t('onOk'))}</p>` : `<button class="btn sm" data-a="pon" id="pon">🔔 ${esc(t('on'))}</button>`;
  const rows = opts.map(o => { const tm = Object.assign(defTime(o), d.times[o.id] || {});
    return `<div class="prow"><label class="pchk"><input type="checkbox" data-pk="${o.id}" ${tm.on ? 'checked' : ''}> ${esc(t('o_' + o.r, { c: t('c_' + o.c) }))}</label>
      <div class="pdays">${t('days').map((n, i) => `<button class="pday${tm.days.indexOf(i) >= 0 ? ' on' : ''}" data-a="pday" data-k="${o.id}" data-i="${i}" aria-pressed="${tm.days.indexOf(i) >= 0}">${esc(n)}</button>`).join('')}</div>
      <label class="small">${esc(t('hour'))} <select class="field sel" data-ph="${o.id}">${Array.from({ length: 17 }, (_, i) => i + 6).map(h => `<option value="${h}" ${tm.h === h ? 'selected' : ''}>${h}:00</option>`).join('')}</select></label></div>`; }).join('');
  const st = PV.state && PV.state.last, old = st && Date.now() - st > 2 * 864e5;
  const last = !st ? `<p class="small">${esc(t('lastNever'))}</p>` : old ? `<p class="fb warn small">${esc(t('lastOld', { t: new Date(st).toLocaleDateString() }))}</p>` : `<p class="small">${esc(t('last', { t: new Date(st).toLocaleString() }))}</p>`;
  return `<div class="card" id="pushcard"><h2>🔔 ${esc(t('title'))}</h2><p class="small">${esc(t('sub'))}</p>${act}${rows}
    <label class="pchk mt"><input type="checkbox" id="ppause" ${d.pause ? 'checked' : ''}> ${esc(t('pause'))}</label>
    <p class="small">${esc(t('devs', { n: d.subs.length }))}</p>${X.isAdmin && X.isAdmin() ? last : ''}${PV.msg ? `<p class="small">${esc(PV.msg)}</p>` : ''}</div>` + (X.isAdmin && X.isAdmin() ? keyCard() : '');
}
function keyCard() {
  return `<div class="card"><h2>🔑 ${esc(t('keyT'))}</h2><p class="small">${esc(t('keySub'))}</p>
    ${PV.vapid ? `<p class="small">✅ ${esc(t('keyHave'))}</p>` : ''}
    ${PV.priv ? `<div class="fb warn small"><p>${esc(t('keyPriv'))}</p><input class="field" readonly id="pvpriv" value="${esc(PV.priv)}"><button class="btn s sm mt" data-a="pcopy">${esc(t('copy'))}</button></div>` : ''}
    <button class="btn s sm mt" data-a="pkeys" id="pkeys">${esc(PV.vapid ? t('keyRegen') : t('keyGen'))}</button></div>`;
}
const A = {
  pon: async () => {
    if (PV.busy) return; PV.busy = true;   /* un doble toque no suscribe dos veces */
    try {
      if (await Notification.requestPermission() !== 'granted') { PV.msg = t('denied'); X.render(); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(PV.vapid) });
      const j = sub.toJSON(), dev = X.S().dev;
      await save(x => { x.subs = (x.subs || []).filter(s => s.endpoint !== j.endpoint && s.dev !== dev).concat([{ endpoint: j.endpoint, keys: j.keys, dev, n: X.devName(), t: Date.now() }]);
        X.myOpts().forEach(o => { if (!x.times[o.id]) x.times[o.id] = defTime(o); }); });
      try { reg.showNotification('Puente Box', { body: t('test'), icon: 'icons/icon-192.png', tag: 'pb-test' }); } catch (e) {}
      const me = X.me().id, others = Object.keys((X.profiles() || {}).profiles || {}).filter(q => q !== me);
      await stamp(me); await dropEndpoint(j.endpoint, others);
      PV.msg = ''; X.toast(t('onOk'));
    } catch (e) { PV.msg = e.message === 'offline' ? X.err('offline') : t('unsupported'); console.warn(e); }
    finally { PV.busy = false; }
    X.render();
  },
  pday: async d => { const i = Number(d.i), o = X.myOpts().find(x => x.id === d.k); await save(x => { const tm = x.times[d.k] = Object.assign(defTime(o), x.times[d.k] || {}); tm.days = tm.days.indexOf(i) >= 0 ? tm.days.filter(y => y !== i) : tm.days.concat([i]).sort(); }); X.render(); },
  pkeys: async () => {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const raw = await crypto.subtle.exportKey('raw', k.publicKey), jwk = await crypto.subtle.exportKey('jwk', k.privateKey);
    const pub = b64u(raw); PV.priv = jwk.d;
    await PBSync.update('push/vapid.json', x => { x.v = 1; x.pub = pub; x.t = Date.now(); }, 'clave pública VAPID', { v: 1 });
    PV.vapid = pub; X.render();
  },
  pask: () => { const L = X.L(); L.pushAsk = Date.now(); X.saveL(); X.render(); },
  pcopy: () => { const i = document.getElementById('pvpriv'); if (i) { navigator.clipboard.writeText(i.value).catch(() => {}); X.toast(t('copied')); } }
};
async function change(ev) {
  const el = ev.target;
  if (el.dataset && el.dataset.pk) { const k = el.dataset.pk, o = X.myOpts().find(x => x.id === k); await save(x => { x.times[k] = Object.assign(defTime(o), x.times[k] || {}, { on: el.checked }); }); X.toast(t('saved')); return true; }
  if (el.dataset && el.dataset.ph) { const k = el.dataset.ph, o = X.myOpts().find(x => x.id === k); await save(x => { x.times[k] = Object.assign(defTime(o), x.times[k] || {}, { h: Number(el.value) }); }); X.toast(t('saved')); return true; }
  if (el.id === 'ppause') { await save(x => { x.pause = el.checked; }); X.toast(t('saved')); return true; }
  return false;
}
/* ---------------- que nunca se mezclen: un navegador recibe los avisos de UN solo perfil
   1) al activar en un perfil, ese navegador se borra de los archivos de los demás perfiles;
   2) al cambiar de perfil o salir, se cancela la suscripción del navegador y se borra del perfil anterior;
   3) el service worker solo muestra avisos dirigidos al perfil conectado en este navegador (lo guarda en la caché «pb-meta»). */
async function stamp(p) { try { const c = await caches.open('pb-meta'); if (p) await c.put('__me', new Response(p)); else await c.delete('__me'); } catch (e) {} }
async function dropEndpoint(ep, profiles) {
  for (const q of profiles) {
    try { const d = await PBSync.readJSON(`push/${q}.json`); if (!d || !(d.subs || []).some(s => s.endpoint === ep)) continue;
      await PBSync.update(`push/${q}.json`, x => { x.subs = (x.subs || []).filter(s => s.endpoint !== ep); }, `recordatorios: quitar un navegador de ${q} (ahora es de otro perfil)`, blank()); } catch (e) { console.warn(e); }
  }
}
async function leave(oldP) {
  try {
    const reg = navigator.serviceWorker && navigator.serviceWorker.getRegistration && await navigator.serviceWorker.getRegistration(), sub =   /* responde al instante; sin service worker no hay suscripción */ reg && reg.pushManager && await reg.pushManager.getSubscription();
    if (sub) { const ep = sub.toJSON().endpoint; if (oldP) await dropEndpoint(ep, [oldP]); await sub.unsubscribe(); }
  } catch (e) { console.warn(e); }
  await stamp(null);
}
/* aviso de un toque en la pantalla principal: activar sin ir a Perfil (el permiso exige un toque de la persona) */
function banner() {
  if (!X || !X.me() || !PBSync.conf()) return '';
  if (PV.data === null && !PV.loading) { PV.loading = true; load().finally(() => { PV.loading = false; }); return ''; }
  const L = X.L(); if (L.pushAsk || !PV.vapid || !PV.data) return '';
  if (PV.data.subs.some(s => s.dev === X.S().dev)) return '';
  if (isIOS() && !standalone()) return `<div class="card pbn" id="pbn"><p><b>🔔 ${esc(t('bnT'))}</b></p><p class="small">📲 ${esc(t('bnIos'))}</p><button class="btn s sm" data-a="pask">${esc(t('bnNo'))}</button></div>`;
  if (!supported() || Notification.permission === 'denied') return '';
  return `<div class="card pbn" id="pbn"><p><b>🔔 ${esc(t('bnT'))}</b></p><p class="small">${esc(t('bnS'))}</p><div class="btns two"><button class="btn s sm" data-a="pask">${esc(t('bnNo'))}</button><button class="btn sm" data-a="pon" id="pbnon">${esc(t('bnOn'))}</button></div></div>`;
}
/* al quitar dispositivos de la lista, también dejan de recibir recordatorios */
async function dropDevs(ids) {
  try { const d = await PBSync.readJSON(path()); if (!d || !(d.subs || []).some(s => ids.indexOf(s.dev) >= 0)) return; await save(x => { x.subs = (x.subs || []).filter(s => ids.indexOf(s.dev) < 0); }); } catch (e) { console.warn(e); }
}
window.Push = { init(ctx) { X = ctx; }, card, banner, A, change, PV, dropDevs, stamp, leave, reload: () => { PV.data = null; } };
})();
