/* Grabador del tutor (copiado de Tico Box y Polski Box): micrófono → MediaRecorder → recorte de silencios y normalización
   → MP3 mono de 24 kHz y 48 kbps con lamejs, listo para subir. El MP3 suena en Android, iPad, Windows y cualquier
   navegador, y una frase pesa unos 10–20 KB. https://developer.mozilla.org/es/docs/Web/API/MediaRecorder */
(function () {
'use strict';
let stream = null, rec = null, chunks = [], ac = null, an = null, raf = 0, stopTimer = 0, onLevel = null;
const RATE = 24000, KBPS = 48, MAX_MS = 20000;   // las líneas de diálogo pueden ser largas

function supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && (window.AudioContext || window.webkitAudioContext)); }

async function start(levelCb, autoStop) {
  onLevel = levelCb || null;
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  chunks = [];
  rec = new MediaRecorder(stream);
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const started = new Promise(ok => { rec.onstart = ok; setTimeout(ok, 1500); });
  rec.start();
  await started;   // la interfaz dice «graba» solo cuando el micrófono ya está grabando: así no se pierde el inicio
  try {   // live level meter
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = ac.createMediaStreamSource(stream); an = ac.createAnalyser(); an.fftSize = 512; src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const tick = () => { if (!an) return; an.getByteTimeDomainData(buf); let m = 0; for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i] - 128)); if (onLevel) onLevel(m / 128); raf = requestAnimationFrame(tick); };
    tick();
  } catch (e) {}
  stopTimer = setTimeout(() => { if (autoStop) autoStop(); }, MAX_MS);
}
function stop() {
  return new Promise(res => {
    clearTimeout(stopTimer); cancelAnimationFrame(raf);
    if (!rec) return res(null);
    rec.onstop = () => { const b = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }); cleanup(); res(b); };
    try { rec.stop(); } catch (e) { cleanup(); res(null); }
  });
}
function cleanup() {
  try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  try { ac && ac.close(); } catch (e) {}
  stream = rec = ac = an = null;
}
const recording = () => !!rec;
/** cancelar sin guardar: apaga el micrófono ya (al cambiar de pantalla o pasar a segundo plano) */
function cancel() { clearTimeout(stopTimer); cancelAnimationFrame(raf); if (rec) { rec.onstop = null; try { rec.stop(); } catch (e) {} } cleanup(); }

/** Blob de MediaRecorder -> PCM mono 16 bits a 24 kHz, recortado y normalizado (rápido: lo hace el navegador) */
async function prepare(blob) {
  const C = window.AudioContext || window.webkitAudioContext, ctx = new C();
  const ab = await blob.arrayBuffer();
  const audio = await new Promise((ok, bad) => { const p = ctx.decodeAudioData(ab, ok, bad); if (p && p.then) p.then(ok, bad); });
  try { ctx.close(); } catch (e) {}
  const n = audio.length, sr = audio.sampleRate, mono = new Float32Array(n);
  for (let c = 0; c < audio.numberOfChannels; c++) { const d = audio.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / audio.numberOfChannels; }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mono[i]));
  if (peak < 0.01) throw new Error('silence');
  /* recorte de silencios por ventanas de 10 ms (energía, no muestras sueltas) y con margen amplio:
     las consonantes suaves del inicio (cz, sz, s, f, h, p) tienen poca energía y antes se cortaban */
  const w = Math.max(1, Math.round(sr * 0.01)), nw = Math.ceil(n / w), en = new Float32Array(nw);
  let top = 0; for (let k = 0; k < nw; k++) { let s = 0; const e = Math.min(n, (k + 1) * w); for (let i = k * w; i < e; i++) s += mono[i] * mono[i]; en[k] = Math.sqrt(s / (e - k * w)); top = Math.max(top, en[k]); }
  const th = Math.max(0.004, top * 0.03);
  let a = 0, b = nw - 1; while (a < nw && en[a] < th) a++; while (b > a && en[b] < th) b--;
  const lead = Math.round(0.25 / 0.01), tail = Math.round(0.3 / 0.01);
  const s0 = Math.max(0, (a - lead) * w), s1 = Math.min(n, (b + 1 + tail) * w);
  const cut = mono.subarray(s0, s1), g = 0.89 / peak;
  const outLen = Math.ceil(cut.length * RATE / sr);
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, off = new OC(1, outLen, RATE);
  const src = off.createBuffer(1, cut.length, sr); src.getChannelData(0).set(cut);
  const node = off.createBufferSource(); node.buffer = src; const gain = off.createGain(); gain.gain.value = g;
  node.connect(gain); gain.connect(off.destination); node.start();
  const rendered = await new Promise((ok, bad) => { off.oncomplete = e => ok(e.renderedBuffer); const p = off.startRendering(); if (p && p.then) p.then(ok, bad); });
  const f = rendered.getChannelData(0), pcm = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
  const fd = Math.round(RATE * 0.01); for (let i = 0; i < fd && i < pcm.length; i++) { pcm[i] = pcm[i] * i / fd; pcm[pcm.length - 1 - i] = pcm[pcm.length - 1 - i] * i / fd; }
  return pcm;
}
/* codificación MP3 en un Web Worker; si el navegador no lo permite, en el hilo principal como antes */
let W = null, wid = 0; const waits = {};
function worker() {
  if (W === false) return null;
  try { W = W || new Worker('mp3worker.js'); W.onmessage = e => { const r = waits[e.data.id]; delete waits[e.data.id]; if (r) e.data.err ? r.bad(new Error(e.data.err)) : r.ok(e.data.mp3); }; W.onerror = () => { Object.keys(waits).forEach(k => { waits[k].bad(new Error('worker')); delete waits[k]; }); W = false; }; return W; }
  catch (e) { W = false; return null; }
}
/** precargar el worker al empezar a grabar, para que al parar ya esté listo */
function warm() { worker(); }
function encMain(pcm) {
  const enc = new window.lamejs.Mp3Encoder(1, RATE, KBPS), parts = [];
  for (let i = 0; i < pcm.length; i += 1152) { const o = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (o.length) parts.push(new Uint8Array(o)); }
  const fl = enc.flush(); if (fl.length) parts.push(new Uint8Array(fl));
  let n = 0; parts.forEach(p => n += p.length); const out = new Uint8Array(n); n = 0; parts.forEach(p => { out.set(p, n); n += p.length; }); return out;
}
async function encode(pcm, mainFallback) {
  const w = worker();
  if (w) { try { return await new Promise((ok, bad) => { const id = ++wid; waits[id] = { ok, bad }; w.postMessage({ id, pcm, rate: RATE, kbps: KBPS }); }); } catch (e) {} }
  await mainFallback(); return encMain(pcm);
}
/** Blob -> { b64, url, secs, bytes }. mainFallback carga lamejs en la página si el worker falla. */
async function toMp3(blob, mainFallback) {
  const pcm = await prepare(blob), secs = Math.round(pcm.length / RATE * 10) / 10;
  const bytes = await encode(pcm.slice(), mainFallback || (async () => {}));
  const mp3 = new Blob([bytes], { type: 'audio/mpeg' });
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { b64: btoa(bin), url: URL.createObjectURL(mp3), secs, bytes: bytes.length };
}
window.PBRec = { supported, start, stop, recording, cancel, toMp3, warm };
})();
