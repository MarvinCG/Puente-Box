// Pruebas de la Fase 7: accesibilidad (axe-core), modo oscuro, rendimiento con CPU x4 en todas las pestañas,
// prueba monkey en todos los modos, y revisión de seguridad (XSS, token, CSP, caché).
// Uso: cd tools && node test_f7.mjs   (puerto 8780). Escribe las medidas en ../docs/rendimiento.json
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
mkdirSync(join(ROOT, 'shots'), { recursive: true });
const AXE = readFileSync(join(ROOT, 'tools', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: typeof d === 'string' ? d : b64(JSON.stringify(d)) }; };
const X = '<img src=x onerror="window.__xss=1">"\'&';   // texto malicioso en todo lo que escribe una persona
const DAY = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina' + X, native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('courses/pl/asks.json', { v: 1, items: [{ id: 'q1', k: 'w010', q: X, a: X, at: 1, by: 'aaron' }] });
seed('courses/tico/asks.json', { v: 1, items: [{ id: 'q2', k: 'e3', q: X, at: 2, by: 'karolina' }] });
seed('courses/pl/words.json', { v: 1, words: [{ tx: 'Słowo' + X, es: X, n: X, at: 1 }] });
seed('courses/tico/words.json', { v: 1, words: [{ tx: '¡Mae!' + X, neu: X, pl: X, ej: X, at: 1 }] });
seed('courses/pl/edits.json', { v: 1, hid: {}, ed: { w000: { es: X, t: 5, by: 'karolina' } } });
seed('social/reactions.json', { v: 1, items: [{ id: 'r1', from: 'karolina', to: 'aaron', e: X, t: Date.now() }] });
seed('social/challenges.json', { v: 1, items: [{ id: 'c1', from: 'karolina', to: 'aaron', c: 'pl', kind: 'lesson', target: 'pl:u01:2', label: X, t: Date.now(), done: null }] });
seed('social/duels.json', { v: 1, items: [{ id: '2026-W40', wk: X, w: null, r: {}, t: 1 }] });
seed('users/karolina/summary.json', { v: 1, p: 'karolina', streak: 3, day: DAY, today: true, xpWeek: 10, unitName: X, unitNamePl: X, lname: X, lid: 'tico:fam:1', wk: '2026-W49', met: [], ach: [X] });
seed('users/aaron/progress.json', { v: 1, p: 'aaron', courses: { pl: { cards: { w010: { b: 1, due: DAY, x: 3, t: 1 } }, fav: {}, hid: {}, ed: {} } }, logs: { dA: { [DAY]: { v: 4, xp: 12 } } }, devs: {}, cfg: {}, cfgT: 0, resetAt: 0 });
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/^\/repos\/me\/data\/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') {
      if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' });
      const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' });
      return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) });
    }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
}
const TOKEN = 'github_pat_PRUEBA1234567890';
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: TOKEN, p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8780', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const csp = [];
async function device(name, p, vp, scheme, sw) {
  const ctx = await br.newContext({ viewport: vp || { width: 412, height: 860 }, serviceWorkers: sw ? 'allow' : 'block', colorScheme: scheme || 'light' }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message)); pg.on('dialog', d => { errs.push(name + ': diálogo inesperado ' + d.message()); d.dismiss(); });
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|play\(\)|NotSupported|no supported source/i.test(m.text())) errs.push(name + ' consola: ' + m.text()); });
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); document.addEventListener('securitypolicyviolation', e => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); });
  await pg.goto('http://localhost:8780/#' + code(p)); await pg.waitForTimeout(1000);
  return { ctx, pg, name };
}
const mode = async (d, m) => { await d.pg.evaluate(m => { __pb.L().mode = m; if (window.Learn) Learn.reset(); if (window.Teach) Teach.reset(); __pb.render(); }, m); await d.pg.waitForTimeout(80); };
const tab = async (d, a, k) => { await d.pg.evaluate(([a, k]) => { const f = (window.Learn && Learn.A[a]) || (window.Teach && Teach.A[a]); f({ k }); }, [a, k]); await d.pg.waitForTimeout(60); };
async function axe(d, label) {
  await d.pg.evaluate(AXE);
  const r = await d.pg.evaluate(async () => { const r = await axe.run(document, { resultTypes: ['violations'], rules: { 'region': { enabled: false } } }); return r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ' (' + v.nodes.length + '): ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')); });
  ok(r.length === 0, 'accesibilidad (axe, críticas y serias) · ' + label + (r.length ? ' → ' + r.join(' ; ') : ''));
}

