// Pruebas de la Fase 0: repo de datos, enlaces por persona, inicio según los roles, idioma y sincronización multiarchivo.
// GitHub se simula con page.route: nada sale de esta máquina.
// Uso: cd tools && node test_f0.mjs     (levanta su propio servidor local en el puerto 8770)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const B = 'http://localhost:8770/';
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
mkdirSync(join(ROOT, 'shots'), { recursive: true });

/* ---- GitHub falso: repo me/data, tokens válidos TESTTOKEN y TOKEN2; ETag = sha */
const files = {}; let shaN = 0, puts = 0, force409 = 0, offline = false, isPrivate = true;
const TOKENS = ['Bearer TESTTOKEN', 'Bearer TOKEN2'];
const b64 = s => Buffer.from(s, 'utf8').toString('base64'), unb = s => Buffer.from(s, 'base64').toString('utf8');
const J = p => files[p] ? JSON.parse(unb(files[p].content)) : null;
const seed = (p, data) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(data)) }; };
async function fakeGitHub(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    if (offline) return route.abort('internetdisconnected');
    const req = route.request(), url = new URL(req.url());
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (TOKENS.indexOf(req.headers()['authorization']) < 0) return route.fulfill({ status: 401, headers: cors, body: '{}' });
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ private: isPrivate, size: 1536 }) });
    const m = url.pathname.match(/^\/repos\/me\/data\/contents\/(.+)$/); if (!m) return route.fulfill({ status: 404, headers: cors, body: '{}' });
    const p = decodeURIComponent(m[1]), f = files[p];
    if (req.method() === 'GET') {
      if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' });
      const etag = '"' + f.sha + '"';
      if (req.headers()['if-none-match'] === etag) return route.fulfill({ status: 304, headers: Object.assign({ ETag: etag }, cors), body: '' });
      return route.fulfill({ status: 200, headers: Object.assign({ ETag: etag }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) });
    }
    if (req.method() === 'PUT') {
      const body = JSON.parse(req.postData());
      if (force409 > 0) { force409--; return route.fulfill({ status: 409, headers: cors, body: '{}' }); }
      if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
      files[p] = { sha: 's' + (++shaN), content: body.content }; puts++;
      return route.fulfill({ status: f ? 200 : 201, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
    }
    route.fulfill({ status: 405, headers: cors, body: '{}' });
  });
}

