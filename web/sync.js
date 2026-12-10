/* Puente Box — sincronización con el repo privado de datos (por defecto MarvinCG/puente-box-data)
   usando la API de contenidos de GitHub: https://docs.github.com/en/rest/repos/contents
   Copiado y adaptado de Tico Box (sync.js), ahora con varios archivos por perfil.
   El token solo se guarda en este dispositivo y solo viaja a api.github.com.

   Estructura del repo de datos (cada perfil escribe solo en sus archivos, así no chocan):
     profiles.json                    perfiles, idioma y roles por curso (lo edita Aarón)
     users/<perfil>/progress.json     progreso del perfil (se fusiona entre sus dispositivos)
     users/<perfil>/summary.json      resumen que ve el otro (se recalcula en cada sincronización)
     courses/<pl|tico>/words.json, edits.json, voice.json (+ voice/*.mp3), img.json (+ img/*.jpg), asks.json
     social/duels.json, challenges.json, reactions.json
     social/calendar.json             calendario compartido: { v, ev: { id: evento }, tz: { perfil: zona horaria } }
     push/<perfil>.json               suscripciones de Web Push y horarios de recordatorio */
/* singular y plural: «_1» para 1; en polaco «_few» para 2-4 (salvo 12-14) */
window.PBF = (lg, n) => { n = Number(n); if (!isFinite(n)) return ''; if (n === 1) return '_1'; const a = n % 10, b = n % 100; return lg === 'pl' && a >= 2 && a <= 4 && (b < 12 || b > 14) ? '_few' : ''; };
(function () {
'use strict';
const KEY = 'puente.sync', LAST = 'puente.synclast', ETAGS = 'puente.etags', SUM = 'puente.sumlast', DIRTY = 'puente.dirty';
const API = 'https://api.github.com', DEFAULT_REPO = 'MarvinCG/puente-box-data';
const COURSES = ['pl', 'tico'];
const DEBOUNCE = 20000, TICK = 2 * 60 * 1000;

function sget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function sset(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const jget = (k, d) => { try { return JSON.parse(sget(k) || 'null') || d; } catch (e) { return d; } };

/* base64 para texto UTF-8 */
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(String(s).replace(/\s/g, ''))));

/* dirty: hora del último cambio local que todavía no se subió (0 = todo subido). Se ve como un punto en ⟳. */
const st = { last: Number(sget(LAST) || 0), err: '', running: false, reqs: 0, n304: 0, dirty: Number(sget(DIRTY) || 0) };
function markDirty() { if (!st.dirty) { st.dirty = Date.now(); sset(DIRTY, String(st.dirty)); api && api.status && api.status(); } }
function http(method, url, headers, body) {
  st.reqs++;
  return fetch(url, { method, headers, body: body || undefined, cache: 'no-store' })
    .then(r => r.text().then(text => ({ status: r.status, text, etag: r.headers.get('ETag'), left: r.headers.get('X-RateLimit-Remaining') })))
    .catch(e => ({ status: 0, text: String(e) }));
}

/* ---------------- configuración: c = { repo, token, p }  (p = perfil: 'aaron' | 'karolina' | …) */
function conf() { const c = jget(KEY, null); return c && c.repo && c.token && c.p ? c : null; }
function setConf(c) { sset(KEY, c ? JSON.stringify(c) : null); if (!c) { sset(ETAGS, null); sset(SUM, null); sset(LAST, null); sset(DIRTY, null); st.last = 0; st.dirty = 0; } }
const cleanRepo = r => String(r || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
const okProfile = p => /^[a-z][a-z0-9_-]{0,23}$/.test(String(p || ''));

/* Código de vinculación: repo + token + perfil. Va en el #hash del enlace, que el navegador nunca envía al servidor. */
const CODE = 'PBX1.';
function makeCode(c) { return CODE + b64e(JSON.stringify({ r: c.repo, t: c.token, p: c.p })).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function readCode(s) {
  const m = String(s || '').trim().match(/PBX1\.([A-Za-z0-9+/_-]+)/); if (!m) return null;
  try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const o = JSON.parse(b64d(b)); return o.r && o.t && okProfile(o.p) ? o : null; } catch (e) { return null; }
}

/* ---------------- API de contenidos */
function hdr(c, extra) { return Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + c.token, 'X-GitHub-Api-Version': '2022-11-28' }, extra || {}); }
function gh(c, method, path, body, extra) {
  const h = hdr(c, extra); if (body) h['Content-Type'] = 'application/json';
  return http(method, `${API}/repos/${c.repo}/contents/${path}`, h, body ? JSON.stringify(body) : '');
}
function httpErr(r) {
  /* límite de solicitudes de GitHub (403/429 con 0 restantes) y fallas de GitHub (5xx): no son problemas del token */
  const rate = r.status === 429 || (r.status === 403 && (r.left === '0' || /rate limit/i.test(r.text || '')));
  const e = new Error(rate ? 'ratelimit' : r.status >= 500 ? 'server' : r.status === 401 ? 'token' : r.status === 403 ? 'forbidden' : r.status === 404 ? 'repo' : r.status === 409 || r.status === 422 ? 'conflict' : r.status === 0 ? 'offline' : 'http' + r.status);
  e.status = r.status; return e;
}
async function getFile(c, path) {
  const r = await gh(c, 'GET', path);
  if (r.status === 404) return { sha: null, data: null };
  if (r.status !== 200) throw httpErr(r);
  const j = JSON.parse(r.text); return { sha: j.sha, data: JSON.parse(b64d(j.content)) };
}
/* Lectura condicional con ETag: si nada cambió, GitHub responde 304 y no se descarga de nuevo
   (las respuestas 304 no cuentan para el límite: https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api#use-conditional-requests-if-appropriate) */