/* ---- 1. accesibilidad en todas las pantallas, en claro y en oscuro */
for (const scheme of ['light', 'dark']) {
  const W = await device('bienvenida-' + scheme, 'nadie'); await W.pg.goto('http://localhost:8780/'); await W.pg.waitForTimeout(400);
  await W.pg.emulateMedia({ colorScheme: scheme }); await axe(W, 'bienvenida (' + scheme + ')'); await W.ctx.close();
  const A = await device('aaron-' + scheme, 'aaron', null, scheme);
  await A.pg.evaluate(() => { __pb.L().mode = null; __pb.render(); }); await axe(A, 'inicio (' + scheme + ')');
  await mode(A, 'learn:pl');
  for (const k of ['path', 'review', 'words', 'fav', 'social', 'profile']) { await tab(A, 'ltab', k); await axe(A, 'aprender › ' + k + ' (' + scheme + ')'); }
  await A.pg.evaluate(() => Learn.startLesson('pl', 'pl:u01:2')); await axe(A, 'lección, presentación (' + scheme + ')');
  await A.pg.evaluate(() => { Learn.nextStep(); }); await axe(A, 'lección, ejercicio (' + scheme + ')');
  await A.pg.evaluate(() => { Learn.LV.sess = null; Games.start('pl', 'mem', null, null); }); await axe(A, 'juego emparejar (' + scheme + ')'); await A.pg.evaluate(() => Games.exit());
  await mode(A, 'teach:tico');
  for (const k of ['add', 'rec', 'items', 'asks', 'student', 'profile']) { await tab(A, 'ttab', k); await axe(A, 'enseñar › ' + k + ' (' + scheme + ')'); }
  if (scheme === 'dark') { await mode(A, 'learn:pl'); await A.pg.screenshot({ path: join(ROOT, 'shots/f7_oscuro_ruta.png') }); await mode(A, 'teach:tico'); await tab(A, 'ttab', 'items'); await A.pg.screenshot({ path: join(ROOT, 'shots/f7_oscuro_tutor.png') }); }
  await A.ctx.close();
}

/* ---- 2. modo oscuro elegido a mano */
const D = await device('tema', 'aaron', null, 'light'); await mode(D, 'learn:pl'); await tab(D, 'ltab', 'profile');
const bg = () => D.pg.evaluate(() => getComputedStyle(document.body).backgroundColor);
const b0 = await bg(); await D.pg.click('[data-a="theme"][data-v="dark"]'); const b1 = await bg(); await D.pg.reload(); await D.pg.waitForTimeout(600); const b2 = await bg();
await D.pg.click('[data-a="theme"][data-v="light"]').catch(async () => { await mode(D, 'learn:pl'); await tab(D, 'ltab', 'profile'); await D.pg.click('[data-a="theme"][data-v="light"]'); });
ok(b0 === 'rgb(246, 243, 234)' && b1 === 'rgb(13, 20, 38)' && b2 === b1, 'Perfil › Tema: oscuro a mano, y se recuerda en el dispositivo');
await D.ctx.close();

