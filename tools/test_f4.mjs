// Pruebas de la Fase 4: social. Ver el avance del otro, duelo semanal (cambios de semana y zonas horarias), retos y reacciones.
// GitHub simulado. Uso: cd tools && node test_f4.mjs   (puerto 8774)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const B = 'http://localhost:8774/';
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
mkdirSync(join(ROOT, 'shots'), { recursive: true });
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
['duels', 'challenges', 'reactions'].forEach(n => seed(`social/${n}.json`, { v: 1, items: [] }));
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
    const body = JSON.parse(req.postData());
    if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content };
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'T', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8774', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, mode, tz) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block', timezoneId: tz }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|play\(\)|NotSupported|no supported source/i.test(m.text())) errs.push(name + ' consola: ' + m.text()); });
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await pg.goto(B + '#' + code(p)); await pg.waitForTimeout(900);
  await pg.click(`[data-a="pick"][data-v="${mode}"]`); await pg.waitForTimeout(200);
  return { ctx, pg };
}
const sync = d => d.pg.evaluate(async () => { await PBSync.run('test'); await new Promise(r => setTimeout(r, 300)); });
const txt = pg => pg.evaluate(() => document.getElementById('app').textContent);
const A = await device('aaron', 'aaron', 'learn:pl', 'America/Costa_Rica');
const K = await device('karolina', 'karolina', 'learn:tico', 'Europe/Warsaw');

/* ---- 1. semanas ISO (lunes a domingo) y zona horaria de cada uno */
const wk = await A.pg.evaluate(() => { const d = s => Math.round(Date.UTC(...s) / 864e5); return [Learn.isoWeek(d([2026, 11, 7])), Learn.isoWeek(d([2026, 11, 13])), Learn.isoWeek(d([2026, 11, 14])), Learn.isoWeek(d([2027, 0, 3])), Learn.isoWeek(d([2027, 0, 4])), Learn.weekday(d([2026, 11, 7])), Learn.weekday(d([2026, 11, 13]))]; });
ok(wk.join(',') === '2026-W50,2026-W50,2026-W51,2026-W53,2027-W01,0,6', 'semanas ISO de lunes a domingo, también en el cambio de año (' + wk.join(',') + ')');
const tz = await Promise.all([A, K].map(d => d.pg.evaluate(() => new Date().getTimezoneOffset())));
ok(tz[0] === 360 && (tz[1] === -60 || tz[1] === -120), 'Aarón en Costa Rica (UTC−6) y Karolina en Polonia (UTC+1/+2)');
const cross = await A.pg.evaluate(() => {
  const me = { wk: '2026-W50', met: [1, 1, 0, 1, 0, 0, 0].map(Boolean), xpw: 90 }, her = { wk: '2026-W51', met: [1, 0, 0, 0, 0, 0, 0].map(Boolean), xpw: 20, pwk: '2026-W50', pmet: [1, 1, 1, 0, 0, 0, 0].map(Boolean), pxpw: 60 };
  const a = Social.weekOf(me, '2026-W50'), b = Social.weekOf(her, '2026-W50');   // en Polonia ya es lunes; en Costa Rica sigue el domingo
  const tieA = { met: [true, true], xp: 30 }, tieB = { met: [true, true], xp: 40 };
  return { b: Social.score(b), w: Social.winner(a, b, 'a', 'k'), tie: Social.winner(tieA, tieB, 'a', 'k'), old: Social.score(Social.weekOf({ wk: '2026-W48', met: [true] }, '2026-W50')).days };
});
ok(cross.b.days === 3 && cross.b.xp === 60, 'cambio de semana con zonas distintas: se compara la misma semana (la anterior de Karolina)');
ok(cross.w === 'a' && cross.tie === 'k', 'gana quien cumple más días la meta; si empatan, más XP');
ok(cross.old === 0, 'un resumen viejo cuenta como 0 en la semana actual');

