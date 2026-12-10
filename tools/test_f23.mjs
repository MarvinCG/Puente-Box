// Regalo programado (web/gift.js): una sorpresa de una persona para la otra que aparece a la hora elegida.
// - Antes de la hora no hay nada: ni en pantalla, ni en el dispositivo (el mensaje no se descarga), ni para quien lo mandó.
// - A la hora aparece sola si la app está tranquila; en medio de una lección espera a que termine.
// - Se abre con su caja: carta en los dos idiomas, música y confeti. Queda «abierto» en el repo y los otros dispositivos
//   no lo vuelven a abrir solos; en Juntos queda la tarjeta para verlo otra vez. Quien lo mandó ve cuándo se abrió.
// - Esc lo cierra, al salir no queda nada guardado, y pasa axe.
// Uso: cd tools && node test_f23.mjs (puerto 8799)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const AXE = readFileSync(join(ROOT, 'tools/node_modules/axe-core/axe.min.js'), 'utf8');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const files = {}, GETS = []; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
const AT = Date.UTC(2026, 11, 24, 18, 0), MIN = 6e4;   // 24 de diciembre, 19:00 en Varsovia
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('gifts/index.json', { v: 1, items: [{ id: 'g1', from: 'aaron', to: 'karolina', at: AT }] });
seed('gifts/g1.json', { v: 1, inst: 'trombone', kicker: { es: 'KICK·ES', pl: 'KICK·PL' }, head: { es: 'HEAD·ES', pl: 'HEAD·PL' }, msg: { es: 'MSG·ES línea 1\nlínea 2', pl: 'MSG·PL linia 1' }, sign: 'FIRMA·A' });
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { GETS.push(p); if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' }); return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8799', '--bind', '127.0.0.1', '--directory', process.env.PB_WEB || join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, tz, t0) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block', timezoneId: tz, bypassCSP: true }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.clock.install({ time: t0 });
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); window.__fastRetry = 1; });
  await pg.goto('http://localhost:8799/#' + code(p)); await pg.clock.runFor(1500); await pg.waitForTimeout(500);
  return pg;
}
async function sync(pg) {
  await pg.evaluate(() => { window.__sd = false; PBSync.run('t').then(() => { window.__sd = true; }, () => { window.__sd = true; }); });
  for (let i = 0; i < 200; i++) { if (await pg.evaluate(() => window.__sd)) { await pg.clock.runFor(200); await pg.waitForTimeout(150); return; } await pg.clock.runFor(250); await pg.waitForTimeout(25); }
  errs.push('una sincronización no terminó');
}
/* pasa el tiempo (el reloj de la página) y deja terminar lo que baja de la red */
async function wait(pg, ms) { await pg.clock.runFor(ms); await pg.waitForTimeout(400); await pg.clock.runFor(300); await pg.waitForTimeout(300); }
const txt = pg => pg.evaluate(() => document.body.innerText + ' ' + document.documentElement.outerHTML);
const giftOn = pg => pg.evaluate(() => !!document.querySelector('#ov.giftov'));
const socialTab = pg => pg.evaluate(() => { __pb.L().mode = 'learn:' + (__pb.S().p === 'aaron' ? 'pl' : 'tico'); Learn.LV.sess = null; Learn.LV.sheet = null; Learn.LV.tab = 'social'; __pb.render(); });

const K = await device('K', 'karolina', 'Europe/Warsaw', AT - 30 * MIN), A = await device('A', 'aaron', 'America/Costa_Rica', AT - 30 * MIN);
await sync(K); await sync(A); await sync(K);

