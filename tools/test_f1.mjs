// Pruebas de la Fase 1 (navegador y datos): ruta por niveles, IDs, emojis, audios del curso polaco y la app con el contenido.
// Uso: cd tools && node test_f1.mjs     (servidor local en el puerto 8771; GitHub simulado)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const B = 'http://localhost:8771/';
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
mkdirSync(join(ROOT, 'shots'), { recursive: true });

/* ---- 1. datos generados */
const box = { window: {} }; vm.createContext(box);
for (const c of ['pl', 'tico']) vm.runInContext(readFileSync(join(ROOT, 'web', `data-${c}.js`), 'utf8'), box);
const C = box.window.COURSES;
const src = c => JSON.parse(readFileSync(join(ROOT, 'tools', 'src', c + '.json'), 'utf8'));
for (const c of ['pl', 'tico']) {
  const K = C[c], S = src(c), items = Object.values(K.items);
  const words = items.filter(i => i.t === 'w'), lines = items.filter(i => i.t === 'd');
  ok(K.units.length === S.units.length && words.length === S.n_words && lines.length === S.n_lines,
    `${c}: conteos iguales al origen (${K.units.length} unidades, ${words.length} ítems, ${lines.length} líneas de diálogo)`);
  const re = c === 'pl' ? /^(w\d{3}|c\d{3,4})$/ : /^(e\d+|d[a-z]+_\d+)$/;
  ok(items.every(i => re.test(i.k) && K.items[i.k] === i), `${c}: claves estables con el formato de la app de origen`);
  const learn = K.units.flatMap(u => u.levels.flatMap(l => l.lessons)).filter(l => l.kind === 'learn');
  const seen = {}; learn.forEach(l => l.items.forEach(k => { seen[k] = (seen[k] || 0) + 1; }));
  ok(words.every(w => seen[w.k] === 1) && Object.keys(seen).length === words.length, `${c}: cada palabra o frase está en una sola lección`);
  ok(learn.every(l => l.items.length >= 3 && l.items.length <= 8), `${c}: lecciones cortas (3 a 8 ítems; ${learn.length} lecciones)`);
  ok(K.units.every(u => u.levels.every(lv => lv.lessons.every(l => K.items[l.items[0]] && l.items.every(k => K.items[k].u === u.k)))), `${c}: cada lección usa solo ítems de su unidad`);
  ok(K.units.every(u => { const last = u.levels[u.levels.length - 1]; const rev = last.lessons.find(l => l.kind === 'review');
    const all = u.levels.flatMap(lv => lv.lessons).filter(l => l.kind === 'learn').flatMap(l => l.items);
    return last.review && rev && rev.items.length === all.length && (u.dl.length === 0 || last.lessons[0].kind === 'dialog'); }), `${c}: cada unidad termina con su nivel «Repaso de unidad» (diálogo + repaso)`);
  const ids = K.units.flatMap(u => u.levels.flatMap(l => l.lessons.map(x => x.id)));
  ok(ids.length === new Set(ids).size && ids.every(id => id.startsWith(c + ':')), `${c}: IDs de lección únicos (${c}:<unidad>:<n>)`);
  ok(K.sections.flatMap(s => s.units).length === K.units.length, `${c}: todas las unidades están en alguna sección`);
  const pics = items.map(i => i.p).filter(p => p && /^[0-9a-f]{4,}/.test(p)).concat(K.units.map(u => u.ic).filter(Boolean));
  ok(pics.every(p => existsSync(join(ROOT, 'web', 'e', p + '.svg'))), `${c}: los ${new Set(pics).size} emojis existen en web/e`);
}
ok(JSON.stringify(C.tico.cfg.voices) === '["tutor"]' && JSON.stringify(C.pl.cfg.voices) === '["tutor","generated"]', 'voces por curso: tico solo la del tutor; polaco tutor y voz generada');
const apl = JSON.parse(readFileSync(join(ROOT, 'tools', 'audio-pl.json'), 'utf8'));
ok(Object.keys(C.pl.items).every(k => apl[k] && existsSync(join(ROOT, 'web', 'a', 'pl', k + '.mp3'))), 'curso polaco: audio generado para cada palabra y línea de diálogo');
ok(!existsSync(join(ROOT, 'web', 'a', 'tico')), 'curso tico: sin audios generados');
ok(C.pl.sections.map(s => s.es).join('|') === 'Polaco desde cero|Situaciones' && C.tico.sections.map(s => s.es).join('|') === 'Situaciones', 'secciones: «Polaco desde cero» y «Situaciones»; en tico, «Situaciones»');
ok(!/vulgar/i.test(JSON.stringify(C.tico.items)) && Object.values(C.tico.items).filter(i => i.t === 'w').every(i => 'FNIC'.includes(i.r)), 'tico: registros formal/neutral/informal/coloquial y nada vulgar');

