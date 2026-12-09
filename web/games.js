(function () {
'use strict';
/* Puente Box — juegos (Fase 6), dentro de la ruta (un juego al final de cada unidad) y en Repaso › Juegos.
   De Polski Box: emparejar, escucha y elige, contrarreloj, ordena la frase, registro y deletrear.
   Propuestos para Tico Box: dictado, tico ↔ neutro, ¿usted, vos o tú?, «¿Se lo dirías a la suegra?», cloze en diálogos y direcciones.
   Todos los temporizadores de un juego quedan registrados en ese juego y se cancelan al salir o terminar (sin fugas).
   Los juegos de escucha solo usan frases con voz; en el curso tico, si hay menos de 8 grabadas, aparecen desactivados. */
let X = null;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LT = {
es: {
 games: 'Juegos', play: 'Jugar', needVoice: 'Faltan grabaciones', noGame: 'Todavía no hay frases suficientes para este juego.', time: '{s} s', score: '{n} puntos', pts: 'Puntos', score_1: '{n} punto', done: '¡Juego terminado!', again: 'Otra vez', close: 'Cerrar', cont: 'Continuar', check: 'Comprobar', next: 'Siguiente', right: '¡Bien!', wrong: 'Era: {a}', pairs: 'Parejas: {n} de {m}', moves: '{n} intentos', moves_1: '{n} intento',
 g_mem: 'Emparejar', g_listen: 'Escucha y elige', g_blitz: 'Contrarreloj', g_order: 'Ordena la frase', g_reg_pl: '¿Formal o informal?', g_reg_tico: '¿Se lo dirías a la suegra?', g_spell: 'Deletrear', g_dict: 'Dictado', g_trad_pl: 'Polaco ↔ español', g_trad_tico: 'Tico ↔ neutro', g_uvt: '¿Usted, vos o tú?', g_cloze: 'Completa el diálogo', g_dir: 'Direcciones a la tica',
 d_mem: 'Une cada frase con su significado.', d_listen: 'Escucha y elige qué significa.', d_blitz: '60 segundos: todas las que puedas.', d_order: 'Toca las palabras en orden.', d_reg: 'Elige el registro de cada frase.', d_spell: 'Escribe la frase letra por letra.', d_dict: 'Escucha y escribe.', d_spell_e: 'Elige las letras que faltan.', d_dict_e: 'Escucha y arma la frase.', d_trad: 'Traduce en los dos sentidos.', d_uvt: 'Elige el tratamiento que va.', d_cloze: 'Elige la palabra que falta.', d_dir: '¿Qué te están indicando?',
 r_F: 'formal', r_N: 'neutral', r_I: 'informal', r_C: 'coloquial', typeHere: 'Escribe aquí…', unitGame: 'Juego de la unidad'
},
pl: {
 games: 'Gry', play: 'Graj', needVoice: 'Brakuje nagrań', noGame: 'Za mało zwrotów do tej gry.', time: '{s} s', score: 'punkty: {n}', pts: 'Punkty', done: 'Koniec gry!', again: 'Jeszcze raz', close: 'Zamknij', cont: 'Dalej', check: 'Sprawdź', next: 'Dalej', right: 'Dobrze!', wrong: 'Poprawnie: {a}', pairs: 'Pary: {n} z {m}', moves: 'próby: {n}',
 g_mem: 'Dopasuj pary', g_listen: 'Posłuchaj i wybierz', g_blitz: 'Na czas', g_order: 'Ułóż zdanie', g_reg_pl: 'Formalnie czy nieformalnie?', g_reg_tico: 'Powiedział(a)byś to teściowej?', g_spell: 'Literuj', g_dict: 'Dyktando', g_trad_pl: 'Polski ↔ hiszpański', g_trad_tico: 'Tico ↔ neutralny', g_uvt: 'Usted, vos czy tú?', g_cloze: 'Uzupełnij dialog', g_dir: 'Wskazówki po kostarykańsku',
 d_mem: 'Połącz zwrot ze znaczeniem.', d_listen: 'Posłuchaj i wybierz znaczenie.', d_blitz: '60 sekund: ile zdążysz.', d_order: 'Dotykaj słów po kolei.', d_reg: 'Wybierz rejestr zwrotu.', d_spell: 'Napisz zwrot litera po literze.', d_dict: 'Posłuchaj i napisz.', d_spell_e: 'Wybierz brakujące litery.', d_dict_e: 'Posłuchaj i ułóż zdanie.', d_trad: 'Tłumacz w obie strony.', d_uvt: 'Wybierz właściwą formę zwracania się.', d_cloze: 'Wybierz brakujące słowo.', d_dir: 'Co ci wskazują?',
 r_F: 'formalny', r_N: 'neutralny', r_I: 'nieformalny', r_C: 'potoczny', typeHere: 'Pisz tutaj…', unitGame: 'Gra działu'
}};
const t = (k, p) => { const D = LT[X.lang()] || LT.es; let s = (p && p.n != null && D[k + PBF(X.lang(), p.n)]) || D[k]; if (s == null) s = LT.es[k] || k; if (p) for (const x in p) s = s.split('{' + x + '}').join(p[x]); return s; };
const GV = { g: null };
/* ---- temporizadores del juego actual: se cancelan todos al salir */
const T = { ids: new Set() };
function later(fn, ms) { const g = GV.g; const id = setTimeout(() => { T.ids.delete(id); if (GV.g === g) fn(); }, ms); T.ids.add(id); return id; }
function every(fn, ms) { const g = GV.g; const id = setInterval(() => { if (GV.g !== g) { clearInterval(id); T.ids.delete(id); return; } fn(); }, ms); T.ids.add(id); return id; }
function clearAll() { T.ids.forEach(id => { clearTimeout(id); clearInterval(id); }); T.ids.clear(); }

const KINDS = ['mem', 'listen', 'blitz', 'order', 'reg', 'spell', 'dict', 'trad', 'uvt', 'cloze', 'dir'];
const LC = c => window.LearnCourse(c);
const gl = (c, it) => c === 'pl' ? it.es : (it.neu || it.pl || '');
const live = (c, scope) => Object.keys(LC(c).items).filter(k => { const it = LC(c).items[k]; return it.t === 'w' && Learn.hidOf(c, k) === 0 && (!scope || it.u === scope); });
const voiced = (c, ks) => ks.filter(k => Learn.hasAudio(c, k));
/* las frases y líneas se miran ya editadas por el tutor, y las de diálogo sin las ocultas o eliminadas */
const txOf = (c, k) => (Learn.item(c, k) || LC(c).items[k]).tx;
const liveDl = c => Object.keys(LC(c).items).filter(k => LC(c).items[k].t === 'd' && Learn.hidOf(c, k) === 0);
function pool(c, kind, scope) {
  let ks = live(c, scope); const items = LC(c).items, T = k => txOf(c, k);
  if (ks.length < 6 && scope) ks = live(c);   // unidad pequeña: se completa con el curso
  if (kind === 'listen' || kind === 'dict') return voiced(c, ks.length >= 8 ? ks : live(c));
  if (kind === 'order') return ks.filter(k => { const n = T(k).split(/\s+/).length; return n >= 3 && n <= 9 && !/\//.test(T(k)); });
  if (kind === 'reg') return ks.filter(k => items[k].r && (c === 'tico' || 'FI'.includes(items[k].r)));
  if (kind === 'spell') return ks.filter(k => T(k).split(/\s+/).length <= 2 && T(k).length <= 18 && !/\//.test(T(k)));
  if (kind === 'uvt') return live(c).filter(k => /\b(usted|vos|tú)\b/i.test(T(k)));
  if (kind === 'cloze') return liveDl(c).filter(k => (!scope || items[k].u === scope || ks.length < 6) && T(k).split(/\s+/).filter(w => w.replace(/[^\p{L}]/gu, '').length >= 4).length >= 1);
  if (kind === 'dir') return live(c, 'bus').filter(k => /metros|varas|cuadras|norte|sur|este|oeste|derecha|izquierda|contiguo|diagonal|costado|esquin|vuelta|rotonda|lejos|aquí nada más/i.test(T(k)));
  return ks;
}
function available(c, kind, scope) {
  if (kind === 'uvt' || kind === 'dir') { if (c !== 'tico') return null; }
  if (kind === 'spell' && c !== 'pl') return null;
  const p = pool(c, kind, scope), need = kind === 'mem' ? 6 : 4;
  if ((kind === 'listen' || kind === 'dict') && p.length < (c === 'tico' ? 8 : 4)) return { off: t('needVoice') };
  return p.length >= need ? { n: p.length } : null;
}
/* qué juegos se pueden jugar: se recalcula solo si cambia el curso, las grabaciones o lo oculto */
const LM = {};
function list(c, scope) {
  const te = ((PBSync.files(c) || {}).edits || {}), stamp = o => { let m = 0; for (const k in (o || {})) m = Math.max(m, (o[k] && o[k].t) || 0); return m; };
  const key = [scope || '', PBSync.voice(c).count(), Learn.hidStamp(c), stamp(te.ed), stamp(Learn.cs(c).ed)].join('|'), C = LC(c);   // cambia con lo oculto y las ediciones (no solo con la cantidad)
  const m = LM[c + ':' + (scope || '')]; if (m && m.C === C && m.key === key) return m.v;
  const v = KINDS.map(k => ({ k, a: available(c, k, scope) })).filter(x => x.a); LM[c + ':' + (scope || '')] = { C, key, v }; return v;
}
const name = (c, k) => t(k === 'reg' || k === 'trad' ? `g_${k}_${c}` : 'g_' + k);
/* juego de la unidad (en la ruta): uno distinto por unidad, entre los que se pueden jugar */
function unitGame(c, u) {
  const ok = list(c, u).filter(x => !x.a.off).map(x => x.k); if (!ok.length) return null;
  const i = LC(c).units.findIndex(x => x.k === u); return ok[(i * 5 + 3) % ok.length];
}
const regs = c => c === 'pl' ? ['F', 'I'] : ['F', 'N', 'I', 'C'];
function questions(c, kind, ks) {
  const items = LC(c).items, it = k => Learn.item(c, k);
  const opts = (k, field, n) => { const v = field(it(k)), seen = new Set([v]), o = [v]; for (const x of shuffle(live(c))) { const y = field(it(x)); if (y && !seen.has(y)) { seen.add(y); o.push(y); if (o.length > n) break; } } return shuffle(o); };
  const pick = shuffle(ks).slice(0, kind === 'blitz' ? 40 : 8);
  if (kind === 'listen') return pick.map(k => ({ k, audio: 1, ans: gl(c, it(k)), opts: opts(k, x => gl(c, x), 3) }));
  if (kind === 'blitz') return pick.map(k => ({ k, show: it(k).tx, ans: gl(c, it(k)), opts: opts(k, x => gl(c, x), 3) }));
  if (kind === 'trad') return pick.map((k, i) => i % 2 ? { k, show: gl(c, it(k)), ans: it(k).tx, opts: opts(k, x => x.tx, 3) } : { k, show: it(k).tx, ans: gl(c, it(k)), opts: opts(k, x => gl(c, x), 3) });
  if (kind === 'reg') return pick.map(k => ({ k, show: it(k).tx, sub: gl(c, it(k)), ans: t('r_' + it(k).r), opts: regs(c).map(r => t('r_' + r)) }));
  if (kind === 'order') return pick.map(k => ({ k, show: gl(c, it(k)), ans: it(k).tx, toks: shuffle(it(k).tx.split(/\s+/)), pick: [] }));
  if (kind === 'spell' || kind === 'dict') return pick.map(k => {
    const tx = it(k).tx, base = { k, audio: kind === 'dict' ? 1 : 0, show: kind === 'spell' ? gl(c, it(k)) : '', ans: tx };
    if (Learn.wmode(c) === 'easy') {   // sin teclado: el dictado se arma con fichas; deletrear es elegir las letras difíciles
      const ws = tx.split(/\s+/);
      if (kind === 'dict' && ws.length >= 3 && !/\//.test(tx)) return Object.assign(base, { toks: shuffle(ws), pick: [] });
      const q = Learn.lettersQ(c, tx); if (q.blanks.length) return Object.assign(base, q, { ans: tx.split(/\s+\/\s+/)[0] });
    }
    return Object.assign(base, { type: 1 });
  });
  if (kind === 'uvt') return pick.map(k => { const tx = it(k).tx, m = tx.match(/\b(usted|vos|tú)\b/i); return { k, show: tx.replace(m[0], '___'), sub: gl(c, it(k)), ans: m[0].toLowerCase(), opts: ['usted', 'vos', 'tú'] }; });
  if (kind === 'cloze') return pick.map(k => { const ln = it(k), ws = ln.tx.split(/\s+/), cand = ws.map((w, i) => [w.replace(/[^\p{L}]/gu, ''), i]).filter(([w]) => w.length >= 4), [w, i] = cand[Math.floor(Math.random() * cand.length)];
    const others = shuffle(liveDl(c).flatMap(j => it(j).tx.split(/\s+/).map(y => y.replace(/[^\p{L}]/gu, ''))).filter(y => y.length >= 4 && y.toLowerCase() !== w.toLowerCase()));
    const o = [w]; for (const y of others) { if (!o.some(z => z.toLowerCase() === y.toLowerCase())) o.push(y); if (o.length >= 4) break; }
    return { k, show: ws.map((x, j) => j === i ? x.replace(w, '___') : x).join(' '), sub: gl(c, ln), who: ln.w, ans: w, opts: shuffle(o) }; });
  if (kind === 'dir') return pick.map(k => ({ k, audio: Learn.hasAudio(c, k) ? 1 : 0, show: it(k).tx, ans: gl(c, it(k)), opts: opts(k, x => gl(c, x), 3) }));
  return [];
}
function start(c, kind, scope, lessonId) {
  const av = available(c, kind, scope); if (!av || av.off) { X.toast(av && av.off ? av.off : t('noGame')); return false; }   // sin frases o grabaciones suficientes no se empieza
  clearAll();
  const ks = pool(c, kind, scope);
  const g = GV.g = { c, kind, scope, lessonId, i: 0, ok: 0, tot: 0, xp: 0, fb: null, end: false, t0: Date.now(), wasOn: Learn.activeToday() };
  if (kind === 'mem') {
    const pk = shuffle(ks).slice(0, 6); g.cards = shuffle(pk.flatMap(k => [{ k, s: Learn.item(c, k).tx, side: 'a' }, { k, s: gl(c, Learn.item(c, k)), side: 'b' }]));
    g.open = []; g.found = {}; g.moves = 0;
  } else g.q = questions(c, kind, ks);
  if (kind === 'blitz') { g.left = 60; every(() => { g.left--; const el = document.getElementById('gleft'); if (el) { el.textContent = t('time', { s: g.left }); el.classList.toggle('hurry', g.left <= 10); } if (g.left > 0 && g.left <= 5 && window.SFX) SFX.play('tick'); if (g.left <= 0) finish(); }, 1000); }
  X.render(); after();
}
function after() { const g = GV.g; if (!g || g.end) return; const q = g.q && g.q[g.i]; if (q && q.audio && !g.fb) later(() => Learn.play(g.c, q.k), 80); const inp = document.getElementById('gans'); if (inp) inp.focus(); }
const norm = s => String(s || '').toLowerCase().replace(/[¡!¿?.,;:…"«»„”“()]/g, '').replace(/\s+/g, ' ').trim();
function answer(v) {
  const g = GV.g, q = g && g.q && g.q[g.i]; if (!q || g.fb || g.end) return;
  const r = q.type || q.toks || q.blanks ? Learn.checkText(v, q.ans, g.c) : 0, okk = q.type || q.toks || q.blanks ? r > 0 || norm(v) === norm(q.ans) : v === q.ans;
  g.tot++; if (okk) { g.ok++; if (!q.hint) { g.xp++; Learn.addXP(1); } }
  g.fb = { ok: okk, v, phon: r === 3 || r === 1 };
  if (g.kind === 'blitz') { later(next, okk ? 250 : 700); }
  g.fbIn = true; X.render(); g.fbIn = false;
  if (window.SFX) SFX.play(okk ? 'ok' : 'bad');
}
function next() { const g = GV.g; if (!g || g.end) return; g.fb = null; g.i++; if (g.i >= g.q.length) return finish(); X.render(); after(); }
function memTap(i) {
  const g = GV.g; if (!g || g.end || g.busy) return; const cd = g.cards[i]; if (!cd || g.found[cd.k] || g.open.indexOf(i) >= 0) return;
  g.open.push(i);
  if (g.open.length === 2) {
    g.moves++; const [a, b] = g.open.map(j => g.cards[j]);
    if (a.k === b.k && a.side !== b.side) { g.found[a.k] = 1; g.open = []; g.ok++; g.xp++; Learn.addXP(1); if (window.SFX) SFX.play('ok'); if (Object.keys(g.found).length === g.cards.length / 2) later(finish, 400); }
    else { g.busy = true; if (window.SFX) SFX.play('tap'); later(() => { g.open = []; g.busy = false; X.render(); }, 700); }
  }
  X.render();
}
function finish() {
  const g = GV.g; if (!g || g.end) return; clearAll(); g.end = true; g.xp += 5; Learn.addXP(5);
  if (g.lessonId) { const cs = Learn.cs(g.c), prev = cs.les[g.lessonId] || {}; cs.les[g.lessonId] = { d: X.today(), t: Date.now(), n: (prev.n || 0) + 1, kind: 'game', best: Math.max(prev.best || 0, g.ok) }; }
  const S = X.S(); S.gb = S.gb || {}; const key = g.c + ':' + g.kind; if ((g.ok || 0) > (S.gb[key] || 0)) S.gb[key] = g.ok;
  g.secs = Math.max(1, Math.round((Date.now() - g.t0) / 1000));
  Learn.save(); X.syncNow && X.syncNow();
  g.fx = true; X.render(); g.fx = false;
  if (window.SFX) SFX.play('done');
  if (window.VFX) { VFX.confetti(); VFX.countUp(document.getElementById('sumxpn')); }
}
function exit() { clearAll(); Learn.stop(); GV.g = null; X.render(); }
function html() {
  const g = GV.g, c = g.c;
  const top = `<div class="shd"><button class="btn g sm x" data-a="gquit" aria-label="${esc(t('close'))}">✕</button><b class="gname">${esc(name(c, g.kind))}</b><span class="sxp">${g.kind === 'blitz' && !g.end ? `<span id="gleft">${esc(t('time', { s: g.left }))}</span>` : '+' + g.xp}</span></div>`;
  if (g.end && g.stkShow) return Learn.streakView('end', 'gquit');
  if (g.end) return top + `<div class="lsum${g.fx ? ' enter' : ''}"><div class="sumic">🎮</div><h2>${esc(t('done'))}</h2>
    <div class="stats"><div class="stat xp"><span>XP</span>${g.fx ? `<b id="sumxpn" data-count="${g.xp}" data-fmt="+{n}">+${g.xp}</b>` : `<b id="sumxpn">+${g.xp}</b>`}</div><div class="stat acc"><span>${esc(t('pts'))}</span><b>${g.ok}</b></div>${g.secs ? `<div class="stat tm"><span>${esc(Learn.t('statTime'))}</span><b>${Learn.mmss(g.secs)}</b></div>` : ''}</div>
    <p class="small">${esc(t('score', { n: g.ok }))}${g.kind === 'mem' ? ' · ' + esc(t('moves', { n: g.moves })) : ''}</p>
    <div class="btns two mt"><button class="btn s" data-a="gagain">${esc(t('again'))}</button><button class="btn" data-a="gquit" id="gend">${esc(t('cont'))}</button></div></div>`;
  if (g.kind === 'mem') {
    const n = Object.keys(g.found).length;
    return top + `<p class="small center">${esc(t('pairs', { n, m: g.cards.length / 2 }))} · ${esc(t('moves', { n: g.moves }))}</p><div class="memg">${g.cards.map((cd, i) => { const show = g.found[cd.k] || g.open.indexOf(i) >= 0;
      return `<button class="memc${g.found[cd.k] ? ' ok' : show ? ' open' : ''}" data-a="gmem" data-i="${i}" aria-label="${show ? esc(cd.s) : '?'}">${show ? esc(cd.s) : '❓'}</button>`; }).join('')}</div>`;
  }
  const pct = Math.round(100 * g.i / g.q.length), p0 = g.pct0 != null ? g.pct0 : pct; g.pct0 = pct;
  const q = g.q[g.i], fb = g.fb, bar = `<div class="bar"><i style="width:${p0}%"${p0 !== pct ? ` data-grow="${pct}"` : ''}></i></div>`;
  const prompt = `${q.who ? `<div class="small">${esc(q.who)}</div>` : ''}${q.audio ? `<button class="bigplay" data-a="lplay" data-c="${c}" data-k="${esc(q.k)}" aria-label="🔊">🔊</button>` : ''}${q.show ? `<div class="wtx">${esc(q.show)}</div>` : ''}${q.sub ? `<div class="small">${esc(q.sub)}</div>` : ''}`;
  let ctl;
  if (q.opts) ctl = `<div class="opts">${q.opts.map((o, i) => `<button class="opt${fb ? (o === q.ans ? ' ok' + (g.fbIn ? ' pop' : '') : o === fb.v ? ' bad' + (g.fbIn ? ' shake' : '') : '') : ''}" data-a="gpick" data-i="${i}" ${fb ? 'disabled' : ''}><span class="kn">${i + 1}</span>${esc(o)}</button>`).join('')}</div>`;
  else if (q.toks) ctl = `<div class="built">${q.pick.map((w, i) => `<button class="tok on" data-a="gtokun" data-i="${i}" ${fb ? 'disabled' : ''}>${esc(w)}</button>`).join('') || '&nbsp;'}</div><div class="toks">${q.toks.map((w, i) => `<button class="tok" data-a="gtok" data-i="${i}" ${fb || (q.used && q.used[i]) ? 'disabled' : ''}>${esc(w)}</button>`).join('')}</div>${fb ? '' : `<button class="btn mt" data-a="gorder" id="gcheck">${esc(t('check'))}</button>`}`;
  else if (q.blanks) ctl = Learn.lettersHTML(q, fb, 'g');
  else ctl = `<input class="field" id="gans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('typeHere'))}" ${fb ? 'disabled' : ''}>${fb ? '' : Learn.typeBar(c, 'gans', 'ghint')}${fb ? '' : `<button class="btn mt" data-a="gtype" id="gcheck">${esc(t('check'))}</button>`}`;
  const fbh = fb && g.kind !== 'blitz' ? `<div class="fbk ${fb.ok ? 'ok' : 'bad'}${g.fbIn ? ' enter' : ''}" role="status" aria-live="polite"><b>${esc(fb.ok ? (fb.phon ? Learn.t('phon') + ' ' + q.ans : t('right')) : t('wrong', { a: q.ans }))}</b><button class="btn mt" data-a="gnext" id="gnext">${esc(t('next'))}</button></div>` : '';
  return top + bar + `<div class="lx"><p class="small">${esc(t('d_' + g.kind + ((g.kind === 'spell' || g.kind === 'dict') && Learn.wmode(c) === 'easy' ? '_e' : '')))}</p><div class="prompt">${prompt}</div>${ctl}${fbh}</div>`;
}
function listHTML(c) {
  return `<div class="card"><h2>🎮 ${esc(t('games'))}</h2><div class="glist">${list(c).map(x => `<button class="gbtn" data-a="gstart" data-k="${x.k}" ${x.a.off ? 'disabled' : ''}><b>${esc(name(c, x.k))}</b><small>${esc(x.a.off || t('d_' + x.k))}</small></button>`).join('')}</div></div>`;
}
const A = {
  gstart: d => start(Learn.LV.c, d.k, null, null),
  gquit: () => { const g = GV.g; if (g && g.end && !g.wasOn && Learn.activeToday() && !g.stkShow) { g.stkShow = true; X.render(); Learn.buzz(); if (window.SFX) SFX.play('streak'); return; } exit(); },
  gagain: () => { const g = GV.g; start(g.c, g.kind, g.scope, g.lessonId); },
  gpick: d => { const q = GV.g.q[GV.g.i]; answer(q.opts[Number(d.i)]); },
  gnext: () => next(),
  glet: d => { const g = GV.g, q = g.q[g.i]; if (g.fb || !q.blanks) return; const b = q.blanks[q.got.length]; if (!b) return; q.got.push(b.opts[Number(d.i)]); if (q.got.length === q.blanks.length) answer(Learn.lettersAns(q)); else X.render(); },
  gletun: () => { const g = GV.g, q = g.q[g.i]; if (g.fb || !q.got) return; q.got.pop(); X.render(); },
  ghint: d => { const g = GV.g, q = g.q[g.i], i = document.getElementById('gans'); if (g.fb || !i) return; q.hint = true; i.value = Learn.hintFor(i.value, q.ans); i.focus(); },
  gtype: () => { const v = (document.getElementById('gans') || {}).value || ''; if (v.trim()) answer(v); },
  gtok: d => { const q = GV.g.q[GV.g.i]; if (GV.g.fb) return; q.used = q.used || {}; const i = Number(d.i); if (q.used[i]) return; q.used[i] = 1; q.pick.push(q.toks[i]); q.pi = (q.pi || []).concat(i); X.render(); },
  gtokun: d => { const q = GV.g.q[GV.g.i]; if (GV.g.fb) return; const i = Number(d.i); delete q.used[q.pi[i]]; q.pick.splice(i, 1); q.pi.splice(i, 1); X.render(); },
  gorder: () => { const q = GV.g.q[GV.g.i]; if (q.pick.length) answer(q.pick.join(' ')); },
  gmem: d => memTap(Number(d.i))
};
function key(ev) {
  const g = GV.g; if (!g) return false;
  if (ev.key === 'Escape') { exit(); return true; }
  if (g.end) { if (ev.key === 'Enter') { A.gquit(); return true; } return false; }
  if (ev.key === 'Enter') { if (g.fb && g.kind !== 'blitz') { next(); return true; } if (document.activeElement && document.activeElement.id === 'gans') { A.gtype(); return true; } return false; }
  const q = g.q && g.q[g.i]; if (q && q.opts && !g.fb && /^[1-4]$/.test(ev.key) && q.opts[Number(ev.key) - 1]) { answer(q.opts[Number(ev.key) - 1]); return true; }
  return false;
}
/* pruebas: juega solo el juego actual con las respuestas correctas */
function autoplay() { return window.SFX && SFX.quiet ? SFX.quiet(autoplay0) : autoplay0(); }   /* sin sonidos ni confeti */
function autoplay0() {
  const g = GV.g; let n = 0;
  while (GV.g === g && !g.end && n++ < 300) {
    if (g.kind === 'mem') { const ks = [...new Set(g.cards.map(x => x.k))].filter(k => !g.found[k]); if (!ks.length) { finish(); break; } const k = ks[0]; g.cards.forEach((x, i) => { if (x.k === k && !g.found[k]) memTap(i); }); continue; }
    const q = g.q[g.i]; answer(q.toks ? q.ans : q.ans); if (g.kind === 'blitz') { g.fb = null; g.i++; if (g.i >= g.q.length) finish(); } else next();
  }
  return { end: g.end, ok: g.ok, kind: g.kind };
}
window.Games = { init(ctx) { X = ctx; }, abort() { clearAll(); GV.g = null; }, on: c => !!(GV.g && GV.g.c === c), html, A, key, list, listHTML, start, unitGame, exit, autoplay, available, pool, timers: () => T.ids.size, GV, name };
})();
