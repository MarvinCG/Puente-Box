// Recordatorios de Puente Box (Fase 5). Lo corre cada hora la tarea .github/workflows/recordatorios.yml del REPO DE DATOS
// (copia en tools/recordatorios-datos.yml): allí GitHub le da acceso al repo con su propio token, sin crear DATA_TOKEN.
// Lee del repo de datos las suscripciones y horarios (push/<perfil>.json), el progreso y los resúmenes,
// decide a quién le toca un aviso en su hora local y lo envía con Web Push (librería web-push, claves VAPID).
// Un aviso por día como máximo por curso y rol; los retos se avisan aparte, en cuanto se ven. Se puede pausar.
// Variables: DATA_TOKEN (en el repo de datos, el token automático de GitHub), VAPID_PRIVATE (secreto), DATA_REPO (por defecto MarvinCG/puente-box-data), VAPID_SUBJECT (opcional).
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MSG = {
  es: {
    goal: 'Te faltan {n} XP para tu meta de hoy.', streak: 'Tu racha de {n} días está en riesgo: una lección corta la salva.', streak_1: 'Tu racha de 1 día está en riesgo: una lección corta la salva.', duel: '{o} te pasó en el duelo de la semana.', start: 'Hoy toca un ratito de {c}.',
    asks: '{n} preguntas sin responder.', ask1: 'Una pregunta sin responder.', favs: 'Tu estudiante marcó {n} favoritas sin grabar.', favs_1: 'Tu estudiante marcó 1 favorita sin grabar.', novoice: '{n} frases sin voz.', novoice_1: '1 frase sin voz.', ch: '{o} te retó: {l}', chRev: 'repasa hoy', chLes: 'termina una lección hoy',
    c_pl: 'polaco', c_tico: 'español tico'
  },
  pl: {
    goal: 'Do dzisiejszego celu brakuje ci {n} XP.', streak: 'Twoja seria {n} dni jest zagrożona: krótka lekcja ją uratuje.', streak_1: 'Twoja seria jest zagrożona: krótka lekcja ją uratuje.', duel: '{o} wyprzedza cię w pojedynku tygodnia.', start: 'Dziś chwila na {c}.',
    asks: 'Pytania bez odpowiedzi: {n}.', ask1: 'Jedno pytanie bez odpowiedzi.', favs: 'Ulubione zwroty ucznia bez nagrania: {n}.', novoice: 'Zwroty bez nagrania: {n}.', ch: '{o} rzuca ci wyzwanie: {l}', chRev: 'powtórz dziś', chLes: 'skończ dziś lekcję',
    c_pl: 'polski', c_tico: 'hiszpański z Kostaryki'
  }
};
const fmt = (s, p) => s.replace(/\{(\w+)\}/g, (_, k) => p[k] != null ? p[k] : '');
/* singular: «1 día», «1 favorita», «1 frase». Antes decía «Tu racha de 1 días» y «marcó 1 favoritas»; en polaco las listas
   van como «etiqueta: n», que no depende del número */
const say = (M, k, p) => fmt(p && p.n === 1 && M[k + '_1'] ? M[k + '_1'] : M[k], p || {});
/** la racha de hoy según su resumen, como la ve el otro en la app (Social.peerState): el resumen se escribe al abrir la
    app, así que si después faltó días y no le alcanzan los protectores, ya se perdió. Antes se avisaba «tu racha de N días
    está en riesgo» con una racha que ya no existía. */
export function liveStreak(sum, day) {
  const n = (sum && sum.streak) || 0; if (!n || sum.day == null) return n;
  if (sum.today && sum.day >= day) return n;
  const last = sum.today ? sum.day : sum.day - 1, missed = day - 1 - last;
  return missed > (sum.frz || 0) ? 0 : n;
}

