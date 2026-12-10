// Pruebas de la revisión de diciembre: ancho en tablet y PC, singular y plural, dispositivos conectados,
// y anillo de la meta legible.
// Uso: cd tools && node test_f8.mjs   (puerto 8781)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
const NOW = Date.now(), DAYMS = 864e5;
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('users/aaron/progress.json', { v: 1, p: 'aaron', courses: {}, logs: { dOLDPC: { 20000: { v: 2, xp: 10 } } }, cfg: {}, cfgT: 0, resetAt: 0,
  devs: { dOLDPC: { n: 'Windows', t: NOW - 45 * DAYMS }, dIPAD1: { n: 'iPad', t: NOW - 2 * 36e5 } } });
seed('push/aaron.json', { v: 1, subs: [{ endpoint: 'https://x/1', keys: {}, dev: 'dOLDPC', n: 'Windows', t: 1 }, { endpoint: 'https://x/2', keys: {}, dev: 'dIPAD1', n: 'iPad', t: 1 }], times: {}, t: 1 });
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
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8781', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, vp, ua) {
  const ctx = await br.newContext({ viewport: vp || { width: 412, height: 860 }, serviceWorkers: 'block', userAgent: ua }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await pg.goto('http://localhost:8781/#' + code(p)); await pg.waitForTimeout(1100);
  return { ctx, pg };
}
const sync = async d => { await d.pg.evaluate(() => PBSync.run('test')); await d.pg.waitForTimeout(200); };

/* ---- 1. ancho: con pestañas ocupa toda la pantalla; bienvenida e inicio siguen en columna */
for (const [w, h] of [[1180, 820], [1366, 1024], [1920, 1080], [820, 1180]]) {
  const D = await device('ancho' + w, 'aaron', { width: w, height: h });
  await D.pg.evaluate(() => { __pb.L().mode = null; __pb.render(); });
  const home = await D.pg.evaluate(() => document.getElementById('app').getBoundingClientRect().width);
  await D.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; __pb.render(); }); await D.pg.waitForTimeout(100);
  const r = await D.pg.evaluate(() => ({ app: document.getElementById('app').getBoundingClientRect().width, main: document.getElementById('main').getBoundingClientRect().width, over: document.documentElement.scrollWidth > innerWidth }));
  ok(Math.abs(r.app - w) < 2 && !r.over, `${w}×${h}: la app usa todo el ancho (${Math.round(r.app)} px) sin desbordar`);
  if (w >= 900) ok(home <= 821, `${w}×${h}: el inicio sigue centrado (${Math.round(home)} px)`);
  if (w === 1920) { await D.pg.evaluate(() => { __pb.L().mode = 'teach:tico'; __pb.render(); }); await D.pg.waitForTimeout(80); ok(await D.pg.evaluate(() => document.getElementById('app').getBoundingClientRect().width) > 1900, '1920: el panel del tutor también usa todo el ancho'); }
  await D.ctx.close();
}

/* ---- 2. anillo de la meta */
{
  const D = await device('ui', 'aaron');
  await D.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; __pb.render(); });
  const bg = await D.pg.evaluate(() => { const r = document.querySelector('.hero .hring'); return r && getComputedStyle(r).backgroundImage; });
  ok(bg === 'none', 'el anillo de la meta no tiene el disco claro detrás del porcentaje');
  /* ---- 3. singular y plural */
  const pl = await D.pg.evaluate(() => [Learn.t('streakN', { n: 1 }), Learn.t('streakN', { n: 2 }), Learn.t('streakN', { n: 0 })]);
  ok(pl[0] === '1 día seguido' && pl[1] === '2 días seguidos' && pl[2] === '0 días seguidos', 'racha: ' + pl.join(' / '));
  const ui = await D.pg.evaluate(() => { __pb.S().devs = __pb.S().devs; __pb.L().uiL.pl = 'pl'; return [Learn.t('streakN', { n: 1 }), Learn.t('streakN', { n: 3 }), Learn.t('xmNY', { n: 1 })]; });
  ok(ui[0] === '1 dzień z rzędu' && ui[1] === '3 dni z rzędu' && ui[2] === 'Do Nowego Roku został 1 dzień', 'en polaco: ' + ui.join(' / '));
  ok(await D.pg.evaluate(() => PBF('pl', 3) === '_few' && PBF('pl', 13) === '' && PBF('pl', 22) === '_few' && PBF('es', 1) === '_1' && PBF('es', 3) === ''), 'reglas de plural (polaco 2-4, 12-14, 22)');
  await D.pg.evaluate(() => { __pb.L().uiL.pl = 'es'; });
  await D.ctx.close();
}

