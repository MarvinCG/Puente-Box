// Escribir sin teclado polaco: completar, elegir letras, dictado con fichas; modo con teclado (letras, pista, fonética);
// y el bug de «Arma la frase» (al repetirse, las fichas quedaban bloqueadas).   Uso: cd tools && node test_f10.mjs (puerto 8783)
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
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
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
const srv = spawn('python3', ['-m', 'http.server', '8783', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(p, mode) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block', bypassCSP: true }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(p + ': ' + e.message));
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await pg.goto('http://localhost:8783/#' + code(p)); await pg.waitForTimeout(1100);
  await pg.evaluate(m => { __pb.L().mode = m; __pb.render(); }, mode); await pg.waitForTimeout(150);
  return { ctx, pg };
}
const A = await device('aaron', 'learn:pl');
const pg = A.pg;

/* ---- 1. el bug: una frase fallada en «Arma la frase» vuelve con todas las fichas libres */
const bug = await pg.evaluate(() => {
  const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn' && l.items.some(k => { const n = Learn.item(c, k).tx.split(/\s+/).length; return n >= 3 && n <= 9 && !/\//.test(Learn.item(c, k).tx); }));
  Learn.startLesson(c, L.id); const s = Learn.LV.sess;
  const k = L.items.find(k => { const n = Learn.item(c, k).tx.split(/\s+/).length; return n >= 3 && n <= 9 && !/\//.test(Learn.item(c, k).tx); });
  let e; for (let i = 0; i < 200; i++) { e = Learn.exercise(c, k, 2); if (e.type === 'build') break; }
  s.steps.splice(s.i, 0, e); __pb.render();
  /* tocar la última ficha de la lista (una distractora o fuera de orden) y comprobar */
  const tk = [...document.querySelectorAll('.toks .tok')]; tk[tk.length - 1].click(); document.getElementById('lcheck').click();
  const wrong = !s.fb.ok; Learn.A.lnext();
  s.i = s.steps.length - 1; __pb.render();
  const again = s.steps[s.i]; const dis = [...document.querySelectorAll('.toks .tok')].filter(b => b.disabled).length;
  return { wrong, same: again.k === k && again.type === 'build', dis, picked: again.pick.length, used: Object.keys(again.used || {}).length, n: document.querySelectorAll('.toks .tok').length };
});
ok(bug.wrong && bug.same, 'la frase fallada vuelve al final de la lección');
ok(bug.dis === 0 && bug.picked === 0 && bug.used === 0 && bug.n > 2, `al repetirse, las ${bug.n} fichas están libres (bloqueadas: ${bug.dis})`);
await pg.evaluate(() => { Learn.LV.sess = null; __pb.render(); });

/* ---- 2. sin teclado (por defecto): ni «Escríbelo» ni «Escucha y escribe» */
const gen = await pg.evaluate(() => {
  const c = 'pl', ks = Learn.lessons(c).filter(l => l.kind === 'learn').flatMap(l => l.items), cnt = {}, bad = [];
  for (let r = 0; r < 6; r++) ks.forEach(k => { const e = Learn.exercise(c, k, 2); cnt[e.type] = (cnt[e.type] || 0) + 1;
    if (e.type === 'fill') { if (e.opts.some(o => (o[0] === o[0].toUpperCase()) !== (e.ans[0] === e.ans[0].toUpperCase())) || e.opts.indexOf(e.ans) < 0 || new Set(e.opts).size !== e.opts.length || !/＿＿＿/.test(e.show) || e.show.replace('＿＿＿', e.ans) !== Learn.item(c, k).tx.split(/\s+\/\s+/)[0]) bad.push(['fill', k, e.show, e.ans, e.opts]); }
    if (e.type === 'letters' || e.type === 'dictl') { if (!e.blanks.length || e.blanks.some(b => b.opts.indexOf(b.a) < 0) || e.segs.map((s, i) => s + (e.blanks[i] ? e.blanks[i].a : '')).join('') !== e.ans) bad.push(['let', k, e.segs, e.blanks]); }
    if (e.type === 'dictb' && e.toks.slice().sort().join(' ') !== Learn.item(c, k).tx.split(/\s+/).slice().sort().join(' ')) bad.push(['dictb', k]); });
  return { cnt, bad: bad.slice(0, 3), n: bad.length };
});
ok(gen.cnt.write === undefined && gen.cnt.dict === undefined, 'sin teclado no hay ejercicios de escribir: ' + JSON.stringify(gen.cnt));
ok(gen.cnt.fill > 50 && gen.cnt.letters > 10 && gen.cnt.dictb > 10, 'aparecen completar, elegir letras y dictado con fichas');
ok(gen.n === 0, 'todas las opciones incluyen la respuesta, sin repetidas, con la misma mayúscula, y la frase se reconstruye bien ' + JSON.stringify(gen.bad));
const lq = await pg.evaluate(() => { const q = Learn.lettersQ('pl', 'Dziękuję'); return { b: q.blanks.map(b => b.a), o: q.blanks.map(b => b.opts) }; });
ok(lq.b.indexOf('ę') >= 0 && lq.o.every(o => o.length >= 2), '«Dziękuję»: pregunta por la ę (' + JSON.stringify(lq.o) + ')');
const ms = await pg.evaluate(() => Learn.misspell('pl', 'Dziękuję', 3));
ok(ms.length >= 2 && ms.indexOf('Dziękuję') < 0 && ms.indexOf('Dziekuje') >= 0, 'variantes mal escritas para elegir la buena: ' + ms.join(', '));

/* ---- 3. jugar por la pantalla: completar y elegir letras */
const ui = await pg.evaluate(async () => {
  const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess;
  const k = Object.keys(LearnCourse(c).items).find(k => Learn.item(c, k).tx === 'Dziękuję') || L.items[0];
  const e = Object.assign({ type: 'letters', k, ans: Learn.item(c, k).tx }, Learn.lettersQ(c, Learn.item(c, k).tx));
  s.steps.splice(s.i, 0, e); __pb.render();
  const h3 = document.querySelector('.lx h3').textContent;
  for (const b of e.blanks) { const btn = [...document.querySelectorAll('.lopts .tok')].find(x => x.textContent === b.a); btn.click(); }
  const r1 = { h3, ok: s.fb && s.fb.ok, txt: document.querySelector('.fbk').textContent };
  Learn.A.lnext();
  const f = Object.assign({}, (() => { let x; for (let i = 0; i < 99; i++) { x = Learn.exercise(c, Object.keys(LearnCourse(c).items).find(k => Learn.item(c, k).tx === 'Nie ma za co') || L.items[1], 2); if (x.type === 'fill') return x; } return x; })());
  s.steps.splice(s.i, 0, f); __pb.render();
  const r2 = { h3: document.querySelector('.lx h3').textContent, ph: (document.querySelector('.fillph') || {}).textContent };
  [...document.querySelectorAll('.opt')].find(b => b.textContent.slice(1) === f.ans).click();
  r2.ok = s.fb && s.fb.ok; r2.fb = document.querySelector('.fbk').textContent;
  Learn.LV.sess = null; __pb.render();
  return { r1, r2 };
});
ok(/Elige las letras que faltan/.test(ui.r1.h3) && ui.r1.ok && /Dziękuję/.test(ui.r1.txt), 'elegir letras por la pantalla: ' + ui.r1.txt.slice(0, 60));
ok(/Completa la frase/.test(ui.r2.h3) && /＿＿＿/.test(ui.r2.ph) && ui.r2.ok && /Respuesta/.test(ui.r2.fb), 'completar por la pantalla: «' + ui.r2.ph + '» y muestra la frase completa');

/* ---- 4. por cómo suena */
const ph = await pg.evaluate(() => {
  const ct = (v, tx, c) => Learn.checkText(v, tx, c || 'pl');
  return {
    yes: [['yenkuye', 'Dziękuję'], ['dyenkuye', 'Dziękuję'], ['cheshch', 'Cześć'], ['dobri viechur', 'Dobry wieczór'], ['nie ma sa tso', 'Nie ma za co'], ['yak sie mash', 'Jak się masz?'], ['boy a ir', 'Voy a ir', 'tico'], ['ola', 'Hola', 'tico']].map(([v, tx, c]) => [v, ct(v, tx, c)]),
    acc: ct('Dziekuje', 'Dziękuję'), exact: ct('dziękuję', 'Dziękuję'),
    no: [['tak', 'nie'], ['dobranoc', 'Dziękuję'], ['dzien dobry', 'Do widzenia'], ['proshe', 'Przepraszam'], ['mama', 'tata'], ['gracias', 'Pura vida', 'tico']].map(([v, tx, c]) => [v, ct(v, tx, c)])
  };
});
ok(ph.yes.every(x => x[1] === 3), 'acepta por cómo suena: ' + ph.yes.map(x => x.join('→')).join(', '));
ok(ph.acc === 1 && ph.exact === 2, 'sin letras polacas sigue contando como «ojo con los acentos»; exacto = bien');
ok(ph.no.every(x => x[1] === 0), 'no acepta lo que no se parece: ' + ph.no.map(x => x.join('→')).join(', '));

/* ---- 5. ajuste en Perfil y modo con teclado */
await pg.evaluate(() => { Learn.A.ltab({ k: 'profile' }); });
ok(/Sin teclado: completar/.test(await pg.textContent('#main')) && await pg.$('[data-a="lwmode"][data-v="easy"].on') !== null, 'Perfil › Escribir: «Sin teclado» viene elegido');
await pg.click('[data-a="lwmode"][data-v="type"]');
ok(await pg.evaluate(() => __pb.L().wmode.pl === 'type'), 'cambiar a «Con teclado y ayudas» (se guarda en el dispositivo)');
const ty = await pg.evaluate(() => {
  const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess;
  const k = Object.keys(LearnCourse(c).items).find(k => Learn.item(c, k).tx === 'Dziękuję');
  s.steps.splice(s.i, 0, { type: 'write', k, ans: 'Dziękuję' }); __pb.render();
  const bar = [...document.querySelectorAll('.kbar .kch')].map(b => b.textContent.trim());
  const i = document.getElementById('ans'); i.value = 'Dzi'; i.setSelectionRange(3, 3);
  [...document.querySelectorAll('.kch')].find(b => b.textContent === 'ę').click();
  const afterKey = i.value;
  i.value = 'Dzię'; document.querySelector('[data-a="lhint"]').click(); const h1 = i.value;
  i.value = 'Dzek'; document.querySelector('[data-a="lhint"]').click(); const h2 = i.value;
  const xp0 = s.xp; i.value = 'Dziękuję'; document.getElementById('lcheck').click();
  const r = { bar, afterKey, h1, h2, ok: s.fb.ok, xpGain: s.xp - xp0 };
  Learn.A.lnext(); s.steps.splice(s.i, 0, { type: 'write', k, ans: 'Dziękuję' }); __pb.render();
  document.getElementById('ans').value = 'yenkuye'; document.getElementById('lcheck').click();
  r.phon = document.querySelector('.fbk').textContent; r.phonOk = s.fb.ok;
  Learn.LV.sess = null; __pb.render(); return r;
});
ok(ty.bar.join(' ').startsWith('ą ć ę ł ń ó ś ź ż') && /Pista/.test(ty.bar.join(' ')), 'fila de letras polacas y pista: ' + ty.bar.join(' '));
ok(ty.afterKey === 'Dzię', 'tocar «ę» la escribe donde está el cursor');
ok(ty.h1 === 'Dzięk' && ty.h2 === 'Dzi', `la pista agrega la letra siguiente y corrige desde el primer error (${ty.h1}, ${ty.h2})`);
ok(ty.ok && ty.xpGain === 0, 'con pista cuenta como bien, pero sin XP de primera');
ok(ty.phonOk && /Bien por cómo suena/.test(ty.phon) && /Dziękuję/.test(ty.phon), 'escrito como suena: «' + ty.phon.slice(0, 70) + '»');

/* ---- 6. juegos: Deletrear y Dictado en los dos modos */
const gm = await pg.evaluate(() => {
  const out = {};
  for (const m of ['easy', 'type']) {
    __pb.L().wmode.pl = m;
    Games.start('pl', 'spell', null, null); __pb.render(); let q = Games.GV.g.q[0];
    out[m + 'spell'] = { blanks: !!q.blanks, input: !!document.getElementById('gans'), kbar: !!document.querySelector('.kbar'), d: document.querySelector('.lx p.small').textContent };
    if (q.blanks) { for (const b of q.blanks) [...document.querySelectorAll('.lopts .tok')].find(x => x.textContent === b.a).click(); out[m + 'spell'].ok = Games.GV.g.fb.ok; }
    else { document.querySelector('[data-a="ghint"]').click(); out[m + 'spell'].hint = document.getElementById('gans').value; }
    Games.exit(); Games.start('pl', 'dict', null, null); __pb.render(); q = Games.GV.g.q.find(x => x.toks) || Games.GV.g.q[0];
    out[m + 'dict'] = { toks: Games.GV.g.q.some(x => x.toks), nokb: Games.GV.g.q.every(x => (x.toks || x.blanks) && !x.type), input: !!document.getElementById('gans') || Games.GV.g.q.every(x => x.type) };
    Games.exit(); __pb.render();
  }
  __pb.L().wmode.pl = 'easy'; return out;
});
ok(gm.easyspell.blanks && !gm.easyspell.input && gm.easyspell.ok && /Elige las letras/.test(gm.easyspell.d), 'Deletrear sin teclado: elegir letras ' + JSON.stringify(gm.easyspell));
ok(gm.easydict.nokb, 'Dictado sin teclado: fichas o letras, nunca escribir');
ok(!gm.typespell.blanks && gm.typespell.input && gm.typespell.kbar && gm.typespell.hint.length === 1, 'Deletrear con teclado: campo, letras polacas y pista ' + JSON.stringify(gm.typespell));
ok(gm.typedict.input && !gm.typedict.toks, 'Dictado con teclado: se escribe');

/* ---- 7. lecciones completas sin teclado, en los dos cursos, respondiendo lo correcto */
const full = await pg.evaluate(() => {
  const res = {};
  for (const c of ['pl', 'tico']) { let n = 0, bad = 0;
    for (const L of Learn.lessons(c).filter(l => l.kind === 'learn')) { Learn.startLesson(c, L.id); let g = 0; const s = Learn.LV.sess;
      while (Learn.LV.sess && Learn.LV.sess.steps && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro') { Learn.A.lnext(); continue; }
        if (e.blanks) { e.got = []; e.blanks.forEach(b => e.got.push(b.a)); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans);
        if (!s.fb.ok) bad++; Learn.A.lnext(); }
      Learn.LV.sess = null; n++; }
    res[c] = { n, bad }; }
  __pb.render(); return res;
});
ok(full.pl.n > 100 && full.pl.bad === 0, `las ${full.pl.n} lecciones de polaco se completan sin teclado y sin respuestas correctas rechazadas`);
ok(full.tico.n > 40 && full.tico.bad === 0, `las ${full.tico.n} lecciones del curso tico también`);

/* ---- 8. Karolina en polaco; accesibilidad */
const K = await device('karolina', 'learn:tico');
await K.pg.evaluate(() => { Learn.A.ltab({ k: 'profile' }); });
const kt = await K.pg.textContent('#main');
ok(/Pisanie/.test(kt) && /Bez klawiatury/.test(kt) && /Z klawiaturą i pomocą/.test(kt), 'Karolina ve el ajuste en polaco');
const kl = await K.pg.evaluate(() => { const q = Learn.lettersQ('tico', '¿Diay, mae, qué hubo?'); return q.blanks.map(b => b.opts.join('/')); });
ok(kl.length >= 2, 'en el curso tico también hay letras para elegir: ' + kl.join(' · '));
await pg.addScriptTag({ content: readFileSync(join(ROOT, 'tools/node_modules/axe-core/axe.min.js'), 'utf8') });
for (const m of ['letters', 'type']) {
  const v = await pg.evaluate(async m => {
    const c = 'pl', L = Learn.lessons(c).find(l => l.kind === 'learn'); Learn.startLesson(c, L.id); const s = Learn.LV.sess, k = L.items[0];
    s.steps.splice(s.i, 0, m === 'letters' ? Object.assign({ type: 'letters', k, ans: Learn.item(c, k).tx }, Learn.lettersQ(c, Learn.item(c, k).tx)) : { type: 'write', k, ans: Learn.item(c, k).tx }); __pb.render();
    const r = (await axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ':' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join('|'));
    Learn.LV.sess = null; __pb.render(); return r;
  }, m);
  ok(!v.length, 'axe sin problemas graves: ' + m + ' ' + v.join(' '));
}
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien.');
process.exit(errs.length ? 1 : 0);
