// Reloj simulado: tres semanas, día por día, con Aarón en Costa Rica (UTC−6) y Karolina en Varsovia (UTC+1 / UTC+2).
// Cuatro tramos: diciembre (semanas 50–52), fin de año (2026 tiene semana 53: 52, 53 y 2027-W01), el cambio al horario
// de verano en Polonia (28 mar 2027) y la vuelta al de invierno (31 oct 2027).
// Practican a distintas horas (de mañana y de noche, así a veces ya es otro día para el otro), se saltan días, ganan y
// usan protectores de racha, y cierran tres duelos. En cada momento:
// - la racha de cada uno es la que debe ser (calculada a mano con las reglas: protector cada 7 días, máximo 2);
// - lo que el otro ve (racha y «hoy ya practicó») es igual a lo que ve la persona en su propio dispositivo;
// - el duelo de cada semana se guarda una sola vez y con el ganador correcto.
// Uso: cd tools && node test_f22.mjs (puerto 8798)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
let files = {}, shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
function freshRepo() { files = {}; seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } }); }
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') { if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' }); const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' }); return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }); }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8798', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const H = 36e5;
/* desfase de una zona en un instante, y el instante UTC de una hora local (con el horario de verano que corresponda) */
function tzOff(tz, t) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(t / 1000) * 1000; }
function localAt(tz, day0, i, hour) { const wall = day0 + i * 864e5 + hour * H; let t = wall; for (let k = 0; k < 3; k++) t = wall - tzOff(tz, t); return t; }
async function device(name, p, tz, t0) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block', timezoneId: tz }); await fake(ctx);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.clock.install({ time: t0 });
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); window.__fastRetry = 1; });
  await pg.goto('http://localhost:8798/#' + code(p)); await pg.clock.runFor(1500); await pg.waitForTimeout(600);
  return pg;
}
/* con el reloj falso, los temporizadores corren solo si se adelanta: se adelanta de a poco hasta que termina */
async function sync(pg) {
  await pg.evaluate(() => { window.__sd = false; PBSync.run('sim').then(() => { window.__sd = true; }, () => { window.__sd = true; }); });
  for (let i = 0; i < 200; i++) { if (await pg.evaluate(() => window.__sd)) { await pg.clock.runFor(200); return; } await pg.clock.runFor(250); await pg.waitForTimeout(25); }
  errs.push('una sincronización no terminó');
}
async function lesson(pg, c, i) {
  await pg.evaluate(([c, i]) => { __pb.L().mode = 'learn:' + c; Learn.LV.sess = null; Learn.LV.sheet = null; Learn.LV.tab = 'path'; __pb.render();
    const L = Learn.lessons(c).filter(l => l.kind === 'learn')[i % 12]; Learn.startLesson(c, L.id); const s = Learn.LV.sess; let g = 0;
    while (!s.end && g++ < 400) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
    Learn.A.lend(); Learn.A.lend(); }, [c, i]);
}
const own = pg => pg.evaluate(() => ({ streak: Learn.streak(), today: Learn.activeToday(), frz: (__pb.S().frz || {}).n || 0, x: Learn.extra() }));
const view = (pg, p) => pg.evaluate(p => { const s = __pb.PEERS()[p]; return s ? Object.assign(Social.peerState(s), { wk: s.wk, met: s.met, xpw: s.xpw }) : null; }, p);

