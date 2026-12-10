/* Efectos: sonidos sintetizados con Web Audio (sin archivos que descargar) y confeti.
   Sonidos: acierto, error, fin de lección, racha, logro, toque, «pop», tic del contrarreloj y la música de los regalos
   («Noche de paz» como cajita de música o en trombón).
   Se apagan en Perfil › Tema y sonido (por dispositivo). Con «reducir movimiento» no hay confeti.
   https://developer.mozilla.org/es/docs/Web/API/Web_Audio_API */
(function () {
'use strict';
let ctx = null, master = null, on = true, idleT = 0, hush = 0;   // hush: en silencio mientras corre algo automático (autoplay de las pruebas)
const log = [];   // los últimos sonidos (para las pruebas)
function ac() {
  if (ctx) return ctx;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  try { ctx = new C(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); } catch (e) { ctx = null; }
  return ctx;
}
/* iPad, iPhone y Chrome solo dejan sonar después de un toque: el audio se crea en el primer sonido (siempre tras un toque)
   y se reanuda con cada toque si el sistema lo pausó (en iOS queda «interrupted» tras una llamada o al cambiar de app) */
function unlock() { if (on && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
['pointerdown', 'keydown', 'touchend'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));

function tone(t0, f, dur, o) {
  o = o || {};
  const c = ctx, osc = c.createOscillator(), g = c.createGain(), vol = o.vol || 0.2;
  osc.type = o.type || 'triangle'; osc.frequency.setValueAtTime(f, t0); if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (o.att || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master); osc.start(t0); osc.stop(t0 + dur + 0.03);
}
/* trombón: dos sierras apenas desafinadas, un filtro que se abre al atacar (el «bwaa» del metal), la nota que entra un
   poquito desde abajo (los labios) y vibrato de vara en las notas largas. f2: glissando de vara hasta f2 */
function brass(t0, f, dur, o) {
  o = o || {};
  const c = ctx, g = c.createGain(), flt = c.createBiquadFilter(), vol = o.vol || 0.12, oscs = [];
  flt.type = 'lowpass'; flt.Q.value = 1.6;
  flt.frequency.setValueAtTime(f * 1.3, t0); flt.frequency.linearRampToValueAtTime(f * 6, t0 + 0.07); flt.frequency.exponentialRampToValueAtTime(f * 3.2, t0 + Math.max(0.12, dur * 0.6));
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.05); g.gain.setValueAtTime(vol, t0 + Math.max(0.06, dur - 0.09)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.04);
  [-4, 4].forEach(dt => {
    const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.detune.value = dt;
    if (o.f2) { osc.frequency.setValueAtTime(f, t0); osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur * 0.85); }
    else { osc.frequency.setValueAtTime(f * 0.985, t0); osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.05); }
    osc.connect(flt); osc.start(t0); osc.stop(t0 + dur + 0.08); oscs.push(osc);
  });
  if (dur >= 0.5 && !o.f2) { const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(9, t0 + 0.3); lfo.connect(lg); oscs.forEach(x => lg.connect(x.detune)); lfo.start(t0); lfo.stop(t0 + dur + 0.08); }
  flt.connect(g); g.connect(master);
}
/* «Noche de paz» / «Cicha noc» en trombón, en si bemol (tonalidad de metales): [frecuencia, corcheas, posición de la vara].
   Posiciones de un trombón tenor: fa4, re4 y si♭4 en 1.ª, sol4 en 4.ª, la4 en 2.ª y do5 en 3.ª. Empieza con un glissando
   de vara de si3 (7.ª) a fa4 (1.ª), sobre el mismo armónico, como se hace de verdad. */
