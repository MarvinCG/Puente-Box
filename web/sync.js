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
     push/<perfil>.json               suscripciones de Web Push y horarios de recordatorio */
(function () {
'use strict';
const KEY = 'puente.sync', LAST = 'puente.synclast', ETAGS = 'puente.etags', SUM = 'puente.sumlast';
const API = 'https://api.github.com', DEFAULT_REPO = 'MarvinCG/puente-box-data';
const COURSES = ['pl', 'tico'];
const DEBOUNCE = 20000, TICK = 2 * 60 * 1000;

function sget(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function sset(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
const jget = (k, d) => { try { return JSON.parse(sget(k) || 'null') || d; } catch (e) { return d; } };

/* base64 para texto UTF-8 */
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(String(s).replace(/\s/g, ''))));

const st = { last: Number(sget(LAST) || 0), err: '', running: false, reqs: 0, n304: 0 };
function http(method, url, headers, body) {
  st.reqs++;
  return fetch(url, { method, headers, body: body || undefined, cache: 'no-store' })
    .then(r => r.text().then(text => ({ status: r.status, text, etag: r.headers.get('ETag') })))
    .catch(e => ({ status: 0, text: String(e) }));
}

/* ---------------- configuración: c = { repo, token, p }  (p = perfil: 'aaron' | 'karolina' | …) */
function conf() { const c = jget(KEY, null); return c && c.repo && c.token && c.p ? c : null; }
function setConf(c) { sset(KEY, c ? JSON.stringify(c) : null); if (!c) { sset(ETAGS, null); sset(SUM, null); sset(LAST, null); st.last = 0; } }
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
  const e = new Error(r.status === 401 ? 'token' : r.status === 403 ? 'forbidden' : r.status === 404 ? 'repo' : r.status === 409 || r.status === 422 ? 'conflict' : r.status === 0 ? 'offline' : 'http' + r.status);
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
  img: () => ({ v: 1, items: {} }), asks: () => ({ v: 1, items: [] }), list: () => ({ v: 1, items: [] })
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
const blankCourse = () => ({ cards: {}, fav: {}, hid: {}, ed: {} });
/* campos que esta versión no maneja (por ejemplo «imp», lo importado de Polski Box y Tico Box): se conservan tal cual */
const KNOWN = ['v', 'p', 'courses', 'logs', 'devs', 'cfg', 'cfgT', 'resetAt'], CKNOWN = ['cards', 'fav', 'hid', 'ed'];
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
    a.fav = lastWins(a.fav, b.fav); a.hid = lastWins(a.hid, b.hid); a.ed = lastWins(a.ed, b.ed);
    for (const f in b) if (CKNOWN.indexOf(f) < 0) a[f] = b[f];
  }
  S.xtra = {}; for (const f in remote) if (KNOWN.indexOf(f) < 0) S.xtra[f] = remote[f];
  if ((remote.cfgT || 0) > (S.cfgT || 0)) { SYNC_CFG.forEach(k => { if (remote.cfg && k in remote.cfg) S.cfg[k] = remote.cfg[k]; }); S.cfgT = remote.cfgT; }
  const logs = remote.logs || {}; S.ol = S.ol || {};
  for (const dev in logs) { if (dev === S.dev) S.log = mergeLog(S.log, logs[dev]); else S.ol[dev] = mergeLog(S.ol[dev], logs[dev]); }
  S.devs = lastWins(S.devs, remote.devs);   // por dispositivo, gana el más reciente (si no, dos pestañas se pisan sin fin)
  return S;
}
function toRemote(S, p) {
  const cfg = {}; SYNC_CFG.forEach(k => { if (S.cfg && k in S.cfg) cfg[k] = S.cfg[k]; });
  const logs = Object.assign({}, S.ol || {}); logs[S.dev] = S.log || {};
  return Object.assign({}, S.xtra || {}, { v: 1, p, courses: S.courses || {}, logs, devs: S.devs || {}, cfg, cfgT: S.cfgT || 0, resetAt: S.resetAt || 0 });
}
/** Resumen que ve el otro: solo esto se comparte. day = día local de quien escribe (las zonas horarias se tratan en F4). */
function summary(S, p, day) {
  const all = mergeLog({}, S.log); for (const d in (S.ol || {})) Object.assign(all, mergeLog(all, S.ol[d]));
  const act = d => { const x = all[d]; return !!x && ((x.v || 0) + (x.xp || 0)) > 0; };
  let streak = 0, d = day; if (!act(d)) d--; while (act(d)) { streak++; d--; }
  let xpWeek = 0; for (let i = 0; i < 7; i++) xpWeek += (all[day - i] && all[day - i].xp) || 0;
  return { v: 1, p, streak, day, today: act(day), xpWeek, level: null, unit: null, ach: (S.ach && S.ach.slice()) || [] };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------------- el motor, conectado a la app con PBSync.attach(api) */
let api = null, busy = null, again = false, timer = null;
async function run(reason) {
  const c = conf(); if (!c || !api) return;
  if (busy) { again = true; return busy; }
  st.running = true; st.err = ''; api.status && api.status();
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
        await writeSummary(c);
        const peers = {};
        for (const p of Object.keys(pf.data.profiles)) {
          if (p === c.p) continue;
          try { const s = await getCached(c, `users/${p}/summary.json`); if (s.data) peers[p] = s.data; } catch (e) { if (e.message !== 'repo') throw e; }
        }
        api.peers && api.peers(peers);
        st.last = Date.now(); st.err = ''; sset(LAST, String(st.last)); break;
      } catch (e) {
        st.err = e.message || 'error';
        if (e.message !== 'conflict') break;   // otro dispositivo escribió al mismo tiempo: se vuelve a leer y fusionar
      }
    }
  })();
  try { await busy; } finally { busy = null; st.running = false; api.status && api.status(); }
  if (again) { again = false; return run('again'); }
}
async function writeSummary(c) {
  const path = `users/${c.p}/summary.json`, s = summary(api.get(), c.p, api.day());
  let last = jget(SUM, null);
  if (last && same(last.data, s)) return;
  for (let n = 0; n < 3; n++) {
    if (!last) { const f = await getFile(c, path); last = { sha: f.sha, data: f.data }; if (same(f.data, s)) { sset(SUM, JSON.stringify(last)); return; } }
    try { const sha = await putFile(c, path, s, last.sha, `resumen de ${c.p}`); sset(SUM, JSON.stringify({ sha, data: s })); return; }
    catch (e) { if (e.message !== 'conflict') throw e; last = null; }
  }
}
/** agrupa los cambios: sube DEBOUNCE ms después del último */
function soon(ms) { clearTimeout(timer); if (conf()) timer = setTimeout(() => run('soon'), ms == null ? DEBOUNCE : ms); }

