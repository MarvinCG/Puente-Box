// Correcciones campo por campo entre el tutor y la estudiante (y entre dispositivos de la misma persona).
// Cada corrección guarda solo los campos que se cambiaron, cada uno con su hora: cambiar la nota no vuelve a fechar
// la traducción, y nadie pisa sin querer lo que el otro corrigió después.
// Uso: cd tools && node test_f21.mjs (puerto 8797)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const files = {}; let shaN = 0, FAILPUT = null;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' }); return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    if (FAILPUT && req.method() === 'PUT') return route.fulfill({ status: FAILPUT, headers: cors, body: '{}' });
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8797', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); window.__fastRetry = 1; });
  await pg.goto('http://localhost:8797/#' + code(p)); await pg.waitForTimeout(1200);
  return pg;
}
const T = await device('T', 'aaron'), S = await device('S', 'karolina');
const sync = async pg => { await pg.evaluate(() => PBSync.run('t')); await pg.waitForTimeout(20); };
const tick = () => new Promise(r => setTimeout(r, 15));   // que cada paso tenga otra hora
const tedit = async (pg, k, f) => { await tick(); await pg.evaluate(async ([k, f]) => { __pb.L().mode = 'teach:tico'; __pb.render(); Teach.A.ttab({ k: 'items' }); Teach.A.tsheet({ k }); Teach.A.tedit(); for (const n in f) document.getElementById('te_' + n).value = f[n]; await Teach.A.tedsave(); Teach.TV.sheet = null; __pb.render(); }, [k, f]); };
const sedit = async (pg, k, f) => { await tick(); await pg.evaluate(([k, f]) => { __pb.L().mode = 'learn:tico'; Learn.LV.c = 'tico'; Learn.LV.sess = null; __pb.render(); Learn.A.lword({ k }); Learn.A.ledit(); for (const n in f) document.getElementById('le_' + n).value = f[n]; Learn.A.ledsave(); Learn.A.lclose(); }, [k, f]); };
const eff = (pg, k) => pg.evaluate(k => { const it = Learn.item('tico', k) || {}; return { tx: it.tx, pl: it.pl, n: it.n, neu: it.neu }; }, k);
const ks = await S.evaluate(() => Learn.lessons('tico').filter(l => l.kind === 'learn').slice(0, 3).flatMap(l => l.items));
const [kA, kC, kD, kE, kG, kH] = ks;

/* A. la estudiante corrige la traducción; después el tutor cambia solo la nota: la traducción de ella se queda */
await tedit(T, kA, { pl: 'PL·T1' }); await sync(T); await sync(S);
await sedit(S, kA, { pl: 'PL·S' }); await sync(S); await sync(T);
await tedit(T, kA, { n: 'N·T2' }); await sync(T); await sync(S);
let e = await eff(S, kA);
ok(e.pl === 'PL·S' && e.n === 'N·T2', 'A: el tutor cambia solo la nota y no pisa la traducción que ella corrigió después (' + JSON.stringify(e) + ')');
ok(J('courses/tico/edits.json').ed[kA].pl === 'PL·T1', 'A: el registro del tutor conserva su traducción, con su hora de antes');

/* C. el tutor corrige dos veces; el teléfono de ella todavía no tiene la segunda y ella cambia solo la nota */
await tedit(T, kC, { pl: 'PL·T0' }); await sync(T); await sync(S);
await tedit(T, kC, { pl: 'PL·T1' }); await sync(T);   // S no sincroniza todavía
await sedit(S, kC, { n: 'N·S' }); await sync(S);
e = await eff(S, kC);
ok(e.pl === 'PL·T1' && e.n === 'N·S', 'C: lo que ella no tocó no pisa la corrección más nueva del tutor (' + JSON.stringify(e) + ')');

