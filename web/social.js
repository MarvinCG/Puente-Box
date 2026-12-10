(function () {
'use strict';
/* Puente Box — social (Fase 4): ver el avance del otro, duelo semanal, retos y reacciones rápidas.
   Solo se comparte el resumen (users/<perfil>/summary.json). Duelos, retos y reacciones viven en social/*.json:
   cada entrada tiene un ID único; si dos escriben a la vez, se vuelve a leer, se fusiona y se reintenta (PBSync.update).
   Semanas de lunes a domingo, cada uno en su zona horaria (Costa Rica UTC−6, Polonia UTC+1/UTC+2): el resumen trae la
   semana actual y la anterior (wk/met/xpw y pwk/pmet/pxpw), así el duelo se compara por la misma semana aunque uno ya
   haya cambiado de semana y el otro no. */
let X = null;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BONUS = 20, EMOJI = ['👏', '🔥', '🇨🇷', '🇵🇱'];
const LT = {
es: {
 other: 'Así va {n}', upd: 'actualizado {t}', never: 'todavía sin datos', streak: 'racha', xpw: 'XP esta semana', unit: 'Va en', today: 'Hoy', yes: '✅ ya practicó', no: '⏳ todavía no', ach: 'Logros',
 duel: 'Duelo de la semana', duelSub: 'Gana quien cumpla más días su meta diaria; si empatan, quien sume más XP.', you: 'Tú', lead: 'Va ganando {n}', leadMe: 'Vas ganando tú', lvl: 'nivel {n}', tie: 'Van empatados', left: 'Quedan {n} días', left_1: 'Queda {n} día', last: 'Último día', won: 'Duelos ganados: {a} · {b} · empates: {c}', hist: 'Historial',
 wkWin: 'Semana del {w}: ganó {n}', wkWinMe: 'Semana del {w}: ganaste tú', wkTie: 'Semana del {w}: empate',
 react: 'Reacciona', reacted: 'Enviado {e}', feed: 'Reacciones', rxTo: '{n} reaccionó {e}', rxMine: 'Le mandaste {e}',
 ch: 'Retos', chLesson: 'Te reto a terminar «{l}» hoy', chRev: 'Repasa conmigo hoy', chSend: 'Retar', chSent: 'Reto enviado a {n}.', chDup: 'Hoy ya le enviaste ese reto a {n}. Mañana puedes enviar otro.', chSentToday: 'enviado hoy ✓', chFor: 'Para ti', chBy: 'De ti a {n}', chDone: '✅ cumplido · +{x} XP para los dos', chOpen: '⏳ pendiente', chOld: 'vencido', chNone: 'Sin retos activos.', chGot: '¡{n} te retó!', chOk: '¡Reto cumplido! +{x} XP',
 days: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], nosync: 'Para competir hace falta conexión.', now: 'hace un momento', mins: 'hace {n} min', hours: 'hace {n} h', daysAgo: 'hace {n} días', daysAgo_1: 'hace {n} día'
},
pl: {
 other: 'Postępy: {n}', upd: 'aktualizacja {t}', never: 'jeszcze brak danych', streak: 'seria', xpw: 'XP w tym tygodniu', unit: 'Jest w', today: 'Dziś', yes: '✅ już ćwiczył(a)', no: '⏳ jeszcze nie', ach: 'Osiągnięcia',
 duel: 'Pojedynek tygodnia', duelSub: 'Wygrywa ten, kto więcej dni osiągnie dzienny cel; przy remisie — kto ma więcej XP.', you: 'Ty', lead: 'Prowadzi: {n}', leadMe: 'Prowadzisz', lvl: 'poziom {n}', tie: 'Remis', left: 'Zostało dni: {n}', last: 'Ostatni dzień', won: 'Wygrane pojedynki: {a} · {b} · remisy: {c}', hist: 'Historia',
 wkWin: 'Tydzień {w}: wygrana: {n}', wkWinMe: 'Tydzień {w}: Twoja wygrana', wkTie: 'Tydzień {w}: remis',
 react: 'Zareaguj', reacted: 'Wysłano {e}', feed: 'Reakcje', rxTo: '{n} reaguje {e}', rxMine: 'Wysłałeś/aś {e}',
 ch: 'Wyzwania', chLesson: 'Wyzywam cię: skończ dziś „{l}”', chRev: 'Powtarzaj dziś ze mną', chSend: 'Wyzwij', chSent: 'Wyzwanie wysłane: {n}.', chDup: 'Dziś już wysłano to wyzwanie ({n}). Jutro możesz wysłać kolejne.', chSentToday: 'wysłane dziś ✓', chFor: 'Dla ciebie', chBy: 'Od ciebie dla: {n}', chDone: '✅ wykonane · +{x} XP dla obojga', chOpen: '⏳ czeka', chOld: 'wygasło', chNone: 'Brak aktywnych wyzwań.', chGot: '{n} rzuca ci wyzwanie!', chOk: 'Wyzwanie wykonane! +{x} XP',
 days: ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'], nosync: 'Do rywalizacji potrzebne jest połączenie.', now: 'przed chwilą', mins: '{n} min temu', hours: '{n} godz. temu', daysAgo: '{n} dni temu', daysAgo_1: '{n} dzień temu'
}};
const t = (k, p) => { const D = LT[X.lang()] || LT.es; let s = (p && p.n != null && D[k + PBF(X.lang(), p.n)]) || D[k]; if (s == null) s = LT.es[k] || k; if (p && typeof s === 'string') for (const x in p) s = s.split('{' + x + '}').join(p[x]); return s; };
const ago = ts => { const s = (Date.now() - ts) / 1000; return s < 60 ? t('now') : s < 3600 ? t('mins', { n: Math.floor(s / 60) }) : s < 86400 ? t('hours', { n: Math.floor(s / 3600) }) : t('daysAgo', { n: Math.floor(s / 86400) }); };
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function other() { const P = X.profiles(), me = X.me(); if (!P || !me) return null; const id = Object.keys(P.profiles).find(x => x !== me.id); return id ? Object.assign({ id }, P.profiles[id]) : null; }
const mine = () => Object.assign({ p: X.me().id, streak: Learn.streak() }, Learn.extra());
const soc = () => PBSync.social() || { duels: [], challenges: [], reactions: [] };
/* nombre de una lección en el idioma de quien mira: «Lección 2 · Conocer a la familia tica» */
function lessonName(lid, s) {
  const m = String(lid || '').match(/^([a-z]+):([^:]+):(.+)$/); if (!m) return '';
  const K = window.LearnCourse && LearnCourse(m[1]), u = K && K.units.find(x => x.k === m[2]);
  const l = m[3] === 'dl' ? Learn.t('dialog') : m[3] === 'rev' ? Learn.t('unitRev') : Learn.t('lesson', { n: m[3] });
  return l + ' · ' + (u ? (u[X.lang()] || u.es) : (X.lang() === 'pl' ? s && s.unitNamePl : s && s.unitName) || m[2]);
}

/* «2026-W49» → «30 nov – 6 dic» (lunes a domingo de esa semana ISO) */
function weekLabel(wk) {
  const m = /^(\d{4})-W(\d{2})$/.exec(wk || ''); if (!m) return wk || '';
  const j4 = Date.UTC(+m[1], 0, 4), mon = j4 - ((new Date(j4).getUTCDay() + 6) % 7) * 864e5 + (+m[2] - 1) * 7 * 864e5;
  try { const f = new Intl.DateTimeFormat(X.lang() === 'pl' ? 'pl-PL' : 'es-CR', { day: 'numeric', month: 'short', timeZone: 'UTC' }); return f.format(mon) + ' – ' + f.format(mon + 6 * 864e5); } catch (e) { return wk; }
}
/* el emoji de la reacción sube y se desvanece desde su botón */
function floatEmoji(e) {
  if (window.VFX && VFX.reduce()) return;
  const b = document.querySelector(`[data-a="sreact"][data-e="${e}"]`); if (!b) return;
  const r = b.getBoundingClientRect(), f = document.createElement('span');
  f.className = 'floatemo'; f.textContent = e; f.setAttribute('aria-hidden', 'true'); f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = r.top + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 1100);
}
/* ---- el otro en SU día: su resumen se escribe cuando abre la app, así que «hoy» y la racha se calculan con su zona
   horaria (tz en summary.json). Antes, de noche en Costa Rica salía «ya practicó» por lo de ayer de Karolina, y una racha
   perdida seguía viéndose hasta que volvía a abrir la app. */
