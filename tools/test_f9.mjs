// Calendario juntos: cada uno en su zona horaria (Aarón en Costa Rica, Karolina en Varsovia).
// Uso: cd tools && node test_f9.mjs   (puerto 8782)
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
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
const OFF = new Set();
async function fake(ctx, name) {
  await ctx.route('https://api.github.com/**', async route => {
    if (OFF.has(name)) return route.abort('internetdisconnected');
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/^\/repos\/me\/data\/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') {
      if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' });
      const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' });
      return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) });
    }
    const body = JSON.parse(req.postData()); if ((f && body.sha !== f.sha) || (!f && body.sha)) return route.fulfill({ status: 409, headers: cors, body: '{}' });
    files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8782', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
async function device(name, p, tz, vp) {
  const ctx = await br.newContext({ viewport: vp || { width: 412, height: 860 }, serviceWorkers: 'block', bypassCSP: !!vp, timezoneId: tz, locale: p === 'karolina' ? 'pl-PL' : 'es-CR' }); await fake(ctx, name);
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
  await pg.goto('http://localhost:8782/#' + code(p)); await pg.waitForTimeout(1100);
  return { ctx, pg, name };
}
const sync = async d => { await d.pg.evaluate(() => PBSync.run('test')); await d.pg.waitForTimeout(250); };
const settle = async d => { await d.pg.evaluate(() => Cal.tick()); await d.pg.waitForTimeout(250); };
const text = async (d, sel) => (await d.pg.textContent(sel) || '').replace(/\s+/g, ' ');
/* fechas relativas a hoy, para que las pruebas no caduquen */
const day = n => { const x = new Date(Date.now() + n * 864e5); return x.toISOString().slice(0, 10); };
const D7 = day(7), D9 = day(9);

const A = await device('aaron', 'aaron', 'America/Costa_Rica');
const K = await device('karolina', 'karolina', 'Europe/Warsaw');

/* ---- 1. entrada al calendario */
await A.pg.evaluate(() => { __pb.L().mode = null; __pb.render(); });
ok(await A.pg.$('#calopen') !== null, 'el inicio tiene el calendario');
await A.pg.click('#calopen'); await A.pg.waitForTimeout(300);
ok(/Calendario juntos/.test(await text(A, '#main')) && /Tu hora/.test(await text(A, '#cnow')), 'Aarón abre el calendario y ve su hora');
ok(/Cuando Karolina abra el calendario/.test(await text(A, '#cnow')), 'sin la zona de Karolina, avisa que la verá cuando ella lo abra');
await settle(A);
ok(J('social/calendar.json').tz.aaron === 'America/Costa_Rica', 'la zona de Aarón queda en el calendario');
await K.pg.evaluate(() => Cal.A && (window.__pb.L().mode = null)); await K.pg.evaluate(() => __pb.render());
await K.pg.click('#calopen'); await K.pg.waitForTimeout(300); await settle(K);
ok(J('social/calendar.json').tz.karolina === 'Europe/Warsaw', 'y la de Karolina (Varsovia)');
const kt = await text(K, '#main');
ok(/Wspólny kalendarz/.test(kt) && /Twój czas/.test(kt) && !/Calendar\b|Today|Add\b/.test(kt), 'Karolina lo ve en polaco, sin inglés');
await sync(A);
const now = await text(A, '#cnow');
ok(/Karolina · 7 h adelante/.test(now) || /Karolina · 6 h adelante/.test(now), 'Aarón ve la hora de Karolina y la diferencia: ' + now.slice(0, 120));
ok(/Para hablar los dos/.test(now) && /8:00/.test(now), 'muestra las horas buenas para hablar, en la hora de Aarón');

/* ---- 2. conversión de zonas */
const conv = await A.pg.evaluate(() => [Cal._.wall('Europe/Warsaw', '2026-12-10', '18:00') === Date.UTC(2026, 11, 10, 17), Cal._.wall('America/Costa_Rica', '2026-12-10', '11:00') === Date.UTC(2026, 11, 10, 17), Cal._.wall('Europe/Warsaw', '2027-07-06', '18:00') === Date.UTC(2027, 6, 6, 16)]);
ok(conv.every(Boolean), 'hora de pared → UTC en Varsovia (invierno y verano) y Costa Rica');

