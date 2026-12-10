// Sonidos, animaciones, sincronización visible, versión nueva y el estado del otro en su zona horaria.
// Uso: cd tools && node test_f17.mjs (puerto 8792)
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
let OFF = false, SWV = 'pb-dev';
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    if (OFF) return route.abort('internetdisconnected');
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); return route.fulfill({ status: 200, headers: Object.assign({ ETag: '"' + f.sha + '"' }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
  await ctx.route('**/sw.js?v=*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: `const VERSION = '${SWV}';` }));
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8792', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, opts) {
  const ctx = await br.newContext(Object.assign({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }, opts || {})); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await pg.goto('http://localhost:8792/#' + code(p)); await pg.waitForTimeout(1100);
  return { ctx, pg };
}
/* hace una lección entera respondiendo bien (o con un error en la primera pregunta) */
const playLesson = (pg, mistake) => pg.evaluate(mistake => {
  const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess; let g = 0, missed = !mistake;
  while (!s.end && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; }
    if (!missed) { missed = true; Learn.answer(e.opts ? e.opts.find(o => o !== e.ans) : 'zzz'); continue; }
    if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  return s.end;
}, mistake);

const A = await device('A', 'aaron');
await A.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'path'; __pb.render(); });

/* ---- 1. sonidos */
ok(await A.pg.evaluate(() => !!window.SFX && SFX.on && SFX.names.join(',') === 'ok,bad,done,streak,ach,tap,pop,tick,noel,noelTb'), 'fx.js cargado: 10 sonidos (con «Noche de paz» del regalo, en cajita de música y en trombón) y encendidos por defecto');
const snd = await A.pg.evaluate(() => {
  SFX.log.length = 0; const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess;
  while (s.steps[s.i].type === 'intro') Learn.A.lnext();
  const e = s.steps[s.i]; Learn.answer(e.opts ? e.opts.find(o => o !== e.ans) : 'zzz'); const r1 = SFX.log.slice();
  const shake = !!document.querySelector('.opt.bad.shake, #ans.shake, .built.shake, .lt.shake, .fbk.bad.enter'), enter = !!document.querySelector('.fbk.enter');
  __pb.render(); const enter2 = !!document.querySelector('.fbk.enter');
  Learn.A.lnext(); while (s.steps[s.i] && s.steps[s.i].type === 'intro') Learn.A.lnext();
  const e2 = s.steps[s.i]; if (e2.blanks) { e2.got = e2.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e2)); } else Learn.answer(e2.ans);
  return { r1, r2: SFX.log.slice(), shake, enter, enter2, bump: !!document.querySelector('.sxp.bump') };
});
ok(snd.r1.join() === 'bad' && snd.r2.join() === 'bad,ok', 'suena al equivocarse y al acertar (' + snd.r2.join(' → ') + ')');
ok(snd.enter && snd.shake && !snd.enter2, 'la respuesta entra con animación una sola vez (no se repite al repintar)');
ok(snd.bump, 'el +XP de arriba salta al sumar');
/* barra de progreso: se pinta con el ancho anterior y crece */
const grow = await A.pg.evaluate(async () => {
  const s = Learn.LV.sess; Learn.A.lnext(); const i = document.querySelector('.shd .bar i'), w0 = i.style.width, dw = i.dataset.grow;
  await new Promise(r => setTimeout(r, 120)); return { w0, dw, w1: i.style.width, now: document.querySelector('.shd .bar').getAttribute('aria-valuenow') };
});
ok(grow.dw && grow.w0 !== grow.dw + '%' && grow.w1 === grow.dw + '%' && grow.now === grow.dw, 'la barra de la lección crece desde donde estaba (' + grow.w0 + ' → ' + grow.w1 + ')');
/* fin de lección: sonido, confeti, estadísticas y meta del día */
const fin = await A.pg.evaluate(async () => {
  const s = Learn.LV.sess; let g = 0; SFX.log.length = 0;
  while (!s.end && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  const conf = !!document.getElementById('confetti'), enter = !!document.querySelector('.lsum.enter'), cnt = document.getElementById('sumxpn').textContent;
  await new Promise(r => setTimeout(r, 1100));
  const stats = [...document.querySelectorAll('.lsum .stat span')].map(x => x.textContent).join('|');
  return { log: SFX.log.slice(), conf, enter, cnt, end: document.getElementById('sumxpn').textContent, xp: s.xp, stats, goal: document.getElementById('goalbox').textContent, txt: document.querySelector('.lsum').textContent };
});
ok(fin.log.includes('done'), 'al terminar suena el final (' + fin.log.slice(-3).join(', ') + ')');
ok(fin.conf && fin.enter, 'confeti y entrada animada del resumen');
ok(fin.end === '+' + fin.xp, 'el XP cuenta hasta el total (' + fin.end + ')');
ok(fin.stats === 'XP|Aciertos|Tiempo', 'resumen con XP, aciertos y tiempo');
ok(/Meta del día cumplida|Te faltan \d+ XP/.test(fin.goal) && /de 20 XP/.test(fin.goal), 'la meta del día en palabras y con su barra (' + fin.goal.trim().slice(0, 60) + '…)');
ok(!/0 nuevas/.test(fin.txt), 'no dice «0 nuevas»');
const stk = await A.pg.evaluate(() => { SFX.log.length = 0; Learn.A.lend(); const r = SFX.log.slice(); Learn.A.lend(); return { r, out: !Learn.inSession() }; });
ok(stk.r.includes('streak') && stk.out, 'la pantalla de la racha suena');
/* repaso con fichas y juegos */
const more = await A.pg.evaluate(() => {
  SFX.log.length = 0; const c = 'pl';
  const ks = Object.keys(Learn.cs(c).cards).slice(0, 2); Learn.startReview(c, ks, 'fav'); Learn.A.lshow(); Learn.A.lgrade({ g: 1 }); const cards = SFX.log.slice(); Learn.LV.sess = null;
  return { cards };
});
ok(more.cards.join() === 'tap', 'el repaso con fichas da un toque suave');
const gm = await A.pg.evaluate(async () => {
  Games.exit(); SFX.log.length = 0; Games.start('pl', 'listen', null, null); const g = Games.GV.g; let n = 0;
  while (!g.end && n++ < 60) { const q = g.q[g.i]; Games.A.gpick({ i: q.opts.indexOf(n === 1 ? q.opts.find(o => o !== q.ans) : q.ans) }); if (g.fb) Games.A.gnext(); }
  return { log: SFX.log.slice(), conf: !!document.getElementById('confetti'), stats: [...document.querySelectorAll('.lsum .stat span')].map(x => x.textContent).join('|') };
});
ok(gm.log[0] === 'bad' && gm.log.includes('ok') && gm.log[gm.log.length - 1] === 'done', 'juegos: error, aciertos y final con sonido');
ok(gm.conf && gm.stats === 'XP|Puntos|Tiempo', 'juegos: confeti y resumen con XP, puntos y tiempo');
/* apagar el sonido en Perfil */
await A.pg.evaluate(() => { Games.exit(); __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'profile'; __pb.render(); });
ok(await A.pg.$('[data-a="sfx"][data-v="off"]') !== null && (await A.pg.textContent('#main')).includes('Tema y sonido'), 'Perfil › Tema y sonido: Sonidos Sí / No');
await A.pg.click('[data-a="sfx"][data-v="off"]');
const off = await A.pg.evaluate(() => { SFX.log.length = 0; SFX.play('ok'); return { on: SFX.on, log: SFX.log.length, saved: JSON.parse(localStorage.getItem('puente.local')).sfx }; });
ok(!off.on && off.log === 0 && off.saved === false, 'con el sonido apagado no suena nada y queda guardado en el dispositivo');
await A.pg.reload(); await A.pg.waitForTimeout(900);
ok(await A.pg.evaluate(() => !SFX.on), 'sigue apagado al volver a abrir');
await A.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'profile'; __pb.render(); }); await A.pg.click('[data-a="sfx"][data-v="on"]');
ok(await A.pg.evaluate(() => SFX.on && SFX.log[SFX.log.length - 1] === 'ok'), 'al encenderlo suena una muestra');