/* ---- 4. dispositivos conectados (cada navegador nuevo de las pruebas anteriores sumó uno: se empieza de cero) */
{
  seed('users/aaron/progress.json', { v: 1, p: 'aaron', courses: {}, logs: { dOLDPC: { 20000: { v: 2, xp: 10 } } }, cfg: {}, cfgT: 0, resetAt: 0,
    devs: { dOLDPC: { n: 'Windows', t: NOW - 45 * DAYMS }, dIPAD1: { n: 'iPad', t: NOW - 2 * 36e5 } } });
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0';
  const D = await device('devs', 'aaron', null, UA);
  await sync(D);
  const me = await D.pg.evaluate(() => __pb.S().dev);
  await D.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.A.ltab({ k: 'profile' }); });
  const lbl = await D.pg.textContent('#devsee');
  ok(/Dispositivos: 3/.test(lbl), 'la tarjeta muestra 3 dispositivos y el botón para verlos (' + lbl + ')');
  await D.pg.click('#devsee'); await D.pg.waitForTimeout(80);
  const rows = await D.pg.$$eval('#dvlist .dvrow', r => r.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(rows.length === 3 && /Windows · Edge.*Este dispositivo/.test(rows[0]), 'la lista empieza por este dispositivo con su navegador: ' + rows[0]);
  ok(rows.some(r => /iPad.*Último uso: hace 2 h/.test(r)), 'muestra el último uso de los demás');
  ok(!/Quitar/.test(rows[0]), 'este dispositivo no se puede quitar desde sí mismo');
  /* renombrar */
  await D.pg.click(`[data-a="devren"][data-v="dIPAD1"]`); await D.pg.fill('#dvname', 'iPad de la sala'); await D.pg.click('[data-a="devrensave"]');
  ok(/iPad de la sala/.test(await D.pg.textContent('#dvlist')), 'renombrar cambia el nombre en la lista');
  /* quitar los antiguos (más de 30 días) */
  ok(await D.pg.$('[data-a="devold"]') !== null, 'ofrece quitar los que no se usan hace más de 30 días');
  await D.pg.click('[data-a="devold"]'); await D.pg.waitForTimeout(300);
  ok(!/Windows ·? ?$|dOLDPC/.test(await D.pg.textContent('#dvlist')) && (await D.pg.$$('#dvlist .dvrow')).length === 2, 'el PC viejo sale de la lista');
  await sync(D); await D.pg.waitForTimeout(300);
  const R = J('users/aaron/progress.json');
  ok(R.devs.dOLDPC && R.devs.dOLDPC.del === 1, 'en el repo queda marcado como quitado (para que los demás dispositivos también lo quiten)');
  ok(R.devs.dIPAD1.nm === 'iPad de la sala', 'el nombre nuevo llega al repo');
  ok(R.logs.dOLDPC && R.logs.dOLDPC[20000].xp === 10, 'el progreso de ese dispositivo se conserva');
  ok(J('push/aaron.json').subs.length === 1 && J('push/aaron.json').subs[0].dev === 'dIPAD1', 'su suscripción a recordatorios se borra');
  ok(R.devs[me] && R.devs[me].b === 'Edge' && R.devs[me].seen > 0, 'este dispositivo guarda sistema, navegador y último uso');
  /* quitar uno concreto */
  await D.pg.click(`[data-a="devdel"][data-v="dIPAD1"]`); await D.pg.waitForTimeout(100);
  ok((await D.pg.$$('#dvlist .dvrow')).length === 1, 'quitar un dispositivo concreto');
  await sync(D);
  /* otro dispositivo con la lista vieja no lo revive */
  const E = await device('devs2', 'aaron');
  await E.pg.evaluate(() => { const S = __pb.S(); S.devs.dIPAD1 = { n: 'iPad', t: Date.now() - 5 * 36e5 }; });
  await sync(E);
  ok(await E.pg.evaluate(() => !!(__pb.S().devs.dIPAD1 && __pb.S().devs.dIPAD1.del)), 'el otro dispositivo recibe el «quitado» aunque tuviera el dato viejo');
  ok(J('users/aaron/progress.json').devs.dIPAD1.del === 1, 'y no lo vuelve a subir como activo');
  await E.ctx.close();
  /* un dispositivo quitado que se vuelve a abrir aparece otra vez */
  const back = await D.pg.evaluate(() => { const S = __pb.S(); S.devs[S.dev] = Object.assign({}, S.devs[S.dev], { del: 1, t: Date.now() }); return true; });
  await D.pg.reload(); await D.pg.waitForTimeout(900);
  ok(await D.pg.evaluate(() => !__pb.S().devs[__pb.S().dev].del), 'al volver a abrir la app en un dispositivo quitado, vuelve a la lista');
  await D.ctx.close();
}

await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien.');
process.exit(errs.length ? 1 : 0);
