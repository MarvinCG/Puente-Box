// «Veneno»: cada campo editable del contenido base se reemplaza por RAW·<clave> y el valor real vuelve SOLO por las
// ediciones del tutor (courses/<c>/edits.json). Lo eliminado por el tutor dice DEL·<clave>; lo oculto, HID·<clave>.
// Después se recorre todo: ruta y hojas de cada lección, lecciones completas (con y sin teclado), diálogos, repasos,
// favoritas, frases, todos los juegos, Juntos, Perfil, racha y el panel del tutor con todos sus filtros y hojas, en
// los dos perfiles. Un observador revisa cada texto que aparece en pantalla: si sale RAW·, DEL·, HID· (fuera de
// «Quitadas»/«Ocultas»), undefined, NaN, null, [object …] o un {marcador} sin reemplazar, la prueba falla y dice dónde.
// Uso: cd tools && node test_f18.mjs (puerto 8794)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };

/* ---- contenido envenenado */
const EDF = { pl: ['tx', 'es', 'n'], tico: ['tx', 'neu', 'pl', 'ej', 'n'] };
const DATA = {}, POISON = {}, SETS = {};
for (const c of ['pl', 'tico']) {
  const src = readFileSync(join(ROOT, 'web', `data-${c}.js`), 'utf8'), i = src.indexOf(`window.COURSES["${c}"]=`) + `window.COURSES["${c}"]=`.length;
  const C = JSON.parse(src.slice(i, src.lastIndexOf(';'))); DATA[c] = C;
  const u0 = C.units[0], lessons = u0.levels.flatMap(lv => lv.lessons), learn = lessons.filter(l => l.kind === 'learn'), dl = lessons.find(l => l.kind === 'dialog');
  const w = learn.flatMap(l => l.items);
  SETS[c] = { unit: u0.k, del: [w[1], w[4]], hid: [w[2]], shid: [w[3]], sed: w[5], dlDel: dl.items[1], dlId: dl.id };
  const ed = {}, hid = {}, now = Date.now() - 60000;
  for (const k in C.items) {
    const it = C.items[k], e = { t: now, by: c === 'pl' ? 'karolina' : 'aaron' };
    for (const f of EDF[c]) { if (it[f] == null || it[f] === '') continue; e[f] = it[f]; it[f] = f === 'tx' ? `RAW·${k}` : `RAW·${k}·${f}`; }
    ed[k] = e;
  }
  for (const k of SETS[c].del.concat([SETS[c].dlDel])) { ed[k].tx = `DEL·${k}`; hid[k] = { h: true, x: true, t: now, by: 'tutor' }; }
  for (const k of SETS[c].hid) { ed[k].tx = `HID·${k}`; hid[k] = { h: true, t: now, by: 'tutor' }; }
  POISON[c] = { body: src.slice(0, i) + JSON.stringify(C) + ';', edits: { v: 1, hid, ed } };
}