/* ---- 2. hojas: entran al abrirse, no al cambiar su contenido */
const sh = await A.pg.evaluate(() => {
  Learn.LV.tab = 'words'; __pb.render(); const k = Object.keys(Learn.cs('pl').cards)[0]; Learn.A.lword({ k }); const a = !!document.querySelector('.sheet.enter');
  Learn.A.lfav({ k }); const b = !!document.querySelector('.sheet'), c2 = !!document.querySelector('.sheet.enter'); Learn.A.lclose(); return { a, b, c2 };
});
ok(sh.a && sh.b && !sh.c2, 'la hoja de la frase entra al abrirse y no se repite al marcar favorita');

/* ---- 3. reacción: emoji que sube y «pop» */
seed('users/karolina/summary.json', { v: 1, p: 'karolina', streak: 8, day: 0, today: false, xpw: 187, level: 4, pct: 63, unitName: 'Conocer a la familia tica', unitNamePl: 'Rodzina', course: 'tico', tz: 'Europe/Warsaw' });
await A.pg.evaluate(() => PBSync.run('t')); await A.pg.evaluate(() => { Learn.LV.tab = 'social'; __pb.render(); });
const rx = await A.pg.evaluate(() => { SFX.log.length = 0; document.querySelector('[data-a="sreact"]').click(); return { f: !!document.querySelector('.floatemo'), log: SFX.log.slice() }; });
ok(rx.f && rx.log.includes('pop'), 'al reaccionar el emoji sube y suena «pop»');

