(function () {
'use strict';
/* Puente Box — enseñar (Fase 3): el panel del tutor unificado, lo mejor de teacher.html (Polski Box) y tutor.html (Tico Box).
   Agregar frases (LanguageTool + lista local de palabras permitidas, emoji automático, foto), grabar por frase y en serie
   con una cola de subida que reintenta, editar / ocultar / eliminar con filtros, bandeja de preguntas y panel del estudiante.
   Voces: curso tico → solo la voz de Aarón; curso polaco → la voz de la profesora primero (la generada queda donde no grabó). */
let X = null;
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LT = {
es: {
 add: 'Agregar', rec: 'Grabar', items: 'Frases', asks: 'Preguntas', student: 'Estudiante', profile: 'Perfil',
 addT: 'Agregar una frase', addSub: 'Va a la unidad «{u}» de la app de {s}.', fTx_pl: 'Polaco', fTx_tico: 'Tico', fEs: 'Español', fNeu: 'Español neutro', fPl: 'Polaco (opcional)', fReg: 'Registro', fEj: 'Ejemplo', fN: 'Nota', fPhoto: 'Foto (opcional)', fEmoji: 'Emoji',
 r_F: 'formal', r_N: 'neutral', r_I: 'informal', r_C: 'coloquial', check: 'Revisar ortografía', checking: 'Revisando…', ltOk: 'Sin errores de ortografía.', ltDown: 'No se pudo revisar ahora. Puedes guardar igual.', allow: 'Es correcto, permitir',
 save: 'Guardar', saving: 'Guardando…', added: 'Frase agregada. Ya está en la app de {s}.', need: 'Completa el texto y su traducción.', plRev: 'polaco pendiente',
 recT: 'Grabar en serie', recSub: 'Una tras otra: ver el texto, grabar, escuchar, guardar o repetir.', recOf: '{n} de {m} con tu voz', recFilter: 'Qué grabar', rf_none: 'Sin voz', rf_old: 'Desactualizadas', rf_fav: 'Favoritas de {s}', rf_hard: 'Difíciles para {s}', allUnits: 'Todas las unidades',
 recStart: '● Grabar', recStop: '■ Parar', recAgain: 'Repetir', recSave: 'Guardar y seguir', recSkip: 'Saltar', recWait: 'Preparando el micrófono…', recNow: 'Grabando', recSaving: 'Guardando…', recSilent: 'No se oyó nada. Prueba otra vez, más cerca del micrófono.', recDone: '¡Listo! No queda nada por grabar con este filtro.', noMic: 'Este navegador no puede grabar. Prueba con Chrome o Safari actualizados.', micDenied: 'No hay permiso para el micrófono.',
 queue: 'Subiendo {n}…', queueErr: '{n} sin subir: se suben solas al volver la conexión.', queueErr_1: '1 sin subir: se sube sola al volver la conexión.', queueOk: 'Todo subido.', outdated: 'desactualizada', voiceOk: 'con tu voz', voiceNo: 'sin voz', photo: 'con foto',
 f_all: 'Todas', f_none: 'Sin voz', f_old: 'Desactualizadas', f_nophoto: 'Sin foto', f_hid: 'Ocultas', f_rev: 'Por revisar', f_ed: 'Corregidas por {s}', f_ask: 'Con preguntas', f_fav: 'Favoritas de {s}', search: 'Buscar…', more: 'Mostrar más', none: 'Nada con este filtro.',
 edit: 'Editar', hide: 'Ocultar', unhide: 'Mostrar', del: 'Eliminar', delQ: '¿Eliminar para siempre? Toca otra vez', delOk: 'Eliminada.', hidOk: 'Oculta para {s}.', unhidOk: 'Visible otra vez.', edOk: 'Cambios guardados.', edEmpty: 'El texto no puede quedar vacío.', recThis: 'Grabar', photoThis: 'Foto', photoDel: 'Quitar foto', voiceDel: 'Quitar grabación', studentEd: '{s} la cambió:', accept: 'Aceptar el cambio',
 askT: 'Bandeja de preguntas', askPend: '{n} sin responder', askNone: 'No hay preguntas todavía.', reply: 'Responder', replyPh: 'Tu respuesta…', replyEmpty: 'Escribe la respuesta primero.', ltEmpty: 'Escribe la frase primero.', send: 'Enviar', replied: 'Respuesta enviada.', answered: 'respondida',
 stT: 'Avance de {s}', stStreak: 'Racha', stWeek: 'XP de la semana', stUnit: 'Va en', stToday: 'Practicó hoy', lvl: 'nivel {n}', yes: 'sí', no: 'todavía no', stDays: 'XP por día (14 días)', stHard: 'Frases difíciles (muchas «Otra vez»)', stFirst: 'Qué grabar primero', stNo: 'Todavía no hay datos de {s}.', cards: 'Tarjetas', mastered: 'dominadas',
 err: 'Algo salió mal. La navegación sigue.', offline: 'Sin conexión: se intentará de nuevo.', lt: 'Revisión ortográfica: LanguageTool'
},
pl: {
 add: 'Dodaj', rec: 'Nagraj', items: 'Zwroty', asks: 'Pytania', student: 'Uczeń', profile: 'Profil',
 addT: 'Dodaj zwrot', addSub: 'Trafi do działu „{u}” w aplikacji: {s}.', fTx_pl: 'Po polsku', fTx_tico: 'Po kostarykańsku', fEs: 'Po hiszpańsku', fNeu: 'Neutralny hiszpański', fPl: 'Po polsku (opcjonalnie)', fReg: 'Rejestr', fEj: 'Przykład', fN: 'Uwaga', fPhoto: 'Zdjęcie (opcjonalnie)', fEmoji: 'Emoji',
 r_F: 'formalnie', r_N: 'neutralnie', r_I: 'nieformalnie', r_C: 'potocznie', check: 'Sprawdź pisownię', checking: 'Sprawdzam…', ltOk: 'Bez błędów pisowni.', ltDown: 'Nie udało się teraz sprawdzić. Możesz zapisać mimo to.', allow: 'Jest poprawne, zezwól',
 save: 'Zapisz', saving: 'Zapisuję…', added: 'Zwrot dodany. Jest już w aplikacji: {s}.', need: 'Uzupełnij tekst i tłumaczenie.', plRev: 'brak polskiego',
 recT: 'Nagrywanie seryjne', recSub: 'Jeden po drugim: zobacz tekst, nagraj, posłuchaj, zapisz albo powtórz.', recOf: '{n} z {m} twoim głosem', recFilter: 'Co nagrać', rf_none: 'Bez nagrania', rf_old: 'Nieaktualne', rf_fav: 'Ulubione: {s}', rf_hard: 'Trudne dla: {s}', allUnits: 'Wszystkie działy',
 recStart: '● Nagraj', recStop: '■ Stop', recAgain: 'Powtórz', recSave: 'Zapisz i dalej', recSkip: 'Pomiń', recWait: 'Przygotowuję mikrofon…', recNow: 'Nagrywam', recSaving: 'Zapisuję…', recSilent: 'Nic nie było słychać. Spróbuj jeszcze raz, bliżej mikrofonu.', recDone: 'Gotowe! Z tym filtrem nie ma już nic do nagrania.', noMic: 'Ta przeglądarka nie może nagrywać. Spróbuj aktualnego Chrome albo Safari.', micDenied: 'Brak dostępu do mikrofonu.',
 queue: 'Wysyłam {n}…', queueErr: 'Niewysłane: {n}. Wyślą się same po powrocie połączenia.', queueErr_1: '1 niewysłane: wyśle się samo po powrocie połączenia.', queueOk: 'Wszystko wysłane.', outdated: 'nieaktualne', voiceOk: 'twoim głosem', voiceNo: 'bez nagrania', photo: 'ze zdjęciem',
 f_all: 'Wszystkie', f_none: 'Bez nagrania', f_old: 'Nieaktualne', f_nophoto: 'Bez zdjęcia', f_hid: 'Ukryte', f_rev: 'Do sprawdzenia', f_ed: 'Poprawione przez: {s}', f_ask: 'Z pytaniami', f_fav: 'Ulubione: {s}', search: 'Szukaj…', more: 'Pokaż więcej', none: 'Nic z tym filtrem.',
 edit: 'Edytuj', hide: 'Ukryj', unhide: 'Pokaż', del: 'Usuń', delQ: 'Usunąć na zawsze? Dotknij jeszcze raz', delOk: 'Usunięto.', hidOk: 'Ukryte dla: {s}.', unhidOk: 'Znowu widoczne.', edOk: 'Zmiany zapisane.', edEmpty: 'Tekst nie może być pusty.', recThis: 'Nagraj', photoThis: 'Zdjęcie', photoDel: 'Usuń zdjęcie', voiceDel: 'Usuń nagranie', studentEd: '{s} to zmienił(a):', accept: 'Przyjmij zmianę',
 askT: 'Skrzynka pytań', askPend: 'bez odpowiedzi: {n}', askNone: 'Na razie nie ma pytań.', reply: 'Odpowiedz', replyPh: 'Twoja odpowiedź…', replyEmpty: 'Najpierw wpisz odpowiedź.', ltEmpty: 'Najpierw wpisz zwrot.', send: 'Wyślij', replied: 'Odpowiedź wysłana.', answered: 'z odpowiedzią',
 stT: 'Postępy: {s}', stStreak: 'Seria', stWeek: 'XP w tym tygodniu', stUnit: 'Jest w', stToday: 'Ćwiczył(a) dziś', lvl: 'poziom {n}', yes: 'tak', no: 'jeszcze nie', stDays: 'XP dziennie (14 dni)', stHard: 'Trudne zwroty (dużo „Jeszcze raz”)', stFirst: 'Co nagrać najpierw', stNo: 'Na razie brak danych: {s}.', cards: 'Karty', mastered: 'opanowane',
 err: 'Coś poszło nie tak. Nawigacja działa dalej.', offline: 'Brak połączenia: spróbuję ponownie.', lt: 'Sprawdzanie pisowni: LanguageTool'
}};
const t = (k, p) => { const D = LT[X.lang()] || LT.es; let s = (p && p.n != null && D[k + PBF(X.lang(), p.n)]) || D[k]; if (s == null) s = LT.es[k] || k; if (p) for (const x in p) s = s.split('{' + x + '}').join(p[x]); return s; };
const TV = { tab: 'add', f: 'all', q: '', n: 40, sheet: null, rf: 'none', ru: '', ri: 0, rec: null, form: {}, lt: null, queue: [], qerr: 0 };

/* ---- datos */
function student(c) { const P = X.profiles(); if (!P) return null; for (const id in P.profiles) if ((P.profiles[id].roles || []).some(r => r.c === c && r.r === 'learn')) return Object.assign({ id }, P.profiles[id]); return null; }
const sname = c => (student(c) || {}).name || '—';
const sprog = c => { const s = student(c), p = s && PBSync.peerProgress(s.id); return (p && p.courses && p.courses[c]) || { cards: {}, fav: {}, hid: {}, ed: {} }; };
const files = c => PBSync.files(c) || {};
const LC = c => window.LearnCourse(c);   // curso con las frases del tutor
/* orden: unidad por unidad, primero sus frases y después las líneas del diálogo */
const KO = {};
function keysOf(c) {
  const C = LC(c); if (KO[c] && KO[c].C === C) return KO[c].k;
  const by = {}; Object.values(C.items).forEach(it => { (by[it.u] = by[it.u] || { w: [], d: [] })[it.t === 'd' ? 'd' : 'w'].push(it.k); });
  const k = []; C.units.forEach(u => { const b = by[u.k]; if (b) k.push(...b.w, ...b.d); });
  KO[c] = { C, k }; return k;
}
function voiceState(c, k) {
  const m = PBSync.voice(c).meta(k), it = window.Learn.item(c, k); if (!m) return window.Learn.twinVoice && window.Learn.twinVoice(c, k) ? 1 : 0; return !m.tx || !it || m.tx === it.tx ? 1 : 2;   // 0 sin voz · 1 bien (o la misma frase ya grabada en otra clave) · 2 desactualizada
}
const tutorHid = (c, k) => { const h = ((files(c).edits || {}).hid || {})[k]; return h && h.h ? (h.x ? 2 : 1) : 0; };
const gl = (c, it) => c === 'pl' ? it.es : (it.neu || '') + (it.pl ? ' · ' + it.pl : '');
function needsReview(c, k) { const it = LC(c).items[k]; return c === 'tico' ? !!(it && it.tch && !it.pl) : !!(it && it.tch && !it.es); }
const unitName = (c, uk) => { const u = LC(c).units.find(x => x.k === uk); return u ? (u[X.lang()] || u.es) : uk; };
function filtered(c, f) {
  const sp = sprog(c), asks = files(c).asks || [], q = (TV.q || '').toLowerCase();
  return keysOf(c).filter(k => {
    const h = tutorHid(c, k); if (h === 2) return false;
    if (f === 'hid') { if (!h) return false; } else if (h) return false;
    if (f === 'none' && voiceState(c, k) !== 0) return false;
    if (f === 'old' && voiceState(c, k) !== 2) return false;
    if (f === 'nophoto' && (LC(c).items[k].t !== 'w' || PBSync.img(c).url(k))) return false;
    if (f === 'rev' && !needsReview(c, k)) return false;
    if (f === 'ed' && !(sp.ed[k] && !sp.ed[k].reset)) return false;
    if (f === 'ask' && !asks.some(a => a.k === k)) return false;
    if (f === 'fav' && !(sp.fav[k] && sp.fav[k].f)) return false;
    if (q) { const it = window.Learn.item(c, k); if (![it.tx, it.es, it.neu, it.pl].some(v => String(v || '').toLowerCase().includes(q))) return false; }
    return true;
  });
}
/* lo que el estudiante ya no ve (oculto o eliminado por el tutor, o quitado por el estudiante) no cuenta para difíciles ni para grabar primero */
const stuSees = (c, k) => { const h = sprog(c).hid[k], th = ((files(c).edits || {}).hid || {})[k], x = (th && (h ? (th.t || 0) > (h.t || 0) : true)) ? th : h; return !!LC(c).items[k] && !(x && x.h); };
function hard(c) { const cards = sprog(c).cards; return Object.keys(cards).filter(k => (cards[k].x || 0) >= 2 && stuSees(c, k)).sort((a, b) => (cards[b].x || 0) - (cards[a].x || 0)); }

/* ---- cola de subida en segundo plano (grabaciones y fotos)
   Se guarda en IndexedDB («puentebox-outbox»): sobrevive a cerrar la app y nunca se descarta. Reintenta con espera
   creciente (hasta 5 min) y sube al volver la conexión o al abrir la app, aunque no estés en el panel del tutor. */
const OBX = 'puentebox-outbox', jobKey = j => j.c + '|' + j.kind + '|' + j.k;
let obxDB = null;
function obx() {
  if (obxDB) return obxDB;
  obxDB = new Promise((res, rej) => { try { const r = indexedDB.open(OBX, 1); r.onupgradeneeded = () => r.result.createObjectStore('jobs'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  return obxDB;
}
async function obxDo(mode, fn) { try { const d = await obx(); return await new Promise((res, rej) => { const tx = d.transaction('jobs', mode), st = tx.objectStore('jobs'), r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }); } catch (e) { console.warn('cola', e); return null; } }
const obxPut = j => obxDo('readwrite', st => st.put(Object.assign({}, j, { n: 0 }), jobKey(j)));
const obxDel = j => obxDo('readwrite', st => st.delete(jobKey(j)));
const obxAll = () => obxDo('readonly', st => st.getAll());
async function pump() {
  if (TV.pumping) return; TV.pumping = true;
  try {
    while (TV.queue.length) {
      if (!PBSync.conf()) break;
      const j = TV.queue[0];
      try { await PBSync.putMedia(j.c, j.kind, j.k, j.b64, j.meta); TV.queue.shift(); await obxDel(j); TV.qerr = 0; }
      catch (e) {
        j.n = (j.n || 0) + 1; TV.qerr = TV.queue.length; qstatus();
        if (e.message === 'offline' && !navigator.onLine) break;   /* sin red: se sigue cuando vuelva (evento «online») */
        await new Promise(r => setTimeout(r, Math.min(300000, 1000 * Math.pow(2, j.n))));
      }
      qstatus();
    }
  } finally { TV.pumping = false; qstatus(); }
}
async function enqueue(job) { TV.queue = TV.queue.filter(x => jobKey(x) !== jobKey(job)); TV.queue.push(job); qstatus(); await obxPut(job); pump(); }
/* al abrir la app: recuperar lo que quedó sin subir */
async function resume() { const L0 = (await obxAll()) || []; L0.forEach(j => { if (!TV.queue.some(x => jobKey(x) === jobKey(j))) TV.queue.push(j); }); if (TV.queue.length) { qstatus(); pump(); } }
window.addEventListener('online', () => { if (TV.queue.length) pump(); });
async function clearOutbox() { TV.queue = []; try { const d = await obx(); d.close(); } catch (e) {} obxDB = null; try { indexedDB.deleteDatabase(OBX); } catch (e) {} }
function qstatus() { const el = $('#tq'); if (el) el.textContent = TV.queue.length ? (TV.qerr ? t('queueErr', { n: TV.queue.length }) : t('queue', { n: TV.queue.length })) : ''; }

/* ---- LanguageTool con lista local de palabras permitidas: https://dev.languagetool.org/public-http-api */
const allowKey = c => 'puente.' + c + '.ltok';
function allowed(c) {
  if (!allowed[c]) { const set = new Set(); Object.values(LC(c).items).forEach(it => String(it.tx).toLowerCase().split(/[^\p{L}]+/u).forEach(w => w && set.add(w))); try { (JSON.parse(localStorage.getItem(allowKey(c)) || '[]')).forEach(w => set.add(w)); } catch (e) {} allowed[c] = set; }
  return allowed[c];
}
async function ltCheck(c, text) {
  const r = await fetch('https://api.languagetool.org/v2/check', { method: 'POST', body: new URLSearchParams({ text, language: c === 'pl' ? 'pl-PL' : 'es' }), headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('lt');
  const j = await r.json(), ok = allowed(c);
  return (j.matches || []).map(m => ({ w: text.substr(m.offset, m.length), msg: m.message, rep: (m.replacements || []).slice(0, 3).map(x => x.value) })).filter(m => !ok.has(m.w.toLowerCase()));
}
function allow(c, w) { const a = allowed(c); a.add(w.toLowerCase()); let l = []; try { l = JSON.parse(localStorage.getItem(allowKey(c)) || '[]'); } catch (e) {} l.push(w.toLowerCase()); try { localStorage.setItem(allowKey(c), JSON.stringify(l.slice(-500))); } catch (e) {} }
/* emoji automático: el de una frase publicada que comparte una palabra larga */
function autoEmoji(c, tx) {
  const ws = String(tx).toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length >= 4); if (!ws.length) return '1f4dd';
  for (const it of Object.values(LC(c).items)) { if (!it.p || !/^[0-9a-f]{4,}/.test(it.p)) continue; const iw = String(it.tx).toLowerCase(); if (ws.some(w => iw.includes(w))) return it.p; }
  return '1f4dd';
}
/* foto de la galería: JPEG con el lado mayor de 720 px, calidad 0.82 */
function photo(file) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, 720 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); res(cv.toDataURL('image/jpeg', 0.82).split(',')[1]); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); }; img.src = u;
  });
}

/* ---- vistas */
function row(c, k) {
  const it = window.Learn.item(c, k), v = voiceState(c, k), ph = PBSync.img(c).url(k), sp = sprog(c);
  const tags = [v === 1 ? `<span class="tag tv">🎙️ ${esc(t('voiceOk'))}</span>` : v === 2 ? `<span class="tag nv">⚠️ ${esc(t('outdated'))}</span>` : `<span class="tag">${esc(t('voiceNo'))}</span>`];
  if (ph) tags.push(`<span class="tag">📷</span>`); if (sp.fav[k] && sp.fav[k].f) tags.push('<span class="tag">⭐</span>'); if (needsReview(c, k)) tags.push(`<span class="tag nv">${esc(t('plRev'))}</span>`);
  if ((files(c).asks || []).some(a => a.k === k && !a.a)) tags.push('<span class="tag nv">💬</span>');
  return `<div class="wr"><button class="wrow" data-a="tsheet" data-k="${esc(k)}"><span class="wt"><b>${esc(it.tx)}</b><small>${esc(gl(c, it))} · ${esc(unitName(c, it.u))}</small><span class="tagrow">${tags.join('')}</span></span></button><button class="btn s sm pl" data-a="trec1" data-k="${esc(k)}" aria-label="${esc(t('recThis'))}">🎙️</button></div>`;
}
function addHTML(c) {
  const f = TV.form, s = sname(c), regs = c === 'pl' ? ['N', 'F', 'I'] : ['N', 'F', 'I', 'C'];
  const fld = (id, l, ph) => `<label class="small" for="ta_${id}">${esc(l)}</label><input class="field" id="ta_${id}" value="${esc(f[id] || '')}" ${ph ? `placeholder="${esc(ph)}"` : ''} autocomplete="off">`;
  return `<div class="card"><h2>➕ ${esc(t('addT'))}</h2><p class="small">${esc(t('addSub', { u: c === 'pl' ? (X.lang() === 'pl' ? 'Od nauczycielki' : 'De tu profesora') : (X.lang() === 'pl' ? 'Od nauczyciela' : 'De tu tutor'), s }))}</p>
    ${fld('tx', t('fTx_' + c))}${c === 'pl' ? fld('es', t('fEs')) : fld('neu', t('fNeu')) + fld('pl', t('fPl'))}
    <label class="small">${esc(t('fReg'))}</label><div class="seg">${regs.map(r => `<button class="${(f.r || 'N') === r ? 'on' : ''}" data-a="treg" data-v="${r}">${esc(t('r_' + r))}</button>`).join('')}</div>
    ${c === 'tico' ? fld('ej', t('fEj')) : ''}${fld('n', t('fN'))}
    <label class="small" for="ta_photo">${esc(t('fPhoto'))}</label><input class="field" type="file" id="ta_photo" accept="image/*">${f.photo ? `<img class="bigpic photo" src="data:image/jpeg;base64,${f.photo}" alt="">` : ''}
    ${TV.lt ? `<div class="fb ${TV.lt.ok ? 'ok' : TV.lt.err ? 'warn' : 'bad'} mt small" id="tlt">${TV.lt.ok ? esc(t('ltOk')) : TV.lt.err ? esc(t('ltDown')) : TV.lt.m.map(m => `<div><b>${esc(m.w)}</b>: ${esc(m.msg)}${m.rep.length ? ' → ' + esc(m.rep.join(', ')) : ''} <button class="linkbtn" data-a="tallow" data-w="${esc(m.w)}">${esc(t('allow'))}</button></div>`).join('')}</div>` : ''}
    ${TV.err ? `<div class="fb bad mt small">${esc(TV.err)}</div>` : ''}
    <div class="btns two mt"><button class="btn s" data-a="tlt" id="tltb">${esc(TV.ltBusy ? t('checking') : t('check'))}</button><button class="btn" data-a="tadd" id="tadd"${TV.saving ? ' disabled' : ''}>${esc(TV.saving ? t('saving') : t('save'))}</button></div>
    <p class="small"><a href="https://languagetool.org" target="_blank" rel="noopener">${esc(t('lt'))}</a></p></div>`;
}
function recList(c) {
  const sp = sprog(c), hk = hard(c);
  let ks = keysOf(c).filter(k => !tutorHid(c, k));
  if (TV.ru) ks = ks.filter(k => LC(c).items[k].u === TV.ru);
  if (TV.rf === 'none') ks = ks.filter(k => voiceState(c, k) === 0);
  else if (TV.rf === 'old') ks = ks.filter(k => voiceState(c, k) === 2);
  else if (TV.rf === 'fav') ks = ks.filter(k => sp.fav[k] && sp.fav[k].f && voiceState(c, k) !== 1);
  else if (TV.rf === 'hard') ks = hk.filter(k => ks.indexOf(k) >= 0 && voiceState(c, k) !== 1);
  return ks;
}
function recHTML(c) {
  const all = keysOf(c).filter(k => !tutorHid(c, k)), okN = all.filter(k => voiceState(c, k) === 1).length, ks = recList(c), s = sname(c);
  if (TV.ri >= ks.length) TV.ri = Math.max(0, ks.length - 1);
  const k = ks[TV.ri], it = k && window.Learn.item(c, k), R = TV.rec || {};
  const sup = window.PBRec && PBRec.supported();
  return `<div class="card"><h2>🎙️ ${esc(t('recT'))}</h2><p class="small">${esc(t('recSub'))}</p><div class="big2" id="trecof">${esc(t('recOf', { n: okN, m: all.length }))}</div>
    <div class="seg mt">${['none', 'old', 'fav', 'hard'].map(f => `<button class="${TV.rf === f ? 'on' : ''}" data-a="trf" data-v="${f}">${esc(t('rf_' + f, { s }))}</button>`).join('')}</div>
    <select class="field mt" id="tru" aria-label="${esc(t('allUnits'))}"><option value="">${esc(t('allUnits'))}</option>${LC(c).units.map(u => `<option value="${esc(u.k)}" ${TV.ru === u.k ? 'selected' : ''}>${esc(u[X.lang()] || u.es)}</option>`).join('')}</select></div>
   ${!sup ? `<div class="card"><p>${esc(t('noMic'))}</p></div>` : !k ? `<div class="card"><p>${esc(t('recDone'))}</p></div>` : `<div class="card recbox"><div class="small">${TV.ri + 1} / ${ks.length} · ${esc(unitName(c, it.u))}${voiceState(c, k) === 2 ? ' · ⚠️ ' + esc(t('outdated')) : ''}</div>
     <div class="wtx" lang="${c === 'pl' ? 'pl' : 'es'}">${esc(it.tx)}</div><div class="small">${esc(gl(c, it))}</div>
     <div class="meter"><i id="tlvl"></i></div>
     ${R.err ? `<div class="fb bad small">${esc(R.err)}</div>` : ''}
     ${R.on && R.wait ? `<button class="btn mt" id="trwait" disabled>${esc(t('recWait'))}</button>` : R.on ? `<button class="btn bad mt" data-a="trstop" id="trstop">● ${esc(t('recNow'))} · ${esc(t('recStop'))}</button>` : R.url ? `<audio controls src="${R.url}" id="tprev"></audio><div class="btns two mt"><button class="btn s" data-a="trstart">${esc(t('recAgain'))}</button><button class="btn" data-a="trsave" id="trsave" ${R.saving ? 'disabled' : ''}>${esc(t(R.saving ? 'recSaving' : 'recSave'))}</button></div>` : `<button class="btn mt" data-a="trstart" id="trstart">${esc(t('recStart'))}</button>`}
     <button class="btn g sm mt" data-a="trskip">${esc(t('recSkip'))}</button></div>`}
   <p class="small" id="tq"></p>`;
}
function itemsHTML(c) {
  const s = sname(c), ks = filtered(c, TV.f), fs = ['all', 'none', 'old', 'nophoto', 'hid', 'rev', 'ed', 'ask', 'fav'];
  return `<div class="chips">${fs.map(f => `<button class="chipf${TV.f === f ? ' on' : ''}" data-a="tf" data-v="${f}">${esc(t('f_' + f, { s }))}</button>`).join('')}</div>
   <input class="field" id="tqs" placeholder="${esc(t('search'))}" value="${esc(TV.q)}" autocomplete="off">
   <div class="card" id="tres">${ks.length ? ks.slice(0, TV.n).map(k => row(c, k)).join('') : `<p class="small">${esc(t('none'))}</p>`}${ks.length > TV.n ? `<button class="btn s sm mt" data-a="tmore">${esc(t('more'))} (${ks.length - TV.n})</button>` : ''}</div><p class="small" id="tq"></p>`;
}
function asksHTML(c) {
  const a = (files(c).asks || []).slice().sort((x, y) => (!!x.a - !!y.a) || (y.at - x.at)), pend = a.filter(q => !q.a).length;
  return `<div class="card"><h2>💬 ${esc(t('askT'))}</h2><div class="big2">${esc(t('askPend', { n: pend }))}</div></div>` + (a.length ? a.map(q => { const it = window.Learn.item(c, q.k);
    return `<div class="card askc${q.a ? ' done' : ''}"><button class="linkbtn" data-a="tsheet" data-k="${esc(q.k)}"><b>${esc(it ? it.tx : q.k)}</b></button><p>${esc(q.q)}</p><div class="small">${q.at ? new Date(q.at).toLocaleString(X.lang() === 'pl' ? 'pl-PL' : 'es-CR') : ''}</div>
      ${q.a ? `<div class="fb ok small mt">↳ ${esc(q.a)}</div>` : ''}<textarea class="field mt" id="tr_${esc(q.id)}" rows="2" placeholder="${esc(t('replyPh'))}">${esc(q.a || '')}</textarea><button class="btn sm mt" data-a="treply" data-id="${esc(q.id)}">${esc(q.a ? t('reply') : t('send'))}</button></div>`; }).join('') : `<div class="card"><p class="small">${esc(t('askNone'))}</p></div>`);
}
function studentHTML(c) {
  const st = student(c), s = sname(c); if (!st) return '';
  const sum = X.peers()[st.id], p = PBSync.peerProgress(st.id), ps = window.Social && Social.peerState ? Social.peerState(sum) : { streak: sum ? sum.streak || 0 : 0, today: !!(sum && sum.today) };   // racha y «hoy» en el día del estudiante
  if (!sum && !p) return `<div class="card"><p>${esc(t('stNo', { s }))}</p></div>`;
  const d0 = X.today(), days = []; for (let i = 13; i >= 0; i--) { let x = 0; const lg = (p && p.logs) || {}; for (const dev in lg) x += ((lg[dev][d0 - i] || {}).xp || 0); days.push(x); }
  const mx = Math.max(10, ...days), cards = sprog(c).cards, n = Object.keys(cards).length, m = Object.keys(cards).filter(k => (cards[k].b || 0) >= 6).length;
  const hk = hard(c).slice(0, 10), first = Array.from(new Set(Object.keys(sprog(c).fav).filter(k => sprog(c).fav[k].f).concat(hard(c)))).filter(k => stuSees(c, k) && voiceState(c, k) !== 1).slice(0, 10);
  const uName = sum && sum.course === c ? (X.lang() === 'pl' ? sum.unitNamePl : sum.unitName) || sum.unit : '—';
  return `<div class="card"><h2>📈 ${esc(t('stT', { s }))}</h2><div class="kvs">
     <div class="kvr"><span>${esc(t('stStreak'))}</span><b id="ststreak">🔥 ${ps.streak}</b></div><div class="kvr"><span>${esc(t('stWeek'))}</span><b id="stweek">${sum ? (sum.xpw != null ? sum.xpw : sum.xpWeek || 0) : 0} XP</b></div>
     <div class="kvr"><span>${esc(t('stUnit'))}</span><b>${esc(uName)}${sum && sum.level ? ' · ' + esc(t('lvl', { n: sum.level })) : ''}${sum && sum.pct != null ? ' · ' + sum.pct + ' %' : ''}</b></div>
     <div class="kvr"><span>${esc(t('stToday'))}</span><b>${esc(ps.today ? t('yes') : t('no'))}</b></div>
     <div class="kvr"><span>${esc(t('cards'))}</span><b>${n} · ${m} ${esc(t('mastered'))}</b></div></div>
    <h3 class="mt2">${esc(t('stDays'))}</h3><div class="bars" role="img" aria-label="${esc(t('stDays'))}">${days.map(x => `<i style="height:${Math.round(100 * x / mx)}%" title="${x} XP"></i>`).join('')}</div></div>
   <div class="card"><h2>${esc(t('stHard'))}</h2>${hk.length ? hk.map(k => row(c, k)).join('') : '<p class="small">—</p>'}</div>
   <div class="card"><h2>${esc(t('stFirst'))}</h2>${first.length ? first.map(k => row(c, k)).join('') : '<p class="small">—</p>'}</div>`;
}
function sheetHTML(c) {
  const k = TV.sheet.k, it = window.Learn.item(c, k), base = LC(c).items[k]; if (!it) return '';
  const sp = sprog(c), sed = sp.ed[k] && !sp.ed[k].reset ? sp.ed[k] : null, h = tutorHid(c, k), v = voiceState(c, k), ph = PBSync.img(c).url(k);
  if (TV.sheet.mode === 'edit') {
    const fields = c === 'pl' ? [['tx', t('fTx_pl')], ['es', t('fEs')], ['n', t('fN')]] : [['tx', t('fTx_tico')], ['neu', t('fNeu')], ['pl', t('fPl')], ['ej', t('fEj')], ['n', t('fN')]];
    return `<h3>✏️ ${esc(t('edit'))}</h3>${fields.map(([f, l]) => `<label class="small">${esc(l)}</label><input class="field" id="te_${f}" value="${esc(it[f] || '')}">`).join('')}<div class="btns two mt"><button class="btn s" data-a="tedcancel">✕</button><button class="btn" data-a="tedsave">${esc(t('save'))}</button></div>`;
  }
  const asks = (files(c).asks || []).filter(q => q.k === k);
  return `<div class="whd">${ph ? `<img class="bigpic photo" src="${ph}" alt="">` : it.p && /^[0-9a-f]{4,}/.test(it.p) ? `<img class="bigpic" src="e/${it.p}.svg" alt="">` : ''}<div><div class="wtx">${esc(it.tx)}</div><div class="small">${esc(gl(c, it))}</div></div></div>
    <div class="tagrow mt">${v === 1 ? `<span class="tag tv">🎙️ ${esc(t('voiceOk'))}</span>` : v === 2 ? `<span class="tag nv">⚠️ ${esc(t('outdated'))}</span>` : `<span class="tag">${esc(t('voiceNo'))}</span>`}${v ? `<button class="btn s sm pl" data-a="lplay" data-c="${c}" data-k="${esc(k)}">🔊</button>` : ''}</div>
    ${sed ? `<div class="fb warn mt small"><b>${esc(t('studentEd', { s: sname(c) }))}</b> ${esc(['tx', 'es', 'neu', 'pl', 'n'].filter(f => sed[f] != null).map(f => sed[f]).join(' · '))} <button class="linkbtn" data-a="taccept">${esc(t('accept'))}</button></div>` : ''}
    ${asks.map(q => `<div class="askr"><div>${esc(q.q)}</div><div class="small">${q.a ? '↳ ' + esc(q.a) : ''}</div></div>`).join('')}
    <div class="btns two mt"><button class="btn" data-a="trec1" data-k="${esc(k)}">🎙️ ${esc(t('recThis'))}</button><button class="btn s" data-a="tedit">✏️ ${esc(t('edit'))}</button></div>
    ${base.t === 'w' ? `<label class="btn s mt filebtn">📷 ${esc(t('photoThis'))}<input type="file" accept="image/*" id="tphoto" hidden></label>` : ''}
    <div class="btns two mt"><button class="btn s" data-a="thide">${esc(h ? t('unhide') : t('hide'))}</button><button class="btn s bad" data-a="tdel">${esc(TV.sheet.del ? t('delQ') : t('del'))}</button></div>
    ${ph ? `<button class="btn g sm mt" data-a="tphotodel">${esc(t('photoDel'))}</button>` : ''}${v ? `<button class="btn g sm mt" data-a="tvoicedel">${esc(t('voiceDel'))}</button>` : ''}`;
}
const TABS0 = ['add', 'rec', 'items', 'asks', 'student', 'profile'];
const ICON = {
  add: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>', rec: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>',
  items: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>', asks: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z"/></svg>',
  student: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>', profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'
};
function safe(fn) { try { return fn(); } catch (e) { console.warn(e); return `<div class="card"><p>${esc(t('err'))}</p></div>`; } }
function html(c, profileHTML) {
  const pend = (files(c).asks || []).filter(q => !q.a).length;
  /* las preguntas ahora van por chat: la pestaña solo aparece si quedan preguntas viejas sin responder */
  const TABS = TABS0.filter(k => k !== 'asks' || pend || TV.tab === 'asks');
  TV.c = c; if (TABS.indexOf(TV.tab) < 0) TV.tab = 'add';
  const body = TV.tab === 'profile' ? profileHTML() : safe(() => ({ add: addHTML, rec: recHTML, items: itemsHTML, asks: asksHTML, student: studentHTML })[TV.tab](c));
  const nav = `<nav>${TABS.map(k => `<button class="${TV.tab === k ? 'on' : ''}" data-a="ttab" data-k="${k}">${ICON[k]}<span>${esc(t(k))}${k === 'asks' && pend ? ` <em class="badge">${pend}</em>` : ''}</span></button>`).join('')}</nav>`;
  const sheet = TV.sheet ? `<div class="ov" data-a="tclose" id="ov"><div class="sheet" data-stop="1"><div class="grab"></div>${safe(() => sheetHTML(c))}<button class="btn g sm mt2" data-a="tclose">✕</button></div></div>` : '';
  return { main: `<main id="main">${body}</main>`, nav, sheet };
}
function readForm() { ['tx', 'es', 'neu', 'pl', 'ej', 'n'].forEach(f => { const i = $('#ta_' + f); if (i) TV.form[f] = i.value; }); }
const nowBy = () => ({ t: Date.now(), by: X.me().id });
async function editTutor(c, k, fn, msg) {
  const d = await PBSync.update(`courses/${c}/edits.json`, x => { x.hid = x.hid || {}; x.ed = x.ed || {}; fn(x); }, msg, { v: 1, hid: {}, ed: {} });
  PBSync.setFile(c, 'edits', d); return d;
}
/* el codificador MP3 (150 KB) se carga solo cuando un tutor graba por primera vez */
let lameP = null;
function loadLame() {
  if (window.lamejs) return Promise.resolve();
  return lameP || (lameP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/lame.min.js'; sc.onload = res; sc.onerror = () => { lameP = null; rej(new Error('lame')); }; document.head.appendChild(sc); }));
}
async function startRec() {
  const R = TV.rec = { on: true, wait: true }; X.render();
  PBRec.warm();
  try { await PBRec.start(l => { const el = $('#tlvl'); if (el) el.style.width = Math.round(l * 100) + '%'; }, () => A.trstop()); if (TV.rec === R && R.on) { R.wait = false; X.render(); } }
  catch (e) { R.on = false; R.wait = false; R.err = t('micDenied'); X.render(); }
}
const A = {
  ttab: d => { if (d.k !== TV.tab) micOff(); TV.tab = d.k; TV.sheet = null; X.render(); },
  tf: d => { TV.f = d.v; TV.n = 40; X.render(); },
  tmore: () => { TV.n += 120; X.render(); },
  tsheet: d => { TV.sheet = { k: d.k }; X.render(); },
  tclose: () => { TV.sheet = null; X.render(); },
  treg: d => { readForm(); TV.form.r = d.v; X.render(); },
  tallow: d => { allow(TV.c, d.w); TV.lt.m = TV.lt.m.filter(m => m.w !== d.w); if (!TV.lt.m.length) TV.lt = { ok: 1 }; X.render(); },
  tlt: async () => { readForm(); const c = TV.c, txt = [TV.form.tx].concat(c === 'tico' ? [TV.form.ej] : []).filter(Boolean).join('\n'); if (!txt) { X.toast(t('ltEmpty')); const i = $('#ta_tx'); if (i) i.focus(); return; } TV.ltBusy = true; X.render();
    try { const m = await ltCheck(c, txt); TV.lt = m.length ? { m } : { ok: 1 }; } catch (e) { TV.lt = { err: 1 }; } TV.ltBusy = false; X.render(); },
  tadd: async () => {
    if (TV.saving) return;   /* un doble toque no agrega la frase dos veces */
    readForm(); const c = TV.c, f = TV.form, gloss = c === 'pl' ? f.es : f.neu;
    if (!(f.tx || '').trim() || !(gloss || '').trim()) { TV.err = t('need'); X.render(); return; }
    TV.err = ''; TV.saving = true; X.render();
    const e = { tx: f.tx.trim(), r: f.r || 'N', n: (f.n || '').trim(), p: autoEmoji(c, f.tx), at: Date.now(), by: X.me().id };
    if (c === 'pl') e.es = f.es.trim(); else { e.neu = f.neu.trim(); e.pl = (f.pl || '').trim(); e.ej = (f.ej || '').trim(); }
    let k = null;
    try {
      const d = await PBSync.update(`courses/${c}/words.json`, x => { x.words = x.words || []; x.words.push(e); k = 't' + (x.words.length - 1); }, `frase del tutor: ${e.tx}`, { v: 1, words: [] });
      PBSync.setFile(c, 'words', d.words);
      allowed[c] = null; String(e.tx).toLowerCase().split(/[^\p{L}]+/u).forEach(w => w && allow(c, w));
      if (f.photo) enqueue({ c, kind: 'img', k, b64: f.photo, meta: { at: Date.now(), by: X.me().id } });
      TV.form = { r: f.r }; TV.lt = null; X.toast(t('added', { s: sname(c) }));
    } catch (er) { TV.err = X.err(er.message); }   /* lo escrito se queda en el formulario */
    TV.saving = false; X.render();
  },
  trf: d => { TV.rf = d.v; TV.ri = 0; X.render(); },
  trec1: d => { const c = TV.c; TV.tab = 'rec'; TV.sheet = null; TV.rf = 'one'; TV.one = d.k; TV.ri = 0; TV.rec = null; X.render(); },
  trstart: () => startRec(),
  /* al parar se muestra la grabación al instante (audio crudo); el MP3 recortado se prepara detrás y reemplaza la vista previa */
  trstop: async () => { const R = TV.rec; if (!R || !R.on || R.wait) return; R.on = false;
    let b = null; try { b = await PBRec.stop(); } catch (e) {}
    if (!b || !b.size) { R.err = t('micDenied'); X.render(); return; }
    R.url = URL.createObjectURL(b); X.render();
    R.job = PBRec.toMp3(b, loadLame).then(m => { R.b64 = m.b64; R.secs = m.secs; if (TV.rec !== R) return; const raw = R.url; R.url = m.url; const el = $('#tprev'); if (el && el.paused) el.src = m.url; setTimeout(() => URL.revokeObjectURL(raw), 30000); },
      e => { if (TV.rec !== R) return; R.url = null; R.err = t(e && e.message === 'silence' ? 'recSilent' : 'micDenied'); X.render(); });
  },
  trsave: async () => { const c = TV.c, ks = curList(c), k = ks[TV.ri], R = TV.rec; if (!k || !R || R.saving) return;
    if (!R.b64 && R.job) { R.saving = true; X.render(); try { await R.job; } catch (e) {} R.saving = false; if (TV.rec !== R) return; if (!R.b64) { X.render(); return; } }
    if (!R.b64) return;
    enqueue({ c, kind: 'voice', k, b64: R.b64, meta: { at: Date.now(), tx: window.Learn.item(c, k).tx, by: X.me().id } });
    TV.rec = null; if (TV.rf === 'one') { TV.rf = 'none'; TV.one = null; } else if (TV.rf === 'fav' || TV.rf === 'hard' || TV.rf === 'none' || TV.rf === 'old') TV.skip = Object.assign(TV.skip || {}, { [k]: 1 }); X.render(); },
  trskip: () => { const ks = curList(TV.c); TV.skip = Object.assign(TV.skip || {}, { [ks[TV.ri]]: 1 }); TV.rec = null; X.render(); },
  tedit: () => { TV.sheet.mode = 'edit'; X.render(); },
  tedcancel: () => { TV.sheet.mode = null; X.render(); },
  tedsave: async () => {
    if (TV.busy || !TV.sheet) return;   /* un doble toque no guarda dos veces; si la hoja se cerró mientras subía, no se cae */
    const c = TV.c, k = TV.sheet.k, base = LC(c).items[k], it = window.Learn.item(c, k) || base, fs = c === 'pl' ? ['tx', 'es', 'n'] : ['tx', 'neu', 'pl', 'ej', 'n'], v = {}, ch = {};
    fs.forEach(f => { v[f] = (($('#te_' + f) || {}).value || '').trim(); });
    if (!v.tx) { X.toast(t('edEmpty')); const i = $('#te_tx'); if (i) i.focus(); return; }
    /* solo lo que cambió respecto a lo que se veía, con su hora: antes se guardaba una copia de todos los campos. Desde un
       dispositivo sin la última sincronización eso borraba lo que el tutor había cambiado en el otro, y volvía a fechar
       campos viejos que tapaban la corrección más nueva de la estudiante */
    fs.forEach(f => { if (v[f] !== (it[f] || '')) ch[f] = v[f]; });
    if (!Object.keys(ch).length) { TV.sheet.mode = null; X.render(); return; }
    TV.busy = true;
    try {
      const now = Date.now();
      if (base.tch) { const i = Number(k.slice(1)); const d = await PBSync.update(`courses/${c}/words.json`, x => { const w = x.words[i]; if (!w) return; Object.assign(w, ch, { at: now }); w.ft = Object.assign({}, w.ft || {}); for (const f in ch) w.ft[f] = now; }, `frase del tutor: ${v.tx}`, { v: 1, words: [] }); PBSync.setFile(c, 'words', d.words); }
      else await editTutor(c, k, x => { x.ed[k] = window.Learn.withFields(c, x.ed[k], ch, now, X.me().id); }, `tutor: editar ${k}`);
      if (TV.sheet) TV.sheet.mode = null; X.toast(t('edOk'));
    } catch (er) { X.toast(X.err(er.message)); } finally { TV.busy = false; }
    X.render();
  },
  taccept: async () => { const c = TV.c, k = TV.sheet.k, sed = sprog(c).ed[k], ch = window.Learn.edPart(c, sed); if (!ch) return;
    /* los campos de su corrección pasan al registro del tutor con la hora de ahora; lo demás del tutor se queda */
    await editTutor(c, k, x => { x.ed[k] = window.Learn.withFields(c, x.ed[k], ch, Date.now(), X.me().id); }, `tutor: aceptar el cambio de ${k}`); X.toast(t('edOk')); X.render(); },
  thide: async () => { const c = TV.c, k = TV.sheet.k, h = tutorHid(c, k); await editTutor(c, k, x => { x.hid[k] = Object.assign({ h: !h }, nowBy()); }, `tutor: ${h ? 'mostrar' : 'ocultar'} ${k}`); X.toast(t(h ? 'unhidOk' : 'hidOk', { s: sname(c) })); TV.sheet = null; X.render(); },
  tdel: async () => { const s = TV.sheet; if (!s.del) { s.del = true; X.render(); return; } const c = TV.c, k = s.k, base = LC(c).items[k];
    if (base.tch) { const i = Number(k.slice(1)); const d = await PBSync.update(`courses/${c}/words.json`, x => { if (x.words[i]) x.words[i].del = true; }, `frase del tutor: eliminar ${k}`, { v: 1, words: [] }); PBSync.setFile(c, 'words', d.words); }
    else await editTutor(c, k, x => { x.hid[k] = Object.assign({ h: true, x: true }, nowBy()); }, `tutor: eliminar ${k}`);
    TV.sheet = null; X.toast(t('delOk')); X.render(); },
  tphotodel: async () => { await PBSync.delMedia(TV.c, 'img', TV.sheet.k); X.render(); },
  tvoicedel: async () => { await PBSync.delMedia(TV.c, 'voice', TV.sheet.k); X.render(); },
  treply: async d => { const c = TV.c, v = (($('#tr_' + d.id) || {}).value || '').trim(); if (!v) { X.toast(t('replyEmpty')); const i = $('#tr_' + d.id); if (i) i.focus(); return; }
    try { const r = await PBSync.update(`courses/${c}/asks.json`, x => { const q = (x.items || []).find(y => y.id === d.id); if (q) { q.a = v; q.at2 = Date.now(); q.aby = X.me().id; } }, 'respuesta del tutor', { v: 1, items: [] }); PBSync.setFile(c, 'asks', r.items); X.toast(t('replied')); }
    catch (er) { X.toast(X.err(er.message)); } X.render(); }
};
function curList(c) { if (TV.rf === 'one' && TV.one) return [TV.one]; const sk = TV.skip || {}; return recList(c).filter(k => !sk[k]); }
const _recList = recList;
recList = function (c) { if (TV.rf === 'one' && TV.one) return [TV.one]; const sk = TV.skip || {}; return _recList(c).filter(k => !sk[k]); };   // eslint-disable-line no-func-assign
function input(ev) {
  if (ev.target.id === 'tqs') { TV.q = ev.target.value; TV.n = 40; const r = $('#tres'); if (r) { const ks = filtered(TV.c, TV.f); r.innerHTML = ks.length ? ks.slice(0, TV.n).map(k => row(TV.c, k)).join('') : `<p class="small">${esc(t('none'))}</p>`; } return true; }
  return false;
}
async function change(ev) {
  const id = ev.target.id;
  if (id === 'tru') { TV.ru = ev.target.value; TV.ri = 0; X.render(); return true; }
  if (id === 'ta_photo' && ev.target.files[0]) { readForm(); try { TV.form.photo = await photo(ev.target.files[0]); } catch (e) {} X.render(); return true; }
  if (id === 'tphoto' && ev.target.files[0]) { const c = TV.c, k = TV.sheet.k; try { const b = await photo(ev.target.files[0]); enqueue({ c, kind: 'img', k, b64: b, meta: { at: Date.now(), by: X.me().id } }); } catch (e) {} return true; }
  return false;
}
/* el micrófono nunca queda encendido sin que se vea grabando */
function micOff() { if (window.PBRec && PBRec.recording()) PBRec.cancel(); if (TV.rec && TV.rec.on) TV.rec = null; }
document.addEventListener('visibilitychange', () => { if (document.hidden && window.PBRec && PBRec.recording()) { micOff(); if (X) X.render(); } });
window.Teach = { init(ctx) { X = ctx; if (window.PBSync && PBSync.conf()) resume(); }, micOff, resume, clearOutbox, html, A, input, change, TV, pump, queue: () => TV.queue, filtered, voiceState, reset() { micOff(); TV.tab = 'add'; TV.sheet = null; TV.f = 'all'; TV.q = ''; TV.rec = null; TV.skip = {}; TV.rf = 'none'; } };
})();
