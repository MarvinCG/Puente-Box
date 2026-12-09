// En vivo: el tutor cambia cosas en su dispositivo mientras la estudiante tiene la app abierta en el suyo. Después de
// sincronizar (sin recargar), todo lo que ella ve tiene que estar al día: frases editadas (texto y ejemplo), ocultas,
// eliminadas, frase del día, juegos, lecciones, frases nuevas del tutor, su voz, y al revés (favoritas, ediciones y
// ocultas de la estudiante en el panel del tutor). Atrapa cachés que no se enteran de los cambios.
// Uso: cd tools && node test_f19.mjs (puerto 8795)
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
seed('courses/tico/asks.json', { v: 1, items: [{ id: 'q1', k: 'e0', q: '¿Cómo se usa?', by: 'karolina', at: Date.now() - 6e5 }] });
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); return route.fulfill({ status: 200, headers: Object.assign({ ETag: '"' + f.sha + '"' }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    if (req.method() === 'DELETE') { delete files[p]; return route.fulfill({ status: 200, headers: cors, body: '{}' }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8795', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); window.__fastRetry = 1; });
  await pg.goto('http://localhost:8795/#' + code(p)); await pg.waitForTimeout(1200);
  return pg;
}
const S = await device('S', 'karolina'), T = await device('T', 'aaron');
const sync = pg => pg.evaluate(() => PBSync.run('t'));

/* ---- la estudiante abre todo (se llenan las cachés) */
const pick = await S.evaluate(() => {
  const c = 'tico', C = LearnCourse(c), u0 = C.units[0], ks = u0.levels.flatMap(lv => lv.lessons).filter(l => l.kind === 'learn').flatMap(l => l.items);
  __pb.L().mode = 'learn:tico'; for (const k of ['path', 'review', 'words', 'fav', 'profile']) Learn.A.ltab({ k }); Learn.A.ltab({ k: 'path' });
  const fd = document.querySelector('.fday [data-a="lword"]').dataset.k;
  const ws = ks.filter(k => k !== fd);
  Games.list(c, null); Games.pool(c, 'mem', null);
  return { X: ws[0], Y: ws[1], Z: ws[2], W: ws[3], FD: fd, lesson: u0.levels.flatMap(lv => lv.lessons).find(l => l.kind === 'learn').id };
});
console.log('frases:', JSON.stringify(pick));

/* ---- el tutor: editar X (texto y ejemplo), ocultar Y y la frase del día, eliminar Z, agregar una frase nueva */
const tedit = (k, f) => T.evaluate(async ([k, f]) => { __pb.L().mode = 'teach:tico'; Teach.A.ttab({ k: 'items' }); Teach.A.tsheet({ k }); Teach.A.tedit(); for (const n in f) document.getElementById('te_' + n).value = f[n]; await Teach.A.tedsave(); Teach.A.tclose(); }, [k, f]);
await tedit(pick.X, { tx: 'LIVE·X1', ej: 'EJ·X1' });
await T.evaluate(async ks => { for (const k of ks) { Teach.A.tsheet({ k }); await Teach.A.thide(); } }, [pick.Y, pick.FD]);
await T.evaluate(async k => { Teach.A.tsheet({ k }); await Teach.A.tdel(); await Teach.A.tdel(); }, pick.Z);
await T.evaluate(async () => { Teach.A.ttab({ k: 'add' }); const set = (id, v) => { const i = document.getElementById(id); if (i) i.value = v; }; set('ta_tx', 'LIVE·NEW'); set('ta_neu', 'nueva neutra'); set('ta_pl', 'nowa'); await Teach.A.tadd(); });
const ed = J('courses/tico/edits.json'), wj = J('courses/tico/words.json');
ok(ed && ed.ed[pick.X] && ed.ed[pick.X].tx === 'LIVE·X1' && ed.ed[pick.X].ej === 'EJ·X1' && ed.hid[pick.Y].h && ed.hid[pick.FD].h && ed.hid[pick.Z].x && wj.words.some(w => w.tx === 'LIVE·NEW'), 'el tutor guardó edición (con ejemplo), ocultas, eliminada y frase nueva');

/* ---- la estudiante sincroniza (sin recargar) */
await sync(S);
const v1 = await S.evaluate(p => {
  const c = 'tico', r = {}; Learn.A.ltab({ k: 'words' }); Learn.LV.wn = 5000; __pb.render();
  const all = [...document.querySelectorAll('#main [data-a="lword"]')].map(b => b.dataset.k), txt = document.querySelector('#main').textContent;
  r.xNew = txt.includes('LIVE·X1'); r.yAll = all.includes(p.Y); r.zAll = all.includes(p.Z); r.fdAll = all.includes(p.FD);
  Learn.A.lwf({ v: 'hid' }); const hid = [...document.querySelectorAll('#main [data-a="lword"]')].map(b => b.dataset.k); r.yHid = hid.includes(p.Y); r.zHid = hid.includes(p.Z); Learn.A.lwf({ v: 'all' });
  Learn.A.ltab({ k: 'path' }); r.fd = (document.querySelector('.fday [data-a="lword"]') || {}).dataset; r.fd = r.fd && r.fd.k;
  const pool = Games.pool(c, 'mem', null); r.poolY = pool.includes(p.Y); r.poolZ = pool.includes(p.Z); r.poolX = pool.includes(p.X);
  r.liveY = Learn.liveIdx(c).all.includes(p.Y);
  Learn.A.lword({ k: p.X }); r.sheetEj = document.querySelector('.sheet').textContent.includes('EJ·X1'); Learn.A.lclose();
  Learn.startLesson(c, p.lesson); const s = Learn.LV.sess; r.lessonX = s.steps.some(e => e.k === p.X) ? s.steps.filter(e => e.k === p.X).every(e => !e.it || e.it.tx === 'LIVE·X1') : 'sin X';
  let txtL = ''; for (let i = 0; i < 40 && !s.end; i++) { const e = s.steps[s.i]; if (!e) break; if (e.k === p.X) txtL += document.querySelector('#main').textContent; if (e.type === 'intro' || s.fb) Learn.A.lnext(); else if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
  r.lessonTxt = txtL.includes('LIVE·X1') && !txtL.includes(LearnCourse(c).items[p.X].tx + 'Ż'); Learn.LV.sess = null;
  const tu = LearnCourse(c).units.find(u => u.k === 'tutor'); r.tutorUnit = !!tu && tu.levels.flatMap(lv => lv.lessons).some(l => l.items.some(k => LearnCourse(c).items[k].tx === 'LIVE·NEW'));
  return r;
}, pick);
ok(v1.xNew && v1.sheetEj, 'la edición del tutor (texto y ejemplo) llega a la lista y a la hoja');
ok(!v1.yAll && v1.yHid && !v1.zAll && !v1.zHid, 'la oculta pasa a «Quitadas» y la eliminada desaparece de todo');
ok(v1.fd && v1.fd !== pick.FD && v1.fd !== pick.Y && v1.fd !== pick.Z, 'la frase del día cambia si el tutor la oculta (' + v1.fd + ')');
ok(!v1.poolY && !v1.poolZ && v1.poolX && !v1.liveY, 'juegos y repasos ya no usan la oculta ni la eliminada');
ok(v1.lessonX === true && v1.lessonTxt, 'una lección nueva muestra el texto editado');
ok(v1.tutorUnit, 'la frase nueva del tutor aparece en «Od nauczyciela»');

/* ---- el tutor vuelve a editar X y elimina la frase nueva; la estudiante sincroniza */
await tedit(pick.X, { tx: 'LIVE·X2', ej: '' });
const newK = await T.evaluate(() => Object.keys(LearnCourse('tico').items).find(k => LearnCourse('tico').items[k].tx === 'LIVE·NEW'));
await T.evaluate(async k => { Teach.A.ttab({ k: 'items' }); Teach.A.tsheet({ k }); await Teach.A.tdel(); await Teach.A.tdel(); }, newK);
await sync(S);
const v2 = await S.evaluate(p => {
  Learn.A.ltab({ k: 'words' }); Learn.LV.wn = 5000; __pb.render(); const txt = document.querySelector('#main').textContent;
  Learn.A.lword({ k: p.X }); const sh = document.querySelector('.sheet').textContent; Learn.A.lclose();
  const tu = LearnCourse('tico').units.find(u => u.k === 'tutor');
  return { x2: txt.includes('LIVE·X2'), x1: txt.includes('LIVE·X1') || sh.includes('LIVE·X1'), ejGone: !sh.includes('EJ·X1'), tutorUnit: !!tu };
}, pick);
ok(v2.x2 && !v2.x1, 'segunda edición: el texto viejo no queda en ninguna parte');
ok(v2.ejGone, 'el tutor puede vaciar el ejemplo');
ok(!v2.tutorUnit, 'al eliminar la única frase del tutor, su unidad desaparece');

/* ---- la estudiante vuelve a estudiar Y (su cambio es más nuevo): reaparece al instante, sin sincronizar */
const v3 = await S.evaluate(p => {
  Learn.A.lwf({ v: 'hid' }); Learn.A.lword({ k: p.Y }); Learn.A.lhide(); Learn.A.lwf({ v: 'all' });
  const all = [...document.querySelectorAll('#main [data-a="lword"]')].map(b => b.dataset.k);
  return { all: all.includes(p.Y), pool: Games.pool('tico', 'mem', null).includes(p.Y), live: Learn.liveIdx('tico').all.includes(p.Y) };
}, pick);
ok(v3.all && v3.pool && v3.live, '«Volver a estudiarla» la devuelve a la lista, a los juegos y a los repasos (sin recargar)');
const v3b = await S.evaluate(p => { Learn.A.lword({ k: p.Y }); Learn.A.lhide(); return { pool: Games.pool('tico', 'mem', null).includes(p.Y), live: Learn.liveIdx('tico').all.includes(p.Y) }; }, pick);
ok(!v3b.pool && !v3b.live, 'y al quitarla otra vez (misma entrada) sale de juegos y repasos al instante');

/* ---- al revés: favorita, edición y quitada de la estudiante en el panel del tutor; respuesta del tutor */
await S.evaluate(p => { Learn.A.lword({ k: p.W }); Learn.A.lfav({ k: p.W }); Learn.A.ledit(); document.getElementById('le_n').value = 'nota de Karolina'; Learn.A.ledsave(); Learn.A.lclose(); }, pick);
await sync(S); await sync(T);
const v4 = await T.evaluate(p => {
  __pb.L().mode = 'teach:tico'; Teach.A.ttab({ k: 'items' }); const r = {};
  Teach.A.tf({ v: 'fav' }); r.fav = [...document.querySelectorAll('[data-a="tsheet"]')].some(b => b.dataset.k === p.W);
  Teach.A.tf({ v: 'ed' }); r.ed = [...document.querySelectorAll('[data-a="tsheet"]')].some(b => b.dataset.k === p.W);
  Teach.A.tsheet({ k: p.W }); r.edTxt = document.querySelector('.sheet').textContent.includes('nota de Karolina'); Teach.A.tclose();
  return r;
}, pick);
ok(v4.fav && v4.ed && v4.edTxt, 'el tutor ve la favorita y la corrección de la estudiante (con su texto)');
await T.evaluate(async () => { Teach.A.ttab({ k: 'asks' }); const i = document.querySelector('[id^="tr_"]'); i.value = 'Se usa así.'; await Teach.A.treply({ id: i.id.slice(3) }); });
await sync(S);
ok(await S.evaluate(() => { const a = (PBSync.files('tico').asks || [])[0]; return !!(a && a.a === 'Se usa así.'); }), 'la respuesta del tutor llega a la estudiante');

await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien: F19 pasa.');
process.exit(errs.length ? 1 : 0);