/* ---- 4. el otro en su día (zona horaria de Polonia) */
const ps = await A.pg.evaluate(() => {
  const pd = Social.dayIn('Europe/Warsaw'), P = s => Social.peerState(Object.assign({ tz: 'Europe/Warsaw' }, s));
  return {
    yest: P({ day: pd - 1, today: true, streak: 8 }), todayP: P({ day: pd, today: true, streak: 9 }), lost: P({ day: pd - 3, today: true, streak: 8, frz: 0 }), prot: P({ day: pd - 3, today: true, streak: 8, frz: 2 }),
    old: Social.peerState({ day: __pb.T ? 0 : 0, today: true, streak: 3 })
  };
});
ok(!ps.yest.today && ps.yest.streak === 8 && ps.yest.risk, 'practicó ayer (en su día): «todavía no» y la racha sigue (en riesgo)');
ok(ps.todayP.today && ps.todayP.streak === 9, 'practicó hoy en su día: «ya practicó»');
ok(ps.lost.streak === 0 && ps.prot.streak === 8, 'tres días sin abrir: racha 0, salvo que tenga protectores');
await A.pg.evaluate(() => { const K = __pb.PEERS().karolina; K.day = Social.dayIn('Europe/Warsaw') - 1; K.today = true; K.streak = 8; __pb.render(); });
const card = await A.pg.textContent('.card.peer');
ok(/todavía no/.test(card) && /nivel 4/.test(card) && /63 %/.test(card), 'la tarjeta de Karolina: «todavía no», «nivel 4» y «63 %»');
await A.pg.evaluate(() => { const S = __pb.S(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); S.log[d] = { v: 5, xp: 50 }; const K = __pb.PEERS().karolina; K.wk = Learn.extra().wk; K.met = [false, false, false, false, false, false, false]; K.xpw = 0; __pb.render(); });
ok(/Vas ganando tú/.test(await A.pg.textContent('.card.duel')), 'duelo: «Vas ganando tú» (antes «Va ganando Tú»)');

/* ---- 5. resumen: suma de dispositivos y zona horaria */
const sm = await A.pg.evaluate(() => {
  const S = JSON.parse(JSON.stringify(__pb.S())), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  S.log = { [d]: { v: 2, xp: 18 } }; S.ol = { dX: { [d]: { v: 1, xp: 4 } }, dY: { [d - 1]: { v: 3, xp: 30 } } };
  return PBSync.summary(S, 'aaron', d);
});
ok(sm.xpWeek === 52 && sm.streak === 2 && sm.tz, 'summary.json suma la XP de todos los dispositivos (52) y trae la zona horaria (' + sm.tz + ')');

/* ---- 6. sincronización visible: punto de pendiente, sin conexión y al volver */
await A.pg.evaluate(() => PBSync.run('t'));
const d0 = await A.pg.evaluate(() => ({ dirty: PBSync.state.dirty, pend: !!document.querySelector('.chip.sy.pend') }));
ok(!d0.dirty && !d0.pend, 'todo subido: sin punto en ⟳');
OFF = true;
await A.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'words'; __pb.render(); const k = Object.keys(Learn.cs('pl').cards)[1]; Learn.A.lfav({ k }); });
await A.pg.evaluate(() => PBSync.run('t')); await A.pg.waitForTimeout(150);
const d1 = await A.pg.evaluate(() => ({ dirty: PBSync.state.dirty, pend: !!document.querySelector('.chip.sy.pend'), off: !!document.querySelector('.chip.sy.off'), lab: document.querySelector('.chip.sy').getAttribute('aria-label') }));
ok(d1.dirty > 0 && d1.pend && d1.off && /cambios sin subir/.test(d1.lab), 'sin conexión: ⟳ con punto naranja y «cambios sin subir»');
await A.pg.evaluate(() => { Learn.LV.tab = 'profile'; __pb.render(); });
ok(/Hay cambios sin subir/.test(await A.pg.textContent('#synccard')), 'Perfil › Sincronización lo dice en palabras');
OFF = false;
await A.pg.evaluate(() => window.dispatchEvent(new Event('online'))); await A.pg.waitForTimeout(1500);
const d2 = await A.pg.evaluate(() => ({ dirty: PBSync.state.dirty, pend: !!document.querySelector('.chip.sy.pend'), err: PBSync.state.err }));
ok(!d2.dirty && !d2.pend && !d2.err, 'al volver la conexión se sube solo y desaparece el punto');
ok(J('users/aaron/progress.json').courses.pl.fav && Object.keys(J('users/aaron/progress.json').courses.pl.fav).length >= 1, 'la favorita marcada sin conexión llegó al repo');
ok(await A.pg.evaluate(() => localStorage.getItem('puente.dirty') === null), 'el pendiente se guarda en el dispositivo y se borra al subir');

