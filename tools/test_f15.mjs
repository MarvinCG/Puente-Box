// Auditoría de almacenamiento: lo que hace un dispositivo llega igual al otro (y al revés), y arreglos de la revisión.
// Uso: cd tools && node test_f15.mjs (puerto 8788)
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
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('courses/tico/asks.json', { v: 1, items: [{ id: 'q1', k: 'e19', q: '¿Qué significa?', by: 'karolina', t: 1 }] });
let OFF = false;
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    if (OFF) return route.abort('internetdisconnected');
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' }); return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8788', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await pg.goto('http://localhost:8788/#' + code(p)); await pg.waitForTimeout(1100);
  return { ctx, pg };
}
const wipe = () => { for (const k of Object.keys(files)) if (/^users\/aaron\//.test(k)) delete files[k]; };
const sync = async d => { await d.pg.evaluate(() => PBSync.run('test')); await d.pg.waitForTimeout(250); };
/* lo que debe ser igual en todos los dispositivos del mismo perfil */
const view = d => d.pg.evaluate(() => {
  const S = __pb.S(), c = S.courses.pl || {}, pick = o => Object.keys(o || {}).sort().map(k => k + '=' + JSON.stringify(o[k]));
  return { cards: pick(c.cards).join('|'), fav: pick(c.fav).join('|'), hid: pick(c.hid).join('|'), ed: pick(c.ed).join('|'), les: Object.keys(c.les || {}).sort().join(','),
    goal: S.cfg.goal, ach: Object.keys(S.ach || {}).sort().join(','), frz: JSON.stringify(S.frz), gb: JSON.stringify(S.gb || {}), streak: Learn.streak(), devs: Object.keys(S.devs).length,
    xpToday: (() => { const A = Learn.allLog(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); return (A[d] && A[d].xp) || 0; })() };
});

const A = await device('A', 'aaron');
await A.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; __pb.render(); });
/* A hace de todo */
await A.pg.evaluate(() => {
  const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess; let g = 0;
  while (!s.end && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  Learn.A.lend(); Learn.A.lend();
  const ks = L.items; Learn.A.lfav({ k: ks[0] }); Learn.A.lfav({ k: ks[1] });
  Learn.LV.sheet = { k: 'word', w: ks[2] }; Learn.A.lhide();
  Learn.A.lgoal({ v: 30 });
  const S = __pb.S(); S.gb = { 'pl:mem': 9 }; Learn.save();
  __pb.render();
});
await sync(A);
const R = J('users/aaron/progress.json');
ok(R.gb && R.gb['pl:mem'] === 9, 'los récords de los juegos se suben (antes se quedaban en el dispositivo)');
const B = await device('B', 'aaron');
await sync(B); await sync(A); await sync(B);
const va = await view(A), vb = await view(B);
for (const k of Object.keys(va)) if (k !== 'devs') ok(va[k] === vb[k], `otro dispositivo del mismo perfil recibe igual: ${k}` + (va[k] === vb[k] ? '' : ` (A=${String(va[k]).slice(0, 80)} · B=${String(vb[k]).slice(0, 80)})`));
ok(va.devs === 2 && vb.devs === 2, 'los dos dispositivos se ven en la lista');
/* B cambia cosas; A las recibe */
await B.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; __pb.render(); const ks = Learn.lessons('pl').find(l => l.kind === 'learn').items; Learn.LV.c = 'pl'; Learn.A.lfav({ k: ks[0] }); Learn.A.lgoal({ v: 10 }); const S = __pb.S(); S.gb['pl:mem'] = 4; S.gb['pl:blitz'] = 12; Learn.save(); });
await sync(B); await sync(A);
const a2 = await view(A), b2 = await view(B);
ok(a2.fav === b2.fav && /=\{"f":false/.test(a2.fav), 'quitar una favorita en B llega a A');
ok(a2.goal === 10 && b2.goal === 10, 'cambiar la meta en B llega a A');
ok(JSON.parse(a2.gb)['pl:mem'] === 9 && JSON.parse(a2.gb)['pl:blitz'] === 12, 'récords: se queda el más alto de cada juego (9 de A, 12 de B)');
/* Karolina no mezcla el progreso de Aarón */
const K = await device('K', 'karolina'); await sync(K);
ok(await K.pg.evaluate(() => !(__pb.S().courses.pl && Object.keys(__pb.S().courses.pl.cards || {}).length) && !__pb.S().gb['pl:mem']), 'Karolina no recibe el progreso de Aarón');
ok(J('users/karolina/progress.json').p === 'karolina' && !JSON.stringify(J('users/karolina/progress.json')).includes('pl:mem'), 'su archivo es solo suyo');

/* ---- arreglos de la revisión de botones */
await A.pg.evaluate(() => { Learn.LV.tab = 'path'; Learn.LV.open = undefined; __pb.render(); });
const cur = await A.pg.evaluate(() => Learn.where('pl').u.k);
const openBefore = await A.pg.$$eval('.unit.open, .uc.open, [data-a="lunit"][aria-expanded="true"]', x => x.length).catch(() => -1);
await A.pg.click(`[data-a="lunit"][data-k="${cur}"]`); await A.pg.waitForTimeout(80);
ok(await A.pg.evaluate(() => Learn.LV.open === null), 'la unidad actual en la ruta ahora se puede cerrar');
await A.pg.click(`[data-a="lunit"][data-k="${cur}"]`); await A.pg.waitForTimeout(80);
ok(await A.pg.evaluate(k => Learn.LV.open === k, cur), 'y volver a abrir');
await A.pg.click('.top [data-a="syncnow"]'); await A.pg.waitForTimeout(500);
ok(/Sincronizado/.test(await A.pg.textContent('.toast').catch(() => '')), '⟳ confirma «Sincronizado ✓»');
await A.pg.evaluate(() => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'add'; __pb.render(); });
await A.pg.click('#tltb'); await A.pg.waitForTimeout(150);
ok(/Escribe la frase primero/.test(await A.pg.textContent('.toast').catch(() => '')), '«Revisar ortografía» sin texto lo dice');
await A.pg.evaluate(() => { Teach.TV.tab = 'asks'; __pb.render(); }); await A.pg.waitForTimeout(300);
await A.pg.click('[data-a="treply"]'); await A.pg.waitForTimeout(150);
ok(/Escribe la respuesta primero/.test(await A.pg.textContent('.toast').catch(() => '')), '«Enviar» sin respuesta lo dice');
/* ---- estado que no debe quedar colgado al cambiar de pantalla */
const mic = await A.pg.evaluate(async () => {
  /* micrófono simulado: un MediaRecorder falso que cuenta si quedó encendido */
  window.__micOn = 0;
  navigator.mediaDevices.getUserMedia = async () => { window.__micOn++; return { getTracks: () => [{ stop: () => { window.__micOn--; } }] }; };
  window.MediaRecorder = class { constructor() { this.state = 'inactive'; } start() { this.state = 'recording'; } stop() { this.state = 'inactive'; if (this.onstop) this.onstop(); } };
  window.MediaRecorder.isTypeSupported = () => true;
  __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'rec'; __pb.render();
  const r = {};
  await Teach.A.trstart(); await new Promise(z => setTimeout(z, 100)); r.on1 = window.__micOn;
  Teach.A.ttab({ k: 'items' }); r.offTab = window.__micOn;
  Teach.A.ttab({ k: 'rec' }); await Teach.A.trstart(); await new Promise(z => setTimeout(z, 100)); r.on2 = window.__micOn;
  Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); r.offHidden = window.__micOn;
  Object.defineProperty(document, 'hidden', { value: false, configurable: true });
  await Teach.A.trstart(); await new Promise(z => setTimeout(z, 100)); r.on3 = window.__micOn;
  return r;
});
await A.pg.click('.top .csel'); await A.pg.waitForTimeout(100); await A.pg.click('#sheet [data-a="home"], .sheet [data-a="home"]'); await A.pg.waitForTimeout(150);
const micHome = await A.pg.evaluate(() => window.__micOn);
ok(mic.on1 === 1 && mic.offTab === 0, 'grabando y cambiar de pestaña: el micrófono se apaga');
ok(mic.on2 === 1 && mic.offHidden === 0, 'grabando y pasar la app a segundo plano: se apaga');
ok(mic.on3 === 1 && micHome === 0, 'grabando e ir al inicio desde el selector: se apaga');
const gm = await A.pg.evaluate(async () => { __pb.L().mode = 'learn:pl'; __pb.render(); Games.start('pl', 'blitz', null, null); __pb.render(); const t0 = Games.timers(); document.querySelector('.top .csel').click(); await new Promise(z => setTimeout(z, 50)); document.querySelector('.sheet [data-a="calopen"]').click(); await new Promise(z => setTimeout(z, 80)); return [t0, Games.timers(), !!Games.GV.g, __pb.L().mode]; });
ok(gm[0] > 0 && gm[1] === 0 && !gm[2] && gm[3] === 'cal', 'un juego con tiempo y abrir el calendario desde el selector: el juego y su reloj se cierran');

