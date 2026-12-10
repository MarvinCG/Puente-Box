// Pruebas de la Fase 5: recordatorios con Web Push.
//  A) a quién le toca un aviso (zona horaria, días, hora, uno por día, pausa, meta cumplida, mensajes por rol e idioma, retos);
//  B) envío real con la librería web-push contra un servicio push y un GitHub falsos (y limpieza de suscripciones vencidas);
//  C) la app: claves VAPID generadas en el navegador, activar en el dispositivo, horarios, pausa, iPhone sin instalar;
//  D) el service worker muestra el aviso y abre la app.   Uso: cd tools && node test_f5.mjs   (puertos 8775–8777)
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createServer as createHttps } from 'node:https';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { plan, localNow, mark } from './push.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const PROF = { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } };

/* ---- A. plan */
const at = s => Date.parse(s);   // instantes UTC
const NOW = at('2026-12-07T18:00:00Z');   // lunes: 19:00 en Varsovia, 12:00 en San José
const dayW = localNow('Europe/Warsaw', NOW).day;
const base = () => ({
  profiles: PROF, courses: { pl: { items: { w000: {}, w001: {}, w002: {} } }, tico: { items: { e0: {}, e1: {} } } }, words: { pl: [], tico: [{ tx: 'x' }] },
  push: {
    aaron: { subs: [{ endpoint: 'e1' }], tz: 'America/Costa_Rica', lang: { 'learn:pl': 'es', 'teach:tico': 'es' }, times: { 'learn:pl': { on: true, h: 12, days: [0, 1, 2, 3, 4, 5, 6] }, 'teach:tico': { on: true, h: 12, days: [0] } } },
    karolina: { subs: [{ endpoint: 'e2' }], tz: 'Europe/Warsaw', lang: { 'learn:tico': 'pl', 'teach:pl': 'pl' }, times: { 'learn:tico': { on: true, h: 19, days: [0, 1, 2, 3, 4] }, 'teach:pl': { on: true, h: 8, days: [0] } } } },
  progress: { aaron: { cfg: { goal: 20 }, logs: {}, courses: { pl: { fav: {} } } }, karolina: { cfg: { goal: 20 }, logs: {}, courses: { tico: { fav: { e0: { f: true } } } } } },
  summary: { aaron: { streak: 0, wk: '2026-W50', met: [false] }, karolina: { streak: 5, wk: '2026-W50', met: [false] } },
  asks: { pl: [], tico: [{ id: 'q', a: null }] }, voice: { pl: { w000: {} }, tico: {} }, challenges: [], state: { sent: {}, ch: {} }
});
ok(localNow('Europe/Warsaw', NOW).h === 19 && localNow('America/Costa_Rica', NOW).h === 12 && localNow('America/Costa_Rica', NOW).wd === 0, 'hora local por zona: 19 h en Varsovia y 12 h en San José (lunes)');
ok(localNow('Europe/Warsaw', at('2026-07-06T17:00:00Z')).h === 19, 'horario de verano en Polonia (UTC+2)');
let d = base(), out = plan(d, NOW);
const msg = p => out.filter(x => x.p === p).map(x => x.body);
ok(msg('karolina').length === 1 && msg('karolina')[0] === 'Twoja seria 5 dni jest zagrożona: krótka lekcja ją uratuje.', 'Karolina a sus 19 h: «racha en riesgo», en polaco');
ok(msg('aaron').length === 2 && msg('aaron').includes('Hoy toca un ratito de polaco.') && msg('aaron').includes('Una pregunta sin responder.'), 'Aarón a sus 12 h: aprender polaco y «una pregunta sin responder» como tutor');
out.forEach(n => mark(d.state, n.mark));
ok(plan(d, NOW + 20 * 6e4).length === 0, 'un aviso por día como máximo por curso');
d = base(); d.progress.karolina.logs = { x: { [dayW]: { xp: 25 } } }; ok(!plan(d, NOW).some(x => x.p === 'karolina' && x.tag === 'learn:tico'), 'si ya cumplió la meta, no se avisa');
d = base(); d.progress.karolina.logs = { x: { [dayW]: { xp: 8 } } }; ok(plan(d, NOW).find(x => x.p === 'karolina').body === 'Do dzisiejszego celu brakuje ci 12 XP.', '«te faltan N XP para tu meta»');
d = base(); d.summary.aaron = { streak: 0, wk: '2026-W50', met: [true, true] }; d.progress.karolina.logs = { x: { [dayW]: { xp: 3 } } }; ok(plan(d, NOW).find(x => x.p === 'karolina').body === 'Aarón wyprzedza cię w pojedynku tygodnia.', '«X te pasó en el duelo»');
d = base(); d.push.karolina.pause = true; ok(!plan(d, NOW).some(x => x.p === 'karolina'), 'en pausa no llega nada');
d = base(); ok(!plan(d, at('2026-12-12T18:00:00Z')).some(x => x.p === 'karolina'), 'solo los días elegidos (sábado no)');
d = base(); d.asks.tico = []; const tv = plan(d, NOW).find(x => x.tag === 'teach:tico'); ok(tv && tv.body === 'Tu estudiante marcó 1 favorita sin grabar.', 'tutor: «tu estudiante marcó 1 favorita sin grabar» (en singular) antes que «sin voz»');
d = base(); d.asks.tico = []; d.progress.karolina.courses.tico.fav = {}; ok(plan(d, NOW).find(x => x.tag === 'teach:tico').body === '3 frases sin voz.', 'tutor: «N frases sin voz» (incluye las frases del tutor)');
/* singular y plural en los avisos (antes: «Tu racha de 1 días», «marcó 1 favoritas», «1 frases sin voz») */
d = base(); d.asks.tico = []; d.progress.karolina.courses.tico.fav = {}; d.courses.tico.items = { e0: {} }; d.words.tico = []; ok(plan(d, NOW).find(x => x.tag === 'teach:tico').body === '1 frase sin voz.', 'tutor: «1 frase sin voz» en singular');
d = base(); d.summary.aaron = { streak: 1, wk: '2026-W50', met: [true] }; ok(plan(d, NOW).find(x => x.p === 'aaron' && x.tag === 'learn:pl').body === 'Tu racha de 1 día está en riesgo: una lección corta la salva.', '«tu racha de 1 día» en singular');
d = base(); d.summary.karolina.streak = 1; ok(plan(d, NOW).find(x => x.p === 'karolina' && x.tag === 'learn:tico').body === 'Twoja seria jest zagrożona: krótka lekcja ją uratuje.', 'polaco: con 1 día, sin número');
d = base(); d.push.karolina.times['teach:pl'] = { on: true, h: 19, days: [0] }; d.progress.aaron.courses.pl.fav = { w001: { f: true }, w002: { f: true } }; d.voice.pl = {};
ok(plan(d, NOW).find(x => x.p === 'karolina' && x.tag === 'teach:pl').body === 'Ulubione zwroty ucznia bez nagrania: 2.', 'polaco: favoritas sin grabar como «etiqueta: n» (antes «zaznaczył 2 ulubionych», mal en polaco)');
/* racha en riesgo solo si todavía existe: el resumen es de cuando abrió la app por última vez */
const dK = localNow('Europe/Warsaw', NOW).day;
d = base(); d.summary.karolina = { streak: 5, day: dK - 3, today: true, frz: 0, tz: 'Europe/Warsaw', wk: '2026-W50', met: [false] };
ok(!/zagrożona/.test(plan(d, NOW).find(x => x.p === 'karolina' && x.tag === 'learn:tico').body), 'una racha que ya se perdió (faltó dos días sin protector) no se avisa como «en riesgo»');
d.summary.karolina.frz = 2; ok(/seria 5 dni jest zagrożona/.test(plan(d, NOW).find(x => x.p === 'karolina' && x.tag === 'learn:tico').body), 'con protectores que la cubren, sí sigue en riesgo');
d = base(); d.summary.karolina = { streak: 5, day: dK - 1, today: true, tz: 'Europe/Warsaw', wk: '2026-W50', met: [false] }; ok(/seria 5 dni/.test(plan(d, NOW).find(x => x.p === 'karolina' && x.tag === 'learn:tico').body), 'practicó ayer: la racha está en riesgo hoy');
d = base(); d.push.karolina.tz = 'Mal/Zona'; let okTz = true; try { plan(d, NOW); } catch (e) { okTz = false; } ok(okTz && plan(d, NOW).some(x => x.p === 'aaron'), 'una zona horaria rota en un perfil no tumba los avisos de los demás');
d = base(); d.challenges = [{ id: 'c1', from: 'karolina', to: 'aaron', c: 'pl', kind: 'review', t: NOW - 6e5 }];
let ch = plan(d, at('2026-12-07T15:10:00Z')).filter(x => x.tag === 'ch-c1');
ok(ch.length === 1 && ch[0].body === 'Karolina te retó: repasa hoy', 'los retos se avisan en cuanto se ven, fuera de la hora elegida');
ch.forEach(n => mark(d.state, n.mark)); ok(!plan(d, at('2026-12-07T16:10:00Z')).some(x => x.tag === 'ch-c1'), 'cada reto se avisa una sola vez');