window.PBSync = {
  DEFAULT_REPO, COURSES, DEBOUNCE, TICK,
  attach(a) {
    api = a;
    if (conf()) setTimeout(() => run('boot'), 400);
    setInterval(() => { if (document.visibilityState !== 'hidden') run('tick'); }, TICK);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(timer); run('hide'); } else soon(500); });
  },
  conf, makeCode, readCode, merge, toRemote, summary, plan, run, soon, state: st, cleanRepo,
  /** Conecta este dispositivo con un perfil: revisa token, repo y que el perfil exista; luego sincroniza. */
  async connect(repo, token, p) {
    const c = { repo: cleanRepo(repo), token: String(token || '').trim(), p: String(p || '') };
    if (!okProfile(c.p)) throw new Error('profile');
    await check(c);
    const pf = await getFile(c, 'profiles.json');
    if (!pf.data || !pf.data.profiles) throw new Error('noinit');
    if (!pf.data.profiles[c.p]) throw new Error('profile');
    const prev = conf(); if (!prev || prev.repo !== c.repo || prev.p !== c.p) { etags = {}; sset(ETAGS, null); sset(SUM, null); }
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
  /** tamaño aproximado del repo de datos, en KB */
  async size() { const c = conf(); if (!c) return null; return (await check(c)).size; },
  disconnect() { clearTimeout(timer); setConf(null); }
};
})();