/* ---- dobles toques */
await A.pg.evaluate(() => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'add'; __pb.render(); });
await A.pg.fill('#ta_tx', 'Mae, qué chiva'); await A.pg.fill('#ta_neu', 'Amigo, qué bueno');
const nW0 = (J('courses/tico/words.json') || { words: [] }).words.length;
await A.pg.evaluate(() => { document.getElementById('tadd').click(); document.getElementById('tadd').click(); document.getElementById('tadd').click(); });
await A.pg.waitForTimeout(800);
ok(((J('courses/tico/words.json') || { words: [] }).words.length - nW0) === 1, 'tres toques en «Guardar» del tutor agregan la frase una sola vez');
await A.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'social'; __pb.render(); });
await A.pg.waitForTimeout(300);
const ch0 = (J('social/challenges.json') || { items: [] }).items.length;
const chb = await A.pg.$('[data-a="schal"]');
if (chb) { await A.pg.evaluate(() => { const b = document.querySelector('[data-a="schal"]'); b.click(); b.click(); b.click(); }); await A.pg.waitForTimeout(800);
  await A.pg.evaluate(() => { const b = document.querySelector('[data-a="schal"]'); if (b) b.click(); }); await A.pg.waitForTimeout(500);
  ok(((J('social/challenges.json') || { items: [] }).items.length - ch0) === 1, 'cuatro toques en un reto lo envían una sola vez');
  ok(await A.pg.evaluate(() => { const b = document.querySelector('[data-a="schal"]'); return b.disabled && /enviado hoy/.test(b.textContent); }), 'el botón de ese reto queda «enviado hoy ✓» y bloqueado (uno por día)');
  ok(await A.pg.evaluate(() => { const b = document.getElementById('schr'); return !!b && !b.disabled; }), 'el otro tipo de reto se puede enviar igual');
  ok(await A.pg.evaluate(() => { Social.A.schal({ k: document.querySelector('[data-a="schal"]').dataset.k }); return true; }) && /Hoy ya le enviaste/.test(await A.pg.textContent('.toast').catch(() => '')), 'si igual se intenta, avisa «Hoy ya le enviaste ese reto»');
} else ok(false, 'no se encontró el botón de reto');
const nt = await A.pg.evaluate(async () => { Learn.A.lfav({ k: Learn.lessons('pl')[0].items[0] }); Learn.A.lfav({ k: Learn.lessons('pl')[0].items[0] }); Learn.A.lgoal({ v: 20 }); await new Promise(z => setTimeout(z, 50)); return document.querySelectorAll('.toast').length; });
ok(nt <= 1, 'los avisos no se apilan: como mucho uno a la vez (' + nt + ')');

