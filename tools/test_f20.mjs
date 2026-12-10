// Sincronización al azar con la red fallando. Cuatro dispositivos (teléfono e iPad de Aarón, teléfono y PC de Karolina) hacen
// cosas en cualquier orden: lecciones, favoritas, quitar frases, correcciones, meta, reacciones, retos, frases y ediciones
// del tutor, eventos del calendario; sincronizan cuando les toca, a veces a mitad de otra acción, y a veces se cierra y se
// vuelve a abrir la app. Mientras tanto la red falla: sin conexión, errores 500, respuestas que se pierden después de que
// GitHub ya guardó, y lecturas viejas justo después de escribir (como hace GitHub).
// Al final, con la red bien, todo tiene que coincidir: no se pierde nada de lo hecho, los dispositivos del mismo perfil
// quedan iguales y el otro ve lo último.
// Uso: cd tools && node test_f20.mjs (puerto 8796). FUZZ_SEEDS=1,2,3 FUZZ_OPS=80 para cambiar las semillas y el largo.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = (process.env.FUZZ_SEEDS || '1,2,3').split(',').map(Number), OPS = Number(process.env.FUZZ_OPS || 80);
const errs = [];
const ok = (c, m) => { if (!c) { errs.push('FALLA ' + m); console.log('✗', m); } else console.log('✓', m); };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const srt = o => Array.isArray(o) ? o.map(srt) : o && typeof o === 'object' ? Object.keys(o).sort().reduce((a, k) => (a[k] = srt(o[k]), a), {}) : o;
const eq = (a, b) => JSON.stringify(srt(a)) === JSON.stringify(srt(b));
const LC = { aaron: 'pl', karolina: 'tico' }, TC = { aaron: 'tico', karolina: 'pl' };