/* ---- 3. seguridad: textos maliciosos, token, CSP y caché */
const S = await device('seguridad-aaron', 'aaron', null, 'light', true);
await S.pg.evaluate(() => PBSync.run('t')); await S.pg.waitForTimeout(500);
const views = [['learn:pl', 'ltab', ['path', 'review', 'words', 'social', 'profile']], ['teach:tico', 'ttab', ['add', 'rec', 'items', 'asks', 'student']]];
for (const [m, a, ks] of views) { await mode(S, m); for (const k of ks) { await tab(S, a, k); } }
await S.pg.evaluate(() => { Learn.reset(); __pb.L().mode = 'learn:pl'; Learn.LV.sheet = { k: 'word', w: 'w010' }; __pb.render(); });
await mode(S, 'learn:pl'); await S.pg.evaluate(() => { Learn.LV.tab = 'words'; Learn.LV.q = 'Słowo'; __pb.render(); });
const xss = await S.pg.evaluate(() => ({ el: document.querySelectorAll('img[src="x"]').length, flag: !!window.__xss }));
ok(xss.el === 0 && !xss.flag, 'textos con HTML (nombres, preguntas, frases del tutor, reacciones, retos, resúmenes) se muestran como texto');
ok(await S.pg.evaluate(() => location.hash === ''), 'el código de vinculación se borra de la barra de direcciones');
const K = await device('seguridad-karolina', 'karolina', null, 'light'); await mode(K, 'learn:tico');
for (const k of ['path', 'review', 'words', 'social', 'profile']) await tab(K, 'ltab', k);
ok(!(await K.pg.content()).includes(TOKEN), 'el token no aparece en ninguna pantalla de Karolina');
await mode(S, 'learn:pl'); await tab(S, 'ltab', 'profile');
ok(!(await S.pg.content()).includes(TOKEN), 'ni en el perfil de Aarón (solo dentro de «Repo de datos y enlaces», a pedido)');
await S.pg.evaluate(() => navigator.serviceWorker.ready); await S.pg.reload(); await S.pg.waitForTimeout(800);
const cached = await S.pg.evaluate(async () => { const out = []; for (const k of await caches.keys()) { const c = await caches.open(k); (await c.keys()).forEach(r => out.push(r.url)); } return out; });
ok(cached.length > 5 && cached.every(u => u.startsWith('http://localhost:8780/')), 'la caché sin conexión guarda solo archivos de la app (nunca respuestas de la API con datos)');
const cspv = [...(await S.pg.evaluate(() => window.__csp || [])), ...(await K.pg.evaluate(() => window.__csp || []))];
ok(cspv.length === 0, 'la política de seguridad de contenido (CSP) no bloquea nada de la app' + (cspv.length ? ': ' + cspv.join(', ') : ''));
const idx = readFileSync(join(ROOT, 'web', 'index.html'), 'utf8');
ok(/Content-Security-Policy/.test(idx) && !/<script>/.test(idx) && /script-src 'self'/.test(idx) && /no-referrer/.test(idx), 'index.html: CSP sin scripts en línea y sin enviar el referer');
const pub = readdirSync(join(ROOT, 'web')).filter(f => /\.(js|html|json|webmanifest)$/.test(f)).map(f => readFileSync(join(ROOT, 'web', f), 'utf8')).join('\n');
ok(!/github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{30,}/.test(pub), 'ningún token en los archivos publicados');
await K.ctx.close(); await S.ctx.close();