/* ---- 3. Karolina agrega una clase con hora; Aarón la ve en su hora */
await K.pg.evaluate(d => Cal.A.calday({ v: d }), D7);
await K.pg.click('#caladd'); await K.pg.waitForTimeout(100);
await K.pg.click('[data-a="calk"][data-v="class"]');
await K.pg.fill('#cft', 'Lekcja przez wideo'); await K.pg.fill('#cfd', D7); await K.pg.fill('#cft0', '18:00'); await K.pg.fill('#cft1', '19:00');
await K.pg.dispatchEvent('#cft1', 'input');
ok(/Dla: Aarón: .*11:00.*12:00/.test(await text(K, '#cprev')), 'el formulario le muestra a Karolina la hora de Aarón: ' + await text(K, '#cprev'));
await K.pg.click('#calsave'); await K.pg.waitForTimeout(400); await settle(K);
const ev1 = Object.values(J('social/calendar.json').ev).find(e => e.title === 'Lekcja przez wideo');
ok(ev1 && ev1.by === 'karolina' && ev1.tz === 'Europe/Warsaw' && ev1.t0 === '18:00' && ev1.k === 'class', 'se guarda con la hora y la zona de Karolina');
await A.pg.evaluate(() => { __pb.L().mode = null; __pb.render(); });
await sync(A);
ok(/1/.test(await A.pg.textContent('#calopen .cbadge').catch(() => '')), 'Aarón ve «1 nuevo» en el inicio');
await A.pg.click('#calopen'); await A.pg.waitForTimeout(200);
ok(await A.pg.$('#calopen') === null && await A.pg.evaluate(() => Cal.newCount()) === 0, 'al abrirlo, deja de contar como nuevo');
await A.pg.evaluate(d => Cal.A.calday({ v: d }), D7);
const row = await text(A, '#cdayl');
ok(/Lekcja przez wideo/.test(row) && /11:00 a\. m\. – 12:00 p\. m\./.test(row) && /Hora de Karolina: 6:00 p\. m\. – 7:00 p\. m\./.test(row), 'Aarón la ve a las 11:00 su hora y también la de Karolina: ' + row.slice(0, 160));
ok(!/data-a="caledit"/.test(await A.pg.innerHTML('#cdayl')), 'Aarón no puede editar lo de Karolina');
ok(await A.pg.$(`.cday[data-v="${D7}"] .cdot.cp-pl`) !== null, 'el mes marca ese día con el color de Karolina');

/* ---- 4. todo el día no disponible en Polonia → en Costa Rica cruza dos días */
await K.pg.evaluate(d => Cal.A.calday({ v: d }), D9);
await K.pg.click('#caladd'); await K.pg.click('[data-a="calk"][data-v="busy"]'); await K.pg.click('[data-a="calall"][data-v="1"]');
await K.pg.fill('#cfd', D9); await K.pg.fill('#cfd1', D9);
await K.pg.click('#calsave'); await K.pg.waitForTimeout(300); await settle(K); await sync(A);
const prev9 = await A.pg.evaluate(d => { const D = Cal._.addDays(d, -1); Cal.A.calday({ v: D }); return document.getElementById('cdayl').textContent.replace(/\s+/g, ' '); }, D9);
ok(/No disponible/.test(prev9) && /Todo el día en la hora de Karolina/.test(prev9) && /Tu hora: \S+ 5:00 p\. m\. – \S+ 5:00 p\. m\./.test(prev9) && (prev9.match(/No disponible/g) || []).length === 1, 'el día no disponible de Karolina empieza la víspera a las 17:00 para Aarón: ' + prev9.slice(0, 160));
const k9 = await K.pg.evaluate(d => { Cal.A.calday({ v: d }); return document.getElementById('cdayl').textContent.replace(/\s+/g, ' '); }, D9);
ok(/Cały dzień/.test(k9) && /Niedostępne/.test(k9), 'para Karolina es todo el día');

/* ---- 5. clase semanal: Polonia cambia de hora el 28 de marzo de 2027 y Costa Rica no */
const wk = await A.pg.evaluate(() => {
  const e = { id: 'wtest', by: 'karolina', tz: 'Europe/Warsaw', title: 'x', k: 'class', all: false, d0: '2027-03-02', t0: '18:00', t1: '19:00', d1: '2027-03-02', rep: 'w', until: '2027-04-13', t: 1 };
  const o = Cal._.occ(e, Date.UTC(2027, 1, 1), Date.UTC(2027, 5, 1));
  return { n: o.length, h: o.map(x => new Date(x.s).toLocaleTimeString('es-CR', { timeZone: 'America/Costa_Rica', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })) };
});
ok(wk.n === 7 && wk.h[0] === '11:00' && wk.h[3] === '11:00' && wk.h[4] === '10:00' && wk.h[6] === '10:00', 'la clase semanal sigue a las 18:00 en Polonia: en Costa Rica pasa de 11:00 a 10:00 tras el cambio de hora (' + wk.h.join(', ') + ')');