/* ---------------- GitHub simulado, con fallas */
let files = {}, prev = {}, shaN = 0, NET = {}, STALE = false, FR = rng(99);
const stats = { reqs: 0, fails: 0, lost: 0, stale: 0, c409: 0 };
const seed = (p, d) => { files[p] = { sha: 's' + (++shaN), content: b64(JSON.stringify(d)) }; };
const J = p => files[p] ? JSON.parse(Buffer.from(files[p].content, 'base64').toString('utf8')) : null;
function reset() {
  files = {}; prev = {}; NET = {}; STALE = false;
  seed('profiles.json', { v: 1, admin: 'aaron', profiles: {
    aaron: { name: 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
    karolina: { name: 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } });
}
async function fake(ctx, name) {
  await ctx.route('https://api.github.com/**', async route => {
    const mode = NET[name] || 'ok';
    if (mode === 'off') return route.abort('internetdisconnected');
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
    if (url.pathname === '/repos/me/data') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"private":true}' });
    const m = url.pathname.match(/contents\/(.+)$/); const p = m && decodeURIComponent(m[1]); let f = p && files[p];
    stats.reqs++;
    const put = () => { prev[p] = { f, at: Date.now() }; files[p] = { sha: 's' + (++shaN), content: JSON.parse(req.postData()).content }; return files[p]; };
    if (mode === 'flaky' && FR() < 0.3) {
      stats.fails++; const k = FR();
      if (k < 0.35) return route.fulfill({ status: 500, headers: cors, body: '{}' });
      if (k < 0.65) return route.abort('failed');
      /* GitHub guardó, pero la respuesta no llegó (se cortó la red del teléfono) */
      if (req.method() === 'PUT') { const body = JSON.parse(req.postData()); if (!((f && body.sha !== f.sha) || (!f && body.sha))) { put(); stats.lost++; } return route.abort('failed'); }
      return route.fulfill({ status: 502, headers: cors, body: '' });
    }
    if (req.method() === 'GET') {
      /* justo después de una escritura, GitHub a veces devuelve todavía la versión anterior */
      if (STALE && prev[p] && Date.now() - prev[p].at < 1500 && FR() < 0.5) { f = prev[p].f; stats.stale++; }
      if (!f) return route.fulfill({ status: 404, headers: cors, body: '{}' });
      const et = '"' + f.sha + '"'; if (req.headers()['if-none-match'] === et) return route.fulfill({ status: 304, headers: Object.assign({ ETag: et }, cors), body: '' });
      return route.fulfill({ status: 200, headers: Object.assign({ ETag: et }, cors), contentType: 'application/json', body: JSON.stringify({ sha: f.sha, content: f.content }) });
    }
    if (req.method() === 'DELETE') { delete files[p]; return route.fulfill({ status: 200, headers: cors, body: '{}' }); }
    const body = JSON.parse(req.postData());
    if ((f && body.sha !== f.sha) || (!f && body.sha)) { stats.c409++; return route.fulfill({ status: 409, headers: cors, body: '{}' }); }
    const nf = put(); return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ content: { sha: nf.sha } }) });
  });
  await ctx.route('https://api.languagetool.org/**', r => r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"matches":[]}' }));
}
const code = p => 'PBX1.' + Buffer.from(JSON.stringify({ r: 'me/data', t: 'github_pat_PRUEBA', p })).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const srv = spawn('python3', ['-m', 'http.server', '8796', '--bind', '127.0.0.1', '--directory', join(ROOT, 'web')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
if (srv.exitCode !== null) { console.error('✗ El puerto de esta prueba ya está ocupado: quedó corriendo otro servidor (de una prueba que se cortó) y se probaría otra carpeta. Ciérralo y vuelve a intentar.'); process.exit(1); }
process.on('exit', () => { try { srv.kill(); } catch (e) {} });   /* si la prueba se corta, el servidor no queda ocupando el puerto */
const launch = {}; if (process.env.PB_CHROME) launch.executablePath = process.env.PB_CHROME;
const br = await chromium.launch(launch);
let SEED = 0;
async function device(name, p) {
  const ctx = await br.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); await fake(ctx, name);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(`semilla ${SEED} · ${name}: ${e.message}`));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|play\(\)|NotSupportedError|no supported source/i.test(m.text())) errs.push(`semilla ${SEED} · ${name} consola: ${m.text()}`); });
  await pg.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); window.__fastRetry = 1; });
  await pg.goto('http://localhost:8796/#' + code(p)); await pg.waitForTimeout(1300);
  return { name, p, ctx, pg, n: 0, bg: null };
}

/* ---------------- lo que se espera al final (oráculo) */
let OR;
/* correcciones: campo por campo, cada campo con su hora (ft; si no hay, la del registro) */
const fT = (e, f) => (e && e.ft && e.ft[f]) || (e && e.t) || 0;
const keepEd = (p, c, k, v) => { if (!v || v.reset) return; const o = OR[p][c] = OR[p][c] || {}, m = o.edf = o.edf || {};
  for (const f of ['tx', 'es', 'neu', 'pl', 'n', 'ej']) { if (v[f] == null) continue; const key = k + '.' + f, t = fT(v, f); if (!m[key] || t >= m[key].t) m[key] = { v: v[f], t }; } };
const keep = (p, c, kind, k, v) => { if (!v) return; const o = OR[p][c] = OR[p][c] || {}, m = o[kind] = o[kind] || {}; if (!m[k] || (v.t || 0) >= (m[k].t || 0)) m[k] = v; };

