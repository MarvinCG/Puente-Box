// Pruebas de la Fase 3: el panel del tutor. Agregar con LanguageTool y foto, grabar en serie con la cola de subida,
// filtros, editar / ocultar / eliminar, preguntas, panel del estudiante, y que todo llegue a la app del estudiante.
// GitHub y LanguageTool simulados; micrófono falso de Chrome. Uso: cd tools && node test_f3.mjs   (puerto 8773)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const B = 'http://localhost:8773/';
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
mkdirSync(join(ROOT, 'shots'), { recursive: true });
const files = {}; let shaN = 0, fail = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: typeof d === 'string' ? d : b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
const DAY = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('users/aaron/progress.json', { v: 1, p: 'aaron', courses: { pl: { cards: { w010: { b: 1, due: DAY, x: 4, ok: 1, t: 5 }, w011: { b: 1, due: DAY, x: 2, t: 6 } }, fav: { w020: { f: true, t: 7 } }, hid: {}, ed: { w030: { es: 'Gracias, de verdad', t: 8, by: 'aaron' } } } },
  logs: { dA: { [DAY]: { v: 9, xp: 25 }, [DAY - 1]: { v: 3, xp: 12 } } }, devs: {}, cfg: {}, cfgT: 0, resetAt: 0 });
seed('users/aaron/summary.json', { v: 1, p: 'aaron', streak: 2, day: DAY, today: true, xpWeek: 37, level: 1, unit: 'u01', unitName: 'Saludos y cortesía', unitNamePl: 'Powitania', pct: 40, course: 'pl', ach: [] });
seed('courses/pl/asks.json', { v: 1, items: [{ id: 'q1', k: 'w010', q: '¿Cuándo se usa?', at: 1, by: 'aaron' }] });
seed('courses/pl/voice.json', { v: 1, items: { w002: { at: 5, tx: 'Cześć', by: 'karolina' } } }); seed('courses/pl/voice/w002.mp3', 'SUQzAwAAAAAAAA==');
['courses/pl/words.json', 'courses/tico/words.json'].forEach(p => seed(p, { v: 1, words: [] }));
['courses/pl/edits.json', 'courses/tico/edits.json'].forEach(p => seed(p, { v: 1, hid: {}, ed: {} }));
seed('courses/tico/voice.json', { v: 1, items: {} }); seed('courses/tico/asks.json', { v: 1, items: [] });

async function fake(ctx) {
  await ctx.route('https://api.languagetool.org/**', route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ matches: [{ offset: 0, length: 8, message: 'Posible error ortográfico', replacements: [{ value: 'Babcia' }] }] }) }));
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/^\/repos\/me\/data\/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') {
      if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' });
      const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' });
      return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) });
    }
    if (fail > 0 && /voice\/.*\.mp3$/.test(p)) { fail--; return route.fulfill({ status: 500, headers: cors, body: '{}' }); }
    const body = JSON.parse(req.postData());
    if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content };
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'T', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8773', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] }; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, mode, vp) {
  const ctx = await br.newContext({ viewport: vp || { width: 412, height: 860 }, serviceWorkers: 'block', permissions: ['microphone'] }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|play\(\)|NotSupported|no supported source|Unable to decode/i.test(m.text())) errs.push(name + ' consola: ' + m.text()); });
  await pg.goto(B + '#' + code(p)); await pg.waitForTimeout(900);
  if (mode) { await pg.click(`[data-a="pick"][data-v="${mode}"]`); await pg.waitForTimeout(200); }
  return { ctx, pg };
}
const ENGLISH = /\b(the|and|you|your|loading|settings|error|save|cancel|close|record|upload|student|questions?|filter|search|edit|delete|hide)\b/i;
const txt = pg => pg.evaluate(() => document.getElementById('app').textContent);

/* ---- 1. Karolina enseña polaco: panel en polaco */
const K = await device('karolina', 'karolina', 'teach:pl');
let tx = await txt(K.pg);
ok(['Dodaj', 'Nagraj', 'Zwroty', 'Pytania', 'Uczeń'].every(w => tx.includes(w)), 'panel del tutor con sus pestañas, en polaco');
ok(!ENGLISH.test(tx), 'panel sin textos en inglés');
ok((await K.pg.textContent('nav')).includes('1'), 'aviso de 1 pregunta sin responder en la pestaña');