/* hora, día de la semana (0 = lunes) y fecha local de una zona horaria IANA */
export function localNow(tz, now) {
  /* una zona que no existe (dato viejo o roto) no puede tumbar los avisos de todos: se usa UTC */
  const opts = tz => ({ timeZone: tz || 'UTC', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short' });
  let f; try { f = new Intl.DateTimeFormat('en-GB', opts(tz)); } catch (e) { f = new Intl.DateTimeFormat('en-GB', opts('UTC')); }
  const p = Object.fromEntries(f.formatToParts(new Date(now)).map(x => [x.type, x.value]));
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday);
  const date = `${p.year}-${p.month}-${p.day}`, day = Math.round(Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5);
  return { h: Number(p.hour) % 24, wd, date, day };
}
const dayXP = (prog, day) => { let x = 0; for (const dev in (prog && prog.logs) || {}) x += ((prog.logs[dev] || {})[day] || {}).xp || 0; return x; };
function course(name) {   // contenido base (web/data-<c>.js) para contar frases sin voz
  const box = { window: {} }; vm.createContext(box); vm.runInContext(readFileSync(join(ROOT, 'web', `data-${name}.js`), 'utf8'), box); return box.window.COURSES[name];
}
/** decide qué avisos enviar. d = { profiles, push: {p: push.json}, progress: {p}, summary: {p}, asks: {c}, voice: {c}, words: {c}, challenges, state, courses: {c} } */
export function plan(d, now) {
  const out = [], state = d.state || { sent: {}, ch: {} }; state.sent = state.sent || {}; state.ch = state.ch || {};
  const P = d.profiles.profiles;
  for (const p of Object.keys(P)) {
    const cfg = d.push[p]; if (!cfg || !(cfg.subs || []).length || cfg.pause) continue;
    const L = localNow(cfg.tz, now), other = Object.keys(P).find(x => x !== p), oname = other ? P[other].name : '';
    // retos: en cuanto se ven (respetando la pausa)
    for (const ch of d.challenges || []) {
      if (ch.to !== p || ch.done || state.ch[ch.id] || now - ch.t > 36 * 36e5) continue;
      const lang = (cfg.lang && cfg.lang[`learn:${ch.c}`]) || P[p].native || 'es', M = MSG[lang] || MSG.es;
      out.push({ p, tag: 'ch-' + ch.id, title: 'Puente Box', body: fmt(M.ch, { o: (P[ch.from] || {}).name || oname, l: ch.kind === 'review' ? M.chRev : M.chLes }), url: './#juntos', mark: ['ch', ch.id] });
    }
    for (const r of P[p].roles || []) {
      const mode = `${r.r}:${r.c}`, tm = (cfg.times || {})[mode];
      if (!tm || tm.on === false || Number(tm.h) !== L.h || (tm.days || []).indexOf(L.wd) < 0) continue;
      if ((state.sent[p] || {})[mode] === L.date) continue;   // ya se avisó hoy en este curso
      const lang = (cfg.lang && cfg.lang[mode]) || P[p].native || 'es', M = MSG[lang] || MSG.es;
      let body = null;
      if (r.r === 'learn') {
        const prog = d.progress[p], sum = d.summary[p] || {}, goal = Number((prog && prog.cfg && prog.cfg.goal) || 20), xp = dayXP(prog, L.day), streak = liveStreak(sum, sum.tz ? localNow(sum.tz, now).day : L.day);
        const os = other && d.summary[other];
        if (xp >= goal) continue;   // ya cumplió la meta: no hace falta avisar
        if (streak > 0 && xp === 0) body = say(M, 'streak', { n: streak });
        else if (os && sum.wk && os.wk === sum.wk && (os.met || []).filter(Boolean).length > (sum.met || []).filter(Boolean).length) body = fmt(M.duel, { o: oname });
        else if (xp > 0) body = fmt(M.goal, { n: goal - xp });
        else body = fmt(M.start, { c: M['c_' + r.c] });
      } else {
        const asks = (d.asks[r.c] || []).filter(q => !q.a).length, voice = (d.voice[r.c] || {}), base = d.courses[r.c];
        const stu = Object.keys(P).find(x => (P[x].roles || []).some(y => y.c === r.c && y.r === 'learn'));
        const sp = stu && d.progress[stu] && d.progress[stu].courses && d.progress[stu].courses[r.c];
        const favs = sp ? Object.keys(sp.fav || {}).filter(k => sp.fav[k].f && !voice[k]).length : 0;
        const keys = base ? Object.keys(base.items) : []; (d.words[r.c] || []).forEach((w, i) => { if (!w.del) keys.push('t' + i); });
        const nov = keys.filter(k => !voice[k]).length;
        if (asks) body = asks === 1 ? M.ask1 : fmt(M.asks, { n: asks });
        else if (favs) body = say(M, 'favs', { n: favs });
        else if (nov) body = say(M, 'novoice', { n: nov });
      }
      if (body) out.push({ p, tag: mode, title: 'Puente Box', body, url: `./#${mode}`, mark: ['sent', p, mode, L.date] });
    }
  }
  return out;
}
/** un mismo navegador en dos perfiles: se queda solo en el más reciente (los avisos nunca se mezclan) */
export function dedupe(push) {
  const best = {}, drop = {};
  for (const p in push) for (const s of (push[p] && push[p].subs) || []) { const b = best[s.endpoint]; if (!b || (s.t || 0) > b.t) best[s.endpoint] = { p, t: s.t || 0 }; }
  for (const p in push) for (const s of (push[p] && push[p].subs) || []) if (best[s.endpoint].p !== p) (drop[p] = drop[p] || []).push(s.endpoint);
  return drop;
}
export function mark(state, m) { state.sent = state.sent || {}; state.ch = state.ch || {}; if (m[0] === 'ch') state.ch[m[1]] = Date.now(); else (state.sent[m[1]] = state.sent[m[1]] || {})[m[2]] = m[3]; }

/* ---- ejecución en GitHub Actions */
async function main() {
  const tok = process.env.DATA_TOKEN, priv = process.env.VAPID_PRIVATE, repo = process.env.DATA_REPO || 'MarvinCG/puente-box-data';
  if (!tok || !priv) { console.log('Falta el secreto VAPID_PRIVATE (o el token): no se envía nada. Ver README › Recordatorios.'); return; }
  const api = `${process.env.DATA_API || 'https://api.github.com'}/repos/${repo}/contents/`, H = { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const get = async p => { const r = await fetch(api + p, { headers: H }); if (r.status === 404) return { data: null, sha: null }; if (!r.ok) throw new Error(p + ': ' + r.status); const j = await r.json(); return { data: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha }; };
  const put = async (p, data, sha, msg) => { const r = await fetch(api + p, { method: 'PUT', headers: H, body: JSON.stringify({ message: msg, content: Buffer.from(JSON.stringify(data, null, 1)).toString('base64'), sha: sha || undefined }) }); if (!r.ok) throw new Error(p + ': ' + r.status); };
  const webpush = (await import('web-push')).default;
  const profiles = (await get('profiles.json')).data, vapid = (await get('push/vapid.json')).data;
  if (!profiles || !vapid || !vapid.pub) { console.log('Sin perfiles o sin clave pública VAPID.'); return; }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:puente-box@users.noreply.github.com', vapid.pub, priv);
  const d = { profiles, push: {}, pushSha: {}, progress: {}, summary: {}, asks: {}, voice: {}, words: {}, courses: {} };
  for (const p of Object.keys(profiles.profiles)) {
    const f = await get(`push/${p}.json`); d.push[p] = f.data; d.pushSha[p] = f.sha;
    d.progress[p] = (await get(`users/${p}/progress.json`)).data; d.summary[p] = (await get(`users/${p}/summary.json`)).data;
  }
  for (const c of ['pl', 'tico']) {
    d.asks[c] = ((await get(`courses/${c}/asks.json`)).data || {}).items || []; d.voice[c] = ((await get(`courses/${c}/voice.json`)).data || {}).items || {};
    d.words[c] = ((await get(`courses/${c}/words.json`)).data || {}).words || []; d.courses[c] = course(c);
  }
  d.challenges = ((await get('social/challenges.json')).data || {}).items || [];
  const sf = await get('push/state.json'); d.state = sf.data || { sent: {}, ch: {} };
  const gone = dedupe(d.push); for (const p in gone) { const x = d.push[p]; x.subs = x.subs.filter(s => gone[p].indexOf(s.endpoint) < 0); console.log(`${p}: ${gone[p].length} navegador(es) repetido(s) en otro perfil, se quitan`); }
  const todo = plan(d, Date.now()); let sent = 0;
  for (const n of todo) {
    for (const s of d.push[n.p].subs) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ p: n.p, title: n.title, body: n.body, url: n.url, tag: n.tag }), { TTL: 6 * 3600 }); sent++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) (gone[n.p] = gone[n.p] || []).push(s.endpoint); else console.log('error al enviar', n.p, e.statusCode || e.message); }
    }
    mark(d.state, n.mark);
  }
  for (const p in gone) { const x = d.push[p]; x.subs = x.subs.filter(s => gone[p].indexOf(s.endpoint) < 0); await put(`push/${p}.json`, x, d.pushSha[p], `recordatorios: quitar ${gone[p].length} suscripciones (vencidas o repetidas en otro perfil)`); }
  /* el estado se guarda si se envió algo o una vez cada 12 h (para el aviso «la tarea no corre»), no un commit por hora */
  const prev = d.state.last || 0; if (todo.length || Object.keys(gone).length || Date.now() - prev > 12 * 36e5) { d.state.last = Date.now(); await put('push/state.json', d.state, sf.sha, `recordatorios: ${todo.length} avisos, ${sent} envíos`); }
  console.log(`avisos: ${todo.length}, envíos: ${sent}`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch(e => { console.error(e); process.exit(1); });