/* ---- 2. el avance del otro, con sondeo */
ok(await A.pg.evaluate(() => PBSync.TICK === 120000), 'mientras la app está abierta se sincroniza cada 2 minutos (y al volver a la app)');
await K.pg.evaluate(() => Learn.autoplay('tico', Learn.where('tico').l.id)); await K.pg.evaluate(() => { Learn.LV.sess = null; __pb.render(); }); await sync(K);
await sync(A); await A.pg.click('[data-a="ltab"][data-k="social"]'); await A.pg.waitForTimeout(150);
let tx = await txt(A.pg);
ok(tx.includes('Así va Karolina') && tx.includes('ya practicó') && /⭐ XP esta semana\s*\d+/.test(tx), 'Aarón ve el resumen de Karolina: racha, XP de la semana, unidad y si practicó hoy');
ok(!J('users/karolina/summary.json').courses && J('users/karolina/summary.json').wk && Array.isArray(J('users/karolina/summary.json').met), 'el resumen trae la semana para el duelo y nada más del progreso');
ok((await A.pg.$$('.drow')).length === 2 && (await A.pg.$$('.drow .dots i')).length === 14, 'duelo de la semana con los días de cada uno');
await A.pg.screenshot({ path: join(ROOT, 'shots/f4_juntos.png'), fullPage: true });

/* ---- 3. reacciones */
await A.pg.click('[data-a="sreact"][data-e="🔥"]'); await A.pg.waitForTimeout(300);
const rx = J('social/reactions.json').items;
ok(rx.length === 1 && rx[0].from === 'aaron' && rx[0].to === 'karolina' && rx[0].e === '🔥', 'reacción rápida 🔥 guardada en social/reactions.json');
await sync(K);
ok((await K.pg.textContent('nav')).match(/Razem\s*1/), 'a Karolina le aparece el aviso en «Razem»');
await K.pg.click('[data-a="ltab"][data-k="social"]'); tx = await txt(K.pg);
ok(tx.includes('Aarón reaguje 🔥') && tx.includes('Pojedynek tygodnia'), 'Karolina ve la reacción (en polaco)');

/* ---- 4. reto: «Repasa conmigo hoy» → cumplido → bonus para los dos, una sola vez */
await K.pg.click('#schr'); await K.pg.waitForTimeout(300);
const ch = J('social/challenges.json').items[0];
ok(ch && ch.from === 'karolina' && ch.to === 'aaron' && ch.kind === 'review', 'Karolina reta a Aarón a repasar');
await sync(A);
await A.pg.evaluate(() => { Learn.autoplay('pl', 'pl:u01:1'); Learn.LV.sess = null; const ks = Object.keys(Learn.cs('pl').cards); Learn.startReview('pl', ks.slice(0, 2)); });
const xpA0 = await A.pg.evaluate(() => Learn.xpOn(Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5)));
for (let i = 0; i < 12; i++) { const r = await A.pg.evaluate(() => { const s = Learn.LV.sess; if (!s) return 0; if (s.end) { Learn.A.lend(); return 0; } if (!s.shown) Learn.A.lshow(); else Learn.cardStep(1); return 1; }); if (!r) break; }
await sync(A); await A.pg.waitForTimeout(400); await sync(A);
const chd = J('social/challenges.json').items[0];
const xpA1 = await A.pg.evaluate(() => Learn.xpOn(Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5)));
ok(chd.done && chd.done.by === 'aaron', 'al repasar, el reto queda cumplido');
ok(xpA1 - xpA0 >= 20, 'Aarón recibe el bonus de 20 XP');
await sync(K); await sync(K);
const xpK = await K.pg.evaluate(() => Object.keys(__pb.S().bonus || {}).length);
ok(xpK === 1, 'Karolina también recibe su bonus, una sola vez');
await sync(A); await sync(A);
ok(await A.pg.evaluate(() => Object.keys(__pb.S().bonus || {}).length) === 1, 'sincronizar de nuevo no da el bonus dos veces');