/* ---- 2. agregar frase: LanguageTool con lista local, emoji automático y foto */
await K.pg.fill('#ta_tx', 'Babusiaa ma kota'); await K.pg.fill('#ta_es', 'La abuelita tiene un gato'); await K.pg.fill('#ta_n', 'Diminutivo cariñoso');
await K.pg.click('#tltb'); await K.pg.waitForTimeout(300);
ok((await K.pg.textContent('#tlt')).includes('Babusiaa'), 'LanguageTool marca la palabra dudosa');
await K.pg.click('[data-a="tallow"]'); ok((await K.pg.textContent('#tlt')).includes('Bez błędów'), '«Jest poprawne, zezwól» la agrega a la lista local');
await K.pg.setInputFiles('#ta_photo', join(ROOT, 'tools', 'fixtures-photo.jpg')); await K.pg.waitForTimeout(500);
ok(!!(await K.pg.$('.bigpic.photo')), 'la foto de la galería se reduce y se muestra');
await K.pg.click('#tadd'); await K.pg.waitForTimeout(1500);
const w = J('courses/pl/words.json').words[0];
ok(w && w.tx === 'Babusiaa ma kota' && w.es === 'La abuelita tiene un gato' && w.by === 'karolina' && /^[0-9a-f]{4,}/.test(w.p), 'la frase queda en courses/pl/words.json con emoji automático');
ok(!!files['courses/pl/img/t0.jpg'] && J('courses/pl/img.json').items.t0, 'la foto sube a courses/pl/img/t0.jpg');
const jpg = Buffer.from(files['courses/pl/img/t0.jpg'].content, 'base64');
ok(jpg[0] === 0xff && jpg[1] === 0xd8 && jpg.length < 200000, 'la foto es un JPEG reducido (' + Math.round(jpg.length / 1024) + ' KB)');
await K.pg.screenshot({ path: join(ROOT, 'shots/f3_agregar.png'), fullPage: true });

/* ---- 3. grabar en serie con la cola de subida (con un fallo que se reintenta) */
await K.pg.click('[data-a="ttab"][data-k="rec"]');
ok((await K.pg.textContent('#trecof')).includes('z'), 'contador «X z Y twoim głosem»');
fail = 1;
await K.pg.click('#trstart'); await K.pg.waitForSelector('#trstop', { timeout: 3000 }); await K.pg.waitForTimeout(1300);
const tStop = Date.now(); await K.pg.click('#trstop'); await K.pg.waitForSelector('#tprev', { timeout: 3000 });
ok(Date.now() - tStop < 600, 'la grabación aparece al instante al parar (' + (Date.now() - tStop) + ' ms)');
await K.pg.waitForFunction(() => Teach.TV.rec && Teach.TV.rec.b64, null, { timeout: 8000 });
ok(await K.pg.evaluate(() => /^blob:/.test(document.querySelector('#tprev').src)), 'la vista previa pasa al MP3 recortado');
ok(await K.pg.evaluate(() => !window.lamejs), 'el MP3 se codifica en un worker (la página no carga lamejs)');
/* frases gemelas: la línea de diálogo y la frase suelta con el mismo texto comparten grabación */
const tw = await K.pg.evaluate(() => { const its = LearnCourse('pl').items, by = {}; let pair = null;
  for (const k in its) { const n = (its[k].tx || '').trim().toLowerCase(); if (by[n] && !pair) pair = [by[n], k]; by[n] = by[n] || k; }
  if (!pair) return 'sin pares';
  const real = PBSync.voice, fake = c => { const v = real(c); return Object.assign({}, v, { meta: k => k === pair[0] ? { tx: its[pair[0]].tx } : v.meta(k), has: k => k === pair[0] || v.has(k) }); };
  PBSync.voice = fake; const r = Learn.twinVoice('pl', pair[1]); PBSync.voice = real; return r === pair[0] ? 'ok' : 'mal ' + pair + ' ' + r; });
ok(tw === 'ok', 'misma frase en dos claves: basta una grabación (' + tw + ')');
const k1 = await K.pg.evaluate(() => { const ks = Teach.TV; return null; });
await K.pg.click('#trsave'); await K.pg.waitForTimeout(200);
ok(!!(await K.pg.$('#trstart')), 'pasa sola a la siguiente frase sin esperar la subida');
await K.pg.click('#trstart'); await K.pg.waitForTimeout(1100); await K.pg.click('#trstop'); await K.pg.waitForTimeout(700); await K.pg.click('#trsave');
await K.pg.waitForFunction(() => Teach.queue().length === 0, null, { timeout: 15000 }).catch(() => {});
const vj = J('courses/pl/voice.json').items, newv = Object.keys(vj).filter(k => k !== 'w002');
ok(newv.length === 2 && newv.every(k => /^w/.test(k)) && newv.every(k => files[`courses/pl/voice/${k}.mp3`]), 'dos grabaciones subidas (una tras un fallo y reintento): ' + newv.join(', '));
const mp3 = Buffer.from(files[`courses/pl/voice/${newv[0]}.mp3`].content, 'base64');
ok((mp3[0] === 0xff && (mp3[1] & 0xe0) === 0xe0) || mp3.slice(0, 3).toString() === 'ID3', 'el archivo es un MP3 (' + mp3.length + ' bytes)');
ok(newv.every(k => vj[k].tx && vj[k].by === 'karolina'), 'cada grabación guarda el texto grabado y quién grabó');
await K.pg.screenshot({ path: join(ROOT, 'shots/f3_grabar.png') });