/* ---- 7. versión nueva */
const v1 = await A.pg.evaluate(async () => { await __pb.onNewVersion(); return !!document.getElementById('updbar'); });
ok(!v1, 'si la página ya es la versión publicada, no pasa nada');
SWV = 'pb-nueva';
await A.pg.evaluate(() => { window.__marca = 1; const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); __pb.L().mode = 'learn:pl'; Learn.startLesson(c, L.id); __pb.render(); });
const v2 = await A.pg.evaluate(async () => { await __pb.onNewVersion(); return { bar: !!document.getElementById('updbar'), txt: (document.getElementById('updbar') || {}).textContent || '', still: window.__marca === 1 }; });
ok(v2.bar && /versión nueva/.test(v2.txt) && v2.still, 'versión nueva con una lección a medias: aviso «Actualizar», sin recargar');
await Promise.all([A.pg.waitForNavigation({ timeout: 5000 }).catch(() => null), A.pg.click('#updgo')]);
await A.pg.waitForTimeout(600);
ok(await A.pg.evaluate(() => window.__marca === undefined && !!window.Learn), '«Actualizar» recarga la app');
const v3 = await A.pg.evaluate(async () => { Learn.LV.sess = null; __pb.render(); window.__marca = 2; await __pb.onNewVersion(); return 1; }).catch(() => 'recargó');
await A.pg.waitForTimeout(800);
ok(await A.pg.evaluate(() => window.__marca === undefined), 'recién abierta y sin nada a medias: se recarga sola con la versión nueva');
SWV = 'pb-dev';

/* ---- 8. panel del tutor: XP de la semana correcta y racha en el día del estudiante */
const K = await device('K', 'karolina');
seed('users/aaron/summary.json', { v: 1, p: 'aaron', streak: 4, day: 0, today: true, xpWeek: 144, xpw: 148, level: 2, pct: 10, unit: 'u01', unitName: 'Saludos', unitNamePl: 'Powitania', course: 'pl', tz: 'America/Costa_Rica' });
await K.pg.evaluate(() => PBSync.run('t'));
await K.pg.evaluate(() => { const A = __pb.PEERS().aaron; A.day = Social.dayIn('America/Costa_Rica'); __pb.L().mode = 'teach:pl'; Teach.TV.tab = 'student'; __pb.render(); });
const st = await K.pg.evaluate(() => ({ week: document.getElementById('stweek').textContent, streak: document.getElementById('ststreak').textContent, txt: document.querySelector('#main').textContent }));
ok(st.week === '148 XP' && /4/.test(st.streak) && /poziom 2/.test(st.txt), 'panel del tutor: XP de la semana (148, no 144), racha y «poziom 2»');
await K.pg.evaluate(() => { const K = __pb.PEERS().karolina || {}; __pb.L().mode = 'learn:tico'; Learn.LV.tab = 'social'; const A = __pb.PEERS().aaron; A.wk = Learn.extra().wk; A.met = [false, false, false, false, false, false, false]; A.xpw = 0; const S = __pb.S(), d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); S.log[d] = { v: 5, xp: 50 }; __pb.render(); });
ok(/Prowadzisz/.test(await K.pg.textContent('.card.duel')), 'en polaco: «Prowadzisz»');