/* ---- sin conexión: lo que escribe directo avisa claro y conserva lo escrito */
OFF = true;
await A.pg.evaluate(() => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'add'; __pb.render(); });
await A.pg.fill('#ta_tx', 'Diay, mae'); await A.pg.fill('#ta_neu', 'Bueno, amigo');
await A.pg.click('#tadd'); await A.pg.waitForTimeout(800);
const off1 = await A.pg.evaluate(() => [document.getElementById('main').textContent, (document.getElementById('ta_tx') || {}).value]);
ok(/No se pudo guardar: sin conexión/.test(off1[0]) && off1[1] === 'Diay, mae', 'guardar una frase sin conexión: lo dice claro y deja lo escrito');
await A.pg.evaluate(() => { Teach.TV.tab = 'items'; __pb.render(); const b = document.querySelector('[data-a="tsheet"]'); b && b.click(); });
await A.pg.waitForTimeout(200);
await A.pg.evaluate(() => { const b = document.querySelector('[data-a="thide"]'); b && b.click(); }); await A.pg.waitForTimeout(800);
ok(/No se pudo guardar: sin conexión/.test(await A.pg.textContent('.toast').catch(() => '')), 'ocultar una frase sin conexión: avisa (antes no pasaba nada)');
OFF = false;
await A.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'words'; Learn.LV.sheet = { k: 'word', w: Learn.lessons('pl')[0].items[0], mode: 'ask' }; __pb.render(); });
const ask = await A.pg.$('[data-a="lasksend"]');
if (ask) { await ask.click(); await A.pg.waitForTimeout(150); ok(/Elige un motivo o escribe tu pregunta/.test(await A.pg.textContent('.toast').catch(() => '')), 'preguntar al tutor sin pregunta: lo dice'); }
else ok(false, 'no se encontró «Enviar pregunta»');