/* ---- 4. frases: filtros, editar → desactualizada, ocultar, eliminar, aceptar el cambio del estudiante */
await K.pg.click('[data-a="ttab"][data-k="items"]');
const cnt = async f => { await K.pg.click(`[data-a="tf"][data-v="${f}"]`); return (await K.pg.$$('#tres .wr')).length; };
ok(await cnt('fav') === 1 && await cnt('ed') === 1 && await cnt('ask') === 1, 'filtros: favoritas, corregidas por el estudiante y con preguntas');
const nNone = await K.pg.evaluate(() => Teach.filtered('pl', 'none').length), nAll = await K.pg.evaluate(() => Teach.filtered('pl', 'all').length);
ok(nNone === nAll - 3, 'filtro «sin voz» (' + nNone + ' de ' + nAll + ')');
await K.pg.click('[data-a="tf"][data-v="all"]'); await K.pg.fill('#tqs', 'Cześć'); await K.pg.waitForTimeout(100);
ok((await K.pg.$$('#tres .wr')).length >= 2, 'buscar en el panel');
await K.pg.evaluate(() => Teach.A.tsheet({ k: 'w002' })); await K.pg.click('[data-a="tedit"]'); await K.pg.fill('#te_tx', 'Cześć!'); await K.pg.click('[data-a="tedsave"]'); await K.pg.waitForTimeout(600);
ok(J('courses/pl/edits.json').ed.w002.tx === 'Cześć!' && await K.pg.evaluate(() => Teach.voiceState('pl', 'w002')) === 2, 'editar el texto deja la grabación «desactualizada»');
ok(await K.pg.evaluate(() => Teach.filtered('pl', 'old').includes('w002')), 'aparece en el filtro «desactualizadas»');
await K.pg.click('[data-a="tclose"].btn'); await K.pg.fill('#tqs', ''); await K.pg.click('[data-a="tf"][data-v="ed"]'); await K.pg.click('#tres .wrow'); await K.pg.click('[data-a="taccept"]'); await K.pg.waitForTimeout(500);
ok(J('courses/pl/edits.json').ed.w030 && J('courses/pl/edits.json').ed.w030.es === 'Gracias, de verdad', 'aceptar la corrección del estudiante');
await K.pg.click('[data-a="thide"]'); await K.pg.waitForTimeout(500);
ok(J('courses/pl/edits.json').hid.w030 && J('courses/pl/edits.json').hid.w030.h === true, 'ocultar para el estudiante (edits.json)');
await K.pg.click('[data-a="tf"][data-v="hid"]'); await K.pg.click('#tres .wrow'); await K.pg.click('[data-a="tdel"]'); await K.pg.click('[data-a="tdel"]'); await K.pg.waitForTimeout(500);
ok(J('courses/pl/edits.json').hid.w030.x === true, 'eliminar con doble confirmación');

/* ---- 5. preguntas y panel del estudiante */
await K.pg.click('[data-a="ttab"][data-k="asks"]');
await K.pg.fill('#tr_q1', 'Rano i po południu.'); await K.pg.click('[data-a="treply"][data-id="q1"]'); await K.pg.waitForTimeout(500);
ok(J('courses/pl/asks.json').items[0].a === 'Rano i po południu.' && J('courses/pl/asks.json').items[0].at2 > 0, 'responder en la bandeja de preguntas');
await K.pg.click('[data-a="ttab"][data-k="student"]'); tx = await txt(K.pg);
ok(tx.includes('Aarón') && tx.includes('🔥 2') && tx.includes('37 XP') && (await K.pg.$$('.bars i')).length === 14, 'panel del estudiante: racha, XP de la semana y XP por día');
ok((await K.pg.$$('.card .wr')).length >= 3, 'frases difíciles y qué grabar primero');
await K.pg.screenshot({ path: join(ROOT, 'shots/f3_estudiante.png'), fullPage: true });

/* ---- 6. todo llega a la app de Aarón con la voz y la foto */
const A = await device('aaron', 'aaron', 'learn:pl');
await A.pg.waitForTimeout(800);
const got = await A.pg.evaluate(async () => { await PBSync.run('test'); await new Promise(r => setTimeout(r, 900)); const C = LearnCourse('pl');
  return { unit: C.units.some(u => u.k === 'tutor' && u.n === 1), item: C.items.t0 && C.items.t0.tx, photo: !!PBSync.img('pl').url('t0'), w002: Learn.item('pl', 'w002').tx, v002: (Learn.voiceSrc('pl', 'w002') || {}).kind, w030: Learn.hidOf('pl', 'w030'), ans: PBSync.files('pl').asks[0].a }; });