/* ---- 6. Aarón: validaciones, evento de noche que cruza la medianoche, editar y eliminar */
await A.pg.evaluate(d => Cal.A.calday({ v: d }), D7);
await A.pg.click('#caladd'); await A.pg.fill('#cft', ''); await A.pg.click('#calsave'); await A.pg.waitForTimeout(80);
ok(/Escribe un título/.test(await text(A, '#cerr')), 'pide título para un evento');
await A.pg.fill('#cft', 'Llamada'); await A.pg.fill('#cft0', '22:00'); await A.pg.fill('#cft1', '01:00');
await A.pg.click('[data-a="calrep"][data-v="w"]'); await A.pg.fill('#cfu', day(0));
await A.pg.click('#calsave'); await A.pg.waitForTimeout(80);
ok(/La repetición tiene que terminar/.test(await text(A, '#cerr')), 'no deja terminar la repetición antes del primer día');
await A.pg.click('[data-a="calrep"][data-v=""]'); await A.pg.click('#calsave'); await A.pg.waitForTimeout(300); await settle(A);
const ev2 = Object.values(J('social/calendar.json').ev).find(e => e.title === 'Llamada');
ok(ev2 && ev2.d1 === day(8) && ev2.t1 === '01:00', '22:00 – 1:00 termina al día siguiente');
await sync(K); const kc = await K.pg.evaluate(d => { Cal.A.calday({ v: Cal._.addDays(d, 1) }); return document.getElementById('cdayl').textContent.replace(/\s+/g, ' '); }, D7);
ok(/Llamada/.test(kc) && /5:00.*8:00/.test(kc), 'Karolina ve la llamada al día siguiente, 5:00 – 8:00 su hora: ' + kc.slice(0, 140));
await A.pg.click(`[data-a="caledit"][data-v="${ev2.id}"]`); await A.pg.fill('#cft', 'Llamada larga'); await A.pg.click('#calsave'); await A.pg.waitForTimeout(300); await settle(A);
ok(J('social/calendar.json').ev[ev2.id].title === 'Llamada larga', 'editar lo propio');
await A.pg.click(`[data-a="caledit"][data-v="${ev2.id}"]`); await A.pg.click('#caldel');
ok(/Toca otra vez/.test(await text(A, '#caldel')), 'eliminar pide confirmación');
await A.pg.click('#caldel'); await A.pg.waitForTimeout(300); await settle(A);
ok(J('social/calendar.json').ev[ev2.id].del === 1, 'eliminado (marcado para los dos)');
await sync(K); ok(!/Llamada/.test(await text(K, '#main')), 'Karolina ya no lo ve');

/* ---- 7. sin conexión: se guarda y sube al volver */
OFF.add('aaron');
await A.pg.click('#caladd'); await A.pg.click('[data-a="calk"][data-v="busy"]'); await A.pg.fill('#cft', ''); await A.pg.fill('#cft0', '09:00'); await A.pg.fill('#cft1', '12:00');
await A.pg.click('#calsave'); await A.pg.waitForTimeout(400);
ok(/No disponible/.test(await text(A, '#cdayl')) && await A.pg.evaluate(() => Object.keys(Cal._.Q()).length) === 1, 'sin red queda en el calendario de Aarón y en la cola');
OFF.delete('aaron'); await settle(A);
ok(await A.pg.evaluate(() => Object.keys(Cal._.Q()).length) === 0 && Object.values(J('social/calendar.json').ev).some(e => e.by === 'aaron' && e.k === 'busy' && !e.del), 'al volver la red, se sube');

/* ---- 8. los dos guardan a la vez: no se pierde ninguno */
await Promise.all([A, K].map(async (d, i) => { await d.pg.click('#caladd'); await d.pg.fill('#cft', 'Simultáneo ' + i); await d.pg.fill('#cfd', D9); }));
await Promise.all([A.pg.click('#calsave'), K.pg.click('#calsave')]); await A.pg.waitForTimeout(900); await settle(A); await settle(K);
const all = Object.values(J('social/calendar.json').ev).map(e => e.title);
ok(all.includes('Simultáneo 0') && all.includes('Simultáneo 1') && all.includes('Lekcja przez wideo'), 'los dos cambios a la vez quedan guardados');