/* ---- repo de datos falso */
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
for (const c of ['pl', 'tico']) seed(`courses/${c}/edits.json`, POISON[c].edits);
seed('courses/tico/words.json', { v: 1, words: [{ tx: 'TUTOR·uno', neu: 'neutro uno', pl: 'jeden', r: 'N', at: 1 }, { tx: 'TUTORDEL·dos', neu: 'x', pl: 'x', del: true, at: 1 }] });
seed('courses/pl/words.json', { v: 1, words: [{ tx: 'TUTOR·pl', es: 'tutor pl', at: 1 }] });
const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
function prog(p, c) {
  const S = SETS[c], all = Object.keys(DATA[c].items).filter(k => DATA[c].items[k].t === 'w').slice(0, 30).concat(S.del, S.hid, S.shid);
  const cards = {}, fav = {}; all.forEach((k, i) => { cards[k] = { b: 1 + (i % 3), due: day, t: 1000 + i, n: 2, ok: 1, x: i % 2 }; if (i % 2 === 0) fav[k] = { f: true, t: 1000 + i }; });
  S.del.concat(S.hid).forEach(k => { fav[k] = { f: true, t: 5 }; });
  return { v: 1, p, courses: { [c]: { cards, fav, hid: { [S.shid[0]]: { h: true, t: 7, by: p } }, ed: { [S.sed]: { tx: `MIA·${S.sed}`, t: Date.now(), by: p } }, les: {} } }, logs: { dS: { [day]: { v: 3, xp: 12 } } }, devs: {}, cfg: { goal: 20 }, cfgT: 1 };
}
seed('users/aaron/progress.json', prog('aaron', 'pl'));
seed('users/karolina/progress.json', prog('karolina', 'tico'));
seed('courses/tico/asks.json', { v: 1, items: [{ id: 'q1', k: SETS.tico.del[0], q: '¿Y esta?', by: 'karolina', at: Date.now() - 9e5 }, { id: 'q2', k: SETS.tico.sed, q: '¿Qué significa?', by: 'karolina', at: Date.now() - 8e5 }] });
seed('courses/pl/asks.json', { v: 1, items: [{ id: 'q3', k: SETS.pl.del[1], q: 'Co to?', by: 'aaron', at: Date.now() - 7e5 }] });