/* ---- grabaciones sin conexión: no se pierden aunque se cierre la app */
OFF = true;
await A.pg.evaluate(async () => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'rec'; __pb.render(); const k = Teach.filtered ? null : null; });
const k1 = await A.pg.evaluate(async () => { const c = 'tico', k = Object.keys(LearnCourse(c).items).find(x => /^e/.test(x)); await (async () => { const job = { c, kind: 'voice', k, b64: btoa('ID3fake-mp3'), meta: { at: Date.now(), tx: Learn.item(c, k).tx, by: 'aaron' } }; Teach.TV.rec = { on: false, b64: job.b64 }; })(); return k; });
await A.pg.evaluate(async k => { const c = 'tico'; Teach.TV.rf = 'one'; Teach.TV.one = k; Teach.TV.ri = 0; Teach.TV.rec = { on: false, b64: btoa('ID3fake-mp3'), url: '', secs: 2 }; __pb.render(); Teach.A.trsave(); }, k1);
await A.pg.waitForTimeout(2500);
ok(await A.pg.evaluate(() => Teach.queue().length) === 1, 'grabación sin conexión: queda en la cola (no se descarta)');
await A.pg.reload(); await A.pg.waitForTimeout(1500);
ok(await A.pg.evaluate(() => Teach.queue().length) === 1, 'después de cerrar y abrir la app, la grabación sigue esperando');
await A.pg.evaluate(() => { __pb.V.sheet = { k: 'out' }; __pb.render(); });
ok(/todavía no se (subieron|subió)/.test(await A.pg.textContent('#outpend').catch(() => '')), '«Salir» avisa que hay grabaciones sin subir');
await A.pg.evaluate(() => { __pb.V.sheet = null; __pb.render(); });
OFF = false; await A.pg.evaluate(() => window.dispatchEvent(new Event('online'))); await A.pg.waitForTimeout(2500);
ok(await A.pg.evaluate(() => Teach.queue().length) === 0 && !!files[`courses/tico/voice/${k1}.mp3`], 'al volver la conexión se sube sola');
ok(await A.pg.evaluate(async () => { const d = await new Promise(r => { const q = indexedDB.open('puentebox-outbox', 1); q.onsuccess = () => r(q.result); }); const n = await new Promise(r => { const g = d.transaction('jobs').objectStore('jobs').count(); g.onsuccess = () => r(g.result); }); d.close(); return n === 0; }), 'y se borra de la cola guardada');