/* ---- 9. pantalla: teléfono y PC sin desbordes, contenido seguro */
const of = await A.pg.evaluate(() => document.documentElement.scrollWidth > innerWidth);
ok(!of, 'teléfono: sin desborde horizontal');
const P = await device('pc', 'aaron', 'America/Costa_Rica', { width: 1366, height: 900 });
await P.pg.evaluate(() => { __pb.L().mode = 'cal'; __pb.render(); }); await P.pg.waitForTimeout(200);
const lay = await P.pg.evaluate(() => { const c = document.querySelector('.ccols'); return { cols: getComputedStyle(c).gridTemplateColumns.split(' ').length, over: document.documentElement.scrollWidth > innerWidth }; });
ok(lay.cols === 2 && !lay.over, 'PC: mes y lista lado a lado');
await K.pg.click('#caladd'); await K.pg.fill('#cft', '<img src=x onerror=window.__x=1>'); await K.pg.click('#calsave'); await K.pg.waitForTimeout(300); await settle(K); await sync(P);
await P.pg.evaluate(d => Cal.A.calday({ v: d }), D7); await P.pg.waitForTimeout(100);
ok(await P.pg.evaluate(() => !window.__x && !document.querySelector('#cdayl img')), 'el texto escrito no se ejecuta (XSS)');
/* accesibilidad */
await P.pg.addScriptTag({ content: readFileSync(join(ROOT, 'tools/node_modules/axe-core/axe.min.js'), 'utf8') });
const ax = await P.pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ':' + v.nodes.map(n => n.target.join(' ') + ' ' + (n.any[0] && n.any[0].message || '').slice(0, 90)).join(' | ')));
ok(!ax.length, 'axe: sin problemas graves en el calendario ' + ax.join(' '));
await P.pg.click('#caladd'); await P.pg.waitForTimeout(700);
const ax2 = await P.pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ':' + v.nodes.slice(0,3).map(n => n.target.join(' ') + ' ' + (n.any[0] && n.any[0].message || '').slice(0, 90)).join(' | ')));
ok(!ax2.length, 'axe: sin problemas graves en el formulario ' + ax2.join(' '));
await P.pg.keyboard.press('Escape'); await P.pg.waitForTimeout(80);
ok(await P.pg.$('#cform') === null, 'Esc cierra el formulario');
/* rendimiento: pintar el calendario con muchos eventos */
const ms = await P.pg.evaluate(() => { const c = PBSync.cal(); for (let i = 0; i < 150; i++) c.ev['p' + i] = { id: 'p' + i, by: i % 2 ? 'aaron' : 'karolina', tz: i % 2 ? 'America/Costa_Rica' : 'Europe/Warsaw', title: 'E' + i, k: ['ev', 'busy', 'class'][i % 3], all: i % 5 === 0, d0: Cal._.addDays(Cal.CV.day, i % 40 - 10), d1: Cal._.addDays(Cal.CV.day, i % 40 - 10), t0: '09:00', t1: '10:30', rep: i % 7 === 0 ? 'w' : '', t: 1 }; PBSync.setCal(Object.assign({}, c)); __pb.render(); const t0 = performance.now(); for (let i = 0; i < 5; i++) { Cal.CV.m = Cal.CV.m; __pb.render(); } return (performance.now() - t0) / 5; });
ok(ms < 60, 'pintar el calendario con 150 eventos: ' + ms.toFixed(1) + ' ms (sin limitar CPU)');

/* modo oscuro */
await P.pg.emulateMedia({ colorScheme: 'dark' }); await P.pg.evaluate(() => { const c = PBSync.cal(); Object.keys(c.ev).forEach(k => { if (/^p/.test(k)) delete c.ev[k]; }); PBSync.setCal(Object.assign({}, c)); __pb.render(); }); await P.pg.waitForTimeout(300);
const ax3 = await P.pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ':' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')));
ok(!ax3.length, 'axe en modo oscuro: sin problemas graves ' + ax3.join(' '));
if (process.env.SHOTS) {
  await P.pg.screenshot({ path: '/tmp/cal_pc_dark.png' }); await P.pg.emulateMedia({ colorScheme: 'light' }); await P.pg.waitForTimeout(200); await P.pg.screenshot({ path: '/tmp/cal_pc.png' });
  await A.pg.evaluate(() => { document.getElementById('main').scrollTop = 0; }); await A.pg.screenshot({ path: '/tmp/cal_a.png' });
  await K.pg.evaluate(d => Cal.A.calday({ v: d }), D7); await K.pg.click('#caladd'); await K.pg.fill('#cft', 'Lekcja'); await K.pg.waitForTimeout(600); await K.pg.screenshot({ path: '/tmp/cal_k_form.png' });
}
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien.');
process.exit(errs.length ? 1 : 0);