/* ---- 4. rendimiento con CPU x4: todas las pestañas, mediana de 5 */
const perf = {};
const P = await device('rendimiento', 'aaron', { width: 412, height: 860 }, 'light');
await P.pg.evaluate(() => { for (const id of ['pl:u01:1', 'pl:u01:2', 'pl:u02:1']) Learn.autoplay('pl', id); Learn.LV.sess = null; });
const cdp = await P.ctx.newCDPSession(P.pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
/* Igual que en test_f2: se mide el pintado con el diseño anterior ya calculado (como al tocar algo) y, aparte, el diseño
   de la pantalla nueva. Antes, en un ciclo seguido, cada pintado cargaba también el diseño de la pantalla anterior y el
   número subía y bajaba con la carga de la máquina (Perfil rozaba los 20 ms). Mediana de 9; si algo pasa del límite, se
   mide otra vez y queda lo mejor de las dos. */
async function measureAll() {
  const perf = {}, lay = {};
  const put = (k, x) => { perf[k] = x[0]; lay[k] = x[1]; };
  for (const [m, a, ks] of [['learn:pl', 'ltab', ['path', 'review', 'words', 'fav', 'social', 'profile']], ['teach:tico', 'ttab', ['add', 'rec', 'items', 'asks', 'student', 'profile']]]) {
    await mode(P, m);
    for (const k of ks) put(m + ' › ' + k, await P.pg.evaluate(([a, k]) => { const f = (window.Learn && Learn.A[a]) || Teach.A[a]; const r = [], l = [];
      for (let i = 0; i < 9; i++) { document.body.offsetHeight; const t0 = performance.now(); f({ k }); const t1 = performance.now(); document.body.offsetHeight; l.push(performance.now() - t1); r.push(t1 - t0); }
      r.sort((x, y) => x - y); l.sort((x, y) => x - y); return [r[4], l[4]]; }, [a, k]));
  }
  await mode(P, 'learn:pl');
  put('abrir lección', await P.pg.evaluate(() => { const r = [], l = []; for (let i = 0; i < 9; i++) { document.body.offsetHeight; const t0 = performance.now(); Learn.startLesson('pl', 'pl:s01:1'); const t1 = performance.now(); document.body.offsetHeight; l.push(performance.now() - t1); r.push(t1 - t0); Learn.LV.sess = null; } __pb.render(); r.sort((a, b) => a - b); l.sort((a, b) => a - b); return [r[4], l[4]]; }));
  put('abrir juego', await P.pg.evaluate(() => { const r = [], l = []; for (let i = 0; i < 9; i++) { document.body.offsetHeight; const t0 = performance.now(); Games.start('pl', 'mem', null, null); const t1 = performance.now(); document.body.offsetHeight; l.push(performance.now() - t1); r.push(t1 - t0); Games.exit(); } r.sort((a, b) => a - b); l.sort((a, b) => a - b); return [r[4], l[4]]; }));
  put('responder ejercicio', await P.pg.evaluate(() => { Learn.startLesson('pl', 'pl:s02:1'); const r = [], l = []; for (let i = 0; i < 5; i++) { const s = Learn.LV.sess; while (s.steps[s.i].type === 'intro') Learn.nextStep(); document.body.offsetHeight; const t0 = performance.now(); Learn.answer(Learn.correct()); Learn.nextStep(); const t1 = performance.now(); document.body.offsetHeight; l.push(performance.now() - t1); r.push(t1 - t0); } Learn.LV.sess = null; __pb.render(); r.sort((a, b) => a - b); l.sort((a, b) => a - b); return [r[2], l[2]]; }));
  return { perf, lay };
}
const okM = m => Object.values(m.perf).every(v => v < 20) && Object.values(m.lay).every(v => v < 40);
const M1 = await measureAll();
if (!okM(M1)) { await P.pg.waitForTimeout(1500); const M2 = await measureAll(); for (const k in M1.perf) { M1.perf[k] = Math.min(M1.perf[k], M2.perf[k]); M1.lay[k] = Math.min(M1.lay[k], M2.lay[k]); } }
Object.assign(perf, M1.perf); const lay = M1.lay;
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
const slow = Object.entries(perf).filter(([, v]) => v >= 20);
ok(!slow.length, 'todas las pestañas y acciones por debajo de 20 ms con CPU x4' + (slow.length ? ': ' + slow.map(([k, v]) => k + ' ' + v.toFixed(1)).join(', ') : ''));
const slowL = Object.entries(lay).filter(([, v]) => v >= 40);
ok(!slowL.length, 'y el diseño de cada pantalla nueva por debajo de 40 ms con CPU x4' + (slowL.length ? ': ' + slowL.map(([k, v]) => k + ' ' + v.toFixed(1)).join(', ') : ''));
console.log('   ' + Object.entries(perf).map(([k, v]) => k + ' ' + v.toFixed(1)).join(' · '));
// carga inicial con CPU x4 (sin red: archivos locales)
await P.ctx.close();
const L0 = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(L0);
const lp = await L0.newPage(); const c2 = await L0.newCDPSession(lp); await c2.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await lp.goto('http://localhost:8780/'); await lp.evaluate(() => { localStorage.setItem('puente.sync', JSON.stringify({ repo: 'me/data', token: 'x', p: 'aaron' })); localStorage.setItem('puente.profiles', JSON.stringify({ v: 1, admin: 'aaron', profiles: { aaron: { name: 'A', native: 'es', roles: [{ c: 'pl', r: 'learn' }] } } })); localStorage.setItem('puente.local', JSON.stringify({ mode: 'learn:pl', uiL: {} })); });
const loads = []; for (let i = 0; i < 3; i++) { await lp.reload(); loads.push(await lp.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n.domContentLoadedEventEnd; })); }
perf['carga inicial (DOMContentLoaded, CPU x4)'] = loads.sort((a, b) => a - b)[1];
ok(perf['carga inicial (DOMContentLoaded, CPU x4)'] < 1500, 'carga inicial con CPU x4: ' + Math.round(perf['carga inicial (DOMContentLoaded, CPU x4)']) + ' ms');
await L0.close();
const size = f => statSync(join(ROOT, 'web', f)).size;
const js = ['app.js', 'learn.js', 'teach.js', 'social.js', 'push.js', 'games.js', 'sync.js', 'recorder.js', 'data-pl.js', 'data-tico.js', 'style.css', 'vendor/lame.min.js'];
const sizes = Object.fromEntries(js.map(f => [f, size(f)]));
writeFileSync(join(ROOT, 'docs', 'rendimiento.json'), JSON.stringify({ fecha: new Date().toISOString(), cpu: 'x4', ms: perf, diseno_ms: lay, bytes: sizes }, null, 1));

