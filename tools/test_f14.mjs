// Auditoría: toca TODOS los botones de cada pantalla (y los de las hojas que abren) en cada modo, para los dos perfiles.
// Busca errores, botones que no hacen nada y hojas vacías.   Uso: cd tools && node test_f14.mjs (puerto 8787)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [], noop = [], log = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('push/vapid.json', { v: 1, pub: Buffer.alloc(65, 4).toString('base64url') });
seed('courses/tico/asks.json', { v: 1, items: [{ id: 'q1', k: 'e19', q: '¿Qué significa?', by: 'karolina', t: 1 }] });
/* con PB_DATA=<carpeta de un clon de puente-box-data> recorre la app con los datos reales (solo lectura: lo que la app
   escribe queda en memoria y nunca vuelve al repo) */
if (process.env.PB_DATA) {
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const walk = (dir, pre) => { for (const n of readdirSync(dir)) { if (n === '.git' || n === '.github') continue; const f = join(dir, n), rel = pre ? pre + '/' + n : n; if (statSync(f).isDirectory()) walk(f, rel); else files[rel] = { sha: 'r' + (++shaN), content: readFileSync(f).toString('base64') }; } };
  walk(process.env.PB_DATA, ''); console.log('datos reales:', Object.keys(files).length, 'archivos');
}
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    if (req.method() === 'DELETE') { delete files[p]; return route.fulfill({ status: 200, headers: cors, body: '{}' }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8787', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] }); await fake(ctx);
const pg = await ctx.newPage();
let curErr = [];
pg.on('pageerror', e => curErr.push(e.message));
pg.on('dialog', d => d.dismiss());
await pg.addInitScript(() => {
  window.__fx = 0;
  HTMLMediaElement.prototype.play = function () { window.__fx++; return Promise.resolve(); };
  const oldVib = navigator.vibrate; navigator.vibrate = () => { window.__fx++; return true; };
  if (navigator.clipboard) navigator.clipboard.writeText = async () => { window.__fx++; };
  HTMLInputElement.prototype.click = function () { if (this.type === 'file') { window.__fx++; return; } return HTMLElement.prototype.click.call(this); };
  window.open = () => { window.__fx++; return null; };
  navigator.mediaDevices && (navigator.mediaDevices.getUserMedia = async () => { window.__fx++; throw new Error('sin micrófono en la prueba'); });
});
/* además de los errores, se revisa cada texto que aparece: undefined, NaN, null, [object …] o un {marcador} sin reemplazar */
await pg.addInitScript(() => {
  window.__junk = [];
  const PAT = [/\bundefined\b/, /\bNaN\b/, /\bnull\b/, /\[object /, /\{[a-z]\w*\}/, /Invalid Date/];
  const scan = (s, w) => { if (!s || typeof s !== 'string') return; for (const p of PAT) { const m = s.match(p); if (m) window.__junk.push(w + ': …' + s.slice(Math.max(0, m.index - 40), m.index + 30).replace(/\s+/g, ' ') + '…'); } };
  const ATTR = ['aria-label', 'title', 'placeholder', 'alt'];
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') scan(m.target.data, 'texto'); else if (m.type === 'attributes') scan(m.target.getAttribute(m.attributeName), m.attributeName); else m.addedNodes.forEach(n => { if (n.nodeType === 3) scan(n.data, 'texto'); else if (n.nodeType === 1 && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE') { scan(n.textContent, 'nodo'); [n, ...n.querySelectorAll('*')].forEach(e => ATTR.forEach(a => scan(e.getAttribute(a), a))); } }); } })
    .observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
});
let who = null; const JUNK = [];
async function connect(p) { try { JUNK.push(...await pg.evaluate(() => window.__junk || [])); } catch (e) {} await pg.goto('http://localhost:8787/?' + p + '#' + code(p)); await pg.waitForTimeout(1200); who = p; }
const SCREENS = {
  aaron: [['home', null, null], ['learn', 'learn:pl', 'path'], ['learn', 'learn:pl', 'review'], ['learn', 'learn:pl', 'words'], ['learn', 'learn:pl', 'social'], ['learn', 'learn:pl', 'profile'],
    ['teach', 'teach:tico', 'add'], ['teach', 'teach:tico', 'rec'], ['teach', 'teach:tico', 'items'], ['teach', 'teach:tico', 'asks'], ['teach', 'teach:tico', 'student'], ['teach', 'teach:tico', 'profile'], ['cal', 'cal', null],
    ['lesson', 'learn:pl', 'path'], ['game', 'learn:pl', 'path']],
  karolina: [['home', null, null], ['learn', 'learn:tico', 'path'], ['learn', 'learn:tico', 'review'], ['learn', 'learn:tico', 'profile'], ['teach', 'teach:pl', 'add'], ['teach', 'teach:pl', 'items'], ['cal', 'cal', null], ['lesson', 'learn:tico', 'path']]
};
async function goto(p, [kind, mode, tab]) {
  if (who !== p || !(await pg.evaluate(() => !!(window.PBSync && PBSync.conf())))) await connect(p);
  await pg.evaluate(([kind, mode, tab]) => {
    const L = __pb.L(), V = __pb.V;
    if (window.Games && Games.GV.g) Games.exit(); if (window.Learn) { Learn.LV.sess = null; Learn.LV.sheet = null; }
    if (window.Teach) { Teach.TV.sheet = null; } if (window.Cal) { Cal.CV.form = null; } V.sheet = null; V.tab = 'course';
    L.mode = mode;
    if (kind === 'learn' || kind === 'lesson' || kind === 'game') Learn.LV.tab = tab;
    if (kind === 'teach') Teach.TV.tab = tab;
    __pb.render();
    if (kind === 'lesson') { const c = mode.split(':')[1], l = Learn.lessons(c).find(x => x.kind === 'learn'); Learn.startLesson(c, l.id); __pb.render(); }
    if (kind === 'game') { Games.start(mode.split(':')[1], 'mem', null, null); __pb.render(); }
  }, [kind, mode, tab]);
  await pg.waitForTimeout(120);
}
const snap = () => pg.evaluate(() => { const h = document.getElementById('app').innerHTML.replace(/\d{10,}/g, ''); let x = 0; for (let i = 0; i < h.length; i++) x = (x * 31 + h.charCodeAt(i)) | 0; return { html: h.length + ':' + x, toast: (document.querySelector('.toast') || {}).textContent || '', fx: window.__fx, ov: !!document.querySelector('.ov,.sheet'), url: location.href }; });   /* huella de todo el HTML (antes solo los primeros 20 000 caracteres: cerrar una hoja al final de una lista larga parecía «sin efecto») */
const buttons = (scope) => pg.evaluate(sc => [...document.querySelectorAll((sc || '') + ' [data-a]')].filter(b => !b.disabled && b.offsetParent !== null && b.getAttribute('data-a') !== 'close' && !b.classList.contains('ov')).map(b => {
  const sel = ['a', 'v', 'k', 'i', 'id', 'w', 't', 'c'].map(k => b.dataset[k] != null ? `[data-${k}="${CSS.escape(b.dataset[k])}"]` : '').join(''); return { sel: b.tagName.toLowerCase() + '[data-a]' + sel,   /* con la etiqueta: «Cerrar» de una hoja no se confunde con el fondo .ov, que tiene el mismo data-a */ a: b.dataset.a, txt: (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 30) };
}).filter((x, i, arr) => arr.findIndex(y => y.sel === x.sel) === i), scope);
let clicks = 0;
async function tap(sel) { const el = await pg.$(sel); if (!el) return false; try { await el.click({ timeout: 1500 }); } catch (e) { await pg.evaluate(s => { const b = document.querySelector(s); b && b.click(); }, sel); } await pg.waitForTimeout(140); clicks++; return true; }
const SKIP = new Set(['outyes', 'tokset', 'pkeys', 'lreset', 'reset']);
for (const p of Object.keys(SCREENS)) for (const sc of SCREENS[p]) {
  await goto(p, sc);
  const list = await buttons('#app');
  for (const b of list) {
    if (SKIP.has(b.a)) continue;
    await goto(p, sc); curErr = [];
    const before = await snap();
    if (!(await tap(b.sel))) continue;
    const after = await snap();
    const where = `${p} ${sc.filter(Boolean).join('/')} · ${b.a}${b.txt ? ' «' + b.txt + '»' : ''}`;
    if (curErr.length) errs.push(where + ' → error: ' + curErr.join(' | '));
    const changed = before.html !== after.html || before.toast !== after.toast || before.fx !== after.fx || before.url !== after.url || before.ov !== after.ov;
    if (!changed) noop.push(where);
    /* hojas: su contenido y un nivel de botones dentro */
    if (after.ov && !before.ov) {
      const txt = await pg.evaluate(() => (document.querySelector('.sheet') || {}).textContent || '');
      if (txt.replace(/\s/g, '').length < 4) errs.push(where + ' → hoja vacía');
      const inner = await buttons('.sheet');
      for (const ib of inner) {
        if (SKIP.has(ib.a)) continue;
        await goto(p, sc); await tap(b.sel); curErr = [];
        const b2 = await snap(); if (!(await tap(ib.sel))) continue; const a2 = await snap();
        const w2 = where + ' › ' + ib.a + (ib.txt ? ' «' + ib.txt + '»' : '');
        if (curErr.length) errs.push(w2 + ' → error: ' + curErr.join(' | '));
        if (b2.html === a2.html && b2.toast === a2.toast && b2.fx === a2.fx && b2.url === a2.url && b2.ov === a2.ov) noop.push(w2);
      }
    }
  }
  log.push(`${p} ${sc.filter(Boolean).join('/')}: ${list.length} botones`);
}
console.log(log.join('\n'));
console.log(`\n${clicks} toques.`);
console.log('\nSin efecto visible (' + noop.length + '):\n  ' + noop.join('\n  '));
const junk = [...new Set(JUNK.concat(await pg.evaluate(() => window.__junk || [])))];
ok(!junk.length, 'ningún texto en pantalla con undefined, NaN, null, [object], {marcador} ni fechas inválidas' + (junk.length ? ':\n  ' + junk.slice(0, 20).join('\n  ') : ''));
ok(!errs.length, 'ningún botón da error ni abre una hoja vacía' + (errs.length ? ':\n  ' + errs.join('\n  ') : ''));
await br.close(); srv.kill();
process.exit(errs.length ? 1 : 0);