let etags = jget(ETAGS, {});
async function getCached(c, path) {
  const prev = etags[path], r = await gh(c, 'GET', path, null, prev && prev.etag ? { 'If-None-Match': prev.etag } : null);
  if (r.status === 304 && prev) { st.n304++; return { sha: prev.sha, data: prev.data, same: true }; }
  if (r.status === 404) { delete etags[path]; sset(ETAGS, JSON.stringify(etags)); return { sha: null, data: null }; }
  if (r.status !== 200) throw httpErr(r);
  const j = JSON.parse(r.text), out = { sha: j.sha, data: JSON.parse(b64d(j.content)) };
  if (r.etag) { etags[path] = { etag: r.etag, sha: out.sha, data: out.data }; sset(ETAGS, JSON.stringify(etags)); }
  return out;
}
async function putRaw(c, path, b64, sha, msg) {
  const body = { message: msg, content: b64 }; if (sha) body.sha = sha;
  const r = await gh(c, 'PUT', path, body);
  if (r.status === 200 || r.status === 201) return JSON.parse(r.text).content.sha;
  throw httpErr(r);
}
const putFile = (c, path, data, sha, msg) => putRaw(c, path, b64e(JSON.stringify(data, null, 1)), sha, msg);
/** Revisa que el token llegue al repo. Devuelve { private, size } (size en KB, aproximado). */
async function check(c) {
  const r = await http('GET', `${API}/repos/${c.repo}`, hdr(c), '');
  if (r.status !== 200) throw httpErr(r);
  const j = JSON.parse(r.text); return { private: !!j.private, size: j.size || 0 };
}

/* ---------------- estructura inicial del repo de datos: crea lo que falte, nunca sobrescribe */
const EMPTY = {
  words: () => ({ v: 1, words: [] }), edits: () => ({ v: 1, hid: {}, ed: {} }), voice: () => ({ v: 1, items: {} }),
  img: () => ({ v: 1, items: {} }), asks: () => ({ v: 1, items: [] }), list: () => ({ v: 1, items: [] }), cal: () => ({ v: 1, ev: {}, tz: {} })
};
function blankProgress(p) { return { v: 1, p, courses: {}, logs: {}, devs: {}, cfg: {}, cfgT: 0, resetAt: 0 }; }
function blankSummary(p) { return { v: 1, p, streak: 0, day: 0, today: false, xpWeek: 0, level: null, unit: null, ach: [] }; }
function plan(profiles) {
  const f = [['profiles.json', profiles]];
  Object.keys(profiles.profiles).forEach(p => {
    f.push([`users/${p}/progress.json`, blankProgress(p)], [`users/${p}/summary.json`, blankSummary(p)], [`push/${p}.json`, { v: 1, subs: [], times: {} }]);
  });
  COURSES.forEach(k => {
    f.push([`courses/${k}/words.json`, EMPTY.words()], [`courses/${k}/edits.json`, EMPTY.edits()], [`courses/${k}/voice.json`, EMPTY.voice()],
      [`courses/${k}/img.json`, EMPTY.img()], [`courses/${k}/asks.json`, EMPTY.asks()]);
  });
  ['duels', 'challenges', 'reactions'].forEach(n => f.push([`social/${n}.json`, EMPTY.list()]));
  f.push(['social/calendar.json', EMPTY.cal()]);
  return f;
}
const README = '# Datos de Puente Box\n\nRepo **privado**: lo lee y escribe la app https://github.com/MarvinCG/Puente-Box con la API de contenidos de GitHub.\nNo lo edites a mano salvo `profiles.json`. Cada perfil escribe solo en sus archivos (`users/<perfil>/`, `push/<perfil>.json`).\n';
/** Prepara el repo: crea los archivos que falten. Devuelve { created: [...], kept: [...], profiles } (profiles = el que quedó). */
async function init(c, profiles) {
  const out = { created: [], kept: [] };
  const cur = await getFile(c, 'profiles.json');
  const pf = cur.data && cur.data.profiles ? cur.data : profiles;   // si ya hay perfiles, se respetan
  for (const [path, data] of plan(pf)) {
    const f = path === 'profiles.json' ? cur : await getFile(c, path);
    if (f.sha) { out.kept.push(path); continue; }
    await putFile(c, path, data, null, 'preparar ' + path); out.created.push(path);
  }
  const rd = await gh(c, 'GET', 'README.md');
  if (rd.status === 404) { await putRaw(c, 'README.md', b64e(README), null, 'preparar README.md'); out.created.push('README.md'); }
  else if (rd.status === 200) out.kept.push('README.md'); else throw httpErr(rd);
  out.profiles = pf;
  return out;
}

