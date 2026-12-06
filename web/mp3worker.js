/* Codifica el MP3 fuera del hilo principal, para que la pantalla no se congele al parar de grabar.
   https://developer.mozilla.org/es/docs/Web/API/Web_Workers_API */
importScripts('vendor/lame.min.js');
self.onmessage = e => {
  const { id, pcm, rate, kbps } = e.data;
  try {
    const enc = new lamejs.Mp3Encoder(1, rate, kbps), parts = [];
    for (let i = 0; i < pcm.length; i += 1152) { const o = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (o.length) parts.push(new Uint8Array(o)); }
    const fl = enc.flush(); if (fl.length) parts.push(new Uint8Array(fl));
    let n = 0; parts.forEach(p => n += p.length); const out = new Uint8Array(n); n = 0; parts.forEach(p => { out.set(p, n); n += p.length; });
    self.postMessage({ id, mp3: out }, [out.buffer]);
  } catch (err) { self.postMessage({ id, err: String(err) }); }
};