/* ---- lista de retos limpia */
{
  /* «cumplido hoy» tiene que ser hoy a cualquier hora en que corra la prueba (antes era «hace una hora», y entre las
     0:00 y la 1:00 eso caía ayer y la prueba fallaba sin que la app estuviera mal) */
  const now = Date.now(), H = 36e5, d0 = new Date(now); d0.setHours(0, 0, 0, 0); const doneToday = Math.min(now, Math.max(d0.getTime() + 1000, now - H));
  seed('social/challenges.json', { v: 1, items: [
    { id: 'a1', from: 'karolina', to: 'aaron', kind: 'review', target: null, t: now - 2 * H, done: null },
    { id: 'a2', from: 'karolina', to: 'aaron', kind: 'review', target: null, t: now - 2 * H + 500, done: null },
    { id: 'a3', from: 'karolina', to: 'aaron', kind: 'review', target: null, t: now - 2 * H + 900, done: null },
    { id: 'b1', from: 'aaron', to: 'karolina', kind: 'review', target: null, t: now - 60 * H, done: null },
    { id: 'c1', from: 'karolina', to: 'aaron', kind: 'lesson', target: 'pl:u01:1', t: now - 50 * H, done: { t: now - 40 * H, by: 'aaron' } },
    { id: 'd1', from: 'aaron', to: 'karolina', kind: 'lesson', target: 'tico:fam:1', t: now - 3 * H, done: { t: doneToday, by: 'karolina' } } ] });
  await sync(A); await A.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.sheet = null; Learn.LV.tab = 'social'; __pb.render(); }); await A.pg.waitForTimeout(200);
  const rows = await A.pg.$$eval('.chr', r => r.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(rows.length === 2, 'retos: 3 iguales se ven como 1, los vencidos y los cumplidos otro día no aparecen (' + rows.length + ' filas)');
  ok(rows.some(r => /Para ti.*Repasa conmigo/.test(r)) && rows.some(r => /cumplido|Cumplido|\+20/.test(r)), 'quedan el activo y el cumplido hoy');
}
/* ---- resumen sin racha cuando viene la celebración */
wipe(); await A.pg.evaluate(() => { const S = __pb.S(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); S.log = {}; S.ol = {}; S.log[d - 1] = { v: 2, xp: 20 }; __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'path'; __pb.render(); });
const sum1 = await A.pg.evaluate(() => { const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess; let g = 0;
  while (!s.end && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  __pb.render(); const t1 = document.querySelector('.lsum').textContent; Learn.A.lend(); const t2 = document.getElementById('stk') ? 'racha' : ''; Learn.A.lend();
  Learn.startLesson(c, L.id); g = 0; while (!s.end && g++ < 0) {} const s2 = Learn.LV.sess; g = 0;
  while (!s2.end && g++ < 300) { const e = s2.steps[s2.i]; if (!e) break; if (e.type === 'intro' || s2.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  __pb.render(); const t3 = document.querySelector('.lsum').textContent; Learn.A.lend(); return [t1, t2, t3]; });
ok(!/días seguidos/.test(sum1[0]) && sum1[1] === 'racha', 'primera lección del día: el resumen no repite la racha; la dice la pantalla grande');
ok(/días seguidos/.test(sum1[2]), 'en las siguientes lecciones del día, el resumen sí la muestra');

/* ---- buzón de preguntas: solo si quedan preguntas viejas sin responder */
seed('courses/pl/asks.json', { v: 1, items: [] });
await sync(A); await A.pg.evaluate(() => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'add'; __pb.render(); });
ok(await A.pg.$('[data-a="ttab"][data-k="asks"]') !== null, 'tutor: con una pregunta vieja sin responder, la pestaña «Preguntas» sigue');
seed('courses/tico/asks.json', { v: 1, items: [{ id: 'q1', k: 'e19', q: '¿?', by: 'karolina', t: 1, a: 'listo', at2: 2 }] });
await sync(A); await A.pg.evaluate(() => { Teach.TV.tab = 'add'; __pb.render(); });
ok(await A.pg.$('[data-a="ttab"][data-k="asks"]') === null, 'sin preguntas pendientes, la pestaña desaparece (las preguntas van por chat)');

/* ---- duelo vacío */
seed('social/duels.json', { v: 1, items: [{ id: '2020-W01', wk: '2020-W01', r: { aaron: { days: 0, xp: 0 }, karolina: { days: 0, xp: 0 } }, w: null, t: 1 }, { id: '2020-W02', wk: '2020-W02', r: { aaron: { days: 3, xp: 40 }, karolina: { days: 2, xp: 30 } }, w: 'aaron', t: 2 }] });
await sync(A); await A.pg.evaluate(() => { Learn.LV.sheet = null; Learn.LV.tab = 'social'; __pb.render(); }); await A.pg.waitForTimeout(200);
const hist = await A.pg.textContent('#main');
ok(/Tú 1/.test(hist) && /0 empates|empates: 0|0 empate/.test(hist.replace(/\s+/g, ' ')) || !/1 empate/.test(hist), 'el historial ya no cuenta como empate una semana en que nadie practicó');
/* ---- meta diaria: la del repo gana en un dispositivo que nunca la eligió (iPad con 20 y teléfono con 10) */
const cfgR = await A.pg.evaluate(() => {
  const loc = { v: 1, dev: 'dX', courses: {}, log: {}, ol: {}, devs: {}, cfg: { goal: 20 }, cfgT: 0 };
  const m1 = PBSync.merge(JSON.parse(JSON.stringify(loc)), { cfg: { goal: 10 }, cfgT: 0, logs: {} });
  const m2 = PBSync.merge(Object.assign(JSON.parse(JSON.stringify(loc)), { cfg: { goal: 30 }, cfgT: 500 }), { cfg: { goal: 10 }, cfgT: 100, logs: {} });
  const m3 = PBSync.merge(JSON.parse(JSON.stringify(loc)), { cfg: { goal: 50 }, cfgT: 900, logs: {} });
  return [m1.cfg.goal, m2.cfg.goal, m3.cfg.goal].join(',');
});
ok(cfgR === '10,30,50', 'meta diaria: el dispositivo nuevo toma la del repo; si alguien la eligió, gana la más reciente (' + cfgR + ')');
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien.');
process.exit(errs.length ? 1 : 0);
