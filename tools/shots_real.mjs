// Capturas con datos reales (solo lectura) para revisar a ojo. Uso: PB_DATA=<clon de puente-box-data> node shots_real.mjs <salida> [ancho] [alto]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync, readFileSync, statSync, mkdirSync } from 'node:fs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2] || '/tmp/sh', W = Number(process.argv[3] || 820), H = Number(process.argv[4] || 1180);
mkdirSync(OUT, { recursive: true });
const files = {}; let shaN = 0;
const walk = (dir, pre) => { for (const n of readdirSync(dir)) { if (n === '.git' || n === '.github') continue; const f = join(dir, n), rel = pre ? pre + '/' + n : n; if (statSync(f).isDirectory()) walk(f, rel); else files[rel] = { sha: 'r' + (++shaN), content: readFileSync(f).toString('base64') }; } };
walk(process.env.PB_DATA, '');
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'x', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8790', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
const errs = [];
async function dev(p, dark) {
  const ctx = await br.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: 1 });
  await ctx.route('https://api.github.com/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    const m = url.pathname.match(/contents\/(.+)$/); const ph = m && decodeURIComponent(m[1]), f = ph && files[ph];
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    if (req.method() === 'GET') return f ? route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) }) : route.fulfill({ status: 404, headers: cors, body: '{}' });
    const body = JSON.parse(req.postData() || '{}'); files[ph] = { sha: 'w' + (++shaN), content: body.content }; return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: files[ph].sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
  const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(p + ': ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(p + ' console: ' + m.text()); });
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await pg.goto('http://localhost:8790/#' + code(p)); await pg.waitForTimeout(2500);
  return pg;
}
const go = (pg, js, arg) => pg.evaluate(js, arg).then(() => pg.waitForTimeout(350));
const shot = (pg, n) => pg.screenshot({ path: join(OUT, n + '.png') });
const shots = (process.env.SHOTS || 'path,social,lesson,fb,sum,teach').split(',');
const PROF = process.env.PROFILE || 'aaron', LC0 = PROF === 'aaron' ? 'pl' : 'tico', TC0 = PROF === 'aaron' ? 'tico' : 'pl';
const A = await dev(PROF, process.env.DARK !== '0');
const more = { home: () => { __pb.L().mode = null; __pb.render(); }, words: c => { __pb.L().mode = 'learn:' + c; Learn.LV.sess = null; Learn.LV.tab = 'words'; __pb.render(); },
  sheet: c => { __pb.L().mode = 'learn:' + c; Learn.LV.tab = 'words'; __pb.render(); const b = document.querySelector('[data-a="lword"]'); Learn.A.lword({ k: b.dataset.k }); },
  profile: c => { Learn.LV.sheet = null; __pb.L().mode = 'learn:' + c; Learn.LV.tab = 'profile'; __pb.render(); },
  streak: c => { __pb.L().mode = 'learn:' + c; Learn.LV.tab = 'path'; __pb.render(); Learn.A.lstreak(); },
  rec: (c, tc) => { Learn.LV.sheet = null; __pb.L().mode = 'teach:' + tc; Teach.TV.tab = 'rec'; __pb.render(); },
  items: (c, tc) => { __pb.L().mode = 'teach:' + tc; Teach.TV.tab = 'items'; __pb.render(); },
  cal: () => { __pb.L().mode = 'cal'; __pb.render(); }, games: c => { __pb.L().mode = 'learn:' + c; Learn.LV.tab = 'review'; __pb.render(); window.scrollTo(0, 99999); const m = document.getElementById('main'); if (m) m.scrollTop = 99999; } };
for (const k of Object.keys(more)) if (shots.includes(k)) { await A.evaluate(([fn, c, tc]) => { (0, eval)('(' + fn + ')')(c, tc); }, [more[k].toString(), LC0, TC0]); await A.waitForTimeout(450); await shot(A, PROF[0] + '_' + k); }
if (shots.includes('path')) { await go(A, c => { __pb.L().mode = 'learn:' + c; Learn.LV.tab = 'path'; __pb.render(); }, LC0); await shot(A, PROF[0] + '_path'); }
if (shots.includes('social')) { await go(A, () => { Learn.LV.tab = 'social'; __pb.render(); }); await shot(A, 'a_social'); }
if (shots.includes('lesson')) { await go(A, () => { __pb.L().mode = 'learn:pl'; const c = 'pl', l = Learn.lessons(c).find(x => x.kind === 'learn' && !Learn.lessonDone(c, x.id)) || Learn.lessons(c)[0]; Learn.startLesson(c, l.id); const s = Learn.LV.sess; while (s.steps[s.i] && s.steps[s.i].type === 'intro') Learn.A.lnext(); __pb.render(); }); await shot(A, 'a_lesson'); }
if (shots.includes('fb')) { await go(A, () => { const e = Learn.LV.sess.steps[Learn.LV.sess.i]; Learn.answer(e.opts ? e.opts.find(o => o !== e.ans) || 'x' : 'x'); }); await shot(A, 'a_fb'); }
if (shots.includes('sum')) { await go(A, () => { const s = Learn.LV.sess; let g = 0; while (!s.end && g++ < 300) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); } }); await A.waitForTimeout(1300); await shot(A, 'a_sum'); }
if (shots.includes('teach')) { await go(A, () => { Learn.LV.sess = null; __pb.L().mode = 'teach:tico'; Teach.TV.tab = 'student'; __pb.render(); }); await shot(A, 'a_student'); }
console.log(errs.length ? errs.join('\n') : 'sin errores');
await br.close(); srv.kill();