/* ---- 5. reto de lección */
await A.pg.click('[data-a="ltab"][data-k="social"]'); await A.pg.click('#schl'); await A.pg.waitForTimeout(300);
const ch2 = J('social/challenges.json').items.find(x => x.kind === 'lesson');
ok(ch2 && /^tico:/.test(ch2.target), 'reto «Te reto a terminar…» con la lección actual de Karolina (' + (ch2 && ch2.target) + ')');
await sync(K); await K.pg.evaluate(t => { Learn.autoplay('tico', t); Learn.LV.sess = null; }, ch2.target); await sync(K); await K.pg.waitForTimeout(300);
ok(J('social/challenges.json').items.find(x => x.id === ch2.id).done, 'Karolina termina esa lección: reto cumplido');

/* ---- 6. cierre del duelo de la semana pasada: lo escribe el primero que lo ve, sin duplicar */
const lastW = await A.pg.evaluate(async () => {
  const S = __pb.S(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), mon = d - Learn.weekday(d);
  S.ol = S.ol || {}; S.ol.hist = {}; for (let i = 1; i <= 3; i++) S.ol.hist[mon - 7 + i] = { v: 5, xp: 40 };   // 3 días con la meta cumplida la semana pasada
  const ext = Learn.extra(); return { pwk: ext.pwk, pmet: ext.pmet.filter(Boolean).length };
});
ok(lastW.pmet === 3, 'la semana pasada de Aarón: 3 días con la meta');
ok(!(J('social/duels.json') || { items: [] }).items.length, 'una semana en que nadie practicó no se guarda como duelo (antes quedaba como empate)');
seed('social/duels.json', { v: 1, items: [] });   // se repite el cierre con datos simulados
const sk = J('users/karolina/summary.json'); seed('users/karolina/summary.json', Object.assign({}, sk, { pwk: lastW.pwk, pmet: [true, false, false, false, false, false, false], pxpw: 200 }));
await sync(A); await A.pg.waitForTimeout(500);
await A.pg.evaluate(() => Social.closeWeek()); await K.pg.evaluate(() => Social.closeWeek());
const du = J('social/duels.json').items;
ok(du.length === 1 && du[0].wk === lastW.pwk && du[0].w === 'aaron' && du[0].r.aaron.days === 3 && du[0].r.karolina.days === 1, 'duelo cerrado: gana Aarón 3 a 1 (aunque Karolina tenga más XP)');
await sync(K); await K.pg.evaluate(() => Social.closeWeek()); ok(J('social/duels.json').items.length === 1, 'el otro dispositivo no lo duplica');
await sync(A); await A.pg.click('[data-a="ltab"][data-k="path"]'); await A.pg.click('[data-a="ltab"][data-k="social"]');
ok((await txt(A.pg)).includes('Duelos ganados: Tú 1'), 'historial de duelos ganados');

/* ---- 7. sin inglés y monkey en «Juntos» */
const EN = /\b(the|and|you|your|streak|week|duel|challenge|reaction|send|today|level|unit)\b/i;
ok(!EN.test(await txt(A.pg)) && !EN.test(await txt(K.pg)), 'sin textos en inglés');
for (let i = 0; i < 150; i++) {
  const els = await A.pg.$$('main [data-a], nav [data-a]'); if (!els.length) break;
  await els[Math.floor(Math.random() * els.length)].click({ timeout: 400 }).catch(() => {});
  if (i % 20 === 0) { await A.pg.keyboard.press('Escape'); await A.pg.click('[data-a="ltab"][data-k="social"]').catch(() => {}); }
}
ok(await A.pg.evaluate(() => !!document.querySelector('.top')), 'monkey en «Juntos» sin errores');
await A.ctx.close(); await K.ctx.close(); await br.close(); srv.kill();
if (errs.length) { console.log('\n' + errs.length + ' error(es):\n' + errs.slice(0, 30).join('\n')); process.exit(1); }
console.log('\nTodo bien: F4 pasa.');