const srv = spawn('python3', ['-m', 'http.server', '8770', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const PHONE = { width: 412, height: 860 }, PC = { width: 1280, height: 860 }, LAND = { width: 915, height: 412 };
async function device(name, url, vp, sw) {
  const ctx = await br.newContext({ viewport: vp || PHONE, serviceWorkers: sw ? 'allow' : 'block' }); await fakeGitHub(ctx);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(name + ': ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(name + ' consola: ' + m.text()); });
  await p.goto(url || B); await p.waitForTimeout(500);
  return { ctx, p, name };
}
const sync = d => d.p.evaluate(() => PBSync.run('test'));
const txt = d => d.p.evaluate(() => document.getElementById('app').textContent);
const tiles = d => d.p.$$eval('[data-a="pick"].mo', b => b.map(x => x.dataset.v));
const ENGLISH = /\b(the|and|you|your|loading|settings|error|save|cancel|close|home|back|open|login|sign in|profile|course|devices?|sync)\b/i;

/* ---- 1. sin enlace: pantalla bilingüe para pegar el código */
const W = await device('bienvenida');
let tx = await txt(W);
ok(tx.includes('Bienvenido a Puente Box') && tx.includes('Witaj w Puente Box'), 'sin enlace: bienvenida en español y polaco');
ok(!ENGLISH.test(tx), 'bienvenida sin textos en inglés');
await W.p.fill('#wcode', 'cualquier cosa'); await W.p.click('#wgo'); await W.p.waitForTimeout(150);
ok((await txt(W)).includes('Ese enlace no es válido.') && (await txt(W)).includes('Ten link jest nieprawidłowy.'), 'código inválido: aviso en los dos idiomas');
await W.p.screenshot({ path: join(ROOT, 'shots/f0_bienvenida.png') });

/* ---- 2. Aarón prepara el repo de datos desde la app */
seed('courses/pl/words.json', { v: 1, words: [{ i: 5000, tx: 'ya existía' }] });   // un archivo previo no se toca
const before = files['courses/pl/words.json'].sha;
await W.p.click('[data-a="setup"]');
ok((await W.p.inputValue('#srepo')) === 'MarvinCG/puente-box-data', 'repo de datos por defecto: MarvinCG/puente-box-data');
ok((await W.p.inputValue('#snk')) === 'Karolina', 'nombre de ella por defecto: Karolina');
await W.p.fill('#srepo', 'https://github.com/me/data.git'); await W.p.fill('#stok', 'MALO'); await W.p.click('#sgo'); await W.p.waitForTimeout(250);
ok((await W.p.textContent('#serr')).includes('GitHub rechazó el token'), 'token malo: mensaje claro');
isPrivate = false; await W.p.fill('#stok', 'TESTTOKEN'); await W.p.click('#sgo'); await W.p.waitForTimeout(250);
ok((await W.p.textContent('#serr')).includes('es público'), 'repo público: se rechaza');
ok(Object.keys(files).length === 1, 'con el repo público no se escribe nada');
isPrivate = true; await W.p.fill('#stok', 'TESTTOKEN'); await W.p.click('#sgo'); await W.p.waitForTimeout(800);
const expected = ['README.md', 'profiles.json', 'users/aaron/progress.json', 'users/aaron/summary.json', 'push/aaron.json', 'users/karolina/progress.json', 'users/karolina/summary.json', 'push/karolina.json',
  ...['pl', 'tico'].flatMap(c => ['words', 'edits', 'voice', 'img', 'asks'].map(n => `courses/${c}/${n}.json`)), 'social/duels.json', 'social/challenges.json', 'social/reactions.json', 'social/calendar.json'];
ok(expected.every(p => files[p]), 'estructura completa del repo de datos (sección 4): ' + expected.length + ' archivos');
ok(files['courses/pl/words.json'].sha === before && J('courses/pl/words.json').words[0].tx === 'ya existía', 'lo que ya existía no se sobrescribe');
ok((await W.p.textContent('#sdone')).includes('21 archivos creados, 1 ya existían'), 'informe: creados y existentes');
const prof = J('profiles.json');
ok(prof.admin === 'aaron' && prof.profiles.aaron.native === 'es' && prof.profiles.karolina.name === 'Karolina' && prof.profiles.karolina.native === 'pl', 'profiles.json: aaron (admin, es) y karolina (pl)');
ok(JSON.stringify(prof.profiles.aaron.roles) === JSON.stringify([{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }]) && JSON.stringify(prof.profiles.karolina.roles) === JSON.stringify([{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }]), 'roles: Aarón aprende polaco y enseña español; Karolina aprende español y enseña polaco');
const linkA = await W.p.inputValue('#lk_aaron'), linkK = await W.p.inputValue('#lk_karolina');
ok(linkA.startsWith('https://marvincg.github.io/Puente-Box/#PBX1.') && linkK.startsWith('https://marvincg.github.io/Puente-Box/#PBX1.'), 'un enlace por persona, a la web publicada, con el código en el #');
ok(await W.p.evaluate(([a, k]) => { const x = PBSync.readCode(a), y = PBSync.readCode(k); return x.p === 'aaron' && y.p === 'karolina' && x.r === 'me/data' && x.t === 'TESTTOKEN'; }, [linkA, linkK]), 'cada código lleva repo, token y perfil');
ok(await W.p.evaluate(() => PBSync.conf() === null), 'preparar el repo no conecta el dispositivo');
await W.p.click('[data-a="copy"][data-v="karolina"]'); await W.p.waitForTimeout(100);
ok((await W.p.evaluate(() => navigator.clipboard.readText())) === linkK, '«Copiar» copia el enlace de Karolina');
await W.p.screenshot({ path: join(ROOT, 'shots/f0_enlaces.png'), fullPage: true });
await W.ctx.close();
const codeA = linkA.split('#')[1], codeK = linkK.split('#')[1];

/* ---- 3. perfil inexistente */
const codeX = 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'TESTTOKEN', p: 'nadie' })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const bad = await device('perfil malo', B + '#' + codeX); await bad.p.waitForTimeout(600);
ok((await txt(bad)).includes('Ese perfil no existe') && (await txt(bad)).includes('Tego profilu nie ma') && await bad.p.evaluate(() => PBSync.conf() === null), 'enlace con un perfil que no existe: aviso y sin conectar');
await bad.ctx.close();

/* ---- 4. Aarón abre su enlace en el teléfono */
const AP = await device('aaron-teléfono', B + '#' + codeA);
await AP.p.waitForTimeout(700);
ok(await AP.p.evaluate(() => { const c = PBSync.conf(); return c && c.p === 'aaron' && location.hash === ''; }), 'teléfono de Aarón conectado; el código se borra de la barra');
ok(JSON.stringify(await tiles(AP)) === JSON.stringify(['learn:pl', 'teach:tico']), 'Aarón ve solo sus 2 opciones: Aprender polaco y Enseñar español');
tx = await txt(AP);
ok(tx.includes('Hola, Aarón') && tx.includes('Aprender polaco') && tx.includes('Enseñar español') && !tx.includes('Aprender español') && !tx.includes('Enseñar polaco'), 'inicio de Aarón en español con sus opciones');
ok(!ENGLISH.test(tx), 'inicio sin textos en inglés');
ok(!!files['users/aaron/progress.json'] && Object.keys(J('users/aaron/progress.json').devs).length === 1, 'primera sincronización escribe users/aaron/progress.json');
await AP.p.screenshot({ path: join(ROOT, 'shots/f0_inicio_aaron.png') });

/* ---- 5. Karolina abre su enlace: todo en polaco */
const KP = await device('karolina-teléfono', B + '#' + codeK);
await KP.p.waitForTimeout(700);
ok(JSON.stringify(await tiles(KP)) === JSON.stringify(['learn:tico', 'teach:pl']), 'Karolina ve solo Aprender español y Enseñar polaco');
tx = await txt(KP);
ok(tx.includes('Cześć, Karolina') && tx.includes('Uczę się hiszpańskiego') && tx.includes('Uczę polskiego') && await KP.p.evaluate(() => document.documentElement.lang === 'pl'), 'inicio de Karolina en polaco');
ok(!ENGLISH.test(tx), 'inicio de Karolina sin textos en inglés');
ok(!!files['users/karolina/progress.json'] && J('users/aaron/progress.json').p === 'aaron', 'cada perfil escribe solo en su archivo');
await KP.p.screenshot({ path: join(ROOT, 'shots/f0_inicio_karolina.png') });

/* ---- 6. elegir, recordar y cambiar de curso; idioma de la interfaz */
await AP.p.click('[data-a="pick"][data-v="learn:pl"]'); await AP.p.waitForTimeout(100);
ok((await AP.p.textContent('.csel')).includes('Aprender polaco'), 'selector arriba con el curso elegido');
await AP.p.reload(); await AP.p.waitForTimeout(500);
ok((await AP.p.textContent('.csel')).includes('Aprender polaco'), 'la app recuerda la opción al volver a abrir');
ok(await AP.p.evaluate(() => __pb.lang()) === 'es', 'Aarón aprendiendo polaco: interfaz en su lengua (español) por defecto');
await AP.p.click('nav [data-k="profile"]'); await AP.p.click('[data-a="ui"][data-v="pl"]'); await AP.p.waitForTimeout(100);
ok(await AP.p.evaluate(() => __pb.lang() === 'pl' && document.documentElement.lang === 'pl') && (await txt(AP)).includes('Język aplikacji'), 'puede elegir la interfaz en el idioma meta (polaco)');
await AP.p.click('[data-a="picker"]');
ok(JSON.stringify(await AP.p.$$eval('.pi[data-a="pick"]', b => b.map(x => x.dataset.v))) === JSON.stringify(['learn:pl', 'teach:tico']) && !!(await AP.p.$('.pi[data-a="home"]')), 'el selector lista solo sus cursos e Inicio');
await AP.p.click('.pi[data-v="teach:tico"]'); await AP.p.waitForTimeout(100);
ok(await AP.p.evaluate(() => __pb.lang()) === 'es' && (await txt(AP)).includes('Enseñar español'), 'enseñando español: interfaz en la lengua del tutor (español)');
await AP.p.click('nav [data-k="profile"]');
ok(!(await AP.p.$('[data-a="ui"]')) && (await txt(AP)).includes('Al enseñar, la app va en tu idioma.'), 'enseñando no se cambia el idioma');
ok(!!(await AP.p.$('[data-a="setup"]')), 'Aarón (admin) ve «Repo de datos y enlaces»');
await AP.p.click('[data-a="size"]'); await AP.p.waitForTimeout(250);
ok((await AP.p.textContent('#size')).includes('1,5 MB'), 'muestra el tamaño aproximado del repo de datos');
await AP.p.screenshot({ path: join(ROOT, 'shots/f0_perfil_aaron.png'), fullPage: true });
await KP.p.click('[data-a="pick"][data-v="learn:tico"]'); await KP.p.waitForTimeout(100);
ok(await KP.p.evaluate(() => __pb.lang()) === 'pl', 'Karolina aprendiendo español: interfaz en polaco por defecto');
await KP.p.click('nav [data-k="profile"]'); await KP.p.click('[data-a="ui"][data-v="es"]');
ok(await KP.p.evaluate(() => __pb.lang()) === 'es', 'Karolina puede pasar la interfaz a español (inmersión)');
ok(!(await KP.p.$('[data-a="setup"]')), 'Karolina no ve la administración del repo');
await KP.p.click('[data-a="picker"]'); await KP.p.click('.pi[data-v="teach:pl"]'); await KP.p.waitForTimeout(100);
ok(await KP.p.evaluate(() => __pb.lang()) === 'pl', 'Karolina enseñando polaco: interfaz en polaco');
await KP.p.screenshot({ path: join(ROOT, 'shots/f0_ensenar_karolina.png') });

/* ---- 7. Aarón en la PC: progreso entre sus dispositivos, resumen para el otro */
const APC = await device('aaron-pc', B + '#' + codeA, PC);
await APC.p.waitForTimeout(700);
ok(JSON.stringify(await tiles(APC)) === JSON.stringify(['learn:pl', 'teach:tico']), 'en la PC, Aarón ve sus mismas opciones');
await APC.p.screenshot({ path: join(ROOT, 'shots/f0_inicio_pc.png') });
await sync(AP);
ok(Object.keys(J('users/aaron/progress.json').devs).length === 2, 'progress.json registra los 2 dispositivos de Aarón');
await AP.p.evaluate(() => { const S = JSON.parse(JSON.stringify(__pb.S())); const d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); S.log[d] = { v: 3, xp: 15 }; S.courses.pl = { cards: { 'pl:1': { b: 1, t: 100 } }, fav: { 'pl:1': { f: 1, t: 100 } }, hid: {}, ed: {} }; __pb.setS(S); });
await APC.p.evaluate(() => { const S = JSON.parse(JSON.stringify(__pb.S())); S.courses.pl = { cards: { 'pl:1': { b: 2, t: 200 }, 'pl:2': { b: 1, t: 150 } }, fav: {}, hid: {}, ed: {} }; __pb.setS(S); });
const putsBefore = puts; await AP.p.waitForTimeout(1500);
ok(puts === putsBefore && await AP.p.evaluate(() => PBSync.DEBOUNCE === 20000), 'los cambios se agrupan: no sube nada antes de 20 s');
await sync(AP); await sync(APC); await sync(AP);
const rp = J('users/aaron/progress.json');
ok(rp.courses.pl.cards['pl:1'].b === 2 && rp.courses.pl.cards['pl:2'] && rp.courses.pl.fav['pl:1'], 'fusión: gana la tarjeta más nueva y se conservan favoritas');
ok(await AP.p.evaluate(() => __pb.S().courses.pl.cards['pl:1'].b === 2) && await APC.p.evaluate(() => !!__pb.S().courses.pl.fav['pl:1']), 'los dos dispositivos de Aarón quedan iguales');
ok(Object.keys(rp.logs).length === 2, 'registros: uno por dispositivo');
const sum = J('users/aaron/summary.json');
ok(sum.streak === 1 && sum.today === true && sum.xpWeek === 15 && sum.p === 'aaron', 'summary.json de Aarón: racha 1, practicó hoy, 15 XP en la semana');
ok(!('courses' in sum) && !('logs' in sum), 'el resumen no comparte nada más que el resumen');
await sync(KP);
ok(await KP.p.evaluate(() => { const p = __pb.PEERS(); return p.aaron && p.aaron.streak === 1; }), 'Karolina recibe el resumen de Aarón');

