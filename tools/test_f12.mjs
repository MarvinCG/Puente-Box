// Recordatorios sin mezclar: los avisos de Aarón solo a los navegadores de Aarón y los de Karolina solo a los suyos,
// aunque un navegador haya sido de los dos.   Uso: cd tools && node test_f12.mjs (puerto 8785)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { dedupe } from './push.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };

/* ---- A. el envío: un navegador repetido en dos perfiles queda solo en el más reciente */
const dr = dedupe({ aaron: { subs: [{ endpoint: 'E1', t: 1 }, { endpoint: 'A', t: 5 }] }, karolina: { subs: [{ endpoint: 'E1', t: 9 }, { endpoint: 'K', t: 2 }] } });
ok(JSON.stringify(dr) === '{"aaron":["E1"]}', 'repetido en los dos perfiles: se queda solo en el más reciente (Karolina) ' + JSON.stringify(dr));
ok(Object.keys(dedupe({ aaron: { subs: [{ endpoint: 'A', t: 1 }] }, karolina: { subs: [{ endpoint: 'K', t: 1 }] } })).length === 0, 'sin repetidos no se toca nada');
const src = readFileSync(join(ROOT, 'tools/push.mjs'), 'utf8');
ok(/JSON\.stringify\(\{ p: n\.p,/.test(src) && /for \(const s of d\.push\[n\.p\]\.subs\)/.test(src), 'cada aviso lleva para quién es y se envía solo a los navegadores de ese perfil');

/* ---- B. el service worker: solo muestra lo del perfil conectado en ese navegador */
async function sw(me, payload) {
  const L = {}, shown = [];
  const self = { addEventListener: (n, f) => { L[n] = f; }, registration: { scope: 'https://x/Puente-Box/', showNotification: (t, o) => { shown.push([t, o]); return Promise.resolve(); } }, clients: { matchAll: () => Promise.resolve([]), claim: () => Promise.resolve() }, skipWaiting: () => {} };
  const caches = me === undefined ? {} : { open: async () => ({ match: async k => k === '__me' && me ? { text: async () => me } : undefined }) };
  vm.runInNewContext(readFileSync(join(ROOT, 'web/sw.js'), 'utf8'), { self, caches, fetch: () => {}, URL, location: { origin: 'https://x' }, Response: class {} });
  let w = null; L.push({ data: { json: () => payload }, waitUntil: p => { w = p; } }); await w; return shown.length;
}
ok(await sw('karolina', { p: 'karolina', title: 'Puente Box', body: 'Seria' }) === 1, 'navegador de Karolina: muestra el aviso de Karolina');
ok(await sw('karolina', { p: 'aaron', title: 'Puente Box', body: 'Racha' }) === 0, 'navegador de Karolina: NO muestra un aviso de Aarón');
ok(await sw(null, { p: 'aaron', body: 'x' }) === 1 && await sw(undefined, { p: 'aaron', body: 'x' }) === 1, 'si no sabe de quién es el navegador (o no hay caché), lo muestra: el envío ya filtra');

/* ---- C. en la app: el mismo navegador pasa de Aarón a Karolina */
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('push/vapid.json', { v: 1, pub: Buffer.alloc(65, 4).toString('base64url') });
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8785', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
/* un navegador con su propia suscripción push (la misma URL mientras no se cancele, como en la realidad) */
async function browser(name) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.addInitScript(n => {
    window.Notification = function () {}; Notification.permission = 'granted'; Notification.requestPermission = async () => 'granted'; window.PushManager = function () {};
    const get = () => localStorage.getItem('mock.sub'), mk = ep => ({ toJSON: () => ({ endpoint: ep, keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { localStorage.removeItem('mock.sub'); localStorage.setItem('mock.unsub', String(1 + Number(localStorage.getItem('mock.unsub') || 0))); return true; } });
    const reg = { showNotification: () => Promise.resolve(), pushManager: { getSubscription: async () => get() ? mk(get()) : null, subscribe: async () => { if (!get()) localStorage.setItem('mock.sub', 'https://push.example/' + n + '/' + Date.now()); return mk(get()); } } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), register: () => Promise.resolve(reg), getRegistration: () => Promise.resolve(reg) } });
  }, name);
  return { ctx, pg };
}
const open = async (pg, p, mode) => { await pg.goto('http://localhost:8785/?' + p + '#' + code(p)); await pg.waitForTimeout(1100); await pg.evaluate(m => { __pb.L().mode = m; __pb.render(); }, mode); await pg.waitForTimeout(150); };
const activate = async pg => { await pg.evaluate(() => Learn.A.ltab({ k: 'profile' })); await pg.waitForTimeout(400); await pg.click('[data-a="pon"]'); await pg.waitForTimeout(700); };
const eps = p => ((J(`push/${p}.json`) || {}).subs || []).map(s => s.endpoint);