/* ---------------- reglas de fusión (funciones puras; las prueba tools/test_f0.mjs)
   - Tarjetas: por ítem, gana la más nueva por timestamp (t).
   - Registros (logs): uno por dispositivo; el de cada dispositivo solo lo escribe ese dispositivo.
   - fav, hid, ed y devs: por clave, gana el último cambio.
   - Ajustes sincronizados (SYNC_CFG): gana el último que escribió (cfgT). Lo demás es de cada dispositivo.
   - Borrar el progreso (resetAt) descarta las tarjetas anteriores en todos los dispositivos. */
const SYNC_CFG = ['goal'];
const tOf = x => (x && x.t) || 0;
function mergeDay(x, y) { if (!x) return y; if (!y) return x; const o = Object.assign({}, x); for (const k in y) o[k] = Math.max(o[k] || 0, y[k] || 0); return o; }
function mergeLog(a, b) { const o = Object.assign({}, a || {}); for (const d in (b || {})) o[d] = mergeDay(o[d], b[d]); return o; }
function lastWins(a, b) { const o = Object.assign({}, a || {}); for (const k in (b || {})) if (!o[k] || tOf(b[k]) > tOf(o[k])) o[k] = b[k]; return o; }
/* correcciones del estudiante entre sus dispositivos: campo por campo, gana la hora más nueva de cada campo (ft; los
   datos de antes usan la hora del registro). «Volver al original» (reset) borra lo anterior a él. Antes ganaba el
   registro más nuevo entero: lo corregido en el teléfono se perdía si después, sin sincronizar, se corregía otro campo
   en la PC. El resultado no depende del orden (los dos dispositivos llegan a lo mismo). */