/* ---- 8. lecturas condicionales (ETag), 409 y sin conexión */
const n0 = await KP.p.evaluate(() => PBSync.state.n304);
await sync(KP);
ok((await KP.p.evaluate(() => PBSync.state.n304)) - n0 >= 3, 'sin cambios: perfiles, progreso y resumen del otro responden 304 (no se descargan)');
await AP.p.evaluate(() => { const S = JSON.parse(JSON.stringify(__pb.S())); S.courses.pl.cards['pl:3'] = { b: 1, t: 300 }; __pb.setS(S); });
force409 = 1; await sync(AP);
ok(!!J('users/aaron/progress.json').courses.pl.cards['pl:3'] && await AP.p.evaluate(() => !PBSync.state.err), '409: vuelve a leer, fusiona y reintenta');
offline = true;
await AP.p.evaluate(() => { const S = JSON.parse(JSON.stringify(__pb.S())); S.courses.pl.cards['pl:4'] = { b: 1, t: 400 }; __pb.setS(S); });
await sync(AP);
ok(await AP.p.evaluate(() => PBSync.state.err === 'offline') && !!(await AP.p.$('.chip.sy.off')), 'sin conexión: estado «offline» sin romper la app');
offline = false; await sync(AP);
ok(!!J('users/aaron/progress.json').courses.pl.cards['pl:4'], 'al volver la conexión, sube lo pendiente');