const PC = await browser('pc');
await open(PC.pg, 'aaron', 'learn:pl'); await activate(PC.pg);
const ep1 = await PC.pg.evaluate(() => localStorage.getItem('mock.sub'));
ok(eps('aaron').includes(ep1) && !eps('karolina').includes(ep1), 'la PC se suscribe como Aarón: está solo en push/aaron.json');
ok(await PC.pg.evaluate(async () => { const r = await (await caches.open('pb-meta')).match('__me'); return r && await r.text(); }) === 'aaron', 'el navegador anota que es de Aarón (para el service worker)');
/* la misma PC abre el enlace de Karolina */
await open(PC.pg, 'karolina', 'learn:tico'); await PC.pg.waitForTimeout(600);
ok(!eps('aaron').includes(ep1), 'al cambiar a Karolina, la PC sale de los avisos de Aarón');
ok(await PC.pg.evaluate(() => !localStorage.getItem('mock.sub') && localStorage.getItem('mock.unsub') === '1'), 'y su suscripción se cancela en el navegador');
ok(await PC.pg.evaluate(async () => !(await (await caches.open('pb-meta')).match('__me'))) , 'ya no se anota como de Aarón');
await activate(PC.pg);
const ep2 = await PC.pg.evaluate(() => localStorage.getItem('mock.sub'));
ok(eps('karolina').includes(ep2) && !eps('aaron').includes(ep2), 'Karolina activa en esa PC: queda solo en push/karolina.json');
/* datos viejos: el mismo navegador quedó en los dos archivos (antes de este arreglo) */
const T = await browser('tablet');
await open(T.pg, 'karolina', 'learn:tico');
const legacy = 'https://push.example/legado';
await T.pg.evaluate(ep => localStorage.setItem('mock.sub', ep), legacy);
seed('push/aaron.json', Object.assign(J('push/aaron.json') || { v: 1, times: {} }, { subs: (J('push/aaron.json').subs || []).concat([{ endpoint: legacy, keys: {}, dev: 'dX', n: 'iPad', t: 1 }]) }));
await activate(T.pg);
ok(eps('karolina').includes(legacy) && !eps('aaron').includes(legacy), 'si un navegador seguía en el archivo de Aarón, al activarlo Karolina se borra de ahí');
/* salir */
await T.pg.evaluate(() => { const b = document.querySelector('[data-a="out"]'); if (b) b.click(); }); await T.pg.waitForTimeout(150);
await T.pg.evaluate(() => { const b = document.querySelector('[data-a="outyes"]'); if (b) b.click(); }); await T.pg.waitForTimeout(800);
ok(!eps('karolina').includes(legacy), '«Salir» también lo quita de los avisos de Karolina');
/* el envío real con estos archivos: cada aviso solo a su perfil */
const both = dedupe({ aaron: J('push/aaron.json'), karolina: J('push/karolina.json') });
ok(Object.keys(both).length === 0, 'al final, ningún navegador está en los dos perfiles');
/* ---- D. activar con un toque desde la pantalla principal */
const N = await browser('nuevo');
await open(N.pg, 'aaron', null); await N.pg.waitForTimeout(600); await N.pg.evaluate(() => __pb.render()); await N.pg.waitForTimeout(300);
ok(await N.pg.$('#pbn') !== null && /Activo los recordatorios/.test(await N.pg.textContent('#pbn')), 'el inicio ofrece activar los recordatorios en este dispositivo');
await N.pg.evaluate(() => { __pb.L().mode = 'learn:pl'; __pb.render(); }); await N.pg.waitForTimeout(150);
ok(await N.pg.$('#main > #pbn') !== null, 'también arriba en la ruta');
await N.pg.evaluate(() => { const L = Learn.lessons('pl').find(l => l.kind === 'learn'); Learn.startLesson('pl', L.id); __pb.render(); });
ok(await N.pg.$('#pbn') === null, 'nunca dentro de una lección');
await N.pg.evaluate(() => { Learn.LV.sess = null; __pb.render(); });
await N.pg.click('#pbnon'); await N.pg.waitForTimeout(800);
const epN = await N.pg.evaluate(() => localStorage.getItem('mock.sub'));
ok(epN && eps('aaron').includes(epN) && !eps('karolina').includes(epN), 'un toque en «Activar»: suscrito como Aarón, con los horarios por defecto');
ok(await N.pg.$('#pbn') === null, 'y el aviso desaparece');
const tm = (J('push/aaron.json') || {}).times || {};
ok(tm['learn:pl'] && tm['learn:pl'].on && tm['teach:tico'] && tm['teach:tico'].on, 'quedan activos los dos modos de Aarón (aprender polaco y enseñar tico)');
const M = await browser('otro');
await open(M.pg, 'karolina', null); await M.pg.waitForTimeout(600); await M.pg.evaluate(() => __pb.render()); await M.pg.waitForTimeout(300);
ok(/Włączyć przypomnienia/.test(await M.pg.textContent('#pbn')), 'Karolina lo ve en polaco');
await M.pg.click('[data-a="pask"]');
ok(await M.pg.$('#pbn') === null && await M.pg.evaluate(() => !!__pb.L().pushAsk), '«Nie teraz» lo oculta en este dispositivo (sigue en Perfil)');
const I = await br.newContext({ viewport: { width: 820, height: 1180 }, serviceWorkers: 'block', userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }); await fake(I);
const ip = await I.newPage(); await ip.goto('http://localhost:8785/?i#' + code('aaron')); await ip.waitForTimeout(1500); await ip.evaluate(() => __pb.render()); await ip.waitForTimeout(300);
ok(/pantalla de inicio/.test(await ip.textContent('#pbn').catch(() => '')) && await ip.$('#pbnon') === null, 'en el iPad desde Safari explica cómo instalarla, sin pedir permiso');
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien.');
process.exit(errs.length ? 1 : 0);