/* D. el tutor en dos dispositivos: el iPad (sin la última sincronización) cambia la nota; la traducción del teléfono se queda */
const T2 = await device('T2', 'aaron'); await sync(T2);
await tedit(T, kD, { pl: 'PL·A' }); await sync(T);
await tedit(T2, kD, { n: 'N·B' }); await sync(T2); await sync(S);
e = await eff(S, kD);
ok(e.pl === 'PL·A' && e.n === 'N·B', 'D: dos dispositivos del tutor: se suman los dos cambios (' + JSON.stringify(e) + ')');

/* E. la estudiante en dos dispositivos, sin sincronizar entre medio */
const S2 = await device('S2', 'karolina'); await sync(S2);
await sedit(S, kE, { pl: 'PL·S1' });
await sedit(S2, kE, { n: 'N·S2' });
await sync(S); await sync(S2); await sync(S);
const e1 = await eff(S, kE), e2 = await eff(S2, kE);
ok(e1.pl === 'PL·S1' && e1.n === 'N·S2' && JSON.stringify(e1) === JSON.stringify(e2), 'E: dos dispositivos de ella: se suman los dos cambios y quedan iguales (' + JSON.stringify([e1, e2]) + ')');

/* F. frase del tutor: ella corrige la traducción; después el tutor la cambia: gana lo más nuevo */
await tick(); await T.evaluate(async () => { __pb.L().mode = 'teach:tico'; __pb.render(); Teach.A.ttab({ k: 'add' }); const set = (id, v) => { const i = document.getElementById(id); if (i) i.value = v; }; set('ta_tx', 'FRASE·T0'); set('ta_neu', 'neutra'); set('ta_pl', 'PL·0'); await Teach.A.tadd(); });
await sync(T); await sync(S);
const kF = await S.evaluate(() => Object.keys(LearnCourse('tico').items).find(k => LearnCourse('tico').items[k].tx === 'FRASE·T0'));
await sedit(S, kF, { pl: 'PL·S' }); await sync(S); await sync(T);
e = await eff(S, kF); ok(e.pl === 'PL·S', 'F: su corrección de una frase del tutor se ve (' + e.pl + ')');
await tedit(T, kF, { pl: 'PL·T2' }); await sync(T); await sync(S);
e = await eff(S, kF);
ok(e.pl === 'PL·T2' && e.tx === 'FRASE·T0', 'F: si después el tutor cambia esa traducción, gana lo del tutor (' + JSON.stringify(e) + ')');
await tedit(T, kF, { n: 'N·F' }); await sync(T); await sync(S);
e = await eff(S, kF);
ok(e.pl === 'PL·T2' && e.n === 'N·F', 'F: y cambiar solo la nota no toca la traducción (' + JSON.stringify(e) + ')');

/* G. el tutor acepta la corrección de ella */
await sedit(S, kG, { pl: 'PL·ACC' }); await sync(S); await sync(T);
await tick(); await T.evaluate(async k => { __pb.L().mode = 'teach:tico'; __pb.render(); Teach.A.ttab({ k: 'items' }); Teach.A.tsheet({ k }); await Teach.A.taccept(); Teach.TV.sheet = null; }, kG);
await sync(T); await sync(S);
e = await eff(S, kG); const tg = await eff(T, kG);
ok(e.pl === 'PL·ACC' && tg.pl === 'PL·ACC' && J('courses/tico/edits.json').ed[kG].pl === 'PL·ACC', 'G: aceptar copia su corrección al registro del tutor (' + JSON.stringify([e.pl, tg.pl]) + ')');

/* H. «volver al original» de ella vuelve a la versión del tutor */
await tedit(T, kH, { n: 'N·T' }); await sync(T); await sync(S);
await sedit(S, kH, { n: 'N·S' });
await tick(); await S.evaluate(k => { Learn.A.lword({ k }); Learn.A.ledreset(); Learn.A.lclose(); }, kH); await sync(S); await sync(S2);
e = await eff(S, kH); const eh2 = await eff(S2, kH);
ok(e.n === 'N·T' && eh2.n === 'N·T', '«volver al original» vuelve a la versión del tutor, también en el otro dispositivo (' + JSON.stringify([e.n, eh2.n]) + ')');