/* ---- 2. la app con el contenido */
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
// progreso como lo deja tools/import_data.py: con «imp» y tarjetas importadas
seed('users/aaron/progress.json', { v: 1, p: 'aaron', courses: { pl: { cards: { w000: { b: 4, due: 20800, r: 5, l: 20790, t: 2000, ok: 4, x: 1 } }, fav: {}, hid: { w001: { h: true, t: 10, by: 's' } }, ed: {}, gb: { mem: 3 } } },
  logs: { dOLD: { 20790: { v: 9, a: 9 } } }, devs: {}, cfg: {}, cfgT: 0, resetAt: 0, imp: { pl: { from: 'polski-box-data', old: { intro: { d: 1, n: 2 } } } } });
const J = p => JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8'));
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/^\/repos\/me\/data\/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') return f ? route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }) : route.fulfill({ status: 404, headers: cors, body: '{}' });
    const body = JSON.parse(req.postData()); files[p] = { sha: 's' + (++shaN), content: body.content };
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'T', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8771', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(name + ' consola: ' + m.text()); });
  await pg.goto(B + '#' + code(p)); await pg.waitForTimeout(800); return { ctx, pg };
}
const A = await device('aaron', 'aaron');
await A.pg.click('[data-a="pick"][data-v="learn:pl"]'); await A.pg.waitForTimeout(100);
await A.pg.evaluate(() => { const S = JSON.parse(JSON.stringify(__pb.S())); S.courses.pl.cards.w002 = { b: 1, due: 1, t: 5000 }; __pb.setS(S); return PBSync.run('test'); });
const rp = J('users/aaron/progress.json');
ok(rp.imp && rp.imp.pl.old.intro.n === 2 && rp.courses.pl.gb.mem === 3, 'la app conserva lo importado que todavía no usa (imp, récords de juegos)');
ok(rp.courses.pl.cards.w000.b === 4 && rp.courses.pl.cards.w002 && rp.logs.dOLD && await A.pg.evaluate(() => __pb.S().courses.pl.cards.w000.b === 4), 'las tarjetas importadas llegan a la app y se conservan al sincronizar');
ok((await A.pg.$$('.card.unit')).length === 29, 'Aprender polaco: la ruta muestra las 29 unidades importadas');
await A.pg.screenshot({ path: join(ROOT, 'shots/f1_aprender_polaco.png') });
await A.pg.click('[data-a="picker"]'); await A.pg.click('.pi[data-v="teach:tico"]'); await A.pg.waitForTimeout(100);
ok(!!(await A.pg.$('#ta_tx')) && await A.pg.evaluate(() => Object.keys(LearnCourse('tico').items).length === 318), 'Enseñar español: el panel del tutor con el curso tico (246 frases + 72 líneas)');
const K = await device('karolina', 'karolina');
await K.pg.click('[data-a="pick"][data-v="learn:tico"]'); await K.pg.waitForTimeout(100);
ok((await K.pg.$$('.card.unit')).length === 11 && (await K.pg.textContent('nav')).includes('Ścieżka'), 'Karolina (en polaco): el curso tico con sus 11 unidades');
const media = await K.pg.evaluate(async () => {
  const pl = window.COURSES.pl, k = Object.keys(pl.items)[0], it = Object.values(pl.items).find(i => /^[0-9a-f]{4,}/.test(i.p || ''));
  const r = await Promise.all([fetch('a/pl/' + k + '.mp3'), fetch('e/' + it.p + '.svg')]); return r.every(x => x.ok);
});
ok(media, 'audios generados y emojis se sirven desde la web');
await K.pg.screenshot({ path: join(ROOT, 'shots/f1_aprender_tico_pl.png') });
await A.ctx.close(); await K.ctx.close(); await br.close(); srv.kill();
if (errs.length) { console.log('\n' + errs.length + ' error(es):\n' + errs.join('\n')); process.exit(1); }
console.log('\nTodo bien: F1 pasa.');