/* 1. antes de la hora: nada */
let s = await txt(K); await socialTab(K); s += await txt(K);
const ls = await K.evaluate(() => JSON.stringify(localStorage));
ok(!(await giftOn(K)) && !/MSG·|HEAD·|KICK·|FIRMA·|giftov|giftcard|gopen|gshow|Prezent: /.test(s), 'antes de la hora no aparece nada: ni la sorpresa, ni una tarjeta, ni una pista (en la ruta y en Juntos)');
ok(!GETS.includes('gifts/g1.json') && !/MSG·|HEAD·/.test(ls), 'antes de la hora el mensaje ni siquiera se descarga: no está en el dispositivo');
const reads = GETS.filter(x => x === 'gifts/index.json').length; await wait(K, 95000);
ok(GETS.filter(x => x === 'gifts/index.json').length - reads <= 1, 'entre sincronizaciones no se pide el índice cada medio minuto (' + (GETS.filter(x => x === 'gifts/index.json').length - reads) + ')');
await socialTab(A); ok(!/giftcard|giftov|abrió tu regalo|apareció a Karolina/.test(await txt(A)), 'quien lo mandó tampoco ve nada antes de la hora (si ella mira su teléfono, no se arruina)');
await K.evaluate(() => { __pb.L().mode = 'learn:tico'; Learn.LV.tab = 'path'; __pb.render(); });
/* de paso, el 24 de diciembre: «Navidad en dos países» empieza por Nochebuena y las flechas se mueven (antes, ese día no) */
const xm = async () => K.evaluate(() => (document.querySelector('.xm-nav .small') || {}).textContent || '');
const x0 = await xm(); await K.click('[data-a="lxm"][data-v="1"]'); const x1 = await xm(); await K.click('[data-a="lxm"][data-v="-1"]');
ok(x0 === '1/14' && x1 === '2/14' && await xm() === '1/14', `el 24 de diciembre la tarjeta navideña empieza por Nochebuena y se puede mover (${x0} → ${x1})`);
await K.clock.setSystemTime(AT - 1 * MIN); await wait(K, 31000);
ok(!(await giftOn(K)), 'un minuto antes, todavía nada');