/* ---- B. envío real con web-push contra servicios falsos */
const gh = {}; let ghSha = 0, pushes = [];
const G = (p, v) => { gh[p] = { sha: 's' + (++ghSha), content: Buffer.from(JSON.stringify(v)).toString('base64') }; };
const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
const sub = (ep) => ({ endpoint: ep, keys: { p256dh: ecdh.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') }, dev: 'd', t: 1 });
const vk = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }), jwk = vk.privateKey.export({ format: 'jwk' }), pubRaw = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
G('profiles.json', PROF); G('push/vapid.json', { v: 1, pub: pubRaw });
G('push/karolina.json', { v: 1, subs: [sub('https://127.0.0.1:8776/ok'), sub('https://127.0.0.1:8776/gone')], tz: 'Europe/Warsaw', lang: { 'learn:tico': 'pl' }, times: { 'learn:tico': { on: true, h: localNow('Europe/Warsaw', Date.now()).h, days: [0, 1, 2, 3, 4, 5, 6] } } });
G('users/karolina/summary.json', { streak: 3 }); G('users/karolina/progress.json', { cfg: { goal: 20 }, logs: {} });
const ghSrv = createServer((req, res) => {
  const m = req.url.match(/^\/repos\/me\/data\/contents\/(.+)$/), p = m && decodeURIComponent(m[1]);
  if (req.headers.authorization !== 'Bearer TOK') { res.writeHead(401); return res.end('{}'); }
  if (req.method === 'GET') { if (!gh[p]) { res.writeHead(404); return res.end('{}'); } res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(gh[p])); }
  let b = ''; req.on('data', x => b += x); req.on('end', () => { const j = JSON.parse(b); gh[p] = { sha: 's' + (++ghSha), content: j.content }; res.writeHead(200); res.end(JSON.stringify({ content: { sha: gh[p].sha } })); });
}).listen(8775);
const tmp = mkdtempSync(join(tmpdir(), 'pbpush-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-keyout', join(tmp, 'k.pem'), '-out', join(tmp, 'c.pem'), '-days', '2', '-subj', '/CN=127.0.0.1'], { stdio: 'ignore' });
const pushSrv = createHttps({ key: readFileSync(join(tmp, 'k.pem')), cert: readFileSync(join(tmp, 'c.pem')) }, (req, res) => { let n = 0; req.on('data', x => n += x.length); req.on('end', () => { pushes.push({ url: req.url, auth: req.headers.authorization || '', enc: req.headers['content-encoding'], ttl: req.headers.ttl, n }); res.writeHead(req.url === '/gone' ? 410 : 201); res.end(); }); }).listen(8776);
await new Promise(r => setTimeout(r, 200));
const run = env => new Promise(r => { const c = spawn(process.execPath, [join(ROOT, 'tools', 'push.mjs')], { env: Object.assign({}, process.env, { NODE_TLS_REJECT_UNAUTHORIZED: '0' }, env) }); let o = ''; c.stdout.on('data', x => o += x); c.stderr.on('data', x => o += x); c.on('close', code => r({ code, o })); });
let r = await run({ DATA_TOKEN: '', VAPID_PRIVATE: '' });
ok(r.code === 0 && r.o.includes('Falta el secreto VAPID_PRIVATE'), 'sin el secreto, la tarea termina sin enviar nada');
r = await run({ DATA_TOKEN: 'TOK', VAPID_PRIVATE: jwk.d, DATA_API: 'http://127.0.0.1:8775', DATA_REPO: 'me/data' });
const J = p => JSON.parse(Buffer.from(gh[p].content, 'base64').toString('utf8'));
ok(r.code === 0 && pushes.length === 2, 'envía el aviso a cada dispositivo suscrito (' + r.o.trim() + ')');
ok(pushes.every(p => /^vapid t=/.test(p.auth) && p.enc === 'aes128gcm' && p.n > 0 && p.ttl === '21600'), 'Web Push con VAPID y contenido cifrado (aes128gcm)');
ok(J('push/karolina.json').subs.length === 1 && J('push/karolina.json').subs[0].endpoint.endsWith('/ok'), 'la suscripción vencida (410) se quita');
ok(J('push/state.json').last > 0 && Object.values(J('push/state.json').sent.karolina)[0], 'queda registrado el último envío y el aviso de hoy');
pushes = []; r = await run({ DATA_TOKEN: 'TOK', VAPID_PRIVATE: jwk.d, DATA_API: 'http://127.0.0.1:8775', DATA_REPO: 'me/data' });
ok(pushes.length === 0, 'la siguiente hora ya no repite el aviso del día');
ghSrv.close(); pushSrv.close();
const wf = readFileSync(join(ROOT, 'tools', 'recordatorios-datos.yml'), 'utf8');
ok(/cron: '7 \* \* \* \*'/.test(wf) && wf.includes('github.token') && !wf.includes('secrets.DATA_TOKEN') && wf.includes('secrets.VAPID_PRIVATE') && !/VAPID_PRIVATE: [A-Za-z0-9_-]{20,}/.test(wf) && wf.includes('repository: MarvinCG/Puente-Box'), 'tarea cada hora en el repo de datos: sin DATA_TOKEN, la clave privada solo en Secrets');
ok(!existsSync(join(ROOT, '.github', 'workflows', 'recordatorios.yml')), 'el repo de la app ya no tiene la tarea (no hay envíos dobles)');