/* ---- 9. cambiar el token (si se filtra un enlace) */
await AP.p.click('nav [data-k="profile"]'); await AP.p.click('[data-a="setup"]');
ok(!(await AP.p.$('#snk')), 'con el repo ya preparado no se piden los nombres otra vez');
await AP.p.fill('#stok', 'TOKEN2'); await AP.p.click('#sgo'); await AP.p.waitForTimeout(900);
await AP.p.waitForFunction(() => { const i = document.getElementById('lk_karolina'); return i && PBSync.readCode(i.value).t === 'TOKEN2' && PBSync.conf().token === 'TOKEN2'; }, null, { timeout: 8000 }).catch(() => {});
const linkK2 = await AP.p.inputValue('#lk_karolina').catch(() => '');
ok(await AP.p.evaluate(l => PBSync.readCode(l).t === 'TOKEN2' && PBSync.conf().token === 'TOKEN2', linkK2), 'token nuevo: enlaces nuevos y este dispositivo pasa al token nuevo');
ok((await AP.p.textContent('#sdone')).includes('0 archivos creados'), 'al cambiar el token no se crea ni se pisa nada');
await AP.p.click('[data-a="close"].btn');

/* ---- 10. desconectar */
await APC.p.click('nav [data-k="profile"]').catch(() => {});
await APC.p.evaluate(() => { __pb.L().mode = 'learn:pl'; __pb.render(); });
await APC.p.click('nav [data-k="profile"]'); await APC.p.click('[data-a="out"]'); await APC.p.click('[data-a="outyes"]'); await APC.p.waitForTimeout(100);
ok((await txt(APC)).includes('Bienvenido a Puente Box') && await APC.p.evaluate(() => PBSync.conf() === null), 'desconectar vuelve a la bienvenida');
await APC.ctx.close();