const TB = { q: 0.22, start: 0.8, gl: [246.94, 349.23, 0.55], notes: [[349.23, 3, 1], [392, 1, 4], [349.23, 2, 1], [293.66, 6, 1], [349.23, 3, 1], [392, 1, 4], [349.23, 2, 1], [293.66, 6, 1], [523.25, 4, 3], [523.25, 2, 3], [440, 6, 2], [466.16, 4, 1], [466.16, 2, 1], [349.23, 6, 1]] };
/** cuándo suena cada nota (segundos desde el inicio) y en qué posición va la vara: para que el trombón dibujado «toque» */
function score(name) {
  if (name !== 'noelTb') return null;
  let x = TB.start; const out = [{ at: 0, pos: 7, gl: 0 }, { at: 0.02, pos: 1, gl: TB.gl[2] }];
  TB.notes.forEach(([, n, pos]) => { out.push({ at: x, pos }); x += n * TB.q; });
  return out;
}
function whoosh(t0, dur, vol) {
  const c = ctx, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(350, t0); f.frequency.exponentialRampToValueAtTime(3200, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.03);
}
const N = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, E6: 1318.51, G6: 1567.98, A6: 1760, B6: 1975.53, D7: 2349.32 };
const FX = {
  /* dos notas que suben: «¡bien!» */
  ok: t => { tone(t, N.E6, 0.11, { vol: 0.2 }); tone(t + 0.085, N.A6, 0.24, { vol: 0.2 }); },
  /* dos notas suaves que bajan, sin estridencia: equivocarse es parte de aprender */
  bad: t => { tone(t, 311, 0.15, { type: 'sine', vol: 0.24, f2: 290 }); tone(t + 0.14, 233, 0.26, { type: 'sine', vol: 0.22, f2: 200 }); },
  /* arpegio de fin de lección */
  done: t => { [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(t + i * 0.09, f, i === 3 ? 0.55 : 0.16, { vol: 0.18 })); tone(t + 0.27, N.E6, 0.6, { type: 'sine', vol: 0.07 }); tone(t + 0.27, N.G5, 0.6, { type: 'sine', vol: 0.07 }); },
  /* la llama: soplido y campanita */
  streak: t => { whoosh(t, 0.38, 0.1); tone(t + 0.3, N.C6, 0.18, { vol: 0.18 }); tone(t + 0.4, N.G6, 0.45, { vol: 0.18 }); },
  /* destellos de logro o lección perfecta */
  ach: t => { [N.G6, N.B6, N.D7].forEach((f, i) => tone(t + i * 0.065, f, 0.28, { type: 'sine', vol: 0.11 })); },
  tap: t => { tone(t, 680, 0.05, { type: 'sine', vol: 0.1, f2: 940 }); },
  pop: t => { tone(t, 520, 0.09, { type: 'sine', vol: 0.18, f2: 1040 }); },
  tick: t => { tone(t, 1480, 0.035, { type: 'sine', vol: 0.09 }); },
  /* «Noche de paz» / «Cicha noc» (Franz Gruber, 1818): las dos primeras frases, como cajita de música (para el regalo) */
  noel: t => { const q = 0.2; let x = t;
    [[784, 3], [880, 1], [784, 2], [659, 6], [784, 3], [880, 1], [784, 2], [659, 6], [1175, 4], [1175, 2], [988, 6], [1047, 4], [1047, 2], [784, 6]].forEach(([f, n]) => {
      const d = n * q; tone(x, f, Math.max(0.5, d * 1.4), { type: 'sine', vol: 0.15, att: 0.004 }); tone(x, f * 2, Math.max(0.3, d * 0.8), { type: 'sine', vol: 0.035, att: 0.003 }); x += d; }); },
  /* lo mismo en trombón (para quien lo toca) */
  noelTb: t => { brass(t, TB.gl[0], TB.gl[2], { f2: TB.gl[1], vol: 0.1 }); let x = t + TB.start;
    TB.notes.forEach(([f, n]) => { const d = n * TB.q; brass(x, f, d * 0.92); x += d; }); }
};
const LONG = { noel: 10, noelTb: 12.5 };   // segundos que dura: el audio no se suspende a la mitad
/** suena un efecto; delay en segundos. Si está apagado o la app está oculta, no hace nada. */
function play(name, delay) {
  if (!on || hush || !FX[name] || document.visibilityState === 'hidden') return false;
  log.push(name); if (log.length > 30) log.shift();
  if (name === 'bad') vib(35);
  const c = ac(); if (!c) return false;
  if (c.state !== 'running') c.resume().catch(() => {});
  /* en reposo se suspende: no gasta batería ni retiene el audio del sistema */
  clearTimeout(idleT); idleT = setTimeout(() => { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }, 3000 + ((delay || 0) + (LONG[name] || 0)) * 1000);
  try { FX[name](c.currentTime + 0.012 + (delay || 0)); return true; } catch (e) { return false; }
}
function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
/** corre fn sin sonidos ni confeti (lecciones jugadas solas por las pruebas o el modo demo) */
function quiet(fn) { hush++; try { return fn(); } finally { hush--; } }
window.SFX = { play, quiet, score, set(v) { on = v !== false; }, get on() { return on; }, log, names: Object.keys(FX) };

/* ---- confeti con los colores de las dos banderas (nada si se pidió reducir el movimiento) */
const reduce = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function confetti(n) {
  if (hush || reduce() || document.visibilityState === 'hidden') return false;
  const old = document.getElementById('confetti'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const COL = ['#002b7f', '#ce1126', '#ffffff', '#ffd447', '#16794f', '#ff8a00'];
  let h = ''; for (let i = 0; i < (n || 42); i++) {
    const x = Math.random() * 100, dx = (Math.random() * 30 - 15).toFixed(1), r = Math.round(Math.random() * 720 - 360), d = (1.6 + Math.random() * 1.2).toFixed(2), dl = (Math.random() * 0.35).toFixed(2), w = 6 + Math.round(Math.random() * 6);
    h += `<i style="left:${x.toFixed(1)}%;width:${w}px;height:${Math.round(w * 1.6)}px;background:${COL[i % COL.length]};--dx:${dx}vw;--r:${r}deg;animation-duration:${d}s;animation-delay:${dl}s"></i>`;
  }
  box.innerHTML = h; document.body.appendChild(box);
  setTimeout(() => box.remove(), 3400);
  return true;
}
/** cuenta de 0 al número del elemento (por ejemplo «+25 XP»), en ~0,7 s */
function countUp(el) {
  if (!el || reduce()) return;
  const to = Number(el.dataset.count), fmt = el.dataset.fmt || '{n}'; if (!(to > 0)) return;
  delete el.dataset.count;
  const t0 = performance.now(), D = Math.min(900, 300 + to * 12);
  const step = now => { if (!el.isConnected) return; const p = Math.min(1, (now - t0) / D), v = Math.round(to * (1 - Math.pow(1 - p, 3))); el.textContent = fmt.replace('{n}', v); if (p < 1) requestAnimationFrame(step); };
  el.textContent = fmt.replace('{n}', 0); requestAnimationFrame(step);
}
window.VFX = { confetti, countUp, reduce };
})();