ok(got.unit && got.item === 'Babusiaa ma kota', 'la frase nueva aparece en la unidad «De tu profesora»');
ok(got.photo, 'con su foto');
ok(got.w002 === 'Cześć!' && got.v002 === undefined, 'la edición de la profesora llega; la grabación vieja y la voz generada ya no suenan hasta regrabar');
ok(got.w030 === 2 && got.ans === 'Rano i po południu.', 'lo eliminado desaparece y la respuesta llega');
await A.pg.evaluate(() => Learn.LV.open = 'tutor'); await A.pg.evaluate(() => __pb.render());
const tl = await A.pg.evaluate(() => Learn.autoplay('pl', 'pl:tutor:1').end); ok(tl, 'Aarón estudia la lección «De tu profesora»');
const rk = newv[0]; ok(await A.pg.evaluate(k => (Learn.voiceSrc('pl', k) || {}).kind === 'tutor', rk), 'la grabación nueva de Karolina suena en la app de Aarón (' + rk + ')');
await A.ctx.close();

/* ---- 7. Aarón enseña tico: graba y le llega a Karolina; nunca voz generada */
const AT = await device('aaron-tutor', 'aaron', 'teach:tico');
tx = await txt(AT.pg); ok(tx.includes('Agregar') && tx.includes('Grabar') && !ENGLISH.test(tx), 'panel de Aarón en español');
await AT.pg.click('[data-a="ttab"][data-k="rec"]'); await AT.pg.click('#trstart'); await AT.pg.waitForTimeout(1100); await AT.pg.click('#trstop'); await AT.pg.waitForTimeout(700); await AT.pg.click('#trsave');
await AT.pg.waitForFunction(() => Teach.queue().length === 0, null, { timeout: 10000 }).catch(() => {});
const tk = Object.keys(J('courses/tico/voice.json').items)[0];
ok(!!tk && files[`courses/tico/voice/${tk}.mp3`], 'grabación de Aarón subida (' + tk + ')');
await AT.pg.click('[data-a="ttab"][data-k="add"]'); await AT.pg.fill('#ta_tx', '¡Qué chiva!'); await AT.pg.fill('#ta_neu', '¡Qué bueno!'); await AT.pg.click('#tadd'); await AT.pg.waitForTimeout(800);
ok(J('courses/tico/words.json').words[0].pl === '' && await AT.pg.evaluate(() => Teach.filtered('tico', 'rev').length === 1), 'sin polaco queda «polaco pendiente» (filtro «Por revisar»)');
await AT.ctx.close();
await K.pg.click('[data-a="picker"]'); await K.pg.click('.pi[data-v="learn:tico"]'); await K.pg.waitForTimeout(300);
const kt = await K.pg.evaluate(async k => { await PBSync.run('test'); await new Promise(r => setTimeout(r, 500)); return { v: (Learn.voiceSrc('tico', k) || {}).kind, w: !!LearnCourse('tico').items.t0, gen: Object.keys(LearnCourse('tico').items).some(x => (Learn.voiceSrc('tico', x) || {}).kind === 'gen') }; }, tk);
ok(kt.v === 'tutor' && kt.w && !kt.gen, 'a Karolina le llegan la voz de Aarón y su frase nueva; en tico nunca hay voz generada');

/* ---- 8. monkey en el panel */
for (const [nm, vp] of [['teléfono', { width: 360, height: 760 }], ['PC', { width: 1280, height: 860 }]]) {
  const d = await device('monkey-' + nm, 'karolina', 'teach:pl', vp);
  await d.pg.evaluate(() => { window.PBRec.start = async () => {}; window.PBRec.stop = async () => new Blob([]); });
  for (let i = 0; i < 250; i++) {
    const els = await d.pg.$$('[data-a]:not([data-a="out"]):not([data-a="outyes"]):not([data-a="install"]):not([data-a="tdel"]):not([data-a="ldl"])');
    if (!els.length) break; await els[Math.floor(Math.random() * els.length)].click({ timeout: 400 }).catch(() => {});
    if (i % 50 === 0) await d.pg.keyboard.press('Escape');
  }
  ok(await d.pg.evaluate(() => !!document.querySelector('.top')), 'monkey en el panel (' + nm + ') sin errores');
  await d.ctx.close();
}
await K.ctx.close(); await br.close(); srv.kill();
if (errs.length) { console.log('\n' + errs.length + ' error(es):\n' + errs.slice(0, 30).join('\n')); process.exit(1); }
console.log('\nTodo bien: F3 pasa.');