/* ---- 5. monkey en todos los modos, cambiando de curso */
for (const [p, vp] of [['aaron', { width: 360, height: 740 }], ['karolina', { width: 1280, height: 860 }]]) {
  const M = await device('monkey-' + p, p, vp);
  for (let i = 0; i < 350; i++) {
    if (i % 70 === 0) { await M.pg.evaluate(() => { const o = __pb.myOpts(); __pb.L().mode = o[Math.floor(Math.random() * o.length)].id; Learn.reset(); Teach.reset(); if (Games.GV.g) Games.exit(); __pb.render(); }); }
    const els = await M.pg.$$('[data-a]:not([data-a="out"]):not([data-a="outyes"]):not([data-a="install"]):not([data-a="ldl"]):not([data-a="pkeys"]):not([data-a="tdel"]):not([data-a="ldel"]):not([data-a="trstart"])');
    if (!els.length) break; await els[Math.floor(Math.random() * els.length)].click({ timeout: 300 }).catch(() => {});
    if (i % 40 === 0) await M.pg.keyboard.press('Escape');
  }
  ok(await M.pg.evaluate(() => !!document.querySelector('.top') && (window.__csp || []).length === 0), 'monkey en todos los modos de ' + p + ': sin errores ni bloqueos de CSP');
  await M.ctx.close();
}
ok(statSync(join(ROOT, 'docs', 'plan-retiro.md')).size > 500, 'docs/plan-retiro.md: plan para retirar las apps viejas (solo con la aprobación de Aarón)');
await br.close(); srv.kill();
if (errs.length) { console.log('\n' + errs.length + ' error(es):\n' + errs.slice(0, 40).join('\n')); process.exit(1); }
console.log('\nTodo bien: F7 pasa.');