function dayIn(tz) {
  try { const o = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).forEach(x => { o[x.type] = Number(x.value); });
    if (o.year && o.month && o.day) return Math.floor(Date.UTC(o.year, o.month - 1, o.day) / 864e5) + (window.__shift || 0); } catch (e) {}
  return X.today();
}
function peerState(s) {
  if (!s) return { streak: 0, today: false, risk: false };
  const pd = s.tz ? dayIn(s.tz) : X.today(), today = !!s.today && s.day === pd;
  let streak = s.streak || 0;
  if (streak && !today) { const last = s.today ? s.day : s.day - 1, missed = pd - 1 - last; if (missed > (s.frz || 0)) streak = 0; }   // con protectores de racha sigue viva
  return { streak, today, risk: streak > 0 && !today, day: pd };
}
/* ---- duelo: datos de la semana K de un resumen (actual o anterior) */
function weekOf(s, K) {
  if (!s) return { met: [false, false, false, false, false, false, false], xp: 0, ok: false };
  if (s.wk === K) return { met: s.met || [], xp: s.xpw || 0, ok: true };
  if (s.pwk === K) return { met: s.pmet || [], xp: s.pxpw || 0, ok: true };
  return { met: [false, false, false, false, false, false, false], xp: 0, ok: false };   // no practicó (o su resumen es viejo)
}
function score(w) { return { days: (w.met || []).filter(Boolean).length, xp: w.xp || 0 }; }
function winner(a, b, ia, ib) { const A = score(a), B = score(b); if (A.days !== B.days) return A.days > B.days ? ia : ib; if (A.xp !== B.xp) return A.xp > B.xp ? ia : ib; return null; }
/** cierra la semana anterior (la escribe en social/duels.json el primero que la ve terminada para los dos) */
const BUSY = {};
async function closeWeek() {
  const o = other(); if (!o || !PBSync.conf()) return;
  const me = mine(), them = X.peers()[o.id]; if (!them) return;
  const K = me.pwk;   // la semana que ya terminó para mí
  if (!K || soc().duels.some(d => d.id === K)) return;
  const theirsDone = them.wk > K;   // también terminó para el otro
  if (!theirsDone) return;
  const a = weekOf(me, K), b = weekOf(them, K);
  if (!score(a).days && !score(a).xp && !score(b).days && !score(b).xp) return;   /* nadie practicó esa semana: no hay duelo que guardar */
  const item = { id: K, wk: K, r: { [me.p]: score(a), [o.id]: score(b) }, w: winner(a, b, me.p, o.id), t: Date.now() };
  const d = await PBSync.update('social/duels.json', x => { x.items = x.items || []; if (!x.items.some(y => y.id === K)) x.items.push(item); }, `duelo ${K}`, { v: 1, items: [] });
  PBSync.setSocial('duels', d.items);
}