/* ---- 10b. el mismo navegador con los dos enlaces, y dos pestañas del mismo perfil */
{
  const ctx = await br.newContext({ viewport: PC, serviceWorkers: 'block' }); await fakeGitHub(ctx);
  const t1 = await ctx.newPage(); t1.on('pageerror', e => errs.push('pestaña1: ' + e.message));
  await t1.goto(B + '#' + codeA); await t1.waitForTimeout(700);
  await t1.evaluate(() => { const S = JSON.parse(JSON.stringify(__pb.S())); S.courses.pl = { cards: { 'pl:99': { b: 3, t: 999 } }, fav: {}, hid: {}, ed: {} }; __pb.setS(S); });
  await t1.evaluate(() => PBSync.run('test'));
  const devA = await t1.evaluate(() => __pb.S().dev);
  const t2 = await ctx.newPage(); t2.on('pageerror', e => errs.push('pestaña2: ' + e.message));
  await t2.goto(B + '#' + codeK); await t2.waitForTimeout(900);
  const rk = J('users/karolina/progress.json');
  ok(!(rk.courses.pl && rk.courses.pl.cards['pl:99']) && !rk.devs[devA] && !rk.logs[devA], 'abrir el enlace de Karolina en el navegador de Aarón no pasa su progreso ni su dispositivo al de ella');
  ok(await t2.evaluate(() => __pb.me().id === 'karolina' && __pb.S().p === 'karolina'), 'ese navegador queda como Karolina, con progreso propio');
  await t1.waitForTimeout(600);
  ok(await t1.evaluate(() => __pb.me() && __pb.me().id === 'karolina'), 'la otra pestaña se recarga y ya no escribe como Aarón');
  // dos pestañas del mismo perfil: la sincronización se estabiliza (no hay commits sin fin)
  await t1.reload(); await t1.waitForTimeout(500); await t2.reload(); await t2.waitForTimeout(500);
  for (let i = 0; i < 2; i++) { await t1.evaluate(() => PBSync.run('test')); await t2.evaluate(() => PBSync.run('test')); }
  const p0 = puts;
  for (let i = 0; i < 3; i++) { await t1.evaluate(() => PBSync.run('test')); await t2.evaluate(() => PBSync.run('test')); }
  ok(puts === p0, 'dos pestañas abiertas del mismo perfil no generan escrituras sin fin');
  await ctx.close();
}

