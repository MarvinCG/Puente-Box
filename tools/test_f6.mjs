// Pruebas de la Fase 6: juegos dentro de la ruta y en Repaso › Juegos. Disponibilidad por curso, juegos de escucha
// desactivados sin grabaciones, cada juego de punta a punta, temporizadores sin fugas y prueba monkey.
// Uso: cd tools && node test_f6.mjs   (puerto 8778)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
mkdirSync(join(ROOT, 'shots'), { recursive: true });
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: typeof d === 'string' ? d : b64(JSON.stringify(d)) }; };
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
const tv = {}; ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6'].forEach(k => { tv[k] = { at: 1, by: 'aaron' }; seed(`courses/tico/voice/${k}.mp3`, 'SUQzAwAAAAAAAA=='); });
seed('courses/tico/voice.json', { v: 1, items: tv });   // 7 grabadas: los juegos de escucha del curso tico quedan desactivados
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/^\/repos\/me\/data\/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') return f ? route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }) : route.fulfill({ status: 404, headers: cors, body: '{}' });
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'T', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8778', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, mode, vp) {
  const ctx = await br.newContext({ viewport: vp || { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|play\(\)|NotSupported|no supported source/i.test(m.text())) errs.push(name + ' consola: ' + m.text()); });
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await pg.goto('http://localhost:8778/#' + code(p)); await pg.waitForTimeout(900);
  await pg.click(`[data-a="pick"][data-v="${mode}"]`); await pg.waitForTimeout(300);
  return { ctx, pg };
}
const A = await device('aaron', 'aaron', 'learn:pl'), K = await device('karolina', 'karolina', 'learn:tico');
await K.pg.evaluate(() => PBSync.run('t')); await K.pg.waitForTimeout(400);

/* ---- 1. qué juegos hay en cada curso */
const lp = await A.pg.evaluate(() => Games.list('pl').map(x => x.k + (x.a.off ? '!' : ''))), lt = await K.pg.evaluate(() => Games.list('tico').map(x => x.k + (x.a.off ? '!' : '')));
ok(['mem', 'listen', 'blitz', 'order', 'reg', 'spell', 'dict', 'trad', 'cloze'].every(k => lp.includes(k)) && !lp.some(k => /uvt|dir/.test(k)), 'polaco: los juegos de Polski Box y los de Tico Box que aplican (' + lp.join(', ') + ')');
ok(['mem', 'blitz', 'order', 'reg', 'trad', 'uvt', 'cloze', 'dir'].every(k => lt.includes(k)) && lt.includes('listen!') && lt.includes('dict!') && !lt.includes('spell'), 'tico: dictado, tico ↔ neutro, usted/vos/tú, suegra, cloze y direcciones; escucha desactivada con menos de 8 grabaciones (' + lt.join(', ') + ')');
await K.pg.click('[data-a="ltab"][data-k="review"]');
ok((await K.pg.textContent('.glist')).includes('Brakuje nagrań') && !!(await K.pg.$('.gbtn[disabled]')), 'en la lista, los juegos de escucha aparecen desactivados con «Brakuje nagrań»');
seed('courses/tico/voice/e7.mp3', 'SUQzAwAAAAAAAA=='); seed('courses/tico/voice.json', { v: 1, items: Object.assign({ e7: { at: 1, by: 'aaron' } }, tv) });
await K.pg.evaluate(() => PBSync.run('t')); await K.pg.waitForTimeout(400);
ok(await K.pg.evaluate(() => !Games.available('tico', 'listen').off && Games.pool('tico', 'listen').every(k => Learn.voiceSrc('tico', k).kind === 'tutor')), 'con 8 grabaciones se activan, y solo usan frases con la voz de Aarón');

