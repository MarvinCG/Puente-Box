/* Regalos programados: un mensaje sorpresa de una persona para la otra, que aparece a la hora elegida (por ejemplo, la
   Nochebuena en Polonia). Los datos viven en el repo de datos (privado), no en el código de la app:
   - gifts/index.json = { v: 1, items: [{ id, from, to, at, opened }] }: para quién y desde cuándo, sin el mensaje;
   - gifts/<id>.json  = { v: 1, kicker: {es, pl}, head: {es, pl}, msg: {es, pl}, sign }: el mensaje.
   Antes de la hora el mensaje no se descarga: no está en el dispositivo, y nada lo anuncia (ni aviso, ni número, ni
   tarjeta). A la hora, si la app está abierta y no hay nada a medias, aparece sola; si no, al abrirla. Se abre una vez
   (queda «opened» en el índice, así los otros dispositivos no lo vuelven a abrir solos) y después queda una tarjeta en
   Juntos para volver a verlo. Quien lo mandó ve en Juntos, desde la hora, si ya se abrió. */
(function () {
'use strict';
const T = {
  es: { open: 'Abrir el regalo', close: 'Cerrar', again: '♪ Otra vez', see: 'Ver otra vez', card: '🎁 Regalo de {n}',
    sentOpen: '🎁 {n} abrió tu regalo · {t}', sentWait: '🎁 Tu regalo ya le apareció a {n}; todavía no lo abre.', dlg: 'Regalo' },
  pl: { open: 'Otwórz prezent', close: 'Zamknij', again: '♪ Jeszcze raz', see: 'Zobacz jeszcze raz', card: '🎁 Prezent: {n}',
    sentOpen: '🎁 Prezent otwarty: {n} · {t}', sentWait: '🎁 Prezent już czeka: {n}. Jeszcze nieotwarty.', dlg: 'Prezent' }
};
let X = null;
const LS = 'puente.gifts';
/* idx: el índice leído en la última sincronización; got: los mensajes ya descargados (solo después de su hora), por id;
   view: lo que se muestra ({ id, open }); seen: abiertos en este dispositivo (por si el índice no se pudo escribir) */
const G = { idx: null, tried: false, got: {}, seen: {}, view: null, busy: false, p: null, later: {}, marking: {}, sig: '' };   // later: cerrado sin abrir en esta sesión
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const t = (k, p) => { const d = T[X && X.lang() === 'pl' ? 'pl' : 'es']; return (d[k] || T.es[k] || k).replace(/\{(\w+)\}/g, (_, n) => p && p[n] != null ? p[n] : ''); };
const L2 = o => (o && (o[X.lang() === 'pl' ? 'pl' : 'es'] || o.es || o.pl)) || '';
const meId = () => { const m = X && X.me(); return m ? m.id : null; };
const nameOf = id => { const P = X && X.profiles(); return (P && P.profiles && P.profiles[id] && P.profiles[id].name) || id || ''; };
function load() { try { const o = JSON.parse(localStorage.getItem(LS) || 'null'); if (o && o.p === meId()) { G.got = o.got || {}; G.seen = o.seen || {}; } else { G.got = {}; G.seen = {}; } } catch (e) { G.got = {}; G.seen = {}; } G.p = meId(); }
function save() { try { localStorage.setItem(LS, JSON.stringify({ p: meId(), got: G.got, seen: G.seen })); } catch (e) {} }
const mineDue = now => ((G.idx && G.idx.items) || []).filter(it => it && it.id && it.to === meId() && Number(it.at) <= now);
const opened = it => !!(it.opened || G.seen[it.id]);

/** después de cada sincronización (fromSync) y cada medio minuto: lee el índice, baja lo que ya llegó a su hora y, si hay
    uno sin abrir y la app está tranquila, lo muestra */
async function tick(fromSync) {
  if (!X || G.busy || !window.PBSync || !PBSync.conf() || !meId()) return;
  if (G.p !== meId()) load();
  G.busy = true;
  try {
    /* el índice se lee en cada sincronización (cada 2 minutos); entre medio, cada medio minuto, solo se mira la hora */
    if (fromSync || !G.tried) { G.tried = true; try { G.idx = await PBSync.readJSON('gifts/index.json'); } catch (e) { /* sin red: queda el anterior */ } }
    const now = Date.now(), due = mineDue(now);
    for (const it of due) {
      if (G.got[it.id]) continue;
      try { const c = await PBSync.readJSON('gifts/' + it.id + '.json'); if (c && c.msg) { G.got[it.id] = { from: it.from, at: Number(it.at), c }; save(); } } catch (e) {}
    }
    /* «abierto» en este dispositivo pero el índice no se pudo escribir (sin red): se reintenta */
    for (const it of due) if (G.seen[it.id] && !it.opened) markOpened(it.id, G.seen[it.id]);
    const wait = due.filter(it => G.got[it.id] && !opened(it) && !G.later[it.id]).sort((a, b) => b.at - a.at)[0];
    if (wait && !G.view && X.idle()) { G.view = { id: wait.id, open: false }; G.sig = card(); X.render(); const b = document.getElementById('gopenbtn'); if (b) b.focus({ preventScroll: true }); }
    else { const sg = card(); if (sg !== G.sig) { G.sig = sg; X.bg(); } }   // la tarjeta de Juntos cambió (llegó la hora, se abrió): se ve sin tocar nada
  } finally { G.busy = false; }
}
async function markOpened(id, when) {
  if (G.marking[id]) return; G.marking[id] = 1;   /* una sola escritura a la vez por regalo */
  try { await PBSync.update('gifts/index.json', x => { const it = (x.items || []).find(y => y.id === id); if (it && !it.opened) it.opened = when; }, 'abierto', { v: 1, items: [] });
    const it = ((G.idx && G.idx.items) || []).find(y => y.id === id); if (it && !it.opened) it.opened = when; } catch (e) { /* se reintenta en la próxima vuelta */ }
  finally { delete G.marking[id]; }
}

/* ---------- la pantalla del regalo */
/* el trombón (para quien lo toca): la vara exterior (.gslide) se mueve con la música y de la campana salen notas */
/* (los tubos rectos van con color liso y un brillo encima: un degradado «objectBoundingBox» no pinta una línea recta,
   porque su caja no tiene alto) */
const TUBE = (d, w) => `<path d="${d}" stroke="#d49a26" stroke-width="${w}"/><path d="${d}" stroke="#fff0bd" stroke-width="${(w * 0.28).toFixed(1)}" transform="translate(0 -${(w * 0.22).toFixed(1)})" opacity=".85"/>`;
const TROMBONE = `<div class="gtbwrap" aria-hidden="true"><svg class="gtb" viewBox="0 0 300 112" focusable="false">
<defs><linearGradient id="gtbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#f2c447"/><stop offset="1" stop-color="#a87412"/></linearGradient></defs>
<g fill="none" stroke-linecap="round">${TUBE('M60 26 H178', 7)}${TUBE('M60 26 C32 26 32 62 60 62 H84', 7)}${TUBE('M84 62 H206', 5)}${TUBE('M54 82 H206', 5)}${TUBE('M104 64 V80', 4)}</g>
<path d="M36 77 L52 80 L52 84 L36 87 Z" fill="url(#gtbg)"/>
<path d="M176 22.5 C202 21 216 10 232 0 L232 52 C216 42 202 31 176 29.5 Z" fill="url(#gtbg)"/>
<g class="gslide" fill="none" stroke-linecap="round">${TUBE('M154 62 H262 C278 62 278 82 262 82 H154', 8)}${TUBE('M200 64 V80', 4)}</g>
</svg></div>`;
/* la vara va a cada posición justo cuando suena la nota (SFX.score) y de la campana sale una nota musical */
let tbT = [];
function tbPlay(delay) {
  tbT.forEach(clearTimeout); tbT = [];
  if (!window.SFX || !SFX.score || (window.VFX && VFX.reduce())) return;
  (SFX.score('noelTb') || []).forEach(n => tbT.push(setTimeout(() => {
    const sl = document.querySelector('.gtb .gslide'), w = document.querySelector('.gtbwrap'); if (!sl || !w) return;
    sl.style.transition = n.gl ? `transform ${n.gl}s linear` : n.at ? 'transform .09s ease-out' : 'none';
    sl.style.transform = `translateX(${((n.pos - 1) * 7.6).toFixed(1)}px)`;
    if (!n.at) void getComputedStyle(sl).transform;   // fija el salto antes del glissando (si no, la transición parte del 0)
    if (n.gl || !n.at) return;
    const e = document.createElement('span'); e.className = 'gnote'; e.textContent = '♪♫♩♬'[Math.floor(Math.random() * 4)];
    e.style.setProperty('--dx', (18 + Math.random() * 34).toFixed(0) + 'px'); w.appendChild(e); setTimeout(() => e.remove(), 2300);
  }, (delay + n.at) * 1000)));
}
function song(v) { const g = v && G.got[v.id], tb = g && g.c && g.c.inst === 'trombone'; if (!window.SFX) return; SFX.play(tb ? 'noelTb' : 'noel', 0.35); if (tb) tbPlay(0.35); }
function sheet() {
  const v = G.view; if (!v) return '';
  const g = G.got[v.id]; if (!g) { G.view = null; return ''; }
  /* el mensaje va primero en el idioma en que se escribió (first; por defecto español) y debajo, la versión en el otro */
  const c = g.c || {}, msg = c.msg || {}, first = c.first === 'pl' ? 'pl' : 'es', second = first === 'pl' ? 'es' : 'pl';
  const snow = '<div class="gsnow" aria-hidden="true"></div>', tb = c.inst === 'trombone';
  const fl = tb ? ['❤️', '♪', '🇨🇷', '❤️', '♫', '🇵🇱', '💛', '♪', '❤️', '♬'] : ['❤️', '🇨🇷', '❤️', '🇵🇱', '💛', '❤️', '✨', '❤️', '🎄', '❤️'];
  const hearts = v.open && !(window.VFX && VFX.reduce()) ? `<div class="ghearts" aria-hidden="true">${fl.map((e, i) => `<span style="left:${(6 + i * 9.3).toFixed(1)}%;animation-delay:${(i * 0.23).toFixed(2)}s">${e}</span>`).join('')}</div>` : '';
  const top = `<div class="gstar" aria-hidden="true">⭐</div><div class="gkick">${esc(L2(c.kicker))}</div><h2 id="gtitle">${esc(L2(c.head) || t('card', { n: nameOf(g.from) }))}</h2>`;
  const body = !v.open
    ? `<button class="gbox" data-a="gopen" aria-label="${esc(t('open'))}"><span aria-hidden="true">🎁</span></button>
       <div><button class="btn gbtn" id="gopenbtn" data-a="gopen">${esc(t('open'))}</button></div>`
    : `${tb ? TROMBONE : ''}<div class="gletter${tb ? ' mus' : ''}" id="gletter"><div class="gmsg" lang="${first}">${esc(msg[first] || msg[second] || '')}</div>${msg[second] && msg[first] ? `<div class="gmsg g2" lang="${second}">${esc(msg[second])}</div>` : ''}<div class="gsign${String(c.sign || '').length > 22 ? ' long' : ''}">${esc(c.sign || nameOf(g.from))}</div></div>
       <div class="btns two mt2"><button class="btn s" data-a="gsong">${esc(t('again'))}</button><button class="btn" data-a="gclose">${esc(t('close'))}</button></div>`;
  /* ✕ siempre a mano: en el iPad no hay botón atrás, y nadie queda atrapado en una pantalla */
  const x = `<button class="gx" data-a="gclose" aria-label="${esc(t('close'))}">✕</button>`;
  return `<div class="ov giftov${v.open ? ' isopen' : ''}" id="ov" role="dialog" aria-modal="true" aria-labelledby="gtitle">${snow}${hearts}${x}<div class="gwrap">${top}${body}</div></div>`;
}
/** tarjeta en Juntos: para quien lo recibió (volver a verlo) y para quien lo mandó (si ya se abrió) */
function card() {
  if (!X || !meId()) return '';
  const now = Date.now(), items = (G.idx && G.idx.items) || [];
  const mine = mineDue(now).filter(it => G.got[it.id]).sort((a, b) => b.at - a.at)[0];
  let h = '';
  if (mine) h += `<div class="card giftcard"><b>🎁 ${esc(L2((G.got[mine.id].c || {}).head) || t('card', { n: nameOf(mine.from) }).replace(/^🎁 /, ''))}</b> <button class="btn sm" data-a="gshow" data-v="${esc(mine.id)}">${esc(opened(mine) ? t('see') : t('open'))}</button></div>`;
  const sent = items.filter(it => it && it.from === meId() && Number(it.at) <= now).sort((a, b) => b.at - a.at)[0];
  if (sent) {
    const when = sent.opened ? new Date(sent.opened).toLocaleString(X.lang() === 'pl' ? 'pl-PL' : 'es-CR', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
    h += `<div class="card giftcard small">${esc(sent.opened ? t('sentOpen', { n: nameOf(sent.to), t: when }) : t('sentWait', { n: nameOf(sent.to) }))}</div>`;
  }
  return h;
}

const A = {
  gopen: () => {
    const v = G.view; if (!v || v.open) return;
    v.open = true; const now = Date.now();
    if (!G.seen[v.id]) { G.seen[v.id] = now; save(); markOpened(v.id, now); }
    X.render();
    song(v); if (window.SFX && SFX.on) try { if (navigator.vibrate) navigator.vibrate([40, 70, 40]); } catch (e) {}
    if (window.VFX) VFX.confetti(70);
    const l = document.getElementById('gletter'); if (l) { l.setAttribute('tabindex', '-1'); l.focus({ preventScroll: true }); }
  },
  gsong: () => song(G.view),
  gclose: () => { const v = G.view; if (v && !v.open) G.later[v.id] = 1; G.view = null; tbT.forEach(clearTimeout); tbT = []; X.render(); },
  /* desde la tarjeta de Juntos: si todavía no se abrió, se abre con su caja; si ya, directo a la carta */
  gshow: d => { const it = ((G.idx && G.idx.items) || []).find(y => y.id === d.v) || { id: d.v }; if (G.got[d.v]) { G.view = { id: d.v, open: opened(it) }; X.render(); } }
};
window.Gift = {
  init(ctx) { X = ctx; load(); setInterval(() => tick(false), 30000); },
  tick, sheet, card, A,
  isOpen: () => !!G.view,
  close: () => A.gclose(),
  /* cambio de perfil o salir: no queda nada del regalo de otra persona en este navegador */
  reset() { G.idx = null; G.tried = false; G.got = {}; G.seen = {}; G.view = null; G.later = {}; G.marking = {}; G.sig = ''; try { localStorage.removeItem(LS); } catch (e) {} G.p = null; },
  G
};
})();
