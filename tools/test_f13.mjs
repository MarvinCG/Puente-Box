// La X de la lección y el botón «atrás» de Android/navegador.   Uso: cd tools && node test_f13.mjs (puerto 8786)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
files['profiles.json'] = { sha: 's0', content: b64(JSON.stringify({ v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } })) };
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8786', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const ctx = await br.newContext({ viewport: { width: 400, height: 860 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.route('https://api.github.com/**', async route => {
  const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*' };
  if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, body: '{"private":true}' });
  const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
  if (req.method() === 'GET') return f ? route.fulfill({ status: 200, headers: cors, body: JSON.stringify(f) }) : route.fulfill({ status: 404, headers: cors, body: '{}' });
  const body = JSON.parse(req.postData()); files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ content: { sha: files[p].sha } }) });
});
const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
/* una página antes, como el inicio del teléfono: si la app «sale», el historial vuelve aquí */
await pg.goto('http://localhost:8786/manifest.webmanifest');
await pg.goto('http://localhost:8786/#' + code('aaron')); await pg.waitForTimeout(1200);
const st = () => pg.evaluate(() => ({ mode: __pb.L().mode || null, sess: !!(window.Learn && Learn.LV.sess), sheet: window.Learn && Learn.LV.sheet ? Learn.LV.sheet.k : null, ov: !!document.querySelector('.ov'), tab: window.Learn && Learn.LV.tab, game: !!(window.Games && Games.GV.g), url: location.href }));
const back = async () => { await pg.goBack({ waitUntil: 'commit' }).catch(() => {}); await pg.waitForTimeout(350); };
const start = async () => { await pg.evaluate(() => { const L = Learn.lessons('pl').find(l => l.kind === 'learn'); Learn.startLesson('pl', L.id); __pb.render(); }); await pg.waitForTimeout(200); };

await pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'path'; __pb.render(); }); await pg.waitForTimeout(200);
/* ---- 1. la X */
await start();
await pg.tap('[data-a="lquit"]'); await pg.waitForTimeout(200);
let s = await st();
ok(s.sess && s.sheet === 'quit' && s.ov, 'la X abre «¿Salir de la lección?»');
ok(/Salir|salir/.test(await pg.textContent('.ov')), 'se ve la hoja: ' + (await pg.textContent('.ov h3')));
await pg.tap('[data-a="lclose"]'); await pg.waitForTimeout(150); s = await st();
ok(s.sess && !s.ov, '«Seguir» vuelve a la lección');
await pg.tap('[data-a="lquit"]'); await pg.waitForTimeout(150); await pg.tap('[data-a="lquityes"]'); await pg.waitForTimeout(200); s = await st();
ok(!s.sess && s.mode === 'learn:pl', '«Salir» deja la lección y vuelve a la ruta');

/* ---- 2. atrás de Android */
await start();
await back(); s = await st();
ok(s.sess && s.sheet === 'quit' && s.ov && s.url.startsWith('http://localhost:8786/'), 'atrás en una lección: pregunta si salir (no sale de la app)');
await back(); s = await st();
ok(s.sess && !s.ov, 'atrás otra vez: cierra la pregunta y sigue la lección');
await back(); await pg.tap('[data-a="lquityes"]'); await pg.waitForTimeout(250); s = await st();
ok(!s.sess && s.mode === 'learn:pl' && s.url.startsWith('http://localhost:8786/'), 'confirmar salir deja la lección');
await pg.evaluate(() => { Learn.A.ltab({ k: 'review' }); }); await pg.waitForTimeout(150);
await back(); s = await st();
ok(s.tab === 'path' && s.mode === 'learn:pl', 'atrás en otra pestaña: vuelve a Ruta');
await pg.evaluate(() => { Games.start('pl', 'mem', null, null); __pb.render(); }); await pg.waitForTimeout(150);
await back(); s = await st();
ok(!s.game && s.mode === 'learn:pl', 'atrás en un juego: sale del juego');
await pg.evaluate(() => Learn.A.lstreak()); await pg.waitForTimeout(150);
await back(); s = await st();
ok(!s.ov && s.mode === 'learn:pl', 'atrás con una hoja abierta (racha): la cierra');
await back(); s = await st();
ok(s.mode === null && s.url.startsWith('http://localhost:8786/'), 'atrás en la ruta: va al inicio de Puente Box');
await back(); s = await st().catch(() => ({ url: pg.url() }));
ok(!/localhost:8786\/(#|$|\?)/.test(pg.url()) && /manifest/.test(pg.url()), 'atrás en el inicio: sale de la app (' + pg.url() + ')');

/* ---- 3. calendario y tutor */
await pg.goto('http://localhost:8786/'); await pg.waitForTimeout(1200);
await pg.evaluate(() => { __pb.L().mode = 'teach:tico'; Teach.A.ttab({ k: 'items' }); }); await pg.waitForTimeout(200);
await back(); ok(await pg.evaluate(() => Teach.TV.tab) === 'add', 'tutor: atrás vuelve a «Agregar»');
await back(); ok(await pg.evaluate(() => __pb.L().mode) === null, 'y luego al inicio');
await pg.evaluate(() => { Cal.A && __pb.L(); document.getElementById('calopen').click(); }); await pg.waitForTimeout(200);
await pg.evaluate(() => Cal.A.caladd()); await pg.waitForTimeout(150);
await back(); ok(await pg.$('#cform') === null && await pg.evaluate(() => __pb.L().mode) === 'cal', 'calendario: atrás cierra el formulario');
await back(); ok(await pg.evaluate(() => __pb.L().mode) === null, 'y luego vuelve al inicio');
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien.');
process.exit(errs.length ? 1 : 0);