const EDK = ['tx', 'es', 'neu', 'pl', 'n', 'ej', 'ne'];
const fT = (e, f) => (e && e.ft && e.ft[f]) || tOf(e);
const rT = e => (e ? Math.max(e.reset ? tOf(e) : 0, e.rt || 0) : 0);   /* último «volver al original» (también el guardado en rt) */
function edRec(x, y) {
  if (!x) return y; if (!y || same(x, y)) return x;
  const later = tOf(y) > tOf(x) || (tOf(y) === tOf(x) && JSON.stringify(y) > JSON.stringify(x)) ? y : x;
  const rt = Math.max(rT(x), rT(y)), o = {}, ft = {};
  EDK.forEach(f => { [x, y].forEach(e => { if (e.reset || e[f] == null) return; const t = fT(e, f); if (t <= rt) return;
    if (!(f in ft) || t > ft[f] || (t === ft[f] && JSON.stringify(e[f]) > JSON.stringify(o[f]))) { o[f] = e[f]; ft[f] = t; } }); });
  if (!Object.keys(ft).length) return rt ? { reset: true, t: rt, by: later.by } : later;
  return Object.assign(o, { ft, t: Math.max(tOf(x), tOf(y)), by: later.by }, rt ? { rt } : {});
}
function mergeEd(a, b) { const o = Object.assign({}, a || {}); for (const k in (b || {})) o[k] = edRec(o[k], b[k]); return o; }
const blankCourse = () => ({ cards: {}, fav: {}, hid: {}, ed: {}, les: {} });
/* campos que esta versión no maneja (por ejemplo «imp», lo importado de Polski Box y Tico Box): se conservan tal cual */
const KNOWN = ['v', 'p', 'courses', 'logs', 'devs', 'cfg', 'cfgT', 'resetAt', 'frz', 'ach', 'bonus', 'gb'], CKNOWN = ['cards', 'fav', 'hid', 'ed', 'les'];
/* protector de racha: n = cuántos tiene (gana el más nuevo); used/got = días en que se usó o se ganó uno (se suman) */
function mergeFrz(a, b) {
  if (!a) return b ? JSON.parse(JSON.stringify(b)) : a; if (!b) return a;
  const o = tOf(b) > tOf(a) ? Object.assign({}, b) : Object.assign({}, a);
  o.used = Object.assign({}, a.used || {}, b.used || {}); o.got = Object.assign({}, a.got || {}, b.got || {});
  return o;
}
/** local: estado S de la app (con S.dev y S.log de este dispositivo). remote: users/<p>/progress.json. */
function merge(local, remote) {
  const S = JSON.parse(JSON.stringify(local));
  S.courses = S.courses || {}; S.cfg = S.cfg || {};
  if (!remote) return S;
  const ra = Math.max(S.resetAt || 0, remote.resetAt || 0);
  if (ra > (S.resetAt || 0)) { S.resetAt = ra; for (const k in S.courses) { const cs = S.courses[k].cards || {}; for (const id in cs) if (tOf(cs[id]) < ra) delete cs[id]; } }
  const rcs = remote.courses || {};
  for (const k in rcs) {
    const a = S.courses[k] = Object.assign(blankCourse(), S.courses[k]), b = rcs[k] || {};
    for (const id in (b.cards || {})) { const x = a.cards[id], y = b.cards[id]; if (tOf(y) < ra) continue; if (!x || tOf(y) > tOf(x)) a.cards[id] = y; }
    a.fav = lastWins(a.fav, b.fav); a.hid = lastWins(a.hid, b.hid); a.ed = mergeEd(a.ed, b.ed); a.les = lastWins(a.les, b.les);
    for (const f in b) if (CKNOWN.indexOf(f) < 0) a[f] = b[f];
  }
  S.xtra = {}; for (const f in remote) if (KNOWN.indexOf(f) < 0) S.xtra[f] = remote[f];
  S.frz = mergeFrz(S.frz, remote.frz);
  S.ach = lastWins(S.ach, remote.ach);   // logros: { clave: { t } }
  S.bonus = lastWins(S.bonus, remote.bonus);   // bonus de retos ya cobrados: { id: { t } }
  S.gb = Object.assign({}, remote.gb || {}, S.gb || {}); for (const k in (remote.gb || {})) if ((remote.gb[k] || 0) > (S.gb[k] || 0)) S.gb[k] = remote.gb[k];   // mejores puntajes de los juegos: gana el más alto
  /* gana el último que eligió; si los dos tienen 0 (nadie eligió en Puente Box, p. ej. la meta importada de Polski Box),
     gana el repo: antes cada dispositivo nuevo se quedaba con 20 y subía su valor, así que la meta (y los días cumplidos
     del duelo) cambiaba según el dispositivo que sincronizaba último */
  const rT = remote.cfgT || 0, lT = S.cfgT || 0;
  if (rT > lT || (rT === lT && remote.cfg && SYNC_CFG.some(k => k in remote.cfg))) { SYNC_CFG.forEach(k => { if (remote.cfg && k in remote.cfg) S.cfg[k] = remote.cfg[k]; }); S.cfgT = remote.cfgT; }
  const logs = remote.logs || {}; S.ol = S.ol || {};
  for (const dev in logs) { if (dev === S.dev) S.log = mergeLog(S.log, logs[dev]); else S.ol[dev] = mergeLog(S.ol[dev], logs[dev]); }
  S.devs = lastWins(S.devs, remote.devs);   // por dispositivo, gana el más reciente (si no, dos pestañas se pisan sin fin)
  return S;
}
function toRemote(S, p) {
  const cfg = {}; SYNC_CFG.forEach(k => { if (S.cfg && k in S.cfg) cfg[k] = S.cfg[k]; });
  const logs = Object.assign({}, S.ol || {}); logs[S.dev] = S.log || {};
  const o = Object.assign({}, S.xtra || {}, { v: 1, p, courses: S.courses || {}, logs, devs: S.devs || {}, cfg, cfgT: S.cfgT || 0, resetAt: S.resetAt || 0 });
  if (S.frz) o.frz = S.frz; if (S.ach && Object.keys(S.ach).length) o.ach = S.ach; if (S.bonus && Object.keys(S.bonus).length) o.bonus = S.bonus; if (S.gb && Object.keys(S.gb).length) o.gb = S.gb;
  return o;
}
/** Resumen que ve el otro: solo esto se comparte. day = día local de quien escribe (las zonas horarias se tratan en F4). */
function summary(S, p, day) {
  /* suma de todos los dispositivos por día (antes tomaba el máximo: con el teléfono y el iPad el mismo día, la XP de la
     semana que veía el tutor salía de menos) */
  const all = {}, add = lg => { for (const d in (lg || {})) { const x = lg[d] || {}, o = all[d] || (all[d] = { v: 0, xp: 0 }); o.v += x.v || 0; o.xp += x.xp || 0; } };
  add(S.log); for (const d in (S.ol || {})) add(S.ol[d]);
  const act = d => { const x = all[d]; return !!x && ((x.v || 0) + (x.xp || 0)) > 0; };
  const used = (S.frz && S.frz.used) || {};   // días protegidos por un protector de racha
  let streak = 0, d = day; if (!act(d)) d--; while (act(d) || used[d]) { streak++; d--; }
  let xpWeek = 0; for (let i = 0; i < 7; i++) xpWeek += (all[day - i] && all[day - i].xp) || 0;
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}   // para que el otro calcule «hoy» en el día de esta persona
  return { v: 1, p, streak, day, today: act(day), xpWeek, tz, level: null, unit: null, ach: Object.keys(S.ach || {}).sort() };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------------- medios del tutor por curso (courses/<c>/voice/*.mp3, img/*.jpg), guardados en IndexedDB para usarlos sin conexión
   Copiado y adaptado de Tico Box. */
const okKey = k => /^[A-Za-z0-9_-]{1,40}$/.test(k);
let idb = null;
const STORES = []; COURSES.forEach(c => STORES.push(c + '-voice', c + '-img'));
function db() {
  if (idb) return idb;
  idb = new Promise((res, rej) => {
    try {
      const r = indexedDB.open('puentebox', 1);
      r.onupgradeneeded = () => { const d = r.result; STORES.forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
  return idb;
}
function store(name) {
  const mem = {};
  return {
    async get(k) {
      if (mem[k]) return mem[k];
      try { const d = await db(); return await new Promise(r => { const q = d.transaction(name).objectStore(name).get(k); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); } catch (e) { return null; }
    },
    async put(k, b64) { try { const d = await db(); await new Promise(r => { const tx = d.transaction(name, 'readwrite'); tx.objectStore(name).put(b64, k); tx.oncomplete = tx.onerror = r; }); } catch (e) { mem[k] = b64; } },
    async del(k) { delete mem[k]; try { const d = await db(); d.transaction(name, 'readwrite').objectStore(name).delete(k); } catch (e) {} }
  };
}
function media(course, kind, ext, onNew) {
  const IK = `puente.${course}.${kind}idx`, MK = `puente.${course}.${kind}meta`, S = store(course + '-' + kind), dir = `courses/${course}/${kind}/`;
  let idx = jget(IK, {}), loc = jget(MK, {}), pref = false;
  async function fetchOne(c, k) {
    const r = await gh(c, 'GET', dir + k + '.' + ext);
    if (r.status !== 200) throw httpErr(r);
    const b64 = JSON.parse(r.text).content.replace(/\s/g, '');
    await S.put(k, b64); loc[k] = (idx[k] && idx[k].at) || Date.now(); sset(MK, JSON.stringify(loc));
    if (onNew) onNew(k, b64);
    return b64;
  }
  return {
    setIndex(items, c, all) { idx = items || {}; sset(IK, JSON.stringify(idx)); return c ? this.prefetch(c, all) : null; },
    /** baja lo nuevo o reemplazado (las fotos siempre; las voces, solo las que ya estaban o si all) y borra lo que se quitó */
    async prefetch(c, all) {
      if (pref || !c) return; pref = true;
      try {
        for (const k in loc) if (!idx[k]) { await S.del(k); delete loc[k]; if (onNew) onNew(k, null); }
        sset(MK, JSON.stringify(loc));
        for (const k in idx) {
          if (!okKey(k) || (loc[k] || 0) >= (idx[k].at || 0)) continue;
          if (!all && !(k in loc)) continue;
          try { await fetchOne(c, k); } catch (e) { if (e.message === 'offline') break; }
        }
      } finally { pref = false; }
    },
    has: k => !!(k && idx[k]), meta: k => idx[k] || null, keys: () => Object.keys(idx), count: () => Object.keys(idx).length,
    local: k => !!idx[k] && (loc[k] || 0) >= (idx[k].at || 1),
    localCount: () => Object.keys(idx).filter(k => (loc[k] || 0) >= (idx[k].at || 1)).length,
    async get(k) { if (!idx[k]) return null; let b = (loc[k] || 0) >= (idx[k].at || 0) ? await S.get(k) : null; if (!b && conf()) { try { b = await fetchOne(conf(), k); } catch (e) { b = await S.get(k); } } return b; },
    raw: S
  };
}
const IMGURL = {};
function setImgURL(c, k, b64) {
  const id = c + ':' + k;
  if (IMGURL[id]) { try { URL.revokeObjectURL(IMGURL[id]); } catch (e) {} delete IMGURL[id]; }
  if (b64) { try { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); IMGURL[id] = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' })); } catch (e) {} }
  clearTimeout(setImgURL.t); setImgURL.t = setTimeout(() => api && api.media && api.media(), 120);
}
const VOICE = {}, IMG = {};
COURSES.forEach(c => { VOICE[c] = media(c, 'voice', 'mp3'); IMG[c] = media(c, 'img', 'jpg', (k, b) => setImgURL(c, k, b)); });
async function loadImgs() { for (const c of COURSES) for (const k of IMG[c].keys()) { if (IMGURL[c + ':' + k] || !IMG[c].local(k)) continue; const b = await IMG[c].raw.get(k); if (b) setImgURL(c, k, b); } }
const allVoice = c => sget(`puente.${c}.allvoice`) === '1';
/* ediciones del tutor, preguntas y medios de los cursos del perfil */
const CF = {};   // CF[curso] = { edits, asks, words }
COURSES.forEach(c => { CF[c] = Object.assign({ edits: null, asks: [], words: [] }, jget(`puente.${c}.files`, {})); });
let SOC = jget('puente.social', { duels: [], challenges: [], reactions: [] });   // social/*.json
let CAL = jget('puente.cal', null);   // social/calendar.json
let PEERP = jget('puente.peerp', {});   // progreso del estudiante, para el panel del tutor: PEERP[perfil] (solo lectura; guardado para verlo al abrir)
async function courseFiles(c, prof) {
  const mine = ((prof.profiles[c.p] || {}).roles || []).map(r => r.c);
  for (const k of COURSES) {
    if (mine.indexOf(k) < 0) continue;
    const opt = async (p, fn) => { try { const f = await getCached(c, `courses/${k}/${p}`); fn(f.data); } catch (e) { if (e.message !== 'repo') throw e; } };
    await opt('edits.json', d => { CF[k].edits = d || null; });
    await opt('asks.json', d => { CF[k].asks = (d && d.items) || []; });
    await opt('words.json', d => { CF[k].words = (d && d.words) || []; });
    sset(`puente.${k}.files`, JSON.stringify(CF[k]));
    await opt('voice.json', d => { VOICE[k].setIndex(d && d.items, c, allVoice(k)); });
    await opt('img.json', d => { IMG[k].setIndex(d && d.items, c, true); });
  }
  // social: duelos, retos y reacciones (los escriben los dos; se agregan entradas con ID único)
  for (const n of ['duels', 'challenges', 'reactions']) {
    try { const f = await getCached(c, `social/${n}.json`); SOC[n] = (f.data && f.data.items) || []; } catch (e) { if (e.message !== 'repo') throw e; }
  }
  sset('puente.social', JSON.stringify(SOC));
  try { const f = await getCached(c, 'social/calendar.json'); setCal(f.data || EMPTY.cal(), true); } catch (e) { if (e.message !== 'repo') throw e; }
  // panel del tutor: progreso del estudiante de cada curso que enseña (solo lectura)
  const teach = ((prof.profiles[c.p] || {}).roles || []).filter(r => r.r === 'teach').map(r => r.c);
  for (const id of Object.keys(prof.profiles)) {
    if (id === c.p || !(prof.profiles[id].roles || []).some(r => r.r === 'learn' && teach.indexOf(r.c) >= 0)) continue;
    try { const f = await getCached(c, `users/${id}/progress.json`); PEERP[id] = f.data || null; } catch (e) { if (e.message !== 'repo') throw e; }
  }
  sset('puente.peerp', JSON.stringify(PEERP));
  api.course && api.course();
}
/* solo avisa si cambió: antes cada sincronización (cada 2 minutos) repintaba la pantalla, también en medio de una lección */
function setCal(d, fromSync) { const j = JSON.stringify(d), ch = j !== JSON.stringify(CAL); CAL = d; if (ch) sset('puente.cal', j); if (fromSync && ch && api && api.cal) api.cal(); }
/** leer, cambiar y escribir un JSON del repo (reintenta si otro escribió a la vez). fn(data) cambia data en su lugar. */
/* tras un 409, esperar un poco antes de releer: justo después de una escritura, GitHub a veces devuelve todavía la versión
   anterior, y reintentar al instante chocaba otra vez */
const backoff = n => new Promise(r => setTimeout(r, (window.__fastRetry ? 5 : 350) * (n + 1) + Math.random() * 250));
async function update(path, fn, msg, def) {
  const c = conf(); if (!c) throw new Error('nosync');
  for (let n = 0; n < 4; n++) {
    const f = await getFile(c, path); const d = f.data || JSON.parse(JSON.stringify(def || {}));
    fn(d);
    try { await putFile(c, path, d, f.sha, msg); return d; }
    catch (e) { if (e.message !== 'conflict' || n === 3) throw e; await backoff(n); }
  }
}
/** subir un archivo binario (MP3 o JPEG en base64), reemplazando si ya existe */
async function putBin(path, b64, msg) {
  const c = conf(); if (!c) throw new Error('nosync');
  for (let n = 0; n < 3; n++) {
    const r = await gh(c, 'GET', path); let sha = null;
    if (r.status === 200) sha = JSON.parse(r.text).sha; else if (r.status !== 404) throw httpErr(r);
    try { return await putRaw(c, path, b64, sha, msg); } catch (e) { if (e.message !== 'conflict' || n === 2) throw e; await backoff(n); }
  }
}

/* ---------------- el motor, conectado a la app con PBSync.attach(api) */
let api = null, busy = null, again = false, timer = null, waiters = [];
async function run(reason) {
  const c = conf(); if (!c || !api) return;
  /* si ya hay una sincronización en curso, se espera a la vuelta siguiente (que trae lo más nuevo). Antes se devolvía la que
     estaba en curso: «Sincronizar ahora» decía «Sincronizado ✓» con datos leídos antes del toque */
  if (busy) { again = true; return new Promise(res => waiters.push(res)); }
  st.running = true; st.err = ''; api.status && api.status();
  const t0 = Date.now();   // lo cambiado después de esta hora sigue pendiente
  busy = (async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const pf = await getCached(c, 'profiles.json');
        if (!pf.data || !pf.data.profiles || !pf.data.profiles[c.p]) throw new Error('profile');
        api.profiles(pf.data);
        const path = `users/${c.p}/progress.json`, rf = await getCached(c, path);
        api.set(merge(api.get(), rf.data));
        const up = toRemote(api.get(), c.p);
        if (!rf.data || !same(up, rf.data)) await putFile(c, path, up, rf.sha, `progreso de ${c.p} (${api.device()})`);
        await courseFiles(c, pf.data);
        await writeSummary(c);
        const peers = {};
        for (const p of Object.keys(pf.data.profiles)) {
          if (p === c.p) continue;
          try { const s = await getCached(c, `users/${p}/summary.json`); if (s.data) peers[p] = s.data; } catch (e) { if (e.message !== 'repo') throw e; }
        }
        api.peers && api.peers(peers);
        api.after && setTimeout(() => api.after(), 0);   // social: retos, avisos y cierre del duelo, con todo ya leído
        st.last = Date.now(); st.err = ''; sset(LAST, String(st.last)); if (st.dirty && st.dirty <= t0) { st.dirty = 0; sset(DIRTY, null); } break;
      } catch (e) {
        st.err = e.message || 'error';
        if (e.message !== 'conflict') break;   // otro dispositivo escribió al mismo tiempo: se vuelve a leer y fusionar
        await backoff(attempt);
      }
    }
  })();
  try { await busy; } finally { busy = null; st.running = false; api.status && api.status(); }
  if (again) { again = false; const ws = waiters; waiters = []; try { await run('again'); } finally { ws.forEach(r => r()); } return; }
  const ws = waiters; waiters = []; ws.forEach(r => r());
}
async function writeSummary(c) {
  const path = `users/${c.p}/summary.json`, s = Object.assign(summary(api.get(), c.p, api.day()), api.extra ? api.extra() : {});
  let last = jget(SUM, null);
  if (last && same(last.data, s)) return;
  for (let n = 0; n < 3; n++) {
    if (!last) { const f = await getFile(c, path); last = { sha: f.sha, data: f.data }; if (same(f.data, s)) { sset(SUM, JSON.stringify(last)); return; } }
    try { const sha = await putFile(c, path, s, last.sha, `resumen de ${c.p}`); sset(SUM, JSON.stringify({ sha, data: s })); return; }
    catch (e) { if (e.message !== 'conflict') throw e; last = null; await backoff(n); }
  }
}
/** agrupa los cambios: sube DEBOUNCE ms después del último */
function soon(ms) { clearTimeout(timer); if (conf()) timer = setTimeout(() => run('soon'), ms == null ? DEBOUNCE : ms); }

window.PBSync = {
  DEFAULT_REPO, COURSES, DEBOUNCE, TICK,
  attach(a) {
    api = a;
    loadImgs();
    if (conf()) setTimeout(() => run('boot'), 400);
    setInterval(() => { if (document.visibilityState !== 'hidden') run('tick'); }, TICK);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(timer); run('hide'); } else soon(500); });
    /* al volver la conexión, o al volver a la app desde la caché de página (iPad/iPhone), se sube lo pendiente enseguida */
    window.addEventListener('online', () => soon(300));
    window.addEventListener('pageshow', e => { if (e.persisted) soon(300); });
  },
  conf, makeCode, readCode, merge, toRemote, summary, plan, run, soon, state: st, cleanRepo, dirty: markDirty,
  /** Conecta este dispositivo con un perfil: revisa token, repo y que el perfil exista; luego sincroniza. */
  async connect(repo, token, p) {
    const c = { repo: cleanRepo(repo), token: String(token || '').trim(), p: String(p || '') };
    if (!okProfile(c.p)) throw new Error('profile');
    await check(c);
    const pf = await getFile(c, 'profiles.json');
    if (!pf.data || !pf.data.profiles) throw new Error('noinit');
    if (!pf.data.profiles[c.p]) throw new Error('profile');
    const prev = conf(); if (!prev || prev.repo !== c.repo || prev.p !== c.p) { etags = {}; sset(ETAGS, null); sset(SUM, null); PEERP = {}; sset('puente.peerp', null); sset('puente.peers', null); }
    setConf(c); api && api.bind && api.bind(c.p, c.repo); api && api.profiles(pf.data);
    await run('connect');
    return pf.data;
  },
  check: (repo, token) => check({ repo: cleanRepo(repo), token: String(token || '').trim() }),
  /** Prepara el repo de datos (solo crea lo que falte) y devuelve los códigos de cada perfil. */
  async setup(repo, token, profiles) {
    const c = { repo: cleanRepo(repo), token: String(token || '').trim() };
    const info = await check(c);
    if (!info.private) throw new Error('public');
    const r = await init(c, profiles);
    r.codes = {}; Object.keys(r.profiles.profiles).forEach(p => { r.codes[p] = makeCode({ repo: c.repo, token: c.token, p }); });
    r.size = info.size;
    return r;
  },
  /** archivos del curso: ediciones del tutor { hid, ed }, preguntas y frases del tutor */
  files: c => CF[c],
  social: () => SOC,
  cal: () => CAL, setCal: d => setCal(d),
  peerProgress: id => PEERP[id] || null,
  update, putBin,
  /** leer un JSON del repo de datos (null si no existe) */
  async readJSON(path) { const c = conf(); if (!c) throw new Error('nosync'); return (await getFile(c, path)).data; },
  /** después de escribir un archivo del curso, actualiza la copia local sin esperar a la próxima sincronización */
  setFile(c, k, v) { CF[c][k] = v; sset(`puente.${c}.files`, JSON.stringify(CF[c])); api && api.course && api.course(); },
  setSocial(k, v) { SOC[k] = v; sset('puente.social', JSON.stringify(SOC)); api && api.course && api.course(); },
  /** el tutor grabó o subió una foto: actualiza el índice local y guarda el archivo en el dispositivo */
  async putMedia(c, kind, k, b64, meta) {
    const ext = kind === 'voice' ? 'mp3' : 'jpg', M = kind === 'voice' ? VOICE[c] : IMG[c];
    await putBin(`courses/${c}/${kind}/${k}.${ext}`, b64, `${kind === 'voice' ? 'voz' : 'foto'} ${k}`);
    const d = await update(`courses/${c}/${kind}.json`, x => { x.items = x.items || {}; x.items[k] = meta; }, `${kind === 'voice' ? 'voz' : 'foto'} ${k}`, { v: 1, items: {} });
    await M.raw.put(k, b64); M.setIndex(d.items, null, false);
    const loc = jget(`puente.${c}.${kind}meta`, {}); loc[k] = meta.at; sset(`puente.${c}.${kind}meta`, JSON.stringify(loc));
    if (kind === 'img') setImgURL(c, k, b64);
    api && api.media && api.media();
    return d;
  },
  async delMedia(c, kind, k) {
    const d = await update(`courses/${c}/${kind}.json`, x => { x.items = x.items || {}; delete x.items[k]; }, `${kind === 'voice' ? 'voz' : 'foto'} ${k}: quitar`, { v: 1, items: {} });
    (kind === 'voice' ? VOICE[c] : IMG[c]).setIndex(d.items, null, false); if (kind === 'img') setImgURL(c, k, null); api && api.media && api.media();
  },
  /** grabaciones del tutor: has(k), meta(k) → { at, tx }, get(k) → MP3 en base64 */
  voice: c => ({ has: VOICE[c].has, meta: VOICE[c].meta, count: VOICE[c].count, localCount: VOICE[c].localCount, local: VOICE[c].local, get: k => VOICE[c].get(k) }),
  img: c => ({ url: k => IMGURL[c + ':' + k] || null, count: IMG[c].count }),
  allVoice,
  /** descargar todas las grabaciones del curso para usarlas sin conexión (y seguir bajando las nuevas) */
  async downloadAll(c, on) { sset(`puente.${c}.allvoice`, on ? '1' : null); if (on && conf()) await VOICE[c].prefetch(conf(), true); },
  /** «Pregunta al tutor»: agrega la pregunta a courses/<c>/asks.json (leer, agregar, escribir; reintenta si otro escribió a la vez) */
  async ask(course, k, q, dev) {
    const c = conf(); if (!c) throw new Error('nosync');
    const item = { id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), k, q, at: Date.now(), dev, by: c.p };
    const path = `courses/${course}/asks.json`;
    for (let n = 0; n < 4; n++) {
      const f = await getFile(c, path); const d = f.data || { v: 1, items: [] }; d.items = d.items || []; d.items.push(item);
      try { await putFile(c, path, d, f.sha, `pregunta de ${c.p}`); CF[course].asks = d.items; sset(`puente.${course}.files`, JSON.stringify(CF[course])); api && api.course && api.course(); return item; }
      catch (e) { if (e.message !== 'conflict' || n === 3) throw e; }
    }
  },
  /** tamaño aproximado del repo de datos, en KB */
  async size() { const c = conf(); if (!c) return null; return (await check(c)).size; },
  disconnect() {
    clearTimeout(timer); setConf(null);
    COURSES.forEach(c => { ['voiceidx', 'voicemeta', 'imgidx', 'imgmeta', 'files', 'allvoice'].forEach(x => sset(`puente.${c}.${x}`, null)); });
    sset('puente.social', null); sset('puente.cal', null); sset('puente.calq', null); sset('puente.peers', null); sset('puente.peerp', null); CAL = null; PEERP = {};   /* al salir no queda el calendario ni lo del otro en el dispositivo */
    /* ni el audio y las fotos descargados */
    const old = idb; idb = null; Promise.resolve(old).then(d => { try { d && d.close(); } catch (e) {} try { indexedDB.deleteDatabase('puentebox'); } catch (e) {} }).catch(() => { try { indexedDB.deleteDatabase('puentebox'); } catch (e) {} });
  }
};
})();