/* ---- 9. la lección recién hecha salta en la ruta; medianoche con la app abierta */
const jd = await A.pg.evaluate(() => {
  __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'path'; __pb.render(); const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.LV.open = L.id.split(':')[1];
  Learn.startLesson(c, L.id); const s = Learn.LV.sess; let g = 0;
  while (!s.end && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  Learn.A.lend(); if (Learn.LV.sess) Learn.A.lend();
  const pop = !!document.querySelector('.node.justdone[data-id="' + L.id + '"]'); __pb.render(); return { pop, after: !!document.querySelector('.node.justdone') };
});
ok(jd.pop && !jd.after, 'al volver a la ruta, la lección recién hecha da un saltito (una vez)');
const mid = await A.pg.evaluate(() => { const before = document.querySelector('#stkchip').outerHTML; window.__shift = 2; const r = __pb.dayTick(); const after = document.querySelector('#stkchip').outerHTML; window.__shift = 0; __pb.dayTick(); return { r, changed: before !== after }; });
ok(mid.r && mid.changed, 'pasada la medianoche con la app abierta, se repinta el día nuevo (racha y meta)');

/* ---- 10. con «reducir movimiento» no hay confeti */
const R = await device('R', 'aaron', { reducedMotion: 'reduce' });
await R.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; __pb.render(); });
await playLesson(R.pg, false);
ok(await R.pg.evaluate(() => !document.getElementById('confetti') && Learn.LV.sess.end), 'con «reducir movimiento»: sin confeti');

/* ---- 11. diálogos con las ediciones del tutor: «Andrés» → «Karolina» en el juego de roles, sin líneas eliminadas */
seed('courses/tico/edits.json', { v: 1, hid: { dfam_2: { h: 1, x: 1, t: Date.now() - 1000, by: 'aaron' } }, ed: { dfam_4: { t: Date.now() - 1000, by: 'aaron', tx: 'Sírvase. Karolina, mi amor, ¿usted me trae el fresco?', neu: 'Sírvete. Karolina, cariño, ¿me traes el refresco?', pl: 'Częstuj się. Karolina, kochanie, przyniesiesz mi napój?' } } });
await K.pg.evaluate(() => PBSync.run('t'));
const dl = await K.pg.evaluate(() => {
  const c = 'tico', l = Learn.lessons(c).find(x => x.kind === 'dialog' && x.items.includes('dfam_4'));
  __pb.L().mode = 'learn:tico'; Learn.LV.tab = 'path'; Learn.LV.sheet = { k: 'les', id: l.id }; __pb.render();
  const sheet = document.querySelector('.sheet').textContent;
  Learn.LV.sheet = null; Learn.startLesson(c, l.id); const s = Learn.LV.sess;
  const keys = s.lines.map(x => x.k), t4 = (s.lines.find(x => x.k === 'dfam_4') || {}).tx || '', n4 = (s.lines.find(x => x.k === 'dfam_4') || {}).neu || '';
  let g = 0; while (!s.lines.slice(0, s.i + 1).some(x => x.k === 'dfam_4') && g++ < 40) Learn.A.ldstep();
  const shown = document.querySelector('#main').textContent;
  return { total: l.items.length, keys, t4, n4, shown, sheet };
});
ok(/Karolina, mi amor/.test(dl.t4) && /Karolina, cariño/.test(dl.n4), 'el juego de roles usa la línea editada por el tutor (texto y traducción)');
ok(!dl.keys.includes('dfam_2') && dl.keys.length === dl.total - 1, 'la línea que el tutor eliminó ya no sale en el diálogo (' + dl.keys.length + ' de ' + dl.total + ')');
ok(/Karolina, mi amor/.test(dl.shown) && !/Andrés, mi amor/.test(dl.shown), 'en pantalla dice «Karolina», no «Andrés»');
ok(new RegExp((dl.total - 1) + ' ').test(dl.sheet), 'la hoja de la lección cuenta solo las líneas que se ven');
const cz = await K.pg.evaluate(() => {
  Learn.LV.sess = null; const seen = new Set(); let bad = 0;
  for (let n = 0; n < 12; n++) { Games.start('tico', 'cloze', 'fam', null); const g = Games.GV.g; if (!g) break; g.q.forEach(q => { seen.add(q.k); if (q.k === 'dfam_4' && /Andrés/.test(q.show)) bad++; }); Games.exit(); }
  return { del: seen.has('dfam_2'), bad, n: seen.size };
});
ok(cz.n > 0 && !cz.del && !cz.bad, 'juego «Completa el diálogo»: sin la línea eliminada y con el texto editado (' + cz.n + ' líneas vistas)');

await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien: F17 pasa.');
process.exit(errs.length ? 1 : 0);