/* 2. a la hora, en medio de una lección: espera a que termine */
await K.evaluate(() => { const c = 'tico', l = Learn.lessons(c).find(x => x.kind === 'learn'); Learn.startLesson(c, l.id); });
await K.clock.setSystemTime(AT + 10000); await wait(K, 31000);
ok(!(await giftOn(K)) && await K.evaluate(() => Learn.inSession()), 'a la hora, en medio de una lección, no la interrumpe');
await K.evaluate(() => { Learn.LV.sess = null; Learn.LV.sheet = null; __pb.render(); });
await wait(K, 31000);
ok(await giftOn(K), 'al terminar la lección aparece sola, sin tocar nada');
let v = await K.evaluate(() => ({ t: document.querySelector('#ov.giftov').innerText, focus: document.activeElement && document.activeElement.id, role: document.querySelector('#ov.giftov').getAttribute('role') }));
ok(/HEAD·PL/.test(v.t) && /KICK·PL/.test(v.t) && !/MSG·/.test(v.t) && v.focus === 'gopenbtn' && v.role === 'dialog', 'primero la caja cerrada, con el título en su idioma (polaco) y el botón listo (' + JSON.stringify(v) + ')');
await K.addScriptTag({ content: AXE });
const ax = await K.evaluate(async () => (await axe.run(document.querySelector('#ov'), { resultTypes: ['violations'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id));
ok(!ax.length, 'la caja pasa axe (' + ax.join(', ') + ')');

/* 3. abrirlo */
await K.evaluate(() => { SFX.set(true); SFX.log.length = 0; }); await K.click('#gopenbtn');
/* al abrir, la pantalla sigue: el fondo no vuelve a entrar (antes, por un instante se veía la app detrás) */
const fl = await K.evaluate(() => { const o = document.querySelector('#ov.giftov'), cs = getComputedStyle(o); return { anim: cs.animationName, op: cs.opacity, bg: /gradient/.test(cs.backgroundImage) }; });
ok(fl.anim === 'none' && fl.op === '1' && fl.bg, 'al abrir la caja no se ve la app detrás ni un instante (' + JSON.stringify(fl) + ')');
await wait(K, 800);
v = await K.evaluate(() => ({ t: document.querySelector('#gletter') && document.querySelector('#gletter').innerText, snd: SFX.log.slice(), conf: !!document.getElementById('confetti'), focus: document.activeElement && document.activeElement.id }));
/* el trombón «toca»: la vara se mueve con las notas y salen notas de la campana */
const tbv = await K.evaluate(() => ({ svg: !!document.querySelector('#ov .gtb'), mus: !!document.querySelector('#gletter.mus') }));
const pos = []; for (let i = 0; i < 75; i++) { await K.clock.runFor(120); pos.push(await K.evaluate(() => { const s = document.querySelector('.gtb .gslide'); return s ? s.style.transform : 'x'; })); }
const notes = await K.evaluate(() => document.querySelectorAll('.gtbwrap .gnote').length);
const P = new Set(pos);
ok(tbv.svg && tbv.mus && ['translateX(0px)', 'translateX(-8px)', 'translateX(-16px)', 'translateX(-24px)'].every(x => P.has(x)) && notes >= 1, 'con el trombón: la vara pasa por 1.ª, 2.ª, 3.ª y 4.ª posición con la melodía y salen notas de la campana (' + JSON.stringify({ tbv, pos: [...P], notes }) + ')');
/* el glissando del principio sale desde la 7.ª posición: con la vara ahí, todo el trombón sigue dentro de su dibujo
   (no se sale de la pantalla ni se mete debajo de la carta) */
const g7 = await K.evaluate(() => { const s = document.querySelector('.gtb .gslide'), b = document.querySelector('.gtb'), t0 = s.style.transition, x0 = s.style.transform;
  s.style.transition = 'none'; s.style.transform = 'translateX(-48px)'; const a = s.getBoundingClientRect(), c = b.getBoundingClientRect();
  const o = Math.max(c.left - a.left, a.right - c.right, c.top - a.top, a.bottom - c.bottom, 0), l = document.getElementById('gletter').getBoundingClientRect();
  s.style.transform = x0; s.style.transition = t0; return { first: SFX.score('noelTb')[0].pos, o: +o.toFixed(1), aboveLetter: a.bottom <= l.top + 0.5, inScreen: a.left >= 0 && a.right <= innerWidth }; });
ok(g7.first === 7 && g7.o <= 1 && g7.aboveLetter && g7.inScreen, 'la vara en 7.ª posición no se sale del dibujo, de la pantalla ni se mete bajo la carta (' + JSON.stringify(g7) + ')');
ok(v.t && v.t.indexOf('MSG·ES') >= 0 && v.t.indexOf('MSG·PL') > v.t.indexOf('MSG·ES') && /línea 1\s*\n\s*línea 2/.test(v.t) && /FIRMA·A/.test(v.t), 'al abrirlo: la carta en español y debajo en polaco, con sus saltos de línea y la firma (' + JSON.stringify(v.t) + ')');
ok(v.snd.includes('noelTb') && v.conf && v.focus === 'gletter', 'suena «Noche de paz / Cicha noc» en trombón, cae confeti y el foco pasa a la carta (' + JSON.stringify(v) + ')');
const ax2 = await K.evaluate(async () => (await axe.run(document.querySelector('#ov'), { resultTypes: ['violations'] })).violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => x.id));
ok(!ax2.length, 'la carta pasa axe (' + ax2.join(', ') + ')');
await wait(K, 2000);
ok(Number((J('gifts/index.json').items[0] || {}).opened) >= AT, 'queda «abierto» en el repo');

/* 4. cerrar y volver a verlo desde Juntos */
await K.keyboard.press('Escape'); await wait(K, 300);
ok(!(await giftOn(K)), 'Esc lo cierra');
await wait(K, 31000); ok(!(await giftOn(K)), 'ya abierto, no vuelve a aparecer solo');
await socialTab(K);
v = await K.evaluate(() => (document.querySelector('.giftcard') || {}).innerText || '');
ok(/HEAD·PL/.test(v) && /Zobacz jeszcze raz/.test(v), 'en Razem queda la tarjeta para verlo otra vez, con su título (' + v + ')');
await K.click('.giftcard [data-a="gshow"]'); await wait(K, 300);
ok(await K.evaluate(() => !!document.querySelector('#gletter')), 'desde la tarjeta se abre directo la carta');
await K.click('[data-a="gclose"]'); await wait(K, 300);

/* 5. su otro dispositivo: no se abre solo otra vez, pero tiene la tarjeta */
const K2 = await device('K2', 'karolina', 'Europe/Warsaw', AT + 20 * MIN);
await sync(K2); await wait(K2, 31000);
await socialTab(K2);
ok(!(await giftOn(K2)) && /Zobacz jeszcze raz/.test(await K2.evaluate(() => (document.querySelector('.giftcard') || {}).innerText || '')), 'en su otro dispositivo no se abre solo de nuevo, y tiene la tarjeta');

/* 6. quien lo mandó: nunca le aparece la sorpresa; ve cuándo se abrió */
await socialTab(A);   // Aarón está mirando Juntos: la tarjeta tiene que aparecer sola, sin volver a pintar a mano
await A.clock.setSystemTime(AT + 25 * MIN); await sync(A); await wait(A, 31000);
v = await A.evaluate(() => ({ g: !!document.querySelector('#ov.giftov'), c: (document.querySelector('.giftcard') || {}).innerText || '' }));
ok(!v.g && /Karolina abrió tu regalo · 24 dic/.test(v.c), 'quien lo mandó no ve la sorpresa, y en Juntos aparece solo cuándo se abrió (' + v.c + ')');

/* 7. si ella lo cierra sin abrirlo, no vuelve a saltar en esa sesión; la tarjeta de Juntos lo abre con su caja */
seed('gifts/index.json', { v: 1, items: [{ id: 'g1', from: 'aaron', to: 'karolina', at: AT }, { id: 'g2', from: 'aaron', to: 'karolina', at: AT + 30 * MIN }] });
seed('gifts/g2.json', { v: 1, head: { es: 'H2·ES', pl: 'H2·PL' }, msg: { es: 'M2·ES' }, sign: 'A' });
await K.clock.setSystemTime(AT + 31 * MIN); await sync(K); await wait(K, 31000);
ok(await giftOn(K) && /H2·PL/.test(await K.evaluate(() => document.querySelector('#ov').innerText)), 'un regalo nuevo aparece aunque ya hubo otro');
await K.click('[data-a="gclose"]'); await wait(K, 31000);
await socialTab(K);
v = await K.evaluate(() => ({ g: !!document.querySelector('#ov.giftov'), c: (document.querySelector('.giftcard') || {}).innerText || '' }));
ok(!v.g && /Otwórz prezent/.test(v.c), 'cerrado sin abrir: no insiste en la misma sesión y la tarjeta dice «Otwórz prezent» (' + v.c + ')');
await K.click('.giftcard [data-a="gshow"]'); await wait(K, 300);
ok(await K.evaluate(() => !!document.querySelector('#gopenbtn') && !document.querySelector('#gletter')), 'desde la tarjeta se abre con su caja');
await K.evaluate(() => { SFX.log.length = 0; }); await K.click('#gopenbtn'); await wait(K, 300);
ok(await K.evaluate(() => SFX.log.includes('noel') && !SFX.log.includes('noelTb') && !document.querySelector('#ov .gtb')), 'un regalo sin instrumento suena como cajita de música y no muestra el trombón');

/* 8. salir: no queda nada guardado */
await K.evaluate(() => { Gift.A.gclose(); });
await K.evaluate(() => { __pb.L().mode = 'learn:tico'; Learn.LV.tab = 'profile'; __pb.render(); });
await K.click('[data-a="out"]'); await K.click('[data-a="outyes"]'); await wait(K, 600);
ok(await K.evaluate(() => !localStorage.getItem('puente.gifts') && !Object.keys(Gift.G.got).length), 'al salir no queda el regalo guardado en el dispositivo');

await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien: F23 pasa.');
process.exit(errs.length ? 1 : 0);