/* ---- 2. cada juego de punta a punta */
for (const [D, c, kinds] of [[A, 'pl', lp.filter(k => !k.endsWith('!'))], [K, 'tico', ['mem', 'listen', 'blitz', 'order', 'reg', 'dict', 'trad', 'uvt', 'cloze', 'dir']]]) {
  const r = await D.pg.evaluate(([c, kinds]) => kinds.map(k => { Games.start(c, k, null, null); const x = Games.autoplay(); Games.exit(); return [k, x.end, x.ok, Games.timers()]; }), [c, kinds]);
  ok(r.every(x => x[1] && x[2] > 0 && x[3] === 0), `${c}: ${r.length} juegos terminan con aciertos y sin temporizadores pendientes (${r.map(x => x[0] + ':' + x[2]).join(' ')})`);
}
/* ---- 3. por la interfaz: emparejar con un error, contrarreloj, ordenar */
await A.pg.click('[data-a="ltab"][data-k="review"]'); await A.pg.click('[data-a="gstart"][data-k="mem"]');
ok((await A.pg.$$('.memc')).length === 12, 'emparejar: 6 parejas');
const pairs = await A.pg.evaluate(() => { const c = Games.GV.g.cards, m = {}; c.forEach((x, i) => (m[x.k] = m[x.k] || []).push(i)); return Object.values(m); });
await A.pg.click(`[data-a="gmem"][data-i="${pairs[0][0]}"]`); await A.pg.click(`[data-a="gmem"][data-i="${pairs[1][0]}"]`);
ok((await A.pg.$$('.memc.open')).length === 2, 'una pareja equivocada queda a la vista…'); await A.pg.waitForTimeout(900);
ok((await A.pg.$$('.memc.open')).length === 0, '…y se da vuelta sola');
for (const p of pairs) { await A.pg.click(`[data-a="gmem"][data-i="${p[0]}"]`); await A.pg.click(`[data-a="gmem"][data-i="${p[1]}"]`); }
await A.pg.waitForTimeout(600); ok((await A.pg.textContent('#main')).includes('Juego terminado'), 'emparejar terminado');
await A.pg.screenshot({ path: join(ROOT, 'shots/f6_emparejar.png') });
await A.pg.click('#gend');
await A.pg.click('[data-a="gstart"][data-k="blitz"]'); await A.pg.waitForTimeout(2200);
const left = await A.pg.textContent('#gleft'); ok(/5[78] s/.test(left), 'contrarreloj: el reloj corre (' + left + ')');
await A.pg.click('[data-a="gquit"]'); ok(await A.pg.evaluate(() => Games.timers() === 0 && !Games.GV.g), 'salir a mitad del contrarreloj cancela su reloj');
await A.pg.waitForTimeout(1200); ok(!(await A.pg.$('#gleft')), 'y no sigue contando en otra pantalla');
await A.pg.click('[data-a="gstart"][data-k="order"]');
const q = await A.pg.evaluate(() => { const q = Games.GV.g.q[0]; return { toks: q.toks, ans: q.ans }; });
const used = {}; for (const w of q.ans.split(/\s+/)) { const i = q.toks.findIndex((x, j) => x === w && !used[j]); used[i] = 1; await A.pg.click(`[data-a="gtok"][data-i="${i}"]`); }
await A.pg.click('#gcheck'); ok((await A.pg.textContent('.fbk')).includes('¡Bien!'), 'ordenar la frase por la interfaz');
await A.pg.screenshot({ path: join(ROOT, 'shots/f6_ordenar.png') });
await A.pg.click('[data-a="gquit"]');

/* ---- 4. el juego de cada unidad, dentro de la ruta */
const ug = await A.pg.evaluate(() => { const ls = Learn.lessons('pl').filter(l => l.kind === 'game'); const u01 = ls.find(l => l.u === 'u01');
  ['pl:u01:1', 'pl:u01:2', 'pl:u01:3', 'pl:u01:4', 'pl:u01:dl'].forEach(id => Learn.autoplay('pl', id)); Learn.LV.sess = null;
  const open = Learn.lessonOpen('pl', u01); const r = Learn.autoplay('pl', u01.id); return { n: ls.length, open, end: r.end, done: Learn.lessonDone('pl', u01), kinds: [...new Set(ls.map(l => Games.unitGame('pl', l.u)))].length }; });
ok(ug.n === 29 && ug.kinds >= 5, 'cada unidad del polaco tiene su juego (29), con al menos 5 juegos distintos repartidos');
ok(ug.open && ug.end && ug.done, 'el juego de la unidad se abre al terminar sus lecciones y queda hecho al jugarlo');
await A.pg.click('[data-a="ltab"][data-k="path"]'); await A.pg.evaluate(() => { Learn.LV.open = 'u01'; __pb.render(); });
ok(!!(await A.pg.$('.node.k-game.done')), 'en el mapa aparece 🎮 hecho');
await A.pg.screenshot({ path: join(ROOT, 'shots/f6_ruta.png') });

/* ---- 5. monkey en juegos (y ningún temporizador suelto al final) */
for (const [D, c] of [[A, 'pl'], [K, 'tico']]) {
  for (let round = 0; round < 4; round++) {
    await D.pg.evaluate(c => { const ks = Games.list(c).filter(x => !x.a.off).map(x => x.k); Games.start(c, ks[Math.floor(Math.random() * ks.length)], null, null); }, c);
    for (let i = 0; i < 60; i++) {
      const els = await D.pg.$$('main [data-a]'); if (!els.length) break;
      await els[Math.floor(Math.random() * els.length)].click({ timeout: 300 }).catch(() => {});
      if (i % 9 === 0) await D.pg.keyboard.press(String(1 + (i % 4)));
    }
    await D.pg.evaluate(() => Games.exit());
  }
  await D.pg.waitForTimeout(1000);
  ok(await D.pg.evaluate(() => Games.timers() === 0 && !document.querySelector('#gleft')), `monkey en los juegos de ${c}: sin errores ni temporizadores sueltos`);
}
await A.ctx.close(); await K.ctx.close(); await br.close(); srv.kill();
if (errs.length) { console.log('\n' + errs.length + ' error(es):\n' + errs.slice(0, 30).join('\n')); process.exit(1); }
console.log('\nTodo bien: F6 pasa.');