const REAL = process.env.PB_DATA;
if (REAL) {
  const { readdirSync, statSync } = await import('node:fs');
  for (const k of Object.keys(files)) delete files[k];
  const walk = (dir, pre) => { for (const n of readdirSync(dir)) { if (n === '.git' || n === '.github') continue; const f = join(dir, n), rel = pre ? pre + '/' + n : n; if (statSync(f).isDirectory()) walk(f, rel); else files[rel] = { sha: 'r' + (++shaN), content: readFileSync(f).toString('base64') }; } };
  walk(REAL, ''); console.log('datos reales:', Object.keys(files).length, 'archivos (sin veneno)');
  for (const c of ['pl', 'tico']) { const src = readFileSync(join(ROOT, 'web', `data-${c}.js`), 'utf8'); POISON[c].body = src; }
}
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); return route.fulfill({ status: 200, headers: Object.assign({ ETag: '"' + f.sha + '"' }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    if (req.method() === 'DELETE') { delete files[p]; return route.fulfill({ status: 200, headers: cors, body: '{}' }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
  for (const c of ['pl', 'tico']) await ctx.route(`**/data-${c}.js*`, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: POISON[c].body }));
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

/* ---- observador: cada texto que entra en pantalla */
const SCAN = () => {
  window.__hits = [];
  const PAT = [/RAW·/, /DEL·/, /HID·/, /TUTORDEL·/, /\bundefined\b/, /\bNaN\b/, /\bnull\b/, /\[object /, /\{[a-z]\w*\}/];
  const ctx = () => { try { const L = __pb.L(), LV = window.Learn && Learn.LV, TV = window.Teach && Teach.TV, g = window.Games && Games.GV.g;
    return ['m=' + L.mode, LV && 'tab=' + LV.tab, LV && 'wf=' + LV.wf, LV && LV.sheet && ('ls=' + LV.sheet.k + ':' + (LV.sheet.w || LV.sheet.id || '') + ':' + (LV.sheet.mode || '')), LV && LV.sess && 'sess=' + LV.sess.kind, TV && 'tt=' + TV.tab, TV && 'tf=' + TV.f, TV && 'rf=' + TV.rf, TV && TV.sheet && ('ts=' + TV.sheet.k + ':' + (TV.sheet.mode || '')), g && 'g=' + g.kind].filter(Boolean).join(' '); } catch (e) { return '?'; } };
  const scan = (s, where) => { if (!s || typeof s !== 'string') return; for (const p of PAT) { const m = s.match(p); if (m) window.__hits.push({ p: String(p), s: s.slice(Math.max(0, m.index - 50), m.index + 40).replace(/\s+/g, ' '), ctx: ctx(), where }); } };
  const ATTR = ['aria-label', 'title', 'placeholder', 'alt'];
  /* interfaz en un solo idioma: en la de Karolina (polaco) no puede haber botones, títulos ni etiquetas en español, y al revés */
  const UI = { es: ['Zamknij', 'Zapisz', 'Anuluj', 'Dodaj', 'Nagraj', 'Zwroty', 'Ścieżka', 'Powtórka', 'Razem', 'Ulubione', 'Usuń', 'Ukryj', 'Zmień', 'Zacznij', 'Pomiń', 'Synchronizuj teraz', 'Urządzenia', 'Przypomnienia', 'Wyślij', 'Gotowe'],
    pl: ['Cerrar', 'Guardar', 'Cancelar', 'Agregar', 'Grabar', 'Frases', 'Perfil', 'Ruta', 'Repaso', 'Juntos', 'Favoritas', 'Eliminar', 'Ocultar', 'Modificar', 'Continuar', 'Empezar', 'Saltar', 'Sincronizar ahora', 'Dispositivos', 'Recordatorios', 'Enviar', 'Listo'] };
  const uiCheck = n => { const lg = (window.__pb && __pb.L && document.documentElement.lang) || ''; const bad = UI[lg === 'pl' ? 'pl' : 'es']; if (!n.querySelectorAll) return;
    [n, ...n.querySelectorAll('.btn, nav button, .tabs button, h2, h3, label, .seg button, .chip')].forEach(e => { if (!e.matches || !e.matches('.btn, nav button, .tabs button, h2, h3, label, .seg button, .chip') || e.closest('.opt, .wrow, .tok, .wt, .sheet .kv')) return;
      const tx = (e.textContent || '').replace(/[^\p{L} ]/gu, '').trim(); if (bad.includes(tx)) window.__hits.push({ p: 'idioma', s: tx + ' ← ' + e.outerHTML.slice(0, 60), ctx: ctx(), where: 'ui' }); }); };
  new MutationObserver(ms => { for (const m of ms) {
    if (m.type === 'characterData') scan(m.target.data, 'text');
    else if (m.type === 'attributes') scan(m.target.getAttribute(m.attributeName), m.attributeName);
    else m.addedNodes.forEach(n => { if (n.nodeType === 3) scan(n.data, 'text'); else if (n.nodeType === 1 && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') { scan(n.textContent, 'nodo'); uiCheck(n); [n, ...n.querySelectorAll('*')].forEach(e => { ATTR.forEach(a => scan(e.getAttribute(a), a)); if ((e.tagName === 'INPUT' || e.tagName === 'TEXTAREA') && e.value) scan(e.value, 'valor'); }); } });
  } }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
};

/* ---- recorrido (dentro de la página). Cada paso espera una microtarea: así el observador anota el contexto correcto */
const WALK = () => {
  const tick = () => new Promise(r => setTimeout(r, 0));
  const R = () => __pb.render();
  const st = async (n, f) => { try { await f(); } catch (e) { (window.__werr = window.__werr || []).push(n + ': ' + e.message); } await tick(); };
  const lettersOk = e => { e.got = e.blanks.map(b => b.a); return Learn.lettersAns(e); };
  async function playSess(maxSteps, mistakes) {
    const s = Learn.LV.sess; let g = 0, wrong = 0;
    while (s && !s.end && g++ < (maxSteps || 400)) {
      const e = s.steps ? s.steps[s.i] : null;
      if (s.kind === 'cards') { if (!s.shown) Learn.A.lshow(); else Learn.A.lgrade({ g: g % 3 }); await tick(); continue; }
      if (s.kind === 'dialog') { Learn.A.ldstep(); await tick(); continue; }
      if (!e) break;
      if (e.type === 'intro' || s.fb) { Learn.A.lnext(); await tick(); continue; }
      if (mistakes && wrong < mistakes && g % 2) { wrong++; Learn.answer(e.opts ? e.opts.find(o => o !== e.ans) || 'zz' : 'zzz'); await tick(); continue; }
      if (e.blanks) Learn.answer(lettersOk(e)); else Learn.answer(e.ans);
      window.__cov.steps++; await tick();
    }
    if (s && s.end) { Learn.A.lend(); await tick(); if (Learn.LV.sess) { Learn.A.lend(); await tick(); } }
  }
  window.__walkLearn = async c => {
    const L = __pb.L(), C = LearnCourse(c), S = window.__SETS[c]; L.mode = 'learn:' + c; Learn.LV.sess = null; Learn.LV.sheet = null; R(); await tick();
    for (const tab of ['path', 'review', 'words', 'fav', 'social', 'profile']) await st('tab ' + tab, () => Learn.A.ltab({ k: tab }));
    await st('path', () => Learn.A.ltab({ k: 'path' }));
    /* las 14 tradiciones de «Navidad en dos países» (la de hoy depende de la fecha: así se revisan todas, siempre) */
    if (window.Learn && Learn.XMAS) for (let i = 0; i < Learn.XMAS.length; i++) await st('navidad ' + i, () => Learn.A.lxm({ v: 1 }));
    for (const u of C.units) { await st('unit ' + u.k, () => { Learn.LV.open = u.k; R(); });
      for (const lv of u.levels) for (const l of lv.lessons) await st('les ' + l.id, () => { Learn.LV.sheet = { k: 'les', id: l.id }; R(); });
      Learn.LV.sheet = null; }
    /* todas las lecciones de todas las unidades (sin teclado y con teclado, alternando por unidad); la unidad envenenada, en los dos modos */
    window.__cov = window.__cov || { steps: 0, lessons: 0, games: 0, sheets: 0 };
    for (const [ui, u] of C.units.entries()) {
      const modes = u.k === S.unit ? ['easy', 'type'] : [ui % 2 ? 'type' : 'easy'];
      for (const wm of modes) { L.wmode = L.wmode || {}; L.wmode[c] = wm;
        for (const l of u.levels.flatMap(lv => lv.lessons)) { if (l.kind === 'game') continue; await st('lesson ' + l.id + ' ' + wm, () => { Learn.startLesson(c, l.id); R(); }); await st('play ' + l.id, () => playSess(400, u.k === S.unit ? 3 : 1)); window.__cov.lessons++; } } }
    await st('playdl', () => Learn.A.lplaydl({ id: S.dlId }));
    const tu = C.units.find(u => u.k === 'tutor');
    if (tu) for (const l of tu.levels.flatMap(lv => lv.lessons)) { if (l.kind === 'game') continue; await st('tutor ' + l.id, () => { Learn.startLesson(c, l.id); R(); }); await st('play ' + l.id, () => playSess(200, 1)); }
    await st('review', async () => { Learn.A.ltab({ k: 'review' }); await tick(); Learn.A.lrev(); await tick(); await playSess(300); });
    await st('favrev', async () => { Learn.A.ltab({ k: 'fav' }); await tick(); Learn.A.lfavrev(); await tick(); await playSess(300); });
    await st('words', () => { Learn.A.ltab({ k: 'words' }); Learn.LV.wn = 2000; R(); });
    await st('search', () => { Learn.LV.q = 'a'; R(); });
    await st('hid', () => { Learn.LV.q = ''; Learn.A.lwf({ v: 'hid' }); });
    /* hojas: solo de frases que se ven en la lista de «Quitadas» y en la lista de todas */
    for (const k of [...document.querySelectorAll('[data-a="lword"]')].map(b => b.dataset.k)) { await st('qword ' + k, () => Learn.A.lword({ k })); await st('qclose', () => Learn.A.lclose()); }
    await st('all', () => Learn.A.lwf({ v: 'all' }));
    const keys = [...new Set([...document.querySelectorAll('[data-a="lword"]')].map(b => b.dataset.k))].slice(0, 14).concat(C.items[S.sed] ? [S.sed] : []);
    for (const k of keys) { await st('word ' + k, () => Learn.A.lword({ k })); await st('edit ' + k, () => Learn.A.ledit()); await st('cancel', () => Learn.A.ledcancel()); await st('close', () => Learn.A.lclose()); }
    await st('streak', () => Learn.A.lstreak()); await st('close', () => Learn.A.lclose());
    for (const scope of [null].concat(C.units.slice(0, 4).map(u => u.k))) for (const g of Games.list(c, scope).filter(x => !x.a.off)) {
      await st('game ' + g.k + ' ' + scope, () => { Games.start(c, g.k, scope, null); R(); });
      await st('auto ' + g.k, () => { Games.autoplay(); R(); window.__cov.games++; }); await st('exit', () => Games.exit()); }
    /* positivas: la edición propia, la frase del tutor y el ejemplo editado por el tutor se ven */
    const pos = window.__pos = {};
    if (C.items[S.sed]) { Learn.A.lword({ k: S.sed }); await tick(); pos.mia = document.querySelector('.sheet').textContent.includes('MIA·' + S.sed); Learn.A.lclose(); await tick(); }
    const tk = Object.keys(C.items).find(k => C.items[k].tch && !/TUTORDEL/.test(C.items[k].tx)); pos.tutorWord = !!tk;
    if (tk) { Learn.A.lword({ k: tk }); await tick(); pos.tutorTx = /TUTOR·/.test(document.querySelector('.sheet').textContent); Learn.A.lclose(); await tick(); }
    const ejk = Object.keys(window.__EJ[c] || {})[0];
    if (ejk) { Learn.A.lword({ k: ejk }); await tick(); pos.ej = document.querySelector('.sheet').textContent.includes(window.__EJ[c][ejk]); Learn.A.lclose(); await tick(); } else pos.ej = true;
    Learn.LV.sess = null; R(); await tick();
  };
  window.__walkTeach = async c => {
    const L = __pb.L(); L.mode = 'teach:' + c; Teach.TV.sheet = null; R(); await tick();
    for (const tab of ['add', 'rec', 'items', 'asks', 'student', 'profile']) await st('ttab ' + tab, () => Teach.A.ttab({ k: tab }));
    await st('rec', () => Teach.A.ttab({ k: 'rec' }));
    for (const rf of ['none', 'old', 'fav', 'hard', 'all']) await st('rf ' + rf, () => Teach.A.trf({ v: rf }));
    await st('items', () => Teach.A.ttab({ k: 'items' }));
    for (const f of ['all', 'none', 'old', 'nophoto', 'hid', 'rev', 'ed', 'ask', 'fav']) {
      await st('tf ' + f, () => { Teach.A.tf({ v: f }); Teach.TV.n = 2000; R(); });
      for (const k of [...document.querySelectorAll('[data-a="tsheet"]')].slice(0, 6).map(b => b.dataset.k)) { await st('ts ' + k, () => Teach.A.tsheet({ k })); await st('tedit', () => Teach.A.tedit()); await st('tcancel', () => Teach.A.tedcancel()); await st('tclose', () => Teach.A.tclose()); }
    }
    await st('asks', () => Teach.A.ttab({ k: 'asks' })); await st('student', () => Teach.A.ttab({ k: 'student' }));
  };
};

const srv = spawn('python3', ['-m', 'http.server', '8794', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const ALLOW = (h, c) => {
  /* lo oculto por el tutor se ve en «Quitadas» (estudiante) y en «Ocultas» (tutor), con su hoja */
  if (h.p === '/HID·/' && (/\bwf=hid\b/.test(h.ctx) || /\btf=hid\b/.test(h.ctx))) return true;
  /* una pregunta sobre una frase que después se eliminó sigue en su bandeja y en «Tus preguntas», con su frase */
  if (h.p === '/DEL·/' && (/\btt=asks\b/.test(h.ctx) || /\btab=profile\b/.test(h.ctx)) && /Co to\?|¿Y esta\?/.test(h.s)) return true;
  return false;
};
async function run(p, viewport, dark) {
  const ctx = await br.newContext({ viewport, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' }); await fake(ctx);
  const pg = await ctx.newPage(); const perr = []; pg.on('pageerror', e => perr.push(e.message));
  const EJ = { tico: {} }; for (const k of Object.keys(DATA.tico.items).slice(0, 40)) { const e = POISON.tico.edits.ed[k]; if (e && e.ej && !SETS.tico.del.includes(k) && !SETS.tico.hid.includes(k) && k !== SETS.tico.sed) { EJ.tico[k] = e.ej; break; } }
  await pg.addInitScript(SCAN); await pg.addInitScript(WALK); await pg.addInitScript(([s, ej]) => { window.__SETS = s; window.__EJ = ej; }, [SETS, EJ]);
  await pg.goto('http://localhost:8794/#' + code(p)); await pg.waitForTimeout(1500);
  await pg.evaluate(() => PBSync.run('t'));
  const learnC = p === 'aaron' ? 'pl' : 'tico', teachC = p === 'aaron' ? 'tico' : 'pl';
  const t0 = Date.now();
  await pg.evaluate(c => window.__walkLearn(c), learnC);
  await pg.evaluate(c => window.__walkTeach(c), teachC);
  const r = await pg.evaluate(() => ({ hits: window.__hits, werr: window.__werr || [], cov: window.__cov, pos: window.__pos }));
  await ctx.close();
  const seen = new Set(), bad = r.hits.filter(h => !ALLOW(h)).filter(h => { const k = h.p + h.ctx.replace(/ts=\S+|ls=word:\S+/g, '') + h.s.slice(40, 70); if (seen.has(k)) return false; seen.add(k); return true; });
  return { bad, werr: r.werr, perr, cov: r.cov, pos: r.pos, secs: Math.round((Date.now() - t0) / 1000) };
}
for (const [p, vp, dark] of [['aaron', { width: 412, height: 860 }, false], ['karolina', { width: 820, height: 1180 }, true]]) {
  const r = await run(p, vp, dark);
  console.log(`\n${p}: recorrido en ${r.secs} s · ${r.cov.lessons} lecciones, ${r.cov.steps} respuestas, ${r.cov.games} juegos`);
  const byPat = {}; r.bad.forEach(h => { (byPat[h.p] = byPat[h.p] || []).push(h); });
  for (const pat in byPat) { const ks = [...new Set(byPat[pat].map(h => (h.s.match(/(?:RAW|DEL|HID|TUTORDEL)·([\w]+)/) || [])[1]).filter(Boolean))]; console.log(`  ${pat} (${byPat[pat].length}) claves: ${ks.join(', ')}`); (process.env.PB_ALL ? byPat[pat].filter((h, i, arr) => arr.findIndex(x => (x.s.match(/·(\w+)/) || [])[1] === (h.s.match(/·(\w+)/) || [])[1] && x.ctx.split(' ').slice(0, 5).join() === h.ctx.split(' ').slice(0, 5).join()) === i) : byPat[pat].slice(0, 14)).forEach(h => console.log(`    [${h.ctx}] ${h.where}: …${h.s}…`)); }
  ok(!r.bad.length, `${p}: ningún texto crudo, eliminado, oculto fuera de su lugar ni basura en pantalla`);
  ok(!r.werr.length, `${p}: el recorrido no tropezó con errores` + (r.werr.length ? ': ' + r.werr.slice(0, 8).join(' | ') : ''));
  ok(!r.perr.length, `${p}: sin errores de JavaScript` + (r.perr.length ? ': ' + r.perr.slice(0, 5).join(' | ') : ''));
  ok(r.cov.lessons > 40 && r.cov.steps > 300 && r.cov.games >= 6, `${p}: el recorrido cubrió de verdad (lecciones, respuestas y juegos)`);
  if (!REAL) ok(r.pos.mia && r.pos.tutorWord && r.pos.tutorTx && r.pos.ej, `${p}: se ven la edición propia, la frase del tutor y el ejemplo editado por el tutor (${JSON.stringify(r.pos)})`);
}
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien: F18 pasa.');
process.exit(errs.length ? 1 : 0);