/* ---- 11. monkey: clics al azar en teléfono, PC y horizontal */
for (const [nm, vp] of [['teléfono', PHONE], ['PC', PC], ['horizontal', LAND]]) {
  const d = await device('monkey-' + nm, B + '#' + codeK, vp); await d.p.waitForTimeout(600);
  await d.p.evaluate(() => { window.confirm = () => false; });
  for (let i = 0; i < 120; i++) {
    const els = await d.p.$$('[data-a]:not([data-a="out"]):not([data-a="outyes"]):not([data-a="install"])');
    if (!els.length) break;
    await els[Math.floor(Math.random() * els.length)].click({ timeout: 500 }).catch(() => {});
    if (i % 40 === 0) await d.p.keyboard.press('Escape');
  }
  ok(await d.p.evaluate(() => !!document.querySelector('.top')), 'monkey (' + nm + '): 250 clics sin errores');
  await d.ctx.close();
}
await AP.ctx.close(); await KP.ctx.close();

/* ---- 12. PWA: manifiesto, íconos y uso sin conexión con el service worker */
const SWD = await device('sin-conexión', B, PHONE, true);
const man = await SWD.p.evaluate(async () => { const r = await fetch('manifest.webmanifest'); return r.ok ? r.json() : null; });
ok(man && man.name === 'Puente Box' && man.icons.length === 3 && man.display === 'standalone', 'manifiesto válido');
const icons = await SWD.p.evaluate(async () => (await Promise.all(['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'].map(u => fetch(u)))).every(r => r.ok));
ok(icons, 'íconos publicados');
await SWD.p.evaluate(() => navigator.serviceWorker.ready); await SWD.p.reload(); await SWD.p.waitForTimeout(500);
await SWD.ctx.setOffline(true); await SWD.p.reload(); await SWD.p.waitForTimeout(500);
ok((await txt(SWD)).includes('Puente Box'), 'sin conexión: la app abre desde la caché del service worker');
await SWD.ctx.close();

await br.close(); srv.kill();
if (errs.length) { console.log('\n' + errs.length + ' error(es):\n' + errs.join('\n')); process.exit(1); }
console.log('\nTodo bien: F0 pasa.');