/* R. «volver al original» en un dispositivo y, sin sincronizar, otra corrección ahí mismo: lo que se borró no vuelve
   desde el otro dispositivo, que todavía tenía la corrección vieja */
const kR = ks[11];
await sedit(S, kR, { pl: 'PL·VIEJA' }); await sync(S); await sync(S2);
await tick(); await S2.evaluate(k => { __pb.L().mode = 'learn:tico'; Learn.LV.c = 'tico'; Learn.LV.sess = null; __pb.render(); Learn.A.lword({ k }); Learn.A.ledreset(); Learn.A.lclose(); }, kR);
await sedit(S2, kR, { n: 'N·DESPUÉS' });
await sync(S); await sync(S2); await sync(S);
const r1 = await eff(S, kR), r2 = await eff(S2, kR), plBase = await S.evaluate(k => LearnCourse('tico').items[k].pl, kR);
ok(r1.pl === plBase && r1.n === 'N·DESPUÉS' && JSON.stringify(r1) === JSON.stringify(r2), 'R: «volver al original» y después otra corrección en el mismo dispositivo: lo borrado no vuelve desde el otro (' + JSON.stringify([r1, r2]) + ')');
const rrec = J('users/karolina/progress.json').courses.tico.ed[kR];
ok(rrec && rrec.rt && rrec.n === 'N·DESPUÉS' && rrec.pl == null, 'R: el repo guarda la hora del «volver al original» junto a la corrección nueva (' + JSON.stringify(rrec) + ')');

/* I. guardar sin cambiar nada no crea una corrección ni la borra */
await sedit(S, kA, {}); await sync(S);
const rec = await S.evaluate(k => __pb.S().courses.tico.ed[k], kA);
e = await eff(S, kA);
ok(rec && !rec.reset && e.pl === 'PL·S' && e.n === 'N·T2', 'guardar sin cambios deja todo como estaba (' + JSON.stringify(e) + ')');
const cnt = await S.evaluate(() => Object.keys(__pb.S().courses.tico.ed).length);
await sedit(S, ks[8], {}); ok(await S.evaluate(() => Object.keys(__pb.S().courses.tico.ed).length) === cnt, 'y en una frase sin correcciones no crea nada');

/* J. los datos viejos (sin hora por campo) se siguen leyendo igual */
const old = await S.evaluate(([k]) => { const S = __pb.S(); S.courses.tico.ed[k] = { pl: 'VIEJO', t: 1, by: 'karolina' }; return Learn.item('tico', k).pl; }, [ks[9]]);
ok(old === 'VIEJO', 'una corrección guardada antes (sin hora por campo) se sigue aplicando');

/* K. si guardar falla, el aviso dice que no se guardó. Antes una falla de GitHub o un choque mostraban el texto de la
   sincronización («se reintenta solo; tu progreso está guardado en este dispositivo»), y el cambio del tutor no se guardaba */
for (const [st, re] of [[500, /No se pudo guardar: GitHub no responde/], [409, /No se pudo guardar: otro dispositivo/]]) {
  await T.evaluate(k => { __pb.L().mode = 'teach:tico'; __pb.render(); Teach.A.ttab({ k: 'items' }); Teach.A.tsheet({ k }); }, ks[10]);
  FAILPUT = st; await T.click('[data-a="thide"]'); await T.waitForTimeout(st === 409 ? 1400 : 400);
  const msg = await T.evaluate(() => (document.querySelector('.toast') || {}).textContent || ''); FAILPUT = null;
  ok(re.test(msg) && !/reintenta solo|guardado en este dispositivo/.test(msg), `si guardar falla (${st}), el aviso dice que no se guardó: «${msg}»`);
  await T.evaluate(() => { Teach.TV.sheet = null; __pb.render(); });
}
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien: F21 pasa.');
process.exit(errs.length ? 1 : 0);