/* ---- D. service worker: muestra el aviso y abre la app */
const L = {}, shown = []; let opened = null;
const self = { addEventListener: (n, f) => { L[n] = f; }, registration: { scope: 'https://x/Puente-Box/', showNotification: (t, o) => { shown.push([t, o]); return Promise.resolve(); } }, clients: { matchAll: () => Promise.resolve([]), openWindow: u => { opened = u; return Promise.resolve(); }, claim: () => {} }, skipWaiting: () => {} };
vm.runInNewContext(readFileSync(join(ROOT, 'web', 'sw.js'), 'utf8'), { self, caches: {}, fetch: () => {}, URL, location: { origin: 'https://x' } });
let wait = null; L.push({ data: { json: () => ({ title: 'Puente Box', body: 'Hola', url: './#juntos', tag: 't' }) }, waitUntil: p => { wait = p; } }); await wait;
ok(shown.length === 1 && shown[0][1].body === 'Hola' && shown[0][1].icon, 'el service worker muestra el aviso');
L.notificationclick({ notification: { close() {}, data: { url: './#juntos' } }, waitUntil: p => { wait = p; } }); await wait;
ok(opened === 'https://x/Puente-Box/#juntos', 'al tocarlo, abre la app');

/* ---- C. la app */
const files = {}; let shaN = 0;
const seed = (p, v) => { files[p] = { sha: 's' + (++shaN), content: Buffer.from(JSON.stringify(v)).toString('base64') }; };
const JF = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
seed('profiles.json', PROF); seed('push/state.json', { last: Date.now() - 3600e3 });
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
const srv = spawn('python3', ['-m', 'http.server', '8777', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, ua) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block', userAgent: ua }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.addInitScript(() => {
    window.__subs = 0;
    window.Notification = function () {}; Notification.permission = 'default'; Notification.requestPermission = async () => (Notification.permission = 'granted');
    window.PushManager = function () {};
    const reg = { showNotification: () => Promise.resolve(), pushManager: { subscribe: async o => { window.__subs++; window.__key = o.applicationServerKey; return { toJSON: () => ({ endpoint: 'https://push.example/' + window.__subs, keys: { p256dh: 'P', auth: 'A' } }) }; } } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), register: () => Promise.resolve(reg) } });
  });
  await pg.goto('http://localhost:8777/#' + code(p)); await pg.waitForTimeout(800);
  await pg.click('[data-a="pick"]'); await pg.waitForTimeout(150); await pg.click('nav [data-k="profile"]'); await pg.waitForTimeout(600);
  return { ctx, pg };
}
const Ap = await device('aaron', 'aaron');
ok((await Ap.pg.textContent('#pushcard')).includes('Falta preparar las claves'), 'sin claves VAPID, la app lo dice');
await Ap.pg.click('#pkeys'); await Ap.pg.waitForTimeout(600);
const vj = JF('push/vapid.json'), raw = Buffer.from(vj.pub, 'base64url');
ok(raw.length === 65 && raw[0] === 4, 'la app genera las claves: la pública (P-256) queda en push/vapid.json');
const priv = await Ap.pg.inputValue('#pvpriv');
ok(Buffer.from(priv, 'base64url').length === 32 && !JSON.stringify(files).includes(priv), 'la privada se muestra para copiarla a GitHub Secrets y no se guarda en el repo');
await Ap.pg.evaluate(() => { Push.reload(); __pb.render(); }); await Ap.pg.waitForTimeout(600);
await Ap.pg.click('#pon'); await Ap.pg.waitForTimeout(800);
let pj = JF('push/aaron.json');
ok(pj && pj.subs.length === 1 && pj.subs[0].endpoint && pj.tz && pj.times['learn:pl'] && pj.times['teach:tico'] && pj.lang['learn:pl'] === 'es', 'activar: suscripción, zona horaria, idioma y horario por curso y rol en push/aaron.json');
ok(await Ap.pg.evaluate(() => window.__key && window.__key.length === 65), 'la suscripción usa la clave pública VAPID');
await Ap.pg.click('[data-a="pday"][data-k="learn:pl"][data-i="6"]'); await Ap.pg.waitForTimeout(500);
await Ap.pg.selectOption('[data-ph="learn:pl"]', '7'); await Ap.pg.waitForTimeout(500);
await Ap.pg.click('[data-pk="teach:tico"]'); await Ap.pg.waitForTimeout(500);
await Ap.pg.click('#ppause'); await Ap.pg.waitForTimeout(500);
pj = JF('push/aaron.json');
ok(pj.times['learn:pl'].days.indexOf(6) < 0 && pj.times['learn:pl'].h === 7 && pj.times['teach:tico'].on === false && pj.pause === true, 'días, hora, apagar un curso y pausar se guardan');
await Ap.pg.click('#pon').catch(() => {}); ok(JF('push/aaron.json').subs.length === 1, 'activar dos veces no duplica el dispositivo');
await Ap.ctx.close();
const iP = await device('ipad', 'karolina', 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
const it = await iP.pg.textContent('#pushcard');
ok(it.includes('do ekranu początkowego') && !(await iP.pg.$('#pon')), 'iPad sin la app instalada: explica cómo instalarla antes de pedir el permiso (en polaco)');
await iP.ctx.close(); await br.close(); srv.kill();
if (errs.length) { console.log('\n' + errs.length + ' error(es):\n' + errs.join('\n')); process.exit(1); }
console.log('\nTodo bien: F5 pasa.');
