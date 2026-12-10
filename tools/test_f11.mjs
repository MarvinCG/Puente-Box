// La racha a lo grande: celebración al alargarla, contador arriba, aviso en la ruta, hoja de la racha.
// Uso: cd tools && node test_f11.mjs (puerto 8784)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
files['profiles.json'] = { sha: 's0', content: b64(JSON.stringify({ v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } })) };
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    const body = JSON.parse(req.postData()); files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8784', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(p, mode, opt) {
  const ctx = await br.newContext(Object.assign({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block', bypassCSP: true }, opt || {})); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(p + ': ' + e.message));
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); window.__buzz = 0; Object.defineProperty(navigator, 'vibrate', { value: () => { window.__buzz++; return true; }, configurable: true }); });
  await pg.goto('http://localhost:8784/#' + code(p)); await pg.waitForTimeout(1100);
  /* racha de 2 días: ayer y anteayer; hoy todavía nada */
  await pg.evaluate(m => { const S = __pb.S(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); S.log = {}; S.ol = {}; S.log[d - 1] = { v: 5, xp: 20 }; S.log[d - 2] = { v: 3, xp: 12 }; S.frz = { n: 1, used: {}, got: {}, t: 0 }; __pb.L().mode = m; __pb.render(); }, mode);
  await pg.waitForTimeout(150);
  return { ctx, pg };
}
/* terminar una lección respondiendo bien */
const wipe = () => { for (const k of Object.keys(files)) if (/^users\//.test(k)) delete files[k]; };   /* que el repo simulado no devuelva días viejos */
const playLesson = pg => pg.evaluate(() => {
  const c = Learn.LV.c || 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess; let g = 0;
  while (!s.end && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  __pb.render(); return s.end;
});
const A = await device('aaron', 'learn:pl');
const pg = A.pg;

/* ---- 1. antes de practicar: contador gris y aviso en la ruta */
ok(await pg.$('#stkchip:not(.on)') !== null && (await pg.textContent('#stkchip')).includes('2'), 'arriba: 🔥 2 en gris (hoy todavía no)');
const hs = await pg.textContent('#hstk');
ok(await pg.$('#hstk.risk') !== null && /no perder tus 2 días/.test(hs), 'la ruta avisa: ' + hs.replace(/\s+/g, ' ').trim());

/* ---- 2. primera lección del día: resumen y luego la celebración */
ok(await playLesson(pg), 'lección terminada');
ok(await pg.$('.lsum') !== null && await pg.$('#stk') === null, 'primero el resumen de la lección');
await pg.click('#lend'); await pg.waitForTimeout(120);
const end = await pg.evaluate(() => { const s = document.getElementById('stk'); return s && { cls: s.className, h: s.querySelector('h2').textContent, msg: s.querySelector('.stk-msg').textContent, o: (s.querySelector('.stk-n .o') || {}).textContent, n: s.querySelector('.stk-n .nw').textContent, week: [...s.querySelectorAll('.sd')].map(x => x.className.replace('sd ', '')), next: s.querySelector('.stk-next').textContent.trim(), best: s.textContent.includes('Mejor racha: 3 días'), focus: document.activeElement && document.activeElement.id, buzz: window.__buzz }; });
ok(end && /end lit/.test(end.cls) && end.h === '¡3 días seguidos!', 'después, la pantalla grande: ' + (end && end.h));
ok(end.o === '2' && end.n === '3', 'el número pasa de 2 a 3');
ok(/Llegaste a 3 días seguidos/.test(end.msg), '3 días ya es un hito: ' + end.msg);
ok(end.week.filter(x => /done/.test(x)).length >= 1 && end.week.some(x => /isT/.test(x) && /done/.test(x)), 'la semana marca hoy con fuego: ' + end.week.join(','));
ok(/Faltan 4 días para llegar a 7/.test(end.next) && end.best, 'cuánto falta para el siguiente hito (7) y la mejor racha');
ok(end.focus === 'lstreakok' && end.buzz === 1, 'el botón queda enfocado y el teléfono vibra una vez ' + JSON.stringify([end.focus, end.buzz]));
await pg.keyboard.press('Enter'); await pg.waitForTimeout(100);
ok(await pg.evaluate(() => !Learn.LV.sess) && await pg.$('#stkchip.on') !== null, 'Enter vuelve a la ruta; el contador arriba ya está encendido');
ok(await pg.$('#hstk.on') !== null && !/no perder/.test(await pg.textContent('#hstk')), 'la ruta ya no avisa');

/* ---- 3. segunda lección del mismo día: sin celebración */
await playLesson(pg); await pg.click('#lend'); await pg.waitForTimeout(100);
ok(await pg.evaluate(() => !Learn.LV.sess) && await pg.$('#stk') === null, 'la segunda lección del día no repite la celebración');

/* ---- 4. la hoja de la racha desde el contador */
await pg.click('#stkchip'); await pg.waitForTimeout(100);
const sh = await pg.evaluate(() => { const s = document.querySelector('.stk.sheet'); return s && s.textContent.replace(/\s+/g, ' '); });
ok(sh && /Racha de 3 días/.test(sh) && /Tu racha está a salvo/.test(sh) && /Esta semana|L|M/.test(sh), 'la hoja de la racha: ' + (sh || '').slice(0, 90));
await pg.click('.stk.sheet [data-a="lclose"]');

/* ---- 5. hito de 7 días y día 1 */
wipe(); const mile = await pg.evaluate(() => { const S = __pb.S(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); S.log = {}; S.ol = {}; for (let i = 1; i <= 6; i++) S.log[d - i] = { v: 1, xp: 5 }; __pb.render(); return true; });
await playLesson(pg); await pg.click('#lend'); await pg.waitForTimeout(100);
ok(/¡7 días seguidos!/.test(await pg.textContent('#stk h2')) && /Llegaste a 7 días/.test(await pg.textContent('#stk .stk-msg')), 'al llegar a 7: mensaje de hito');
await pg.click('#lstreakok'); wipe();
await pg.evaluate(() => { __pb.S().log = {}; __pb.S().ol = {}; __pb.render(); });
await playLesson(pg); await pg.click('#lend'); await pg.waitForTimeout(100);
ok((await pg.textContent('#stk h2')) === '¡1 día seguido!' && /Empezaste una racha/.test(await pg.textContent('#stk')), 'día 1: «¡1 día seguido!» y «Empezaste una racha»');
ok(await pg.$('#stk .stk-n .o') === null, 'sin número anterior en el día 1');
await pg.click('#lstreakok');

/* ---- 6. un juego como primera actividad también la celebra */
wipe(); await pg.evaluate(() => { __pb.S().log = {}; __pb.S().ol = {}; __pb.render(); Games.start('pl', 'mem', null, null); Games.GV.g.cards.forEach(cd => { Games.GV.g.found[cd.k] = 1; }); });
await pg.evaluate(() => { Learn.addXP(3); Games.A.gquit && 0; const g = Games.GV.g; g.end = true; __pb.render(); });
await pg.click('#gend'); await pg.waitForTimeout(100);
ok(await pg.$('#stk.end') !== null, 'al terminar un juego como primera actividad del día, también sale');
await pg.click('#lstreakok'); await pg.waitForTimeout(80);
ok(await pg.evaluate(() => !Games.GV.g), 'y Continuar cierra el juego');

/* ---- 7. accesibilidad, movimiento reducido, PC */
await pg.addScriptTag({ content: readFileSync(join(ROOT, 'tools/node_modules/axe-core/axe.min.js'), 'utf8') });
wipe(); await pg.evaluate(() => { __pb.S().log = {}; __pb.S().ol = {}; __pb.render(); });
await playLesson(pg); await pg.click('#lend'); await pg.waitForTimeout(1600);
const ax = await pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ':' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join('|')));
ok(!ax.length, 'axe: pantalla de la racha sin problemas graves ' + ax.join(' '));
if (process.env.SHOTS) await pg.screenshot({ path: '/tmp/stk_end.png' });
await pg.click('#lstreakok');
const ax2 = await pg.evaluate(async () => { const r = (await axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ':' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join('|')); return r; });
ok(!ax2.length, 'axe: ruta con el contador y la tarjeta de racha ' + ax2.join(' '));
wipe(); const R = await device('aaron', 'learn:pl', { reducedMotion: 'reduce', viewport: { width: 1366, height: 900 } });
await playLesson(R.pg); await R.pg.click('#lend'); await R.pg.waitForTimeout(100);
const rm = await R.pg.evaluate(() => { const n = document.querySelector('.stk-n .nw'), h = document.querySelector('.stk h2'); return [getComputedStyle(n).opacity, getComputedStyle(h).opacity, getComputedStyle(document.querySelector('.stk-fire span')).animationName]; });
ok(rm[0] === '1' && rm[1] === '1' && rm[2] === 'none', 'con movimiento reducido: sin animación y todo visible');
if (process.env.SHOTS) { await R.pg.click('#lstreakok'); await R.pg.waitForTimeout(100); await R.pg.screenshot({ path: '/tmp/stk_pc.png' }); }

/* ---- 8. Karolina en polaco */
wipe(); const K = await device('karolina', 'learn:tico');
ok(/Zrób dziś lekcję, żeby nie stracić 2 dni!/.test(await K.pg.textContent('#hstk')), 'Karolina: aviso en polaco');
await playLesson(K.pg); await K.pg.click('#lend'); await K.pg.waitForTimeout(100);
const kt = await K.pg.textContent('#stk');
ok(/3 dni z rzędu!/.test(kt) && /wytrwałość/.test(kt) && /Jeszcze 4 dni do 7/.test(kt), 'Karolina: celebración en polaco');
ok(!/[A-Za-z]{3,}\b(day|streak|week)/i.test(kt), 'sin inglés');
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien.');
process.exit(errs.length ? 1 : 0);
