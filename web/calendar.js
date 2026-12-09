/* Puente Box · calendario compartido (window.Cal)
   Cada uno agrega eventos, clases o tiempo no disponible en SU hora; el otro lo ve convertido a la suya.
   Datos: social/calendar.json = { v, ev: { id: evento }, tz: { perfil: zona IANA } }  (lo escriben los dos).
   Evento: { id, by, tz, title, k: 'ev'|'busy'|'class', all, d0, t0, d1, t1, rep: ''|'w', until, note, t, del }
   - d0/t0 y d1/t1 son fecha y hora de pared en la zona del autor (tz). Así una clase semanal «martes 18:00 en Polonia»
     sigue a las 18:00 allá aunque Polonia cambie al horario de verano y Costa Rica no.
   - all: todo el día (d1 = último día, incluido). rep 'w': cada semana hasta «until» (incluido) o sin fin.
   - Se fusiona por evento: gana el cambio más reciente (t). Eliminar deja del: 1. Solo el autor edita o elimina. */
(function () {
'use strict';
let X = null;
const CV = { m: null, day: null, form: null, delAsk: false, err: '' };
const QKEY = 'puente.calq';
let Q = (() => { try { return JSON.parse(localStorage.getItem(QKEY) || '{}') || {}; } catch (e) { return {}; } })();   // cambios aún sin subir
const saveQ = () => { try { localStorage.setItem(QKEY, JSON.stringify(Q)); } catch (e) {} };

const LT = {
  es: {
    calT: 'Calendario juntos', calSub: 'Eventos y tiempo no disponible, cada uno en su hora', you: 'Tu hora',
    diffP: '{n} h adelante', diffP_1: '{n} h adelante', diffM: '{n} h atrás', same: 'la misma hora',
    talk: 'Para hablar los dos (de 8:00 a 22:00 de cada uno): {r}, tu hora.', talkNo: 'No hay horas en común entre las 8:00 y las 22:00 de cada uno.',
    noTz: 'Cuando {p} abra el calendario, aquí verás su hora.',
    today: 'Hoy', add: 'Agregar', prev: 'Mes anterior', next: 'Mes siguiente',
    none: 'Nada este día.', up: 'Próximos 14 días', upNone: 'Nada en los próximos 14 días.',
    k_ev: 'Evento', k_busy: 'No disponible', k_class: 'Clase',
    allDay: 'Todo el día', allDayOf: 'Todo el día en la hora de {p}', yourTime: 'Tu hora: {r}', theirTime: 'Hora de {p}: {r}',
    weekly: 'Cada {d}', until: 'hasta el {d}', mine: 'Tuyo', by: 'De {p}',
    fNew: 'Nuevo en el calendario', fEdit: 'Editar', fTitle: 'Título', fTitlePh: 'Por ejemplo: clase por videollamada', fTitleOpt: 'Título (opcional)',
    fKind: 'Tipo', fTimed: 'Con hora', fAll: 'Todo el día', fDate: 'Fecha', fDate0: 'Desde el día', fFrom: 'Inicio', fTo: 'Fin', fToDay: 'Hasta el día (incluido)',
    fRep: 'Repetir', fRepNo: 'No se repite', fRepW: 'Cada semana', fUntil: 'Repetir hasta (opcional)', fNote: 'Nota (opcional)',
    fTz: 'Las horas van en tu zona horaria ({z}).', fTzEv: 'Las horas van en la zona horaria del evento ({z}).', fPrev: 'Para {p}: {r}',
    save: 'Guardar', cancel: 'Cancelar', del: 'Eliminar', delQ: '¿Eliminar? Toca otra vez para confirmar',
    eTitle: 'Escribe un título.', eEnd: 'El fin tiene que ser después del inicio.', eDate: 'Elige una fecha.', eUntil: 'La repetición tiene que terminar después del primer día.',
    saved: 'Guardado. {p} lo verá en su hora.', deleted: 'Eliminado.', newN: '{n} nuevos', newN_1: '{n} nuevo', close: 'Cerrar',
    dayL: '{d}, {n} en el calendario', dayL_1: '{d}, {n} en el calendario'
  },
  pl: {
    calT: 'Wspólny kalendarz', calSub: 'Wydarzenia i czas niedostępny, każdy w swoim czasie', you: 'Twój czas',
    diffP: '{n} godz. do przodu', diffM: '{n} godz. do tyłu', same: 'ta sama godzina',
    talk: 'Na rozmowę dla obojga (8:00–22:00 u każdego): {r} twojego czasu.', talkNo: 'Brak wspólnych godzin między 8:00 a 22:00 u każdego.',
    noTz: 'Gdy {p} otworzy kalendarz, zobaczysz tu jego czas.',
    today: 'Dziś', add: 'Dodaj', prev: 'Poprzedni miesiąc', next: 'Następny miesiąc',
    none: 'Nic tego dnia.', up: 'Najbliższe 14 dni', upNone: 'Nic w najbliższych 14 dniach.',
    k_ev: 'Wydarzenie', k_busy: 'Niedostępne', k_class: 'Lekcja',
    allDay: 'Cały dzień', allDayOf: 'Cały dzień według czasu: {p}', yourTime: 'Twój czas: {r}', theirTime: 'Czas: {p}: {r}',
    weekly: 'Co tydzień: {d}', until: 'do {d}', mine: 'Twoje', by: 'Od: {p}',
    fNew: 'Nowe w kalendarzu', fEdit: 'Edytuj', fTitle: 'Tytuł', fTitlePh: 'Na przykład: lekcja przez wideo', fTitleOpt: 'Tytuł (opcjonalnie)',
    fKind: 'Rodzaj', fTimed: 'O godzinie', fAll: 'Cały dzień', fDate: 'Data', fDate0: 'Od dnia', fFrom: 'Początek', fTo: 'Koniec', fToDay: 'Do dnia (włącznie)',
    fRep: 'Powtarzaj', fRepNo: 'Nie powtarza się', fRepW: 'Co tydzień', fUntil: 'Powtarzaj do (opcjonalnie)', fNote: 'Notatka (opcjonalnie)',
    fTz: 'Godziny są w twojej strefie czasowej ({z}).', fTzEv: 'Godziny są w strefie czasowej wydarzenia ({z}).', fPrev: 'Dla: {p}: {r}',
    save: 'Zapisz', cancel: 'Anuluj', del: 'Usuń', delQ: 'Usunąć? Dotknij jeszcze raz, aby potwierdzić',
    eTitle: 'Wpisz tytuł.', eEnd: 'Koniec musi być po początku.', eDate: 'Wybierz datę.', eUntil: 'Powtarzanie musi kończyć się po pierwszym dniu.',
    saved: 'Zapisano. {p} zobaczy to w swoim czasie.', deleted: 'Usunięto.', newN: 'nowe: {n}', close: 'Zamknij',
    dayL: '{d}, w kalendarzu: {n}'
  }
};
const lg = () => X.lang();
function t(k, p) { const D = LT[lg()] || LT.es; let s = (p && p.n != null && D[k + PBF(lg(), p.n)]) || D[k]; if (s == null) s = LT.es[k] || k; if (p) for (const x in p) s = s.split('{' + x + '}').join(p[x]); return s; }
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const loc = () => lg() === 'pl' ? 'pl-PL' : 'es-CR';

/* ---------------- horas y zonas (Intl, sin librerías) */
const MYTZ = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } };
const PF = {};
function parts(tz, ms) {
  const f = PF[tz] || (PF[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const o = {}; f.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
  return { y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, s: +o.second };
}
const offset = (tz, ms) => { const p = parts(tz, ms); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; };
const pad = n => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const dsP = ds => ds.split('-').map(Number);
/** fecha y hora de pared en una zona → milisegundos UTC */
function wall(tz, ds, tm) { const [y, m, d] = dsP(ds), [h, mi] = (tm || '00:00').split(':').map(Number); const g = Date.UTC(y, m - 1, d, h || 0, mi || 0); let u = g - offset(tz, g); u = g - offset(tz, u); return u; }
const dayKey = (tz, ms) => { const p = parts(tz, ms); return ymd(p.y, p.m, p.d); };
const addDays = (ds, n) => { const [y, m, d] = dsP(ds); const x = new Date(Date.UTC(y, m - 1, d + n)); return ymd(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };
const diffDays = (a, b) => { const [y1, m1, d1] = dsP(a), [y2, m2, d2] = dsP(b); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5); };
const noon = ds => { const [y, m, d] = dsP(ds); return new Date(Date.UTC(y, m - 1, d, 12)); };
const FM = {};
const fmt = (o, tz) => { const k = loc() + JSON.stringify(o) + tz; return FM[k] || (FM[k] = new Intl.DateTimeFormat(loc(), Object.assign({ timeZone: tz }, o))); };
const fTime = (tz, ms) => fmt({ hour: 'numeric', minute: '2-digit' }, tz).format(new Date(ms));
const fWd = (tz, ms) => fmt({ weekday: 'short' }, tz).format(new Date(ms));
const fDate = (ds, o) => fmt(o || { weekday: 'long', day: 'numeric', month: 'long' }, 'UTC').format(noon(ds));
const tzName = tz => { try { const p = fmt({ timeZoneName: 'long' }, tz).formatToParts(new Date()).find(x => x.type === 'timeZoneName'); return (p ? p.value + ' · ' : '') + tz.replace(/_/g, ' '); } catch (e) { return tz; } };
/** «15:00 – 16:00» o, si cruza de día en esa zona, «mar 22:00 – mié 1:00» */
function range(tz, s, e, withDay) {
  const same = dayKey(tz, s) === dayKey(tz, e - 1);
  const a = (withDay || !same ? fWd(tz, s) + ' ' : '') + fTime(tz, s), b = (!same ? fWd(tz, e) + ' ' : '') + fTime(tz, e);
  return a + ' – ' + b;
}

/* ---------------- datos */
const BLANK = () => ({ v: 1, ev: {}, tz: {} });
let MEMO = { src: null, q: null, map: null };
/** eventos vigentes: lo del repo más lo que este dispositivo aún no subió (gana el más reciente) */
function events() {
  const src = (window.PBSync && PBSync.cal()) || BLANK(), qs = JSON.stringify(Q);
  if (MEMO.src === src && MEMO.q === qs) return MEMO.map;
  const map = Object.assign({}, src.ev || {});
  for (const id in Q) if (!map[id] || (map[id].t || 0) < Q[id].t) map[id] = Q[id];
  MEMO = { src, q: qs, map }; return map;
}
const live = () => { const m = events(); return Object.keys(m).map(k => m[k]).filter(e => e && !e.del && e.d0 && e.tz); };
const tzOf = p => { const c = window.PBSync && PBSync.cal(); return (c && c.tz && c.tz[p]) || (p === meId() ? MYTZ() : null); };
const meId = () => { const m = X.me(); return m ? m.id : null; };
const others = () => { const P = X.profiles(); return P && P.profiles ? Object.keys(P.profiles).filter(k => k !== meId()) : []; };
const pname = p => { const P = X.profiles(); return (P && P.profiles && P.profiles[p] && P.profiles[p].name) || p; };
const pcls = p => { const P = X.profiles(), n = P && P.profiles && P.profiles[p] && P.profiles[p].native; return n === 'pl' ? 'cp-pl' : 'cp-es'; };

/** apariciones de un evento que tocan [a, b) en milisegundos UTC */
function occ(e, a, b) {
  const out = [], dd = Math.max(0, diffDays(e.d0, e.d1 || e.d0));
  let ds = e.d0;
  if (e.rep === 'w') { const k = Math.floor(diffDays(e.d0, dayKey('UTC', a)) / 7) - 1; if (k > 0) ds = addDays(e.d0, 7 * k); }
  for (let n = 0; n < 400; n++) {
    if (e.rep === 'w' && e.until && ds > e.until) break;
    const s = wall(e.tz, ds, e.all ? '00:00' : e.t0), d1 = addDays(ds, dd);
    const en = e.all ? wall(e.tz, addDays(d1, 1), '00:00') : wall(e.tz, d1, e.t1);
    if (s >= b) break;
    if (en > a) out.push({ e, s, en, ds });
    if (e.rep !== 'w') break;
    ds = addDays(ds, 7);
  }
  return out;
}
function occAll(a, b) { const r = []; live().forEach(e => { occ(e, a, b).forEach(o => r.push(o)); }); return r.sort((x, y) => x.s - y.s || (x.e.by > y.e.by ? 1 : -1)); }
/** nuevos del otro desde la última vez que abriste el calendario */
function newCount() { const seen = X.L().calSeen || 0, me = meId(), now = Date.now(); return live().filter(e => e.by !== me && (e.t || 0) > seen && (e.rep === 'w' || occ(e, now, now + 400 * 864e5).length)).length; }

/* ---------------- escribir (con cola: sin conexión se guarda y sube al volver) */
let flushing = false, needTz = false;
async function flush() {
  if (flushing || !window.PBSync || !PBSync.conf()) return;
  const ids = Object.keys(Q); if (!ids.length && !needTz) return;
  flushing = true;
  try {
    const me = meId(), tz = MYTZ(), snap = ids.map(id => Q[id]);
    const d = await PBSync.update('social/calendar.json', d => {
      d.v = 1; d.ev = d.ev || {}; d.tz = d.tz || {};
      snap.forEach(e => { const cur = d.ev[e.id]; if (!cur || (cur.t || 0) <= e.t) d.ev[e.id] = e; });
      if (me) d.tz[me] = tz;
    }, 'Calendario: cambios de ' + pname(me), BLANK());
    snap.forEach(e => { if (Q[e.id] && Q[e.id].t <= ((d.ev[e.id] || {}).t || 0)) delete Q[e.id]; });
    saveQ(); needTz = false; PBSync.setCal(d); (X.bg || X.render)();   /* de fondo: no interrumpe una lección */
  } catch (e) { console.warn('calendario', e); }
  finally { flushing = false; }
}
function put(e) { Q[e.id] = e; saveQ(); X.render(); flush(); }

/* ---------------- vista */
function nowCard() {
  const me = meId(), now = Date.now(), my = MYTZ();
  const clock = (tz, label, cls) => `<div class="cclk ${cls}"><small>${esc(label)}</small><b>${esc(fTime(tz, now))}</b><span>${esc(fmt({ weekday: 'long', day: 'numeric', month: 'short' }, tz).format(new Date(now)))}</span></div>`;
  let h = clock(my, t('you'), pcls(me)), extra = '';
  others().forEach(p => {
    const tz = tzOf(p);
    if (!tz) { extra += `<p class="small">${esc(t('noTz', { p: pname(p) }))}</p>`; return; }
    const dh = Math.round((offset(tz, now) - offset(my, now)) / 36e5 * 2) / 2;
    const rel = dh === 0 ? t('same') : dh > 0 ? t('diffP', { n: String(dh).replace('.', ',') }) : t('diffM', { n: String(-dh).replace('.', ',') });
    h += clock(tz, pname(p) + ' · ' + rel, pcls(p));
    /* horas buenas para hablar: de 8:00 a 22:00 de cada uno, hoy en tu calendario */
    const today = dayKey(my, now), a = wall(my, today, '08:00'), b = wall(my, today, '22:00');
    const win = [];
    [-1, 0, 1].forEach(k => { const od = addDays(dayKey(tz, now), k), oa = Math.max(a, wall(tz, od, '08:00')), ob = Math.min(b, wall(tz, od, '22:00')); if (ob > oa) win.push(fTime(my, oa) + '–' + fTime(my, ob)); });
    extra += `<p class="small ctalk">🗣️ ${esc(win.length ? t('talk', { r: win.join(', ') }) : t('talkNo'))}</p>`;
  });
  return `<div class="card cnow" id="cnow"><div class="cclks">${h}</div>${extra}</div>`;
}
function evRow(o, dayDs) {
  const e = o.e, me = meId(), my = MYTZ(), mine = e.by === me;
  const title = e.title || t('k_' + e.k);
  let when;
  if (e.all && e.tz === my) { const dd = diffDays(e.d0, e.d1 || e.d0); when = t('allDay') + (dd ? ' · ' + fDate(o.ds, { day: 'numeric', month: 'short' }) + ' – ' + fDate(addDays(o.ds, dd), { day: 'numeric', month: 'short' }) : ''); }
  else if (e.all) when = t('allDayOf', { p: pname(e.by) }) + ' · ' + t('yourTime', { r: range(my, o.s, o.en, true) });
  else when = range(my, o.s, o.en, dayDs && dayKey(my, o.s) !== dayDs);
  const cp = others().map(p => tzOf(p)).filter(Boolean)[0];   // la hora del otro, para coordinar
  const peer = others()[0];
  let theirs = '';
  if (!e.all && cp && cp !== my) theirs = t('theirTime', { p: pname(peer), r: range(cp, o.s, o.en) });
  const rep = e.rep === 'w' ? '🔁 ' + t('weekly', { d: fDate(e.d0, { weekday: 'long' }) }) + (e.until ? ' ' + t('until', { d: fDate(e.until, { day: 'numeric', month: 'long' }) }) : '') : '';
  return `<div class="cev ${pcls(e.by)} k-${esc(e.k)}" data-ev="${esc(e.id)}"><span class="cbar" aria-hidden="true"></span>
    <div class="cevt"><div class="cevh"><b>${esc(title)}</b>${e.title ? `<span class="ckind">${esc(t('k_' + e.k))}</span>` : ''}<span class="cwho">${esc(mine ? t('mine') : t('by', { p: pname(e.by) }))}</span></div>
     <small class="cwhen">${esc(when)}</small>${theirs ? `<small class="cthem">${esc(theirs)}</small>` : ''}${rep ? `<small>${esc(rep)}</small>` : ''}${e.note ? `<small class="cnote">${esc(e.note)}</small>` : ''}</div>
    ${mine ? `<button class="btn s sm" data-a="caledit" data-v="${esc(e.id)}" aria-label="${esc(t('fEdit') + ': ' + title)}">${esc(t('fEdit'))}</button>` : ''}</div>`;
}
function monthHTML() {
  const my = MYTZ(), today = dayKey(my, Date.now());
  const [y, m] = CV.m.split('-').map(Number), first = ymd(y, m, 1);
  const lead = (noon(first).getUTCDay() + 6) % 7, start = addDays(first, -lead);
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate(), weeks = Math.ceil((lead + dim) / 7), end = addDays(start, weeks * 7);
  /* cada aparición, en los días (de tu hora) que toca */
  const by = {};
  occAll(wall(my, start, '00:00'), wall(my, end, '00:00')).forEach(o => {
    let d = dayKey(my, o.s); const last = dayKey(my, o.en - 1);
    for (let n = 0; n < 62 && d <= last; n++, d = addDays(d, 1)) (by[d] = by[d] || []).push(o);
  });
  const wd = [...Array(7)].map((_, i) => `<span class="cwd">${esc(fDate(addDays('2024-01-01', i), { weekday: 'short' }))}</span>`).join('');
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const ds = addDays(start, i), L0 = by[ds] || [], out = ds.slice(0, 7) !== CV.m;
    const dots = L0.slice(0, 3).map(o => `<i class="cdot ${pcls(o.e.by)} k-${esc(o.e.k)}"></i>`).join('') + (L0.length > 3 ? `<i class="cmore" data-n="+${L0.length - 3}"></i>` : '');
    cells += `<button class="cday${out ? ' out' : ''}${ds === today ? ' tod' : ''}${ds === CV.day ? ' on' : ''}" data-a="calday" data-v="${ds}" aria-label="${esc(t('dayL', { d: fDate(ds), n: L0.length }))}"${ds === CV.day ? ' aria-pressed="true"' : ''}><span>${noon(ds).getUTCDate()}</span><span class="cdots" aria-hidden="true">${dots}</span></button>`;
  }
  const title = fDate(first, { month: 'long', year: 'numeric' });
  return `<div class="card cmon"><div class="chead"><button class="btn s sm" data-a="calm" data-v="-1" aria-label="${esc(t('prev'))}">‹</button><h2 id="cmtitle">${esc(title.charAt(0).toUpperCase() + title.slice(1))}</h2><button class="btn s sm" data-a="calm" data-v="1" aria-label="${esc(t('next'))}">›</button>
    <button class="btn s sm" data-a="caltoday">${esc(t('today'))}</button></div>
   <div class="cgrid" role="group" aria-labelledby="cmtitle">${wd}${cells}</div></div>`;
}
function dayHTML() {
  const my = MYTZ(), ds = CV.day, L0 = occAll(wall(my, ds, '00:00'), wall(my, addDays(ds, 1), '00:00'));
  const t0 = fDate(ds);
  return `<div class="card cdayl" id="cdayl"><div class="chead"><h2>${esc(t0.charAt(0).toUpperCase() + t0.slice(1))}</h2><button class="btn sm" data-a="caladd" id="caladd">＋ ${esc(t('add'))}</button></div>
    ${L0.length ? `<div class="cevs">${L0.map(o => evRow(o, ds)).join('')}</div>` : `<p class="small">${esc(t('none'))}</p>`}</div>`;
}
function upHTML() {
  const my = MYTZ(), now = Date.now(), L0 = occAll(now, now + 14 * 864e5);
  let h = '', last = '';
  L0.slice(0, 30).forEach(o => { const d = dayKey(my, Math.max(o.s, now)); if (d !== last) { last = d; const s = fDate(d); h += `<h3 class="cuph">${esc(s.charAt(0).toUpperCase() + s.slice(1))}</h3>`; } h += evRow(o, d); });
  return `<div class="card cup" id="cup"><h2>${esc(t('up'))}</h2>${h ? `<div class="cevs">${h}</div>` : `<p class="small">${esc(t('upNone'))}</p>`}</div>`;
}
function formHTML() {
  const f = CV.form, my = MYTZ(), tz = f.tz || my;
  const seg = (a, cur, opts) => `<div class="seg cseg" role="group">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-a="${a}" data-v="${v}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
  const fld = (id, lab, type, val, extra) => `<label class="cfl" for="${id}"><span>${esc(lab)}</span><input class="field" id="${id}" type="${type}" value="${esc(val || '')}"${extra || ''}></label>`;
  return `<h3>${esc(t(f.id ? 'fEdit' : 'fNew'))}</h3>
   <div class="cform" id="cform">
    <span class="cfl"><span>${esc(t('fKind'))}</span>${seg('calk', f.k, [['ev', t('k_ev')], ['busy', t('k_busy')], ['class', t('k_class')]])}</span>
    ${fld('cft', f.k === 'busy' ? t('fTitleOpt') : t('fTitle'), 'text', f.title, ` maxlength="80" placeholder="${esc(t('fTitlePh'))}"`)}
    ${seg('calall', f.all ? '1' : '', [['', t('fTimed')], ['1', t('fAll')]])}
    <div class="crow">${fld('cfd', f.all ? t('fDate0') : t('fDate'), 'date', f.d0)}${f.all ? fld('cfd1', t('fToDay'), 'date', f.d1 || f.d0) : ''}</div>
    ${f.all ? '' : `<div class="crow">${fld('cft0', t('fFrom'), 'time', f.t0)}${fld('cft1', t('fTo'), 'time', f.t1)}</div>`}
    <span class="cfl"><span>${esc(t('fRep'))}</span>${seg('calrep', f.rep || '', [['', t('fRepNo')], ['w', t('fRepW')]])}</span>
    ${f.rep === 'w' ? fld('cfu', t('fUntil'), 'date', f.until) : ''}
    ${fld('cfn', t('fNote'), 'text', f.note, ' maxlength="160"')}
    <p class="small">${esc(t(f.tz && f.tz !== my ? 'fTzEv' : 'fTz', { z: tzName(tz) }))}</p>
    <p class="small cprev" id="cprev" aria-live="polite">${esc(preview())}</p>
    ${CV.err ? `<div class="fb bad small" id="cerr" role="alert">${esc(CV.err)}</div>` : ''}
    <div class="btns two"><button class="btn s" data-a="calclose">${esc(t('cancel'))}</button><button class="btn" data-a="calsave" id="calsave">${esc(t('save'))}</button></div>
    ${f.id ? `<button class="btn bad sm mt" data-a="caldel" id="caldel">${esc(CV.delAsk ? t('delQ') : t('del'))}</button>` : ''}
   </div>`;
}
/** lo que está en el formulario (campos de la pantalla + segmentos) */
function readForm() {
  const f = Object.assign({}, CV.form), v = id => { const i = document.getElementById(id); return i ? i.value.trim() : null; };
  [['cft', 'title'], ['cfd', 'd0'], ['cfd1', 'd1'], ['cft0', 't0'], ['cft1', 't1'], ['cfu', 'until'], ['cfn', 'note']].forEach(([id, k]) => { const x = v(id); if (x != null) f[k] = x; });
  return f;
}
/** el evento listo para guardar, o un error */
function build(f) {
  if (!f.d0) return { err: t('eDate') };
  if (!f.title && f.k !== 'busy') return { err: t('eTitle') };
  const e = { id: f.id || 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), by: meId(), tz: f.tz || MYTZ(), title: (f.title || '').slice(0, 80), k: f.k, all: !!f.all, d0: f.d0, rep: f.rep === 'w' ? 'w' : '', t: Date.now() };
  if (e.all) { e.d1 = f.d1 && f.d1 >= f.d0 ? f.d1 : f.d0; }
  else {
    if (!f.t0 || !f.t1) return { err: t('eEnd') };
    e.t0 = f.t0; e.t1 = f.t1; e.d1 = f.t1 > f.t0 ? f.d0 : addDays(f.d0, 1);   // 22:00 – 1:00 termina al día siguiente
    if (wall(e.tz, e.d1, e.t1) <= wall(e.tz, e.d0, e.t0)) return { err: t('eEnd') };
  }
  if (e.rep === 'w' && f.until) { if (f.until < f.d0) return { err: t('eUntil') }; e.until = f.until; }
  if (f.note) e.note = f.note.slice(0, 160);
  return { e };
}
function preview() {
  const peer = others()[0], tz = peer && tzOf(peer); if (!tz || !CV.form) return '';
  const b = build(Object.assign(readForm(), { title: 'x' })); if (!b.e) return '';
  const o = occ(b.e, -8.64e15, 8.64e15)[0]; if (!o) return '';
  return t('fPrev', { p: pname(peer), r: (b.e.all ? fDate(dayKey(tz, o.s), { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' : '') + range(tz, o.s, o.en, true) });
}
function sheet() {
  if (!CV.form) return '';
  return `<div class="ov" data-a="calclose" id="ov"><div class="sheet" data-stop="1"><div class="grab"></div>${formHTML()}</div></div>`;
}
function html() {
  const my = MYTZ();
  if (!CV.day) CV.day = dayKey(my, Date.now());
  if (!CV.m) CV.m = CV.day.slice(0, 7);
  return { main: `<main id="main" class="calv"><div class="card hero cal"><div class="big">📅 ${esc(t('calT'))}</div><p>${esc(t('calSub'))}</p></div>${nowCard()}<div class="ccols"><div>${monthHTML()}</div><div>${dayHTML()}${upHTML()}</div></div></main>`, nav: '', sheet: sheet() };
}
function open() {
  if (!meId()) return;
  const L = X.L(); L.calSeen = Date.now(); X.saveL();
  const c = window.PBSync && PBSync.cal();
  if (!c || !c.tz || c.tz[meId()] !== MYTZ()) { needTz = true; flush(); }
}

const A = {
  calday: d => { CV.day = d.v; if (d.v.slice(0, 7) !== CV.m) CV.m = d.v.slice(0, 7); X.render(); },
  calm: d => { const [y, m] = CV.m.split('-').map(Number), x = new Date(Date.UTC(y, m - 1 + Number(d.v), 1)); CV.m = ymd(x.getUTCFullYear(), x.getUTCMonth() + 1, 1).slice(0, 7); X.render(); },
  caltoday: () => { CV.day = dayKey(MYTZ(), Date.now()); CV.m = CV.day.slice(0, 7); X.render(); },
  caladd: () => { const h = Math.min(22, parts(MYTZ(), Date.now()).h + 1); CV.form = { k: 'ev', all: false, d0: CV.day, t0: pad(h) + ':00', t1: pad(h + 1) + ':00', rep: '' }; CV.err = ''; CV.delAsk = false; X.render(); const i = document.getElementById('cft'); if (i) i.focus(); },
  caledit: d => { const e = events()[d.v]; if (!e || e.by !== meId()) return; CV.form = Object.assign({}, e); CV.err = ''; CV.delAsk = false; X.render(); },
  calk: d => { CV.form = Object.assign(readForm(), { k: d.v }); X.render(); },
  calall: d => { CV.form = Object.assign(readForm(), { all: d.v === '1' }); X.render(); },
  calrep: d => { CV.form = Object.assign(readForm(), { rep: d.v }); X.render(); },
  calclose: () => { CV.form = null; CV.err = ''; X.render(); },
  calsave: () => {
    const b = build(readForm()); if (b.err) { CV.form = readForm(); CV.err = b.err; X.render(); return; }
    CV.form = null; CV.err = ''; CV.day = dayKey(MYTZ(), occ(b.e, -8.64e15, 8.64e15)[0].s); CV.m = CV.day.slice(0, 7);
    put(b.e); X.toast(t('saved', { p: others().map(pname).join(', ') || '' }));
  },
  caldel: () => {
    if (!CV.delAsk) { CV.form = readForm(); CV.delAsk = true; X.render(); return; }
    const e = events()[CV.form.id]; CV.form = null; CV.delAsk = false;
    if (e && e.by === meId()) { put(Object.assign({}, e, { del: 1, t: Date.now() })); X.toast(t('deleted')); }
  }
};
function input(ev) { if (!CV.form || !ev.target.closest('#cform')) return false; const p = document.getElementById('cprev'); if (p) p.textContent = preview(); return true; }
function back() { if (CV.form) { A.calclose(); return true; } return false; }

window.Cal = { init(ctx) { X = ctx; }, reset() { Q = {}; saveQ(); CV.form = null; MEMO = { src: null, q: null, map: null }; }, html, open, A, input, back, newCount, tick: flush, CV, t,
  _: { wall, dayKey, occ, offset, addDays, range, build, events, Q: () => Q } };
})();