/* ---- retos: el que lo recibe lo marca cumplido; cada uno suma su bonus una sola vez */
function chDone(c, ch) {
  const S = X.S(), cs = (S.courses || {})[c] || {}, les = cs.les || {};
  if (ch.kind === 'review') { const r = les._rev; return !!(r && r.t > ch.t); }
  const l = les[ch.target]; return !!(l && l.t > ch.t);
}
const chOld = ch => !ch.done && Date.now() - ch.t > 36 * 3600 * 1000;
/* día local de un momento (para «uno por día» y «cumplido hoy») */
const dayOf = ms => Math.floor((ms - new Date(ms).getTimezoneOffset() * 6e4) / 864e5);
/** ¿ya mandé hoy un reto de este tipo a esa persona? (uno por día por tipo) */
const sentToday = (kind, to) => soc().challenges.some(x => x.from === X.me().id && x.to === to && x.kind === kind && dayOf(x.t) === X.today());
/** la lista que se ve: activos y cumplidos hoy; sin vencidos ni viejos; los iguales, una sola vez */
function chVisible(me) {
  const seen = new Set();
  return soc().challenges.filter(ch => (ch.to === me || ch.from === me) && (ch.done ? dayOf(ch.done.t) === X.today() : !chOld(ch)))
    .sort((x, y) => (x.done ? 1 : 0) - (y.done ? 1 : 0) || y.t - x.t)
    .filter(ch => { const k = [ch.from, ch.to, ch.kind, ch.target || '', ch.done ? 'd' : 'p'].join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
}
async function checkChallenges() {
  if (!PBSync.conf()) return;
  const me = X.me().id, list = soc().challenges, todo = list.filter(ch => ch.to === me && !ch.done && !chOld(ch) && chDone(ch.c, ch));
  for (const ch of todo) {
    const d = await PBSync.update('social/challenges.json', x => { const y = (x.items || []).find(z => z.id === ch.id); if (y && !y.done) y.done = { t: Date.now(), by: me }; }, `reto cumplido ${ch.id}`, { v: 1, items: [] });
    PBSync.setSocial('challenges', d.items);
  }
  let got = 0; const S = X.S(); S.bonus = S.bonus || {};
  soc().challenges.forEach(ch => { if (ch.done && (ch.to === me || ch.from === me) && !S.bonus[ch.id]) { S.bonus[ch.id] = { t: Date.now() }; Learn.addXP(BONUS); got++; } });
  if (got) { Learn.save(); X.toast(t('chOk', { x: BONUS * got })); }
}
function notifyNew() {
  const L = X.L(), me = X.me().id; L.seen = L.seen || {};
  let n = 0; const o = other();
  soc().challenges.forEach(ch => { if (ch.to === me && !L.seen[ch.id]) { L.seen[ch.id] = 1; if (Date.now() - ch.t < 36e5 * 36) { n++; X.toast(t('chGot', { n: o ? o.name : '' })); } } });
  soc().reactions.forEach(r => { if (r.to === me && !L.seen[r.id]) { L.seen[r.id] = 1; if (Date.now() - r.t < 36e5 * 72) { n++; X.toast(t('rxTo', { n: o ? o.name : '', e: r.e })); } } });
  if (n) X.saveL();
}
function badge() {
  const L = X.L() || {}, me = X.me() ? X.me().id : '', seen = L.seenTab || 0;
  return soc().challenges.filter(ch => ch.to === me && !ch.done && !chOld(ch) && ch.t > seen).length + soc().reactions.filter(r => r.to === me && r.t > seen).length;
}

/* ---- vista */
const dots = met => `<span class="dots">${t('days').map((d, i) => `<i class="${met[i] ? 'on' : ''}" title="${esc(d)}">${esc(d)}</i>`).join('')}</span>`;
function html(c) {
  const o = other(); if (!o) return '';
  const L = X.L(); L.seenTab = Date.now(); X.saveL();
  const me = mine(), them = X.peers()[o.id], K = me.wk, a = weekOf(me, K), b = weekOf(them, K), w = winner(a, b, 'me', 'o');
  const lang = X.lang(), left = 6 - Learn.weekday(X.today());
  const hist = soc().duels.filter(d => Object.values(d.r || {}).some(x => x.days || x.xp)).sort((x, y) => y.wk < x.wk ? -1 : 1), wins = { me: 0, o: 0, tie: 0 };
  hist.forEach(d => { if (!d.w) wins.tie++; else if (d.w === me.p) wins.me++; else wins.o++; });
  const ps = peerState(them), ach = them && them.ach ? them.ach.map(k => (window.Learn && Learn.t('ach_' + k)) || k) : [];
  const card = `<div class="card peer"><h2>🤝 ${esc(t('other', { n: o.name }))}</h2>${them ? `<div class="kvs">
     <div class="kvr"><span>🔥 ${esc(t('streak'))}</span><b id="pstreak">${ps.streak}</b></div><div class="kvr"><span>⭐ ${esc(t('xpw'))}</span><b>${them.xpw != null ? them.xpw : them.xpWeek || 0}</b></div>
     <div class="kvr"><span>${esc(t('unit'))}</span><b>${esc((lang === 'pl' ? them.unitNamePl : them.unitName) || them.unit || '—')}${them.level ? ' · ' + esc(t('lvl', { n: them.level })) : ''}${them.pct != null ? ' · ' + them.pct + ' %' : ''}</b></div>
     <div class="kvr"><span>${esc(t('today'))}</span><b id="ptoday">${esc(ps.today ? t('yes') : t('no'))}</b></div></div>
     ${ach.length ? `<div class="achs mt">${ach.map(a => `<span class="ach on">🏅 ${esc(a)}</span>`).join('')}</div>` : ''}` : `<p class="small">${esc(t('never'))}</p>`}
     <div class="rx mt"><span class="small">${esc(t('react'))}:</span>${EMOJI.map(e => `<button class="rxb" data-a="sreact" data-e="${e}" aria-label="${esc(t('react'))} ${e}">${e}</button>`).join('')}</div></div>`;
  const duel = `<div class="card duel"><h2>⚔️ ${esc(t('duel'))}</h2><p class="small">${esc(t('duelSub'))}</p>
     <div class="drow"><b>${esc(t('you'))}</b>${dots(a.met)}<span>${score(a).days} · ${a.xp} XP</span></div>
     <div class="drow"><b>${esc(o.name)}</b>${dots(b.met)}<span>${score(b).days} · ${b.xp} XP</span></div>
     <div class="dres">${esc(w === 'me' ? t('leadMe') : w === 'o' ? t('lead', { n: o.name }) : t('tie'))} · ${esc(left > 0 ? t('left', { n: left }) : t('last'))}</div>
     <div class="small">${esc(t('won', { a: t('you') + ' ' + wins.me, b: o.name + ' ' + wins.o, c: wins.tie }))}</div>
     ${hist.length ? `<details class="mt"><summary class="small">${esc(t('hist'))}</summary>${hist.slice(0, 12).map(d => `<div class="small">${esc(d.w === me.p ? t('wkWinMe', { w: weekLabel(d.wk) }) : d.w ? t('wkWin', { w: weekLabel(d.wk), n: o.name }) : t('wkTie', { w: weekLabel(d.wk) }))}</div>`).join('')}</details>` : ''}</div>`;
  const chs = chVisible(me.p), sentL = sentToday('lesson', o.id), sentR = sentToday('review', o.id);
  const chLabel = ch => ch.kind === 'review' ? t('chRev') : t('chLesson', { l: lessonName(ch.target) || ch.label || ch.target });
  const myLesson = them && them.lid ? lessonName(them.lid, them) : '';
  const chal = `<div class="card"><h2>🎯 ${esc(t('ch'))}</h2>
     ${them && them.lid ? `<button class="btn s" data-a="schal" data-k="lesson" id="schl"${sentL ? ' disabled' : ''}>${esc(t('chLesson', { l: myLesson }))}${sentL ? ' · ' + esc(t('chSentToday')) : ''}</button>` : ''}
     <button class="btn s mt" data-a="schal" data-k="review" id="schr"${sentR ? ' disabled' : ''}>${esc(t('chRev'))}${sentR ? ' · ' + esc(t('chSentToday')) : ''}</button>
     <div class="mt">${chs.length ? chs.map(ch => `<div class="chr"><div class="small">${esc(ch.to === me.p ? t('chFor') : t('chBy', { n: o.name }))}</div><b>${esc(chLabel(ch))}</b><div class="small">${esc(ch.done ? t('chDone', { x: BONUS }) : chOld(ch) ? t('chOld') : t('chOpen'))}</div></div>`).join('') : `<p class="small">${esc(t('chNone'))}</p>`}</div></div>`;
  const rx = soc().reactions.filter(r => r.to === me.p || r.from === me.p).sort((x, y) => y.t - x.t).slice(0, 10);
  const feed = rx.length ? `<div class="card"><h2>💬 ${esc(t('feed'))}</h2>${rx.map(r => `<div class="small">${esc(r.from === me.p ? t('rxMine', { e: r.e }) : t('rxTo', { n: o.name, e: r.e }))} · ${esc(ago(r.t))}</div>`).join('')}</div>` : '';
  return (window.Gift ? Gift.card() : '') + card + duel + chal + feed;
}
const A = {
  sreact: async d => {
    const o = other(); if (!o) return; if (BUSY.re && Date.now() - BUSY.re < 3000) return; BUSY.re = Date.now();   /* un toque = una reacción */
    const item = { id: uid('r'), from: X.me().id, to: o.id, e: d.e, t: Date.now() };
    floatEmoji(d.e); if (window.SFX) SFX.play('pop');   /* respuesta inmediata, antes de que termine de subir */
    try { const r = await PBSync.update('social/reactions.json', x => { x.items = (x.items || []).concat([item]).slice(-200); }, `reacción ${d.e}`, { v: 1, items: [] }); PBSync.setSocial('reactions', r.items); X.toast(t('reacted', { e: d.e })); }
    catch (e) { X.toast(e.message === 'offline' || e.message === 'nosync' || /fetch|network|Failed/i.test(e.message) ? t('nosync') : X.err(e.message)); }
  },
  schal: async d => {
    const o = other(); if (!o || BUSY.ch) return; const them = X.peers()[o.id] || {}, c = them.course || 'pl';
    const kind = d.k === 'lesson' ? 'lesson' : 'review', target = kind === 'lesson' ? them.lid : null, now = Date.now();
    /* sin duplicados: un doble toque (o tocar de nuevo porque tardó) ya no manda el mismo reto otra vez */
    if (sentToday(kind, o.id) || soc().challenges.some(x => x.from === X.me().id && x.to === o.id && x.kind === kind && (x.target || null) === (target || null) && !x.done && now - x.t < 36 * 36e5)) { X.toast(t('chDup', { n: o.name })); return; }   /* uno por día por tipo */
    BUSY.ch = true;
    const item = { id: uid('c'), from: X.me().id, to: o.id, c, kind: d.k === 'lesson' ? 'lesson' : 'review', target: d.k === 'lesson' ? them.lid : null, label: d.k === 'lesson' ? them.lname + (them.unitName ? ' · ' + them.unitName : '') : '', t: Date.now(), done: null };
    try { const r = await PBSync.update('social/challenges.json', x => { x.items = (x.items || []).concat([item]).slice(-200); }, 'reto', { v: 1, items: [] }); PBSync.setSocial('challenges', r.items); X.toast(t('chSent', { n: o.name })); if (window.SFX) SFX.play('pop'); X.render(); }
    catch (e) { X.toast(e.message === 'offline' || e.message === 'nosync' || /fetch|network|Failed/i.test(e.message) ? t('nosync') : X.err(e.message)); }
    finally { BUSY.ch = false; }
  }
};
/* después de cada sincronización */
let ticking = false;
async function tick() { if (!X || !X.me() || ticking) return; ticking = true; try { await checkChallenges(); notifyNew(); await closeWeek(); } catch (e) { console.warn(e); } finally { ticking = false; } }
window.Social = { init(ctx) { X = ctx; }, html, A, badge, tick, weekOf, winner, score, closeWeek, checkChallenges, t, peerState, dayIn, weekLabel };
})();
