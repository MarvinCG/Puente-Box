// Auditoría de pantallas: todas las pantallas y hojas, en claro y oscuro (axe) y en teléfono angosto, horizontal y PC (desbordes).
// Uso: cd tools && node test_f16.mjs (puerto 8789)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errs = [], pageErr = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
const files = {}; let shaN = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
  aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
  karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
seed('push/vapid.json', { v: 1, pub: Buffer.alloc(65, 4).toString('base64url') });
seed('courses/tico/asks.json', { v: 1, items: [{ id: 'q1', k: 'e19', q: '¿Qué significa «güila» exactamente cuando se habla de niños grandes?', by: 'karolina', t: 1 }] });
seed('social/calendar.json', { v: 1, tz: { aaron: 'America/Costa_Rica', karolina: 'Europe/Warsaw' }, ev: { e1: { id: 'e1', by: 'karolina', tz: 'Europe/Warsaw', title: 'Lekcja przez wideo z bardzo długim tytułem', k: 'class', all: false, d0: new Date(Date.now() + 864e5).toISOString().slice(0, 10), d1: new Date(Date.now() + 864e5).toISOString().slice(0, 10), t0: '18:00', t1: '19:00', rep: 'w', t: 1 } } });
async function fake(ctx) {
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, body: '{"private":true,"size":10}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]), f = p && files[p];
    if (req.method() === 'GET') return f ? route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ sha: f.sha, content: f.content }) }) : route.fulfill({ status: 404, headers: cors, body: '{}' });
    const body = JSON.parse(req.postData()); files[p] = { sha: 's' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ content: { sha: files[p].sha } }) });
  });
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8789', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const AXE = readFileSync(join(ROOT, 'tools/node_modules/axe-core/axe.min.js'), 'utf8');
/* cada pantalla: cómo llegar desde un estado limpio */
const SC = {
  aaron: {
    'inicio': () => { __pb.L().mode = null; },
    'ruta': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'path'; },
    'repaso': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'review'; },
    'frases': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'words'; },
    'juntos': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'social'; },
    'perfil': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'profile'; },
    'hoja racha': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'path'; Learn.LV.sheet = { k: 'stk' }; },
    'hoja dispositivos': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'profile'; __pb.V.sheet = { k: 'devs' }; },
    'hoja frase': () => { __pb.L().mode = 'learn:pl'; Learn.LV.tab = 'words'; Learn.LV.sheet = { k: 'word', w: Learn.lessons('pl')[0].items[0] }; },
    'lección: presentar': () => { __pb.L().mode = 'learn:pl'; const L = Learn.lessons('pl').find(l => l.kind === 'learn'); Learn.startLesson('pl', L.id); },
    'lección: letras': () => { __pb.L().mode = 'learn:pl'; const L = Learn.lessons('pl').find(l => l.kind === 'learn'); Learn.startLesson('pl', L.id); const s = Learn.LV.sess, k = L.items[0]; s.steps.splice(s.i, 0, Object.assign({ type: 'letters', k, ans: Learn.item('pl', k).tx }, Learn.lettersQ('pl', Learn.item('pl', k).tx))); },
    'lección: completar': () => { __pb.L().mode = 'learn:pl'; const L = Learn.lessons('pl').find(l => l.kind === 'learn'); Learn.startLesson('pl', L.id); const s = Learn.LV.sess; let e; for (let i = 0; i < 60; i++) { e = Learn.exercise('pl', L.items[1], 2); if (e.type === 'fill') break; } s.steps.splice(s.i, 0, e); },
    'lección: escribir con ayudas': () => { __pb.L().mode = 'learn:pl'; const L = Learn.lessons('pl').find(l => l.kind === 'learn'); Learn.startLesson('pl', L.id); const s = Learn.LV.sess, k = L.items[0]; s.steps.splice(s.i, 0, { type: 'write', k, ans: Learn.item('pl', k).tx }); },
    'lección: ¿salir?': () => { __pb.L().mode = 'learn:pl'; const L = Learn.lessons('pl').find(l => l.kind === 'learn'); Learn.startLesson('pl', L.id); Learn.LV.sheet = { k: 'quit' }; },
    'diálogo': () => { __pb.L().mode = 'learn:pl'; const L = Learn.lessons('pl').find(l => l.kind === 'dialog'); Learn.startLesson('pl', L.id); },
    'juego': () => { __pb.L().mode = 'learn:pl'; Games.start('pl', 'blitz', null, null); },
    'tutor: agregar': () => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'add'; },
    'tutor: grabar': () => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'rec'; },
    'tutor: frases': () => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'items'; },
    'tutor: preguntas': () => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'asks'; },
    'tutor: estudiante': () => { __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'student'; },
    'calendario': () => { __pb.L().mode = 'cal'; },
    'calendario: formulario': () => { __pb.L().mode = 'cal'; __pb.render(); Cal.A.caladd(); }
  },
  karolina: {
    'inicio': () => { __pb.L().mode = null; },
    'ruta': () => { __pb.L().mode = 'learn:tico'; Learn.LV.tab = 'path'; },
    'perfil': () => { __pb.L().mode = 'learn:tico'; Learn.LV.tab = 'profile'; },
    'tutor: frases': () => { __pb.L().mode = 'teach:pl'; Teach.TV.tab = 'items'; },
    'calendario': () => { __pb.L().mode = 'cal'; }
  }
};
const clean = () => { if (window.Games && Games.GV.g) Games.exit(); Learn.LV.sess = null; Learn.LV.sheet = null; Teach.TV.sheet = null; Cal.CV.form = null; __pb.V.sheet = null; __pb.V.tab = 'course'; };
const report = { axe: [], over: [] };
for (const [vw, vh, label] of [[412, 860, 'teléfono'], [320, 640, 'teléfono angosto'], [740, 360, 'teléfono horizontal'], [1366, 900, 'PC']]) for (const scheme of (vw === 412 ? ['light', 'dark'] : ['light'])) {
  for (const p of Object.keys(SC)) {
    const ctx = await br.newContext({ viewport: { width: vw, height: vh }, serviceWorkers: 'block', colorScheme: scheme, reducedMotion: 'reduce', bypassCSP: true }); await fake(ctx);
    const pg = await ctx.newPage(); pg.on('pageerror', e => pageErr.push(`${label} ${p}: ${e.message}`));
    await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
    await pg.goto('http://localhost:8789/#' + code(p)); await pg.waitForTimeout(1200);
    if (vw === 412) await pg.addScriptTag({ content: AXE });
    for (const [name, fn] of Object.entries(SC[p])) {
      await pg.evaluate(`(${clean.toString()})(); (${fn.toString()})(); __pb.render();`); await pg.waitForTimeout(250);
      const ov = await pg.evaluate(() => { const W = document.documentElement.clientWidth, out = [];
        if (document.documentElement.scrollWidth > W + 1) out.push('la página entera se desborda (' + document.documentElement.scrollWidth + ' > ' + W + ')');
        document.querySelectorAll('#app *').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).position === 'fixed') return; let sc = e.parentElement, inScroll = false; while (sc && sc !== document.body) { const o = getComputedStyle(sc).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { inScroll = true; break; } sc = sc.parentElement; } if (!inScroll && r.right > W + 1 && e.children.length === 0) out.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) + ' → ' + Math.round(r.right) + 'px'); });
        return [...new Set(out)].slice(0, 4); });
      if (ov.length) report.over.push(`${label} · ${p} · ${name}: ${ov.join(', ')}`);
      if (vw === 412) {
        const v = await pg.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ' [' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ') + ']'));
        if (v.length) report.axe.push(`${scheme} · ${p} · ${name}: ${v.join('; ')}`);
      }
    }
    await ctx.close();
  }
}
console.log('\nAccesibilidad:\n  ' + (report.axe.join('\n  ') || 'sin problemas graves'));
console.log('\nDesbordes:\n  ' + (report.over.join('\n  ') || 'ninguno'));
ok(!report.axe.length, 'axe: ninguna pantalla con problemas graves, en claro y oscuro');
ok(!report.over.length, 'nada se sale de la pantalla en teléfono, teléfono angosto, horizontal ni PC');
ok(!pageErr.length, 'sin errores ' + pageErr.slice(0, 3).join(' | '));
await br.close(); srv.kill();
process.exit(errs.length ? 1 : 0);