const SCENARIOS = [
  { name: 'diciembre', day0: Date.UTC(2026, 11, 7), wk: ['2026-W50', '2026-W51', '2026-W52'], lbl: ['7 dic', '14 dic', '21 dic'] },
  { name: 'fin de año', day0: Date.UTC(2026, 11, 21), wk: ['2026-W52', '2026-W53', '2027-W01'], lbl: ['21 dic', '28 dic', '4 ene'] },
  { name: 'horario de verano', day0: Date.UTC(2027, 2, 22), wk: ['2027-W12', '2027-W13', '2027-W14'], lbl: ['22 mar', '29 mar', '5 abr'] },
  { name: 'horario de invierno', day0: Date.UTC(2027, 9, 25), wk: ['2027-W43', '2027-W44', '2027-W45'], lbl: ['25 oct', '1 nov', '8 nov'] }
];
for (const SC of (process.env.F22 ? SCENARIOS.filter(x => x.name === process.env.F22) : SCENARIOS)) {
  freshRepo(); const DAY0 = SC.day0;
  /* quién practica qué día (día local de cada uno, 0 = lunes 7) y a qué hora local */
  const A_SKIP = new Set([7, 11, 12]), K_SKIP = new Set([9]);
  const ev = [];
  for (let i = 0; i <= 21; i++) {
    const night = i % 2 === 1;
    ev.push({ who: 'A', day: i, at: localAt('America/Costa_Rica', DAY0, i, night ? 22.5 : 7), practice: i <= 20 && !A_SKIP.has(i) });
    ev.push({ who: 'K', day: i, at: localAt('Europe/Warsaw', DAY0, i, night ? 23.5 : 8), practice: i <= 20 && !K_SKIP.has(i) });
  }
  ev.sort((a, b) => a.at - b.at);
  /* lo esperado, a mano: A practica 0–6 (gana un protector), falta el 7 (lo usa), 8–10, falta 11 y 12 (sin protector:
     se corta), 13–20 (al 7.º día gana otro). K practica todo menos el 9 (usa el que ganó el día 6) y gana en el 13 y el 20. */
  const EXP = {
    A: { 6: [7, 1], 7: [7, 1], 8: [9, 0], 10: [11, 0], 11: [11, 0], 12: [0, 0], 13: [1, 0], 19: [7, 1], 20: [8, 1] },
    K: { 6: [7, 1], 9: [9, 1], 10: [11, 0], 13: [14, 1], 20: [21, 2] }
  };
  const PA = await device('A', 'aaron', 'America/Costa_Rica', ev[0].at), PK = await device('K', 'karolina', 'Europe/Warsaw', ev[0].at);
  const P = { A: PA, K: PK }, C = { A: 'pl', K: 'tico' }, ID = { A: 'aaron', K: 'karolina' };
  let bad = 0;
  for (const e of ev) {
    for (const pg of [PA, PK]) { await pg.clock.setSystemTime(e.at); await pg.evaluate(() => __pb.dayTick()); }
    const me = P[e.who], other = e.who === 'A' ? PK : PA, o = e.who === 'A' ? 'K' : 'A';
    if (e.practice) await lesson(me, C[e.who], e.day);
    await sync(me); await sync(other); await sync(me);
    const m = await own(me), mo = await own(other), vm = await view(other, ID[e.who]), vo = await view(me, ID[o]);
    const when = `[${SC.name}] ${e.who} día ${e.day} ${new Date(e.at).toISOString().slice(0, 16)} UTC`;
    /* lo que ve el otro = lo que ve la persona en su dispositivo */
    if (!vm || vm.streak !== m.streak || vm.today !== m.today) { bad++; ok(false, `${when}: el otro ve la racha de ${e.who} igual (${JSON.stringify({ propio: [m.streak, m.today], otro: vm && [vm.streak, vm.today] })})`); }
    if (!vo || vo.streak !== mo.streak || vo.today !== mo.today) { bad++; ok(false, `${when}: ${e.who} ve la racha de ${o} igual (${JSON.stringify({ propio: [mo.streak, mo.today], visto: vo && [vo.streak, vo.today] })})`); }
    /* el duelo de esta semana: los días cumplidos y la XP que ve el otro son los propios */
    if (vm && vm.wk === m.x.wk && (JSON.stringify(vm.met) !== JSON.stringify(m.x.met) || vm.xpw !== m.x.xpw)) { bad++; ok(false, `${when}: el duelo que ve el otro coincide (${JSON.stringify({ propio: [m.x.met, m.x.xpw], otro: [vm.met, vm.xpw] })})`); }
    const x = EXP[e.who][e.day];
    if (x) ok(m.streak === x[0] && m.frz === x[1], `${when}: racha ${m.streak} y protectores ${m.frz} (esperado ${x[0]} y ${x[1]})`);
  }
  ok(!bad, `[${SC.name}] en los ${ev.length} momentos, cada uno ve la racha, el «hoy» y el duelo del otro igual que el otro en su dispositivo`);
  /* duelos: uno por semana, con el ganador correcto */
  const duels = (J('social/duels.json') || { items: [] }).items;
  for (const [wk, exp] of [[SC.wk[0], null], [SC.wk[1], 'karolina'], [SC.wk[2], null]]) {
    const ds = duels.filter(d => d.id === wk);
    const d = ds[0], ra = d && d.r.aaron, rk = d && d.r.karolina;
    const w = !d ? null : ra.days !== rk.days ? (ra.days > rk.days ? 'aaron' : 'karolina') : ra.xp !== rk.xp ? (ra.xp > rk.xp ? 'aaron' : 'karolina') : null;
    ok(ds.length === 1 && d.w === w && (exp === null || d.w === exp), `[${SC.name}] duelo ${wk}: guardado una vez, gana ${d && d.w} (${JSON.stringify(d && d.r)})`);
  }
  const w51 = duels.find(d => d.id === SC.wk[1]);
  ok(w51 && w51.r.aaron.days === 4 && w51.r.karolina.days === 6, `[${SC.name}] semana 2 (${SC.wk[1]}): Aarón cumplió 4 días y Karolina 6 (` + JSON.stringify(w51 && w51.r) + ')');
  ok(duels.length === 3, `[${SC.name}] tres duelos en total (` + duels.map(d => d.id).join(', ') + ')');
  /* lo que se ve: la etiqueta de la semana en el historial del duelo, sin «Invalid Date» ni semanas raras */
  const lbl = await PA.evaluate(() => { __pb.L().mode = 'learn:pl'; Learn.LV.sess = null; Learn.LV.sheet = null; Learn.LV.tab = 'social'; __pb.render(); return (document.querySelector('#main') || document.body).textContent; });
  ok(SC.lbl.every(x => lbl.includes(x)) && !/Invalid|NaN|undefined|W5[4-9]/.test(lbl), `[${SC.name}] el historial del duelo nombra las semanas bien (${SC.lbl.join(' · ')})`);
  await PA.context().close(); await PK.context().close();
}
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien: F22 pasa.');
process.exit(errs.length ? 1 : 0);