/* ---------------- acciones */
const items = (pg, c) => pg.evaluate(c => Learn.lessons(c).filter(l => l.kind === 'learn').slice(0, 6).flatMap(l => l.items), c);
const learnMode = (d, c) => d.pg.evaluate(c => { __pb.L().mode = 'learn:' + c; Learn.LV.sess = null; Learn.LV.sheet = null; Learn.LV.c = c; Learn.LV.tab = 'path'; __pb.render(); }, c);
/* como el despachador de la app: un error de red al escribir directo se muestra y listo; cualquier otro error es un bug */
const NETERR = /^(offline|server|conflict|ratelimit|nosync)$|fetch|network|Failed/i;
const tolerant = fn => `try { ${fn} } catch (e) { if (!/^(offline|server|conflict|ratelimit|nosync)$|fetch|network|Failed/i.test(e && e.message)) throw e; window.__lastActErr = e.message; }`;
const ACT = {
  async lesson(d) {
    const c = LC[d.p], i = d.n++ % 6; await learnMode(d, c);
    await d.pg.evaluate(([c, i]) => {
      const L = Learn.lessons(c).filter(l => l.kind === 'learn')[i]; Learn.startLesson(c, L.id); const s = Learn.LV.sess; let g = 0;
      while (!s.end && g++ < 400) { const e = s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
      Learn.A.lend(); Learn.A.lend();
    }, [c, i]);
    return 'lección ' + i;
  },
  async fav(d, R) {
    const c = LC[d.p], ks = await items(d.pg, c), k = ks[Math.floor(R() * ks.length)]; await learnMode(d, c);
    const v = await d.pg.evaluate(([c, k]) => { Learn.A.lfav({ k }); return __pb.S().courses[c].fav[k]; }, [c, k]);
    keep(d.p, c, 'fav', k, v); return 'favorita ' + k;
  },
  async hide(d, R) {
    const c = LC[d.p], ks = await items(d.pg, c), k = ks[Math.floor(R() * ks.length)]; await learnMode(d, c);
    const v = await d.pg.evaluate(([c, k]) => { Learn.A.lword({ k }); Learn.A.lhide(); Learn.A.lclose && Learn.A.lclose(); return __pb.S().courses[c].hid[k]; }, [c, k]);
    keep(d.p, c, 'hid', k, v); return 'quitar/volver ' + k;
  },
  async edit(d, R) {
    const c = LC[d.p], ks = await items(d.pg, c), k = ks[Math.floor(R() * ks.length)], n = 'nota ' + d.name + ' ' + Math.floor(R() * 1e6); await learnMode(d, c);
    const v = await d.pg.evaluate(([c, k, n]) => { Learn.A.lword({ k }); Learn.A.ledit(); const i = document.getElementById('le_n'); if (!i) return null; i.value = n; Learn.A.ledsave(); Learn.A.lclose && Learn.A.lclose(); return __pb.S().courses[c].ed[k]; }, [c, k, n]);
    keepEd(d.p, c, k, v); return 'corrección ' + k;
  },
  async goal(d, R) {
    const v = [10, 20, 30, 50][Math.floor(R() * 4)]; await learnMode(d, LC[d.p]);
    const r = await d.pg.evaluate(v => { Learn.A.lgoal({ v }); return { v: __pb.S().cfg.goal, t: __pb.S().cfgT }; }, v);
    if (!OR[d.p].goal || r.t >= OR[d.p].goal.t) OR[d.p].goal = r; return 'meta ' + v;
  },
  async react(d) {
    await d.pg.evaluate(() => { const c = __pb.L().mode && __pb.L().mode.split(':')[1]; Learn.LV.tab = 'social'; __pb.render(); const b = document.querySelector('[data-a="sreact"]'); if (b) b.click(); });
    return 'reacción';
  },
  async challenge(d, R) {
    await d.pg.evaluate(k => { Learn.LV.tab = 'social'; __pb.render(); const b = document.querySelector(`[data-a="schal"][data-k="${k}"]`) || document.querySelector('[data-a="schal"]'); if (b) b.click(); }, R() < 0.5 ? 'lesson' : 'review');
    return 'reto';
  },
  async review(d) {
    const c = LC[d.p]; await learnMode(d, c);
    await d.pg.evaluate(c => { const L = Learn.lessons(c).find(l => l.kind === 'review'); if (!L) return; Learn.startLesson(c, L.id); const s = Learn.LV.sess; if (!s) return; let g = 0;
      while (!s.end && g++ < 400) { const e = s.steps && s.steps[s.i]; if (!e) break; if (e.type === 'intro' || s.fb) { Learn.A.lnext(); continue; } if (e.blanks) { e.got = e.blanks.map(b => b.a); Learn.answer(Learn.lettersAns(e)); } else Learn.answer(e.ans); }
      Learn.A.lend(); Learn.A.lend(); }, c);
    return 'repaso de unidad';
  },
  async tadd(d, R) {
    const c = TC[d.p], tx = `FZ ${d.name} ${Math.floor(R() * 1e6)}`;
    await d.pg.evaluate(async ([c, tx]) => { __pb.L().mode = 'teach:' + c; Teach.TV.sheet = null; __pb.render(); Teach.A.ttab({ k: 'add' }); const set = (id, v) => { const i = document.getElementById(id); if (i) i.value = v; };
      set('ta_tx', tx); set('ta_es', 'es ' + tx); set('ta_neu', 'neutro ' + tx); set('ta_pl', 'pl ' + tx); try { await Teach.A.tadd(); } catch (e) { if (!/^(offline|server|conflict|ratelimit|nosync)$|fetch|network|Failed/i.test(e && e.message)) throw e; } }, [c, tx]);
    const w = J(`courses/${c}/words.json`); if (w && (w.words || []).some(x => x.tx === tx)) OR.tadd.push({ c, tx });
    return 'frase del tutor';
  },
  async tedit(d, R) {
    const c = TC[d.p], ks = await items(d.pg, c), k = ks[Math.floor(R() * ks.length)], n = `nota tutor ${d.name} ${Math.floor(R() * 1e6)}`;
    await d.pg.evaluate(async ([c, k, n]) => { __pb.L().mode = 'teach:' + c; __pb.render(); Teach.A.ttab({ k: 'items' }); Teach.A.tsheet({ k }); Teach.A.tedit(); const i = document.getElementById('te_n'); if (!i) return; i.value = n; try { await Teach.A.tedsave(); } catch (e) { if (!/^(offline|server|conflict|ratelimit|nosync)$|fetch|network|Failed/i.test(e && e.message)) throw e; } Teach.TV.sheet = null; }, [c, k, n]);
    const e = J(`courses/${c}/edits.json`); if (e && e.ed && e.ed[k] && e.ed[k].n === n) OR.tedit[c + ':' + k] = n;
    return 'edición del tutor ' + k;
  },
  async thide(d, R) {
    const c = TC[d.p], ks = await items(d.pg, c), k = ks[Math.floor(R() * ks.length)];
    await d.pg.evaluate(async ([c, k]) => { __pb.L().mode = 'teach:' + c; __pb.render(); Teach.A.ttab({ k: 'items' }); Teach.A.tsheet({ k }); try { await Teach.A.thide(); } catch (e) { if (!/^(offline|server|conflict|ratelimit|nosync)$|fetch|network|Failed/i.test(e && e.message)) throw e; } Teach.TV.sheet = null; }, [c, k]);
    return 'ocultar del tutor ' + k;
  },
  async cal(d, R) {
    const title = `EV ${d.name} ${Math.floor(R() * 1e6)}`, day = new Date(Date.now() + (1 + Math.floor(R() * 5)) * 864e5).toISOString().slice(0, 10);
    await d.pg.evaluate(async ([title, day]) => { __pb.L().mode = 'cal'; Cal.open && Cal.open(); __pb.render(); Cal.A.caladd();
      const set = (id, v) => { const i = document.getElementById(id); if (i) i.value = v; }; set('cft', title); set('cfd', day); set('cft0', '10:00'); set('cft1', '11:00');
      await Cal.A.calsave(); __pb.L().mode = null; __pb.render(); }, [title, day]);
    OR.cal.push(title); return 'evento';
  },
  async sync(d) { await d.pg.evaluate(() => PBSync.run('fuzz')); return 'sincroniza'; },
  async bgsync(d) { d.bg = d.pg.evaluate(() => { PBSync.run('fondo'); }).catch(() => {}); return 'sincroniza de fondo'; },
  async reload(d) { await d.pg.reload(); await d.pg.waitForTimeout(900); return 'cierra y abre la app'; },
  async net(d, R) { const m = ['ok', 'off', 'flaky', 'flaky'][Math.floor(R() * 4)]; NET[d.name] = m; return 'red: ' + m; }
};
const W = [['lesson', 14], ['fav', 12], ['hide', 6], ['edit', 6], ['goal', 3], ['react', 3], ['challenge', 3], ['review', 3], ['tadd', 6], ['tedit', 6], ['thide', 4], ['cal', 5], ['sync', 12], ['bgsync', 9], ['reload', 3], ['net', 5]];
const WT = W.reduce((a, x) => a + x[1], 0);
const pickAct = R => { let r = R() * WT; for (const [k, w] of W) { if ((r -= w) < 0) return k; } return 'sync'; };

/* ---------------- estado para comparar */
const state = d => d.pg.evaluate(() => {
  const S = __pb.S(), logs = Object.assign({}, S.ol || {}, { [S.dev]: S.log || {} });
  return { dev: S.dev, courses: S.courses, goal: S.cfg && S.cfg.goal, frz: S.frz, ach: S.ach, bonus: S.bonus || {}, gb: S.gb || {}, logs, own: S.log || {},
    dirty: PBSync.state.dirty, err: PBSync.state.err, calq: JSON.parse(localStorage.getItem('puente.calq') || '{}'), streak: Learn.streak(), extra: Learn.extra(),
    peers: __pb.PEERS(), cal: PBSync.cal(), peerP: PBSync.peerProgress(__pb.S().p === 'aaron' ? 'karolina' : 'aaron') };
});
const clean = s => ({ courses: s.courses, goal: s.goal, frz: s.frz, ach: s.ach, bonus: s.bonus, gb: s.gb, logs: s.logs });

for (const sd of SEEDS) {
  SEED = sd; reset(); OR = { aaron: {}, karolina: {}, tadd: [], tedit: {}, cal: [] };
  const R = rng(sd); FR = rng(sd * 7 + 1);
  const D = [await device('A-tel', 'aaron'), await device('A-ipad', 'aaron'), await device('K-tel', 'karolina'), await device('K-pc', 'karolina')];
  STALE = true;
  const log = [];
  for (let i = 0; i < OPS; i++) {
    const d = D[Math.floor(R() * D.length)], a = pickAct(R);
    try { log.push(d.name + ': ' + await ACT[a](d, R)); }
    catch (e) { errs.push(`semilla ${sd} · ${d.name} · ${a}: ${String(e.message).split('\n')[0]}`); log.push(d.name + ': ' + a + ' ✗'); }
  }
  /* la red vuelve: todo tiene que converger */
  for (const k in NET) NET[k] = 'ok'; STALE = false;
  await Promise.all(D.map(d => d.bg)).catch(() => {});
  for (let r = 0; r < 4; r++) for (const d of D) { await d.pg.evaluate(async () => { if (window.Cal && Cal.tick) await Cal.tick(); await PBSync.run('fin'); if (window.Cal && Cal.tick) await Cal.tick(); }); await d.pg.waitForTimeout(150); }
  await Promise.all(D.map(d => d.pg.waitForTimeout(300)));
  const st = {}; for (const d of D) st[d.name] = await state(d);
  const tag = `[semilla ${sd}]`;
  console.log(`${tag} ${OPS} acciones · ${stats.reqs} pedidos · ${stats.fails} fallas · ${stats.lost} respuestas perdidas · ${stats.stale} lecturas viejas · ${stats.c409} choques`);
  /* 1. mismo perfil, mismo estado; y el repo igual */
  for (const [a, b, p] of [['A-tel', 'A-ipad', 'aaron'], ['K-tel', 'K-pc', 'karolina']]) {
    const sa = clean(st[a]), sb = clean(st[b]), rp = J(`users/${p}/progress.json`) || {};
    const diff = Object.keys(sa).filter(k => !eq(sa[k], sb[k]));
    ok(!diff.length, `${tag} ${p}: los dos dispositivos quedan iguales` + (diff.length ? ' (distinto: ' + diff.join(', ') + ')' : ''));
    const rv = { courses: rp.courses || {}, goal: (rp.cfg || {}).goal, frz: rp.frz || null, ach: rp.ach || {}, bonus: rp.bonus || {}, gb: rp.gb || {}, logs: rp.logs || {} };
    const rdiff = Object.keys(sa).filter(k => !eq(sa[k] == null ? null : sa[k], rv[k] == null ? null : rv[k]));
    ok(!rdiff.length, `${tag} ${p}: el repo tiene lo mismo que los dispositivos` + (rdiff.length ? ' (distinto: ' + rdiff.join(', ') + ')' : ''));
    /* 2. nada se perdió: lo último de cada favorita, quitada y corrección */
    const lost = [];
    for (const c in OR[p]) { if (c === 'goal') continue; for (const kind in OR[p][c]) for (const k in OR[p][c][kind]) {
      if (kind === 'edf') { const [ik, f] = k.split('.'), rec = ((sa.courses[c] || {}).ed || {})[ik], want = OR[p][c].edf[k];
        if (!rec || rec[f] !== want.v) lost.push(`${c}.ed.${ik}.${f} quería ${JSON.stringify(want.v)} y quedó ${JSON.stringify(rec && rec[f])}`); continue; }
      const want = OR[p][c][kind][k], got = ((sa.courses[c] || {})[kind] || {})[k]; if (!eq(want, got)) lost.push(`${c}.${kind}.${k} quería ${JSON.stringify(want)} y quedó ${JSON.stringify(got)}`); } }
    ok(!lost.length, `${tag} ${p}: no se perdió ninguna favorita, quitada ni corrección` + (lost.length ? ': ' + lost.slice(0, 3).join(' | ') : ''));
    if (OR[p].goal) ok(sa.goal === OR[p].goal.v, `${tag} ${p}: queda la última meta elegida (${OR[p].goal.v}; quedó ${sa.goal})`);
    /* 3. el registro de cada dispositivo (XP y días) llegó entero al repo */
    for (const n of [a, b]) ok(eq(st[n].own, (rp.logs || {})[st[n].dev] || {}), `${tag} ${n}: su XP por día está entera en el repo`);
    /* 4. sin pendientes */
    for (const n of [a, b]) ok(!st[n].dirty && !st[n].err && !Object.keys(st[n].calq).length, `${tag} ${n}: sin cambios pendientes ni error (${JSON.stringify({ dirty: st[n].dirty, err: st[n].err, calq: Object.keys(st[n].calq).length })})`);
    /* 5. el resumen del repo es el de ahora */
    const sum = J(`users/${p}/summary.json`) || {};
    ok(sum.streak === st[a].streak && sum.xpw === st[a].extra.xpw, `${tag} ${p}: el resumen del repo coincide (racha ${sum.streak}/${st[a].streak}, XP semana ${sum.xpw}/${st[a].extra.xpw})`);
    /* 6. el otro ve ese resumen y, si es su tutor, su progreso */
    const o = p === 'aaron' ? ['K-tel', 'K-pc'] : ['A-tel', 'A-ipad'];
    for (const n of o) ok(eq(st[n].peers[p], sum), `${tag} ${n} ve el resumen actual de ${p}`);
    for (const n of o) ok(eq(st[n].peerP, rp), `${tag} ${n} (tutor) ve el progreso actual de ${p}`);
  }
  /* 7. lo del tutor y el calendario llegó a todos */
  const allTx = D.map(d => d.name);
  for (const { c, tx } of OR.tadd) {
    const seen = await Promise.all(D.filter(d => LC[d.p] === c).map(d => d.pg.evaluate(([c, tx]) => Object.values(LearnCourse(c).items).some(it => it.tx === tx) || (PBSync.files(c).words || []).some(w => w.tx === tx && !w.del), [c, tx])));
    const w = (J(`courses/${c}/words.json`) || { words: [] }).words.filter(x => x.tx === tx && !x.del).length;
    ok(seen.every(Boolean) && w === 1, `${tag} frase del tutor «${tx}»: una sola vez en el repo y la ven las estudiantes (${w})`);
  }
  for (const ck in OR.tedit) {
    const [c, k] = ck.split(':'), want = OR.tedit[ck], e = (J(`courses/${c}/edits.json`) || { ed: {} }).ed[k];
    if (e && e.n !== want) continue;   // otro cambio más nuevo (del mismo tutor en otro dispositivo) la reemplazó
    const stu = Object.keys(LC).find(p => LC[p] === c), mine = ((st[stu === 'aaron' ? 'A-tel' : 'K-tel'].courses[c] || {}).ed || {})[k];
    const exp = mine && mine.n != null && fT(mine, 'n') > fT(e, 'n') ? mine.n : want;   // la corrección propia más nueva gana en ese campo
    const seen = await Promise.all(D.filter(d => LC[d.p] === c).map(d => d.pg.evaluate(([c, k]) => (Learn.item(c, k) || {}).n, [c, k])));
    ok(seen.every(x => x === exp), `${tag} la edición del tutor en ${k} llega a la estudiante, salvo que ella la haya corregido después (${JSON.stringify(seen)} · ${exp})`);
  }
  const ev = (J('social/calendar.json') || { ev: {} }).ev, titles = Object.values(ev).filter(e => !e.del).map(e => e.title);
  const missing = OR.cal.filter(tl => !titles.includes(tl)), dup = titles.filter((tl, i) => titles.indexOf(tl) !== i);
  ok(!missing.length && !dup.length, `${tag} los ${OR.cal.length} eventos del calendario están una sola vez` + (missing.length ? ' (faltan: ' + missing.join(', ') + ')' : '') + (dup.length ? ' (repetidos: ' + dup.join(', ') + ')' : ''));
  for (const d of D) ok(OR.cal.every(tl => Object.values((st[d.name].cal || { ev: {} }).ev).some(e => e.title === tl && !e.del)), `${tag} ${d.name} ve todos los eventos`);
  /* 8. la pantalla dice lo mismo en todos */
  const chips = {};
  for (const d of D) { await learnMode(d, LC[d.p]); chips[d.name] = await d.pg.evaluate(() => (document.querySelector('#stkchip') || {}).textContent || ''); }
  ok(chips['A-tel'] === chips['A-ipad'] && chips['K-tel'] === chips['K-pc'], `${tag} la racha de arriba es la misma en los dos dispositivos de cada uno (${JSON.stringify(chips)})`);
  for (const d of D) {
    await d.pg.evaluate(() => { Learn.LV.tab = 'social'; __pb.render(); });
    const other = d.p === 'aaron' ? 'karolina' : 'aaron', s = J(`users/${other}/summary.json`) || {}, txt = await d.pg.evaluate(() => (document.querySelector('.card.peer') || {}).textContent || '');
    ok(!/todavía sin datos|jeszcze brak danych/i.test(txt) && txt.includes(String(s.xpw)), `${tag} ${d.name}: Juntos muestra lo actual del otro (${s.xpw} XP)`);
  }
  if (errs.some(e => e.includes('semilla ' + sd))) console.log('acciones:\n  ' + log.join('\n  '));
  for (const d of D) await d.ctx.close();
}
await br.close(); srv.kill();
console.log(errs.length ? '\n' + errs.length + ' fallas:\n' + errs.join('\n') : '\nTodo bien: F20 pasa.');
process.exit(errs.length ? 1 : 0);
