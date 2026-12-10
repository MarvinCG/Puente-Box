(function () {
'use strict';
/* Puente Box — una sola app para aprender y enseñar polaco y español de Costa Rica.
   Fase 0: perfiles, enlaces de vinculación, pantalla de inicio según los roles y sincronización.
   Arquitectura copiada y adaptada de Tico Box. Nada en inglés: textos en T.es y T.pl. */
const SITE_DEFAULT = 'https://marvincg.github.io/Puente-Box/';
const SITE = /github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/[^/]*$/, '') : SITE_DEFAULT;
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5) + (window.__shift || 0); };

/* ------------------------------------------------------------ textos */
const T = {
es: {
 app: 'Puente Box', tagline: 'Polonia 🤝 Costa Rica',
 wT: 'Bienvenido a Puente Box', wTxt: 'Abre el enlace personal que te envió Aarón. Si ya lo copiaste, pégalo aquí.',
 wPh: 'Pega aquí tu enlace o código', wGo: 'Conectar', wIOS: 'En iPad / iPhone: si instalaste la app en la pantalla de inicio, pega el enlace aquí dentro de la app, porque guarda sus datos aparte.',
 wAdmin: 'Preparar el repo de datos (Aarón)', wBad: 'Ese enlace no es válido.',
 hello: 'Hola, {n}', homeSub: '¿Qué quieres hacer hoy?', noRoles: 'Tu perfil todavía no tiene cursos asignados. Pídele a Aarón que los agregue en profiles.json.',
 o_learn_tico: 'Aprender español', o_learn_pl: 'Aprender polaco', o_teach_tico: 'Enseñar español', o_teach_pl: 'Enseñar polaco',
 d_learn_tico: 'El español de Costa Rica', d_learn_pl: 'Polaco desde cero', d_teach_tico: 'Panel del tutor · español tico', d_teach_pl: 'Panel del tutor · polaco',
 course: 'Curso', profile: 'Perfil', home: 'Inicio', change: 'Cambiar de curso', yourCourses: 'Tus cursos',
 cnt: '{u} unidades · {n} palabras y frases · {d} líneas de diálogo', cntL: '{l} lecciones en {v} niveles',
 soonLearn: 'Muy pronto: tu ruta por niveles, con lecciones cortas, repaso y racha.', soonTeach: 'Muy pronto: tu panel de tutor para agregar frases, grabar tu voz y responder preguntas.',
 ui: 'Idioma de la app', uiFixed: 'Al enseñar, la app va en tu idioma.',
 roles: 'Tus roles', r_learn: 'aprende', r_teach: 'enseña', c_pl: 'polaco', c_tico: 'español tico',
 sync: 'Sincronización', synced: 'Sincronizado ✓', syncing: 'Sincronizando…', syncLast: 'Última sincronización: {t}', syncNever: 'nunca', syncNow: 'Sincronizar ahora', updNew: 'Hay una versión nueva de la app', updGo: 'Actualizar', syncPend: 'cambios sin subir', syncPendLong: 'Hay cambios sin subir: se suben solos al haber conexión.',
 syncOn: 'Conectado como {p}', devices: 'Dispositivos: {n}', devSee: 'Ver dispositivos', devT: 'Dispositivos conectados', devSub: 'Cada navegador y la app instalada cuentan aparte: en el iPad, Safari y la app de la pantalla de inicio son dos. Quitar uno lo borra de esta lista y de los recordatorios; su progreso ya está guardado. Si vuelves a abrir Puente Box en ese dispositivo, aparece otra vez.', devThis: 'Este dispositivo', devSeen: 'Último uso: {t}', devRen: 'Renombrar', devDel: 'Quitar', devSave: 'Guardar', devOld: 'Quitar los que no se usan hace más de 30 días ({n})', devGone: 'Quitado de la lista.', devApp: 'app instalada', devNamePh: 'Por ejemplo: iPad de la sala', devNameL: 'Nombre del dispositivo',
 now: 'hace un momento', mins: 'hace {n} min', hours: 'hace {n} h', days: 'hace {n} días', days_1: 'hace {n} día',
 e_token: 'GitHub rechazó el token. Puede que haya vencido o se haya revocado.', e_forbidden: 'El token no tiene permiso para ese repo (Contents: lectura y escritura).',
 e_repo: 'No se encontró el repo, o el token no tiene acceso a él.', e_offline: 'Sin conexión. Se sincroniza al volver.', e_act: 'No se pudo guardar: sin conexión. Vuelve a intentarlo cuando tengas internet.', e_actServer: 'No se pudo guardar: GitHub no responde en este momento. Vuelve a intentarlo en un rato.', e_actConflict: 'No se pudo guardar: otro dispositivo estaba guardando al mismo tiempo. Vuelve a intentarlo.', e_actRate: 'No se pudo guardar: GitHub pidió esperar un rato (demasiadas solicitudes en una hora). Vuelve a intentarlo más tarde.', e_ratelimit: 'GitHub pidió esperar un rato (demasiadas solicitudes en una hora). Se reintenta solo; tu progreso está guardado en este dispositivo.', e_server: 'GitHub no responde en este momento. Se reintenta solo; tu progreso está guardado en este dispositivo.', e_conflict: 'Otro dispositivo escribió al mismo tiempo. Se reintentará.',
 e_profile: 'Ese perfil no existe en profiles.json.', e_noinit: 'El repo de datos todavía no está preparado. Aarón debe prepararlo primero.', e_public: 'El repo de datos es público. Hazlo privado antes de seguir.', e_other: 'Algo salió mal: {e}',
 out: 'Desconectar este dispositivo', outQ: '¿Desconectar este dispositivo?', outPend: 'Hay {n} grabaciones o fotos que todavía no se subieron. Si sales ahora, se pierden: espera a tener conexión.', outPend_1: 'Hay 1 grabación o foto que todavía no se subió. Si sales ahora, se pierde: espera a tener conexión.', outSub: 'Se borran de este dispositivo el enlace y el progreso que no se haya sincronizado. Para volver, abre otra vez tu enlace.', outYes: 'Desconectar', cancel: 'Cancelar',
 admin: 'Repo de datos y enlaces', adminSub: 'Prepara el repo, crea los enlaces de cada perfil o cámbialos si se filtró uno.', adminBtn: 'Abrir', size: 'Tamaño aproximado del repo de datos: {s} (límite recomendado: 1 GB)', sizeBtn: 'Ver tamaño',
 sT: 'Repo de datos y enlaces',
 s1: '1. Crea el repo de datos **privado** (por ejemplo, puente-box-data).', s1b: 'Crear el repo en GitHub',
 s2: '2. Crea un token fine-grained: Repository access › Only select repositories › solo ese repo; Permissions › Contents › Read and write.', s2b: 'Crear el token', s2d: 'Guía oficial de tokens',
 s3: '3. Pega el repo y el token. La app crea los archivos que falten (nunca sobrescribe) y genera un enlace por persona.',
 sRepo: 'Repo de datos (usuario/repo)', sTok: 'Token', sTokKeep: 'Deja vacío para usar el token actual; pega uno nuevo para cambiarlo.', sNameA: 'Tu nombre', sNameK: 'Nombre de ella',
 sGo: 'Revisar y preparar', sDone: 'Repo listo: {c} archivos creados, {k} ya existían.', sLinks: 'Enlaces personales', sLinkOf: 'Enlace de {n}', copy: 'Copiar', copied: 'Copiado',
 sMe: 'Conectar este dispositivo como {n}', sWarn: 'Cada enlace lleva el token: compártelo solo por un canal privado y solo con esa persona. Si se filtra, revoca el token en GitHub, crea otro y genera enlaces nuevos aquí.',
 sNeed: 'Completa el repo, el token y los dos nombres.', sRotated: 'Token cambiado en este dispositivo. Envía los enlaces nuevos.',
 linked: '¡Conectado!', inst: 'Instalar la app', instSub: 'Puente Box es una web app: la instalas una vez y se actualiza sola. Funciona sin internet.', instBtn: 'Instalar Puente Box',
 instIOS: 'En iPad / iPhone: en Safari toca Compartir ⬆️ y luego «Añadir a pantalla de inicio».', instOther: 'En Chrome o Edge: abre el menú ⋮ y elige «Instalar app».',
 about: 'Acerca de', aboutTxt: 'Puente Box une Polski Box y Tico Box: un perfil por persona, un solo repo de datos privado y, en las próximas fases, ruta por niveles, panel del tutor, duelos y recordatorios.',
 close: 'Cerrar', back: '‹ Volver', themeSnd: 'Tema y sonido', sfx: 'Sonidos', sfxSub: 'Aciertos, errores, fin de lección y racha', sfxOn: 'Sí', sfxOff: 'No', err: 'Algo salió mal al mostrar esta vista.', theme: 'Tema', thAuto: 'Automático', thLight: 'Claro', thDark: 'Oscuro', keys: 'Teclado: Esc volver'
},
pl: {
 app: 'Puente Box', tagline: 'Polska 🤝 Kostaryka',
 wT: 'Witaj w Puente Box', wTxt: 'Otwórz osobisty link od Aaróna. Jeśli już go skopiowałaś, wklej go tutaj.',
 wPh: 'Wklej tutaj swój link lub kod', wGo: 'Połącz', wIOS: 'Na iPadzie / iPhonie: jeśli aplikacja jest na ekranie początkowym, wklej link tutaj, w aplikacji, bo przechowuje dane osobno.',
 wAdmin: 'Przygotuj repozytorium danych (Aarón)', wBad: 'Ten link jest nieprawidłowy.',
 hello: 'Cześć, {n}', homeSub: 'Co chcesz dziś robić?', noRoles: 'Twój profil nie ma jeszcze przypisanych kursów. Poproś Aaróna, żeby dodał je w profiles.json.',
 o_learn_tico: 'Uczę się hiszpańskiego', o_learn_pl: 'Uczę się polskiego', o_teach_tico: 'Uczę hiszpańskiego', o_teach_pl: 'Uczę polskiego',
 d_learn_tico: 'Hiszpański z Kostaryki', d_learn_pl: 'Polski od zera', d_teach_tico: 'Panel nauczyciela · hiszpański z Kostaryki', d_teach_pl: 'Panel nauczyciela · polski',
 course: 'Kurs', profile: 'Profil', home: 'Start', change: 'Zmień kurs', yourCourses: 'Twoje kursy',
 cnt: '{u} działów · {n} słówek i zwrotów · {d} kwestii w dialogach', cntL: '{l} lekcji na {v} poziomach',
 soonLearn: 'Już wkrótce: twoja ścieżka poziomów z krótkimi lekcjami, powtórkami i serią.', soonTeach: 'Już wkrótce: panel nauczyciela do dodawania zwrotów, nagrywania głosu i odpowiadania na pytania.',
 ui: 'Język aplikacji', uiFixed: 'Gdy uczysz, aplikacja jest w twoim języku.',
 roles: 'Twoje role', r_learn: 'uczy się', r_teach: 'uczy', c_pl: 'polski', c_tico: 'hiszpański z Kostaryki',
 sync: 'Synchronizacja', synced: 'Zsynchronizowano ✓', syncing: 'Synchronizuję…', syncLast: 'Ostatnia synchronizacja: {t}', syncNever: 'nigdy', syncNow: 'Synchronizuj teraz', updNew: 'Jest nowa wersja aplikacji', updGo: 'Aktualizuj', syncPend: 'zmiany czekają', syncPendLong: 'Są zmiany do wysłania: wyślą się same, gdy będzie internet.',
 syncOn: 'Połączono jako {p}', devices: 'Urządzenia: {n}', devSee: 'Pokaż urządzenia', devT: 'Połączone urządzenia', devSub: 'Każda przeglądarka i zainstalowana aplikacja liczą się osobno: na iPadzie Safari i aplikacja z ekranu początkowego to dwa urządzenia. Usunięcie urządzenia usuwa je z tej listy i z przypomnień; jego postępy są już zapisane. Jeśli znów otworzysz Puente Box na tym urządzeniu, pojawi się ponownie.', devThis: 'To urządzenie', devSeen: 'Ostatnio używane: {t}', devRen: 'Zmień nazwę', devDel: 'Usuń', devSave: 'Zapisz', devOld: 'Usuń nieużywane od ponad 30 dni ({n})', devGone: 'Usunięto z listy.', devApp: 'aplikacja', devNamePh: 'Na przykład: iPad w salonie', devNameL: 'Nazwa urządzenia',
 now: 'przed chwilą', mins: '{n} min temu', hours: '{n} godz. temu', days: '{n} dni temu', days_1: '{n} dzień temu',
 e_token: 'GitHub odrzucił token. Mógł wygasnąć albo zostać unieważniony.', e_forbidden: 'Token nie ma uprawnień do tego repozytorium (Contents: odczyt i zapis).',
 e_repo: 'Nie znaleziono repozytorium albo token nie ma do niego dostępu.', e_offline: 'Brak połączenia. Synchronizacja nastąpi po powrocie.', e_act: 'Nie udało się zapisać: brak połączenia. Spróbuj ponownie, gdy będziesz mieć internet.', e_actServer: 'Nie udało się zapisać: GitHub teraz nie odpowiada. Spróbuj ponownie za chwilę.', e_actConflict: 'Nie udało się zapisać: inne urządzenie zapisywało w tym samym czasie. Spróbuj ponownie.', e_actRate: 'Nie udało się zapisać: GitHub poprosił o chwilę przerwy (za dużo zapytań w ciągu godziny). Spróbuj ponownie później.', e_ratelimit: 'GitHub poprosił o chwilę przerwy (za dużo zapytań w ciągu godziny). Ponowi się samo; postępy są zapisane na tym urządzeniu.', e_server: 'GitHub teraz nie odpowiada. Ponowi się samo; postępy są zapisane na tym urządzeniu.', e_conflict: 'Inne urządzenie zapisało w tym samym czasie. Spróbuję ponownie.',
 e_profile: 'Tego profilu nie ma w profiles.json.', e_noinit: 'Repozytorium danych nie jest jeszcze przygotowane. Najpierw musi to zrobić Aarón.', e_public: 'Repozytorium danych jest publiczne. Zmień je na prywatne.', e_other: 'Coś poszło nie tak: {e}',
 out: 'Odłącz to urządzenie', outQ: 'Odłączyć to urządzenie?', outPend: 'Nagrania lub zdjęcia jeszcze niewysłane: {n}. Jeśli teraz wyjdziesz, przepadną — poczekaj na połączenie.', outSub: 'Z tego urządzenia zostaną usunięte link i niezsynchronizowane postępy. Aby wrócić, otwórz ponownie swój link.', outYes: 'Odłącz', cancel: 'Anuluj',
 admin: 'Repozytorium danych i linki', adminSub: 'Przygotuj repozytorium, utwórz linki dla każdego profilu albo zmień je, jeśli któryś wyciekł.', adminBtn: 'Otwórz', size: 'Przybliżony rozmiar repozytorium danych: {s} (zalecany limit: 1 GB)', sizeBtn: 'Pokaż rozmiar',
 sT: 'Repozytorium danych i linki',
 s1: '1. Utwórz **prywatne** repozytorium danych (np. puente-box-data).', s1b: 'Utwórz repozytorium na GitHubie',
 s2: '2. Utwórz token fine-grained: Repository access › Only select repositories › tylko to repozytorium; Permissions › Contents › Read and write.', s2b: 'Utwórz token', s2d: 'Oficjalny przewodnik o tokenach',
 s3: '3. Wklej repozytorium i token. Aplikacja utworzy brakujące pliki (niczego nie nadpisuje) i wygeneruje link dla każdej osoby.',
 sRepo: 'Repozytorium danych (użytkownik/repo)', sTok: 'Token', sTokKeep: 'Zostaw puste, aby użyć obecnego tokenu; wklej nowy, aby go zmienić.', sNameA: 'Twoje imię', sNameK: 'Jej imię',
 sGo: 'Sprawdź i przygotuj', sDone: 'Repozytorium gotowe: utworzono {c} plików, {k} już istniało.', sLinks: 'Osobiste linki', sLinkOf: 'Link dla: {n}', copy: 'Kopiuj', copied: 'Skopiowano',
 sMe: 'Połącz to urządzenie jako {n}', sWarn: 'Każdy link zawiera token: wysyłaj go tylko prywatnie i tylko tej osobie. Jeśli wycieknie, unieważnij token na GitHubie, utwórz nowy i wygeneruj tutaj nowe linki.',
 sNeed: 'Uzupełnij repozytorium, token i oba imiona.', sRotated: 'Token zmieniony na tym urządzeniu. Wyślij nowe linki.',
 linked: 'Połączono!', inst: 'Zainstaluj aplikację', instSub: 'Puente Box to aplikacja webowa: instalujesz ją raz i aktualizuje się sama. Działa bez internetu.', instBtn: 'Zainstaluj Puente Box',
 instIOS: 'Na iPadzie / iPhonie: w Safari stuknij Udostępnij ⬆️, a potem „Do ekranu początkowego”.', instOther: 'W Chrome lub Edge: otwórz menu ⋮ i wybierz „Zainstaluj aplikację”.',
 about: 'O aplikacji', aboutTxt: 'Puente Box łączy Polski Box i Tico Box: jeden profil na osobę, jedno prywatne repozytorium danych, a w kolejnych etapach ścieżka poziomów, panel nauczyciela, pojedynki i przypomnienia.',
 close: 'Zamknij', back: '‹ Wróć', themeSnd: 'Motyw i dźwięk', sfx: 'Dźwięki', sfxSub: 'Dobre i złe odpowiedzi, koniec lekcji i seria', sfxOn: 'Tak', sfxOff: 'Nie', err: 'Coś poszło nie tak przy wyświetlaniu tego widoku.', theme: 'Motyw', thAuto: 'Automatyczny', thLight: 'Jasny', thDark: 'Ciemny', keys: 'Klawiatura: Esc wstecz'
}};

/* opciones de inicio, en el orden del doc: Aprender español · Aprender polaco · Enseñar español · Enseñar polaco */
const OPTS = [['learn', 'tico'], ['learn', 'pl'], ['teach', 'tico'], ['teach', 'pl']].map(([r, c]) => ({ id: r + ':' + c, r, c }));
const TARGET = { pl: 'pl', tico: 'es' };   // idioma meta de cada curso

/* ------------------------------------------------------------ estado
   S: progreso que se sincroniza (users/<perfil>/progress.json); L: ajustes de este dispositivo (no se sincronizan) */
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del: k => { try { localStorage.removeItem(k); } catch (e) {} }
};
const newDev = () => 'd' + Math.random().toString(36).slice(2, 10);
const blank = () => ({ v: 1, dev: newDev(), courses: {}, log: {}, ol: {}, devs: {}, cfg: { goal: 20 }, cfgT: 0, resetAt: 0, ach: {}, frz: null });
function norm(s) { const b = blank(); s = s && typeof s === 'object' ? s : {}; Object.keys(b).forEach(k => { if (s[k] == null) s[k] = b[k]; }); if (Array.isArray(s.ach)) s.ach = {}; return s; }
let S = norm(store.get('puente.v1'));
let L = Object.assign({ mode: null, uiL: {} }, store.get('puente.local') || {});
let PROF = store.get('puente.profiles');
/* resumen del otro (Juntos, duelo, panel del tutor): se guarda en el dispositivo para verlo apenas se abre la app.
   Antes vivía solo en memoria: al abrir salía «todavía sin datos» hasta tocar algo */
let PEERS = store.get('puente.peers') || {};
const saveS = () => store.set('puente.v1', S), saveL = () => store.set('puente.local', L);
const V = { tab: 'course', sheet: null, size: null };

const me = () => { const c = window.PBSync && PBSync.conf(); return c && PROF && PROF.profiles && PROF.profiles[c.p] ? Object.assign({ id: c.p }, PROF.profiles[c.p]) : null; };
const isAdmin = () => { const m = me(); return !!m && PROF.admin === m.id; };
const myOpts = () => { const m = me(); if (!m) return []; const rs = (m.roles || []).map(x => x.r + ':' + x.c); return OPTS.filter(o => rs.indexOf(o.id) >= 0); };
const curOpt = () => { const o = myOpts().find(x => x.id === L.mode); return o || null; };
/* idioma de la interfaz: al aprender, tu lengua materna o el idioma meta si lo eliges; al enseñar, la lengua del tutor */
function lang() {
  const m = me(); if (!m) return V.wl || 'es';
  const nat = m.native === 'pl' ? 'pl' : 'es', o = curOpt();
  if (o && o.r === 'learn') { const u = L.uiL[o.c]; return u === TARGET[o.c] ? u : nat; }
  return nat;
}
const t = (k, p) => { const D = T[lang()] || T.es; let s = (p && p.n != null && D[k + PBF(lang(), p.n)]) || D[k]; if (s == null) s = T.es[k] || k; if (p) for (const x in p) s = s.split('{' + x + '}').join(p[x]); return s; };
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

/* ------------------------------------------------------------ dibujos */
const FLAG = {
  pl: '<svg class="flag" viewBox="0 0 16 10" aria-hidden="true"><rect width="16" height="5" fill="#fff"/><rect y="5" width="16" height="5" fill="#dc143c"/><rect width="16" height="10" fill="none" stroke="rgba(0,0,0,.15)" stroke-width=".4"/></svg>',
  tico: '<svg class="flag" viewBox="0 0 15 9" aria-hidden="true"><rect width="15" height="9" fill="#002b7f"/><rect y="1.5" width="15" height="6" fill="#fff"/><rect y="3" width="15" height="3" fill="#ce1126"/></svg>'
};
const ICON = {
  learn: '<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M7 9v5c0 1.5 2.2 3 5 3s5-1.5 5-3V9"/></svg>',
  teach: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 9h6M7 12h4"/></svg>',
  course: '<svg viewBox="0 0 24 24"><path d="M4 19V6a2 2 0 012-2h12v15H6a2 2 0 00-2 2z"/><path d="M8 8h6"/></svg>',
  profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'
};
const optName = o => t('o_' + o.r + '_' + o.c), optDesc = o => t('d_' + o.r + '_' + o.c);

function ago(ts) { const s = (Date.now() - ts) / 1000; if (s < 60) return t('now'); if (s < 3600) return t('mins', { n: Math.floor(s / 60) }); if (s < 86400) return t('hours', { n: Math.floor(s / 3600) }); return t('days', { n: Math.floor(s / 86400) }); }
/* error de una acción que escribe directo (no espera en cola): sin red no se guardó, hay que reintentar */
/* una acción que escribe directo (frase o edición del tutor, respuesta, pregunta…) no se reintenta sola, y el mensaje
   lo dice. Antes, una falla de GitHub (5xx), un choque o el límite de solicitudes mostraban el texto de la sincronización
   («se reintenta solo; tu progreso está guardado en este dispositivo»), y no era cierto: el cambio no se había guardado */
function actMsg(e) { return e === 'offline' || /fetch|network|Failed/i.test(String(e || '')) ? t('e_act') : e === 'server' ? t('e_actServer') : e === 'conflict' ? t('e_actConflict') : e === 'ratelimit' ? t('e_actRate') : errMsg(e || 'other'); }
function errMsg(e) { const k = 'e_' + e; return T.es[k] ? t(k) : t('e_other', { e: esc(e) }); }
function kb(n) { return n >= 1024 ? (n / 1024).toFixed(1).replace('.', ',') + ' MB' : n + ' KB'; }

/* ------------------------------------------------------------ vistas */
function topHTML() {
  const o = curOpt(), c = window.PBSync && PBSync.conf(), st = window.PBSync ? PBSync.state : {};
  const sel = L.mode === 'cal' && window.Cal ? `<button class="chip csel" data-a="picker" aria-label="${esc(calName())} · ${esc(t('change'))}"><span aria-hidden="true">📅</span><span>${esc(calName())}</span><b>▾</b></button>` : o ? `<button class="chip csel" data-a="picker" aria-label="${esc(optName(o))} · ${esc(t('change'))}">${FLAG[o.c]}<span>${esc(optName(o))}</span><b>▾</b></button>` : '';
  const sy = c ? `<button class="chip sy${st.running ? ' spin' : ''}${!st.running && st.err && st.err !== 'offline' ? ' err' : ''}${st.err === 'offline' ? ' off' : ''}${st.dirty && !st.running ? ' pend' : ''}" data-a="syncnow" aria-label="${esc(t('syncNow') + (st.dirty ? ' · ' + t('syncPend') : ''))}">⟳</button>` : '';
  const stk = o && o.r === 'learn' && window.Learn && Learn.streakChip ? Learn.streakChip() : '';   /* la racha siempre a la vista al aprender */
  return `<header class="top"><h1>${FLAG.pl}${FLAG.tico}<span>Puente Box</span></h1>${stk}${sel}${sy}</header>`;
}
function welcomeHTML() {
  const both = k => `${esc(T.es[k])}<br><span class="pl">${esc(T.pl[k])}</span>`;
  return `<main id="main"><div class="card hero"><div class="big">Puente Box</div><p>${FLAG.pl} ${FLAG.tico} ${esc(T.es.tagline)} · ${esc(T.pl.tagline)}</p></div>
   <div class="card"><h2>${esc(T.es.wT)} · ${esc(T.pl.wT)}</h2><p class="small">${both('wTxt')}</p>
    <textarea class="field" id="wcode" rows="3" placeholder="${esc(T.es.wPh)} · ${esc(T.pl.wPh)}"></textarea>
    ${V.werr ? `<div class="fb bad mt small" id="werr">${V.werr}</div>` : ''}
    <button class="btn mt" data-a="wgo" id="wgo">${esc(T.es.wGo)} · ${esc(T.pl.wGo)}</button>
    <p class="small mt">${both('wIOS')}</p></div>
   <button class="btn g sm" data-a="setup">${esc(T.es.wAdmin)}</button></main>`;
}
const calName = () => window.Cal ? Cal.t('calT') : '';
const calBadge = () => { const n = window.Cal ? Cal.newCount() : 0; return n ? `<i class="badge cbadge" aria-label="${esc(Cal.t('newN', { n }))}">${n}</i>` : ''; };
function calTile() { return window.Cal ? `<button class="mo cal" data-a="calopen" id="calopen"><span class="flag cico" aria-hidden="true">📅</span><span class="oi"></span><span class="ot">${esc(calName())} ${calBadge()}</span><span class="od">${esc(Cal.t('calSub'))}</span></button>` : ''; }
function homeHTML() {
  const m = me(), opts = myOpts();
  const tiles = opts.map(o => `<button class="mo ${o.r}" data-a="pick" data-v="${o.id}">${FLAG[o.c]}<span class="oi">${ICON[o.r]}</span><span class="ot">${esc(optName(o))}</span><span class="od">${esc(optDesc(o))}</span></button>`).join('');
  return `<main id="main"><div class="card hero"><div class="big">${esc(t('hello', { n: m.name }))}</div><p>${esc(t('homeSub'))}</p></div>
   ${opts.length ? `<div class="mos">${tiles}${calTile()}</div>` : `<div class="card"><p>${esc(t('noRoles'))}</p></div>`}
   ${syncCard()}</main>`;
}
/* resumen del contenido del curso (window.COURSES, generado por tools/prep.py) */
function courseStats(c) {
  const C = window.COURSES && window.COURSES[c]; if (!C) return null;
  let n = 0, d = 0, l = 0, v = 0;
  for (const k in C.items) { if (C.items[k].t === 'd') d++; else n++; }
  C.units.forEach(u => { v += u.levels.length; u.levels.forEach(lv => { l += lv.lessons.length; }); });
  return { u: C.units.length, n, d, l, v };
}
function courseHTML(o) {
  const s = courseStats(o.c);
  return `<div class="card hero ${o.r}"><div class="row">${FLAG[o.c]}<div><div class="big">${esc(optName(o))}</div><p>${esc(optDesc(o))}</p></div></div></div>
   ${s ? `<div class="card" id="cstats"><p style="margin:0 0 4px"><b>${esc(t('cnt', s))}</b></p><p class="small" style="margin:0">${esc(t('cntL', s))}</p></div>` : ''}
   <div class="card"><p style="margin:0">${esc(t(o.r === 'learn' ? 'soonLearn' : 'soonTeach'))}</p></div>`;
}
function profileHTML(o) {
  const m = me(), seg = o.r === 'learn'
    ? `<div class="seg"><button class="${lang() === 'es' ? 'on' : ''}" data-a="ui" data-v="es">Español</button><button class="${lang() === 'pl' ? 'on' : ''}" data-a="ui" data-v="pl">Polski</button></div>`
    : `<div class="small">${esc(t('uiFixed'))}</div>`;
  const roles = (m.roles || []).map(x => `<li>${FLAG[x.c]} ${esc(t('r_' + x.r))} ${esc(t('c_' + x.c))}</li>`).join('');
  return `<div class="card"><h2>${esc(t('profile'))}</h2><div class="big2">${esc(m.name)}</div><ul class="roles">${roles}</ul>
    <div class="srow"><div class="l">${esc(t('ui'))}</div>${seg}</div></div>
   ${syncCard()}
   ${window.Push ? Push.card() : ''}
   ${isAdmin() ? `<div class="card"><h2>🔑 ${esc(t('admin'))}</h2><p class="small">${esc(t('adminSub'))}</p>
     <div class="small" id="size">${V.size != null ? esc(t('size', { s: kb(V.size) })) : ''}</div>
     <div class="btns two mt"><button class="btn sm" data-a="setup">${esc(t('adminBtn'))}</button><button class="btn s sm" data-a="size">${esc(t('sizeBtn'))}</button></div></div>` : ''}
   <div class="card"><h2>🎨 ${esc(t('themeSnd'))}</h2><div class="srow"><div class="l">${esc(t('theme'))}</div><div class="seg">${[['auto', t('thAuto')], ['light', t('thLight')], ['dark', t('thDark')]].map(([k, l]) => `<button class="${(L.theme || 'auto') === k ? 'on' : ''}" data-a="theme" data-v="${k}" aria-pressed="${(L.theme || 'auto') === k}">${esc(l)}</button>`).join('')}</div></div>
     <div class="srow"><div class="l">${esc(t('sfx'))}<div class="small">${esc(t('sfxSub'))}</div></div><div class="seg">${[['on', t('sfxOn')], ['off', t('sfxOff')]].map(([k, l]) => `<button class="${(L.sfx === false ? 'off' : 'on') === k ? 'on' : ''}" data-a="sfx" data-v="${k}" aria-pressed="${(L.sfx === false ? 'off' : 'on') === k}">${esc(l)}</button>`).join('')}</div></div></div>
   ${installCard()}
   <div class="card"><h2>${esc(t('about'))}</h2><p class="small" style="margin:0">${esc(t('aboutTxt'))}</p><p class="small">${esc(t('keys'))}</p></div>
   <button class="btn g sm" data-a="out">${esc(t('out'))}</button>`;
}
function syncCard() {
  const c = PBSync.conf(), st = PBSync.state, m = me(); if (!c) return '';
  const nd = devList().length;
  return `<div class="card" id="synccard"><h2>🔄 ${esc(t('sync'))}</h2><div class="kv"><span>${esc(t('syncOn', { p: m ? m.name : c.p }))}</span><button class="lnk" data-a="devs" id="devsee">${esc(t('devices', { n: nd }))} · ${esc(t('devSee'))}</button></div>
   <div class="small">${st.running ? esc(t('syncing')) : esc(t('syncLast', { t: st.last ? ago(st.last) : t('syncNever') }))}</div>
   ${st.dirty && !st.running ? `<div class="small pendtx" id="syncpend">⏳ ${esc(t('syncPendLong'))}</div>` : ''}
   ${st.err ? `<div class="fb ${st.err === 'offline' ? 'amb' : 'bad'} mt small">${errMsg(st.err)}</div>` : ''}
   <button class="btn s sm mt" data-a="syncnow">${esc(t('syncNow'))}</button></div>`;
}
let instEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; if (V.tab === 'profile') render(); });
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
function installCard() {
  if (standalone()) return '';
  const ios = /iPad|iPhone/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return `<div class="card"><h2>📲 ${esc(t('inst'))}</h2><p class="small">${esc(t('instSub'))}</p>${instEv ? `<button class="btn sm" data-a="install">${esc(t('instBtn'))}</button>` : `<p class="small" style="margin:0">${esc(t(ios ? 'instIOS' : 'instOther'))}</p>`}</div>`;
}
function navHTML() {
  return `<nav>${['course', 'profile'].map(k => `<button class="${V.tab === k ? 'on' : ''}" data-a="tab" data-k="${k}">${ICON[k]}<span>${esc(t(k))}</span></button>`).join('')}</nav>`;
}
function sheetHTML() {
  const s = V.sheet; if (!s) return ''; let b = '';
  if (s.k === 'picker') {
    b = `<h3>${esc(t('yourCourses'))}</h3><div class="plist">${myOpts().map(o => `<button class="pi${o.id === L.mode ? ' on' : ''}" data-a="pick" data-v="${o.id}">${FLAG[o.c]}<span><b>${esc(optName(o))}</b><small>${esc(optDesc(o))}</small></span></button>`).join('')}
      ${window.Cal ? `<button class="pi${L.mode === 'cal' ? ' on' : ''}" data-a="calopen">📅<span><b>${esc(calName())} ${calBadge()}</b><small>${esc(Cal.t('calSub'))}</small></span></button>` : ''}
      <button class="pi" data-a="home">🏠<span><b>${esc(t('home'))}</b></span></button></div>`;
  } else if (s.k === 'out') {
    const pend = window.Teach ? Teach.queue().length : 0;   /* grabaciones o fotos sin subir: avisar antes de perderlas */
    b = `<h3>${esc(t('outQ'))}</h3><p class="small">${esc(t('outSub'))}</p>${pend ? `<div class="fb warn small" id="outpend">${esc(t('outPend', { n: pend }))}</div>` : ''}<div class="btns two"><button class="btn s" data-a="close">${esc(t('cancel'))}</button><button class="btn bad" data-a="outyes">${esc(t('outYes'))}</button></div>`;
  } else if (s.k === 'setup') b = setupHTML(s);
  else if (s.k === 'devs') b = devsHTML(s);
  return `<div class="ov" data-a="close" id="ov"><div class="sheet" data-stop="1"><div class="grab"></div>${b}${s.k === 'out' ? '' : `<button class="btn g sm mt2" data-a="close">${esc(t('close'))}</button>`}</div></div>`;   // «Salir» ya trae «Cancelar»
}
function setupHTML(s) {
  const c = PBSync.conf(), connected = !!c && isAdmin();
  const links = s.res ? Object.keys(s.res.profiles.profiles).map(p => {
    const n = s.res.profiles.profiles[p].name || p, url = SITE + '#' + s.res.codes[p];
    return `<div class="lk"><div class="small"><b>${esc(t('sLinkOf', { n }))}</b></div><input class="field" readonly id="lk_${esc(p)}" value="${esc(url)}"><div class="btns two"><button class="btn s sm" data-a="copy" data-v="${esc(p)}">${esc(t('copy'))}</button>${!connected || c.p !== p ? `<button class="btn sm" data-a="connectas" data-v="${esc(p)}">${esc(t('sMe', { n }))}</button>` : ''}</div></div>`;
  }).join('') : '';
  return `<h3>🔑 ${esc(t('sT'))}</h3>
   <p class="small">${md(t('s1'))} <a href="https://github.com/new?name=puente-box-data&visibility=private" target="_blank" rel="noopener">${esc(t('s1b'))}</a></p>
   <p class="small">${esc(t('s2'))} <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">${esc(t('s2b'))}</a> · <a href="https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens" target="_blank" rel="noopener">${esc(t('s2d'))}</a></p>
   <p class="small">${esc(t('s3'))}</p>
   <label class="small">${esc(t('sRepo'))}</label><input class="field" id="srepo" value="${esc(s.repo || (c && c.repo) || PBSync.DEFAULT_REPO)}" autocomplete="off" autocapitalize="off" spellcheck="false">
   <label class="small">${esc(t('sTok'))}</label><input class="field" id="stok" type="password" autocomplete="off" spellcheck="false">${connected ? `<div class="small">${esc(t('sTokKeep'))}</div>` : ''}
   ${connected ? '' : `<label class="small">${esc(t('sNameA'))}</label><input class="field" id="sna" value="${esc(s.na || 'Aarón')}"><label class="small">${esc(t('sNameK'))}</label><input class="field" id="snk" value="${esc(s.nk || 'Karolina')}">`}
   ${s.err ? `<div class="fb bad mt small" id="serr">${s.err}</div>` : ''}
   <button class="btn mt" data-a="setupgo" id="sgo">${esc(t('sGo'))}</button>
   ${s.res ? `<div class="fb ok mt small" id="sdone">${esc(t('sDone', { c: s.res.created.length, k: s.res.kept.length }))}</div><h3 class="mt2">${esc(t('sLinks'))}</h3>${links}<p class="small">${esc(t('sWarn'))}</p>` : ''}`;
}

function render(bg) {
  const app = $('#app'); if (!app) return;
  const mm = $('#main'), sc = mm ? mm.scrollTop : 0, key = V.tab + '|' + L.mode + '|' + (window.Learn ? Learn.LV.tab + (Learn.inSession() ? 's' : '') : '') + (window.Teach ? Teach.TV.tab : '');
  let h, lsheet = '', nav = '';
  try {
    const c = window.PBSync && PBSync.conf();
    if (!c || !me()) h = welcomeHTML();
    else if (L.mode === 'cal' && window.Cal) { const H = Cal.html(); h = H.main; lsheet = H.sheet; }
    else if (!curOpt()) h = homeHTML();
    else if (curOpt().r === 'learn' && window.Learn) { const o = curOpt(), H = Learn.html(o.c, () => profileHTML(o)); h = H.main; nav = H.nav; lsheet = H.sheet; }
    else if (curOpt().r === 'teach' && window.Teach) { const o = curOpt(), H = Teach.html(o.c, () => profileHTML(o)); h = H.main; nav = H.nav; lsheet = H.sheet; }
    else { const o = curOpt(); h = `<main id="main">${V.tab === 'profile' ? profileHTML(o) : courseHTML(o)}</main>${navHTML()}`; }
  } catch (e) { console.warn(e); h = `<main id="main"><div class="card"><p>${esc(t('err'))}</p></div></main>`; }
  document.documentElement.lang = lang();
  if (document.body) document.body.classList.toggle('xmas', !!(window.Learn && me() && Learn.xmasOn()));
  /* lo escrito en los campos se conserva aunque se repinte (por ejemplo, al llegar una sincronización) */
  const keep = {}, act = document.activeElement && document.activeElement.id;
  app.querySelectorAll('input[id]:not([readonly]),textarea[id]').forEach(i => { if (i.type !== 'checkbox' && i.type !== 'file' && i.id !== 'ans') keep[i.id] = i.value; });   // «ans» (ejercicio) guarda su borrador aparte
  /* cuatro partes (barra, vista, pestañas, hoja): solo se reemplaza la que cambió */
  /* aviso de un toque para activar los recordatorios: en el inicio, la ruta y el panel del tutor (nunca dentro de una lección o un juego) */
  if (window.Push && Push.banner && !(window.Learn && Learn.inSession()) && !(window.Games && Games.GV.g)) {
    const o = curOpt(), where = !o ? L.mode !== 'cal' : o.r === 'learn' ? window.Learn && Learn.LV.tab === 'path' : window.Teach && Teach.TV.tab === 'add';
    const b = where ? Push.banner() : ''; if (b) h = h.replace(/^(<main[^>]*>)/, '$1' + b);
  }
  /* un regalo que llega (gift.js) va por encima de cualquier hoja */
  const gs = window.Gift ? Gift.sheet() : '';
  const parts = [topHTML(), h, nav, gs || (V.sheet ? sheetHTML() : lsheet)];
  /* de fondo (llegó una sincronización) y no cambió nada: la página no se toca. Antes se rehacía entera cada vez: se perdía
     el foco de un botón, la selección de texto y se cortaba el desplazamiento en el teléfono */
  if (bg === true && render.parts && app.querySelector('#s-top') && parts.every((x, i) => x === render.parts[i])) return;
  app.classList.toggle('shell', !nav && L.mode !== 'cal'); app.classList.toggle('nonav', !nav);   // bienvenida e inicio: columna centrada; con pestañas, ancho completo
  syncBack();
  if (!app.querySelector('#s-top')) app.innerHTML = '<div id="s-top" class="pslot"></div><div id="s-main" class="pslot"></div><div id="s-nav" class="pslot"></div><div id="s-sheet" class="pslot"></div>';
  const hadSheet = !!(render.parts && render.parts[3]);
  ['s-top', 's-main', 's-nav', 's-sheet'].forEach((id, i) => { if (render.parts && render.parts[i] === parts[i] && i !== 1) return; document.getElementById(id).innerHTML = parts[i]; });
  /* la hoja entra deslizándose solo al abrirse (antes la animación se repetía cada vez que cambiaba su contenido) */
  if (!hadSheet && parts[3]) { const sh = app.querySelector('#s-sheet .sheet'); if (sh) { sh.classList.add('enter'); if (sh.parentElement && sh.parentElement.classList.contains('ov')) sh.parentElement.classList.add('enter'); } }
  if (parts[1].indexOf('data-grow') >= 0 || parts[3].indexOf('data-grow') >= 0) growBars(app);   // solo si hay barras que animar
  render.parts = parts;
  for (const id in keep) { const i = document.getElementById(id); if (i && !i.value && keep[id] && !i.disabled) i.value = keep[id]; }
  if (act && keep[act] != null) { const i = document.getElementById(act); if (i) try { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } catch (e) {} }
  else if (act && document.activeElement !== document.getElementById(act)) { const b = document.getElementById(act); if (b && !b.disabled) try { b.focus({ preventScroll: true }); } catch (e) {} }   /* un botón enfocado sigue enfocado tras redibujar */
  const nm = $('#main'); if (nm && render.key === key && sc > 0) nm.scrollTop = sc; render.key = key;   // escribir scrollTop obliga a calcular el diseño: solo si hace falta
}
/* barras que crecen: se pintan con el ancho anterior y data-grow con el nuevo; dos cuadros después, el CSS anima el cambio */
function growBars(root) {
  const bs = root.querySelectorAll('[data-grow]'); if (!bs.length) return;   /* data-grow, no data-w: data-w ya lo usan otros botones (p. ej. «permitir» de LanguageTool) */
  requestAnimationFrame(() => requestAnimationFrame(() => bs.forEach(b => { if (b.dataset.grow != null) { b.style.width = b.dataset.grow + '%'; delete b.dataset.grow; } })));
}
/* repintado en segundo plano (sincronización): solo el indicador y la tarjeta; nunca toda la vista */
function bgStatus() {
  const top = $('.top'); if (top) { const th = topHTML(), d = document.createElement('div'); d.innerHTML = th; top.replaceWith(d.firstElementChild); if (render.parts) render.parts[0] = th; }
  const sc = $('#synccard'); if (sc) { const d = document.createElement('div'); d.innerHTML = syncCard(); if (d.firstElementChild) sc.replaceWith(d.firstElementChild); }
}
/* llegaron ediciones del tutor, preguntas o grabaciones: se repinta solo si no interrumpe (sin lección abierta ni texto a medio escribir) */
function bgCourse() {
  const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
  if (window.Learn && Learn.inSession()) return;
  clearTimeout(bgCourse.t); bgCourse.t = setTimeout(() => render(true), 80);
}
function toast(msg) { document.querySelectorAll('.toast').forEach(x => x.remove());   /* uno a la vez: si se apilan, se tapan y no se leen */
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.setAttribute('aria-live', 'polite'); d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 1700); }
async function copyText(s) { try { await navigator.clipboard.writeText(s); } catch (e) { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} ta.remove(); } toast(t('copied')); }

/* ------------------------------------------------------------ acciones */
async function linkWith(code) {
  try {
    await PBSync.connect(code.r, code.t, code.p);
    V.werr = ''; V.sheet = null; V.tab = 'course'; L.mode = myOpts().length === 1 ? myOpts()[0].id : (curOpt() ? L.mode : null); saveL();
    render(); toast(t('linked'));
  } catch (e) {
    const k = 'e_' + e.message, one = l => T[l][k] || T[l].e_other.replace('{e}', e.message);
    V.werr = me() ? errMsg(e.message) : `${esc(one('es'))}<br>${esc(one('pl'))}`;
    if (V.sheet && V.sheet.k === 'setup') V.sheet.err = V.werr;
    render(); if (me()) toast(t('e_' + e.message) || e.message);
  }
}
const A = {
  tab: d => { V.tab = d.k === 'profile' ? 'profile' : 'course'; render(); },
  pick: d => { if (!myOpts().some(o => o.id === d.v)) return; L.mode = d.v; saveL(); V.sheet = null; V.tab = 'course'; if (window.Learn) Learn.reset(); if (window.Teach) Teach.reset(); render(); },
  calopen: () => { L.mode = 'cal'; saveL(); V.sheet = null; if (window.Learn) Learn.reset(); if (window.Teach) Teach.reset(); Cal.open(); render(); },
  home: () => { L.mode = null; saveL(); V.sheet = null; if (window.Learn) Learn.reset(); if (window.Teach) Teach.reset(); render(); },
  picker: () => { V.sheet = { k: 'picker' }; render(); },
  close: () => { V.sheet = null; render(); },
  ui: d => { const o = curOpt(); if (!o || o.r !== 'learn') return; L.uiL[o.c] = d.v === 'pl' ? 'pl' : 'es'; saveL(); render(); },
  syncnow: async () => { await PBSync.run('manual'); const st = PBSync.state; toast(st.err ? errMsg(st.err) : t('synced')); },   /* que se note que sincronizó */
  devs: () => { V.sheet = { k: 'devs' }; render(); },
  devren: d => { if (V.sheet && V.sheet.k === 'devs') { V.sheet.ren = d.v || null; render(); const i = $('#dvname'); if (i) { i.focus(); i.select(); } } },
  devrensave: d => { const i = $('#dvname'), v = i ? i.value.trim().slice(0, 40) : '', cur = S.devs[d.v]; if (!cur) return; const o = Object.assign({}, cur, { t: Date.now() }); if (v && v !== devLabel(Object.assign({}, cur, { nm: '' }))) o.nm = v; else delete o.nm; S.devs[d.v] = o; saveS(); PBSync.dirty(); PBSync.soon(); V.sheet.ren = null; render(); },
  devdel: d => { dropDevs([d.v]); render(); toast(t('devGone')); },
  devold: () => { dropDevs(devList().filter(x => x.id !== S.dev && Date.now() - devSeen(x) > 30 * DAY_MS).map(x => x.id)); render(); toast(t('devGone')); },
  theme: d => { L.theme = d.v === 'light' || d.v === 'dark' ? d.v : 'auto'; saveL(); applyTheme(); render(); },
  sfx: d => { L.sfx = d.v !== 'off'; saveL(); if (window.SFX) { SFX.set(L.sfx); if (L.sfx) SFX.play('ok'); } render(); },   /* al encender, suena una muestra */
  out: () => { V.sheet = { k: 'out' }; render(); },
  outyes: async () => { if (window.Push && S.p) { toast('…'); await Push.leave(S.p); }   /* antes de desconectar: que este navegador deje de recibir sus avisos */
    if (window.Teach) Teach.clearOutbox();
    if (window.Cal) Cal.reset();
    if (window.Gift) Gift.reset();
    if (window.Learn) Learn.reset(); PBSync.disconnect(); store.del('puente.v1'); store.del('puente.profiles'); store.del('puente.local'); S = norm(null); L = { mode: null, uiL: {} }; PROF = null; PEERS = {}; V.sheet = null; V.tab = 'course'; render(); },
  wgo: async () => {
    const code = PBSync.readCode(($('#wcode') || {}).value);
    if (!code) { V.werr = `${esc(T.es.wBad)}<br>${esc(T.pl.wBad)}`; render(); return; }
    const b = $('#wgo'); if (b) { b.disabled = true; b.textContent = '…'; }
    await linkWith(code);
  },
  setup: () => { V.sheet = { k: 'setup' }; render(); },
  size: async () => { try { V.size = await PBSync.size(); } catch (e) { V.size = null; toast(errMsg(e.message)); } render(); },
  setupgo: async () => {
    const s = V.sheet, c = PBSync.conf(), connected = !!c && isAdmin();
    s.repo = ($('#srepo') || {}).value || ''; const tok = (($('#stok') || {}).value || '').trim() || (connected ? c.token : '');
    if (!connected) { s.na = (($('#sna') || {}).value || '').trim(); s.nk = (($('#snk') || {}).value || '').trim(); }
    if (!s.repo || !tok || (!connected && (!s.na || !s.nk))) { s.err = esc(t('sNeed')); render(); return; }
    const b = $('#sgo'); if (b) { b.disabled = true; b.textContent = t('syncing'); }
    const profiles = { v: 1, admin: 'aaron', profiles: {
      aaron: { name: s.na || 'Aarón', native: 'es', roles: [{ c: 'pl', r: 'learn' }, { c: 'tico', r: 'teach' }] },
      karolina: { name: s.nk || 'Karolina', native: 'pl', roles: [{ c: 'tico', r: 'learn' }, { c: 'pl', r: 'teach' }] } } };
    try {
      s.res = await PBSync.setup(s.repo, tok, profiles); s.err = '';
      if (connected && (tok !== c.token || PBSync.cleanRepo(s.repo) !== c.repo)) { await PBSync.connect(s.repo, tok, c.p); toast(t('sRotated')); }
    } catch (e) { s.err = errMsg(e.message); s.res = null; }
    render();
  },
  copy: d => { const i = $('#lk_' + d.v); if (i) copyText(i.value); },
  connectas: async d => { const s = V.sheet; if (!s || !s.res) return; const code = PBSync.readCode(s.res.codes[d.v]); if (code) await linkWith(code); },
  install: async () => { if (!instEv) return; instEv.prompt(); try { await instEv.userChoice; } catch (e) {} instEv = null; render(); }
};

/* ------------------------------------------------------------ arranque */
/* botón «atrás» de Android y del navegador: la app lo atiende como Esc. Mientras no estás en el inicio hay una entrada
   de historial «de reserva»; al tocar atrás se consume, la app retrocede un paso y, si sigue sin estar en el inicio,
   pone otra. En el inicio no hay reserva, así que atrás sale de la app como siempre. */
let backArmed = false, skipPop = false;
const atRoot = () => !V.sheet && !(window.Gift && Gift.isOpen()) && !L.mode && (!V.tab || V.tab === 'course');
function syncBack() {
  try {
    if (!atRoot() && !backArmed) { history.pushState({ pb: 1 }, ''); backArmed = true; }
    else if (atRoot() && backArmed) { backArmed = false; skipPop = true; history.back(); }
  } catch (e) {}
}
window.addEventListener('popstate', () => { if (skipPop) { skipPop = false; return; } backArmed = false; if (!back()) syncBack(); });
function back() {
  if (window.Gift && Gift.isOpen()) { Gift.close(); return true; }
  if (V.sheet) { V.sheet = null; render(); return true; }
  if (L.mode === 'cal' && window.Cal) { if (Cal.back()) return true; L.mode = null; saveL(); render(); return true; }
  if (window.Teach && curOpt() && curOpt().r === 'teach') {
    if (Teach.TV.sheet) { Teach.A.tclose(); return true; }
    if (Teach.TV.tab !== 'add') { Teach.A.ttab({ k: 'add' }); return true; }
    L.mode = null; saveL(); Teach.reset(); render(); return true;
  }
  if (window.Learn && curOpt() && curOpt().r === 'learn') {
    const LV = Learn.LV;
    if (LV.sheet) { Learn.A.lclose(); return true; }
    if (window.Games && Games.GV.g) { Games.A.gquit(); return true; }
    if (Learn.inSession()) { Learn.A.lquit(); return true; }
    if (LV.tab !== 'path') { Learn.A.ltab({ k: 'path' }); return true; }
    L.mode = null; saveL(); Learn.reset(); render(); return true;   /* de un curso, «atrás» lleva al inicio */
  }
  if (V.tab !== 'course') { V.tab = 'course'; render(); return true; } return false;
}
function deviceName() { const u = navigator.userAgent; return /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'web'; }
/* navegador o app instalada: así se distinguen, por ejemplo, Safari y la app del iPad */
function browserName() { if (standalone()) return 'app'; const u = navigator.userAgent; return /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /OPR\//.test(u) ? 'Opera' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : ''; }
/* devs: { id: { n: sistema, b: navegador, nm: nombre elegido, seen: último uso, t: último cambio (gana el más reciente), del: quitado } } */
const DAY_MS = 864e5;
function touchDev(force) {
  const cur = S.devs[S.dev] || {}, now = Date.now(), b = browserName();
  if (!force && !cur.del && cur.seen && now - cur.seen < 6 * 36e5 && cur.b === b) return false;
  const o = { n: deviceName(), b, seen: now, t: now }; if (cur.nm) o.nm = cur.nm;
  S.devs[S.dev] = o; saveS(); return true;
}
const devSeen = d => d.seen || d.t || 0;
const devLabel = d => d.nm || [d.n || 'web', d.b === 'app' ? t('devApp') : d.b].filter(Boolean).join(' · ');
const devList = () => Object.keys(S.devs || {}).filter(k => S.devs[k] && !S.devs[k].del).map(k => Object.assign({ id: k }, S.devs[k])).sort((a, b) => (b.id === S.dev) - (a.id === S.dev) || devSeen(b) - devSeen(a));
function devsHTML(s) {
  const L0 = devList(), old = L0.filter(d => d.id !== S.dev && Date.now() - devSeen(d) > 30 * DAY_MS);
  const row = d => s.ren === d.id
    ? `<div class="dvrow"><label class="small" for="dvname">${esc(t('devNameL'))}</label><input class="field" id="dvname" maxlength="40" value="${esc(d.nm || devLabel(d))}" placeholder="${esc(t('devNamePh'))}"><div class="btns two"><button class="btn s sm" data-a="devren" data-v="">${esc(t('cancel'))}</button><button class="btn sm" data-a="devrensave" data-v="${esc(d.id)}">${esc(t('devSave'))}</button></div></div>`
    : `<div class="dvrow"><div class="dvt"><b>${esc(devLabel(d))}</b><small>${d.id === S.dev ? esc(t('devThis')) : esc(t('devSeen', { t: ago(devSeen(d)) }))}</small></div>
       <button class="btn s sm" data-a="devren" data-v="${esc(d.id)}" aria-label="${esc(t('devRen') + ': ' + devLabel(d))}">${esc(t('devRen'))}</button>${d.id === S.dev ? '' : `<button class="btn bad sm" data-a="devdel" data-v="${esc(d.id)}" aria-label="${esc(t('devDel') + ': ' + devLabel(d))}">${esc(t('devDel'))}</button>`}</div>`;
  return `<h3>📱 ${esc(t('devT'))}</h3><p class="small">${esc(t('devSub'))}</p><div class="dvlist" id="dvlist">${L0.map(row).join('')}</div>
    ${old.length ? `<button class="btn s sm mt" data-a="devold">${esc(t('devOld', { n: old.length }))}</button>` : ''}`;
}
function dropDevs(ids) {
  const now = Date.now();
  ids.forEach(id => { const d = S.devs[id]; if (d && id !== S.dev) S.devs[id] = Object.assign({}, d, { del: 1, t: now }); });
  saveS(); PBSync.dirty(); PBSync.soon(); if (window.Push) Push.dropDevs(ids);
}
function boot() {
  applyTheme(); applySfx();
  const app = $('#app');
  app.addEventListener('click', ev => {
    const a = ev.target.closest('[data-a]'); if (!a) return;
    if (a.id === 'ov' && ev.target.closest('[data-stop]')) return;
    const f = A[a.dataset.a] || (window.Cal && Cal.A[a.dataset.a]) || (window.Learn && Learn.A[a.dataset.a]) || (window.Teach && Teach.A[a.dataset.a]) || (window.Social && Social.A[a.dataset.a]) || (window.Gift && Gift.A[a.dataset.a]) || (window.Games && Games.A[a.dataset.a]) || (window.Push && Push.A[a.dataset.a]);
    if (f) { if (a.tagName !== 'LABEL') ev.preventDefault(); let r; try { r = f(a.dataset, a); } catch (e) { console.warn(e); toast(actMsg(e.message)); }
      if (r && typeof r.catch === 'function') r.catch(e => { console.warn(e); toast(actMsg(e && e.message)); render(); }); }   /* ninguna acción falla en silencio */
  });
  app.addEventListener('input', ev => { if (window.Cal && Cal.input(ev)) return; if (window.Learn && Learn.input(ev)) return; if (window.Teach) Teach.input(ev); });
  app.addEventListener('change', ev => { if (window.Push && ev.target.closest('#pushcard')) { Push.change(ev); return; } if (window.Teach) Teach.change(ev); });
  document.addEventListener('keydown', ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === 'Escape') { back(); ev.preventDefault(); return; }
    if (window.Learn && curOpt() && curOpt().r === 'learn' && !V.sheet && Learn.key(ev)) ev.preventDefault();
  });
  touchDev(true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && PBSync.conf() && touchDev()) PBSync.soon(); });
  const ctx = { err: actMsg,
    S: () => S, save: () => { saveS(); PBSync.dirty(); PBSync.soon(); }, saveQuiet: () => { saveS(); PBSync.dirty(); PBSync.soon(); }, syncNow: () => PBSync.run('lesson'),
    lang, render, bg: () => bgCourse(), idle: () => idleNow(), toast, me, today, dev: deviceName, devName: deviceName, isAdmin,
    langFor: o => { const m = me(), nat = m && m.native === 'pl' ? 'pl' : 'es'; if (o.r === 'learn') { const u = L.uiL[o.c]; return u === TARGET[o.c] ? u : nat; } return nat; }, L: () => L, saveL, profiles: () => PROF, peers: () => PEERS, myLearn: () => myOpts().filter(o => o.r === 'learn'), myOpts
  };
  if (window.Learn) Learn.init(ctx);
  if (window.Teach) Teach.init(ctx);
  if (window.Social) Social.init(ctx);
  if (window.Gift) Gift.init(ctx);
  if (window.Games) Games.init(ctx);
  if (window.Push) { Push.init(ctx); if (S.p) Push.stamp(S.p); }
  if (window.Cal) { Cal.init(ctx); if (L.mode === 'cal') Cal.open(); }
  const c0 = PBSync.conf(); if (c0 && !S.p) { S.p = c0.p; S.repo = c0.repo; saveS(); }
  /* otra pestaña de este navegador cambió de perfil o se desconectó: esta se recarga para no mezclar datos */
  window.addEventListener('storage', e => { if (e.key === 'puente.sync') location.reload(); });
  render();
  PBSync.attach({
    get: () => S,
    /* lo que llega de otros dispositivos se ve enseguida (racha, meta, ruta): antes solo se guardaba y la pantalla seguía vieja */
    set: n => { const before = JSON.stringify(S); S = norm(n); if (JSON.stringify(S) === before) return; saveS(); bgCourse(); },
    profiles: p => { if (JSON.stringify(p) === JSON.stringify(PROF)) return; PROF = p; store.set('puente.profiles', p); if (L.mode && L.mode !== 'cal' && !curOpt()) { L.mode = null; saveL(); } render(); },
    peers: p => { const n = p || {}; if (JSON.stringify(n) === JSON.stringify(PEERS)) return; PEERS = n; store.set('puente.peers', n); bgCourse(); },
    extra: () => (window.Learn ? Learn.extra() : {}),
    course: () => bgCourse(),
    after: () => { if (window.Social) Social.tick(); if (window.Cal) Cal.tick(); if (window.Gift) Gift.tick(true); },
    cal: () => bgCourse(),   /* como lo demás que llega de fondo: no interrumpe una lección ni lo que se está escribiendo */
    media: () => bgCourse(),
    /* el progreso local es de un solo perfil y un solo repo: si este navegador se conecta con otro, empieza de cero */
    bind: (p, repo) => {
      if (S.p === p && S.repo === repo) return;
      if ((S.p || S.repo) && window.Push) Push.leave(S.p);
      if ((S.p || S.repo) && window.Gift) Gift.reset();
      if ((S.p || S.repo) && window.Cal) Cal.reset();   /* cambios del calendario sin subir eran del perfil anterior */   /* este navegador deja de recibir los avisos del perfil anterior */
      if (S.p || S.repo) { S = norm(null); L = { mode: null, uiL: {} }; saveL(); PROF = null; store.del('puente.profiles'); }
      PEERS = {}; store.del('puente.peers');   /* el resumen del otro era del perfil o repo anterior */
      S.p = p; S.repo = repo; touchDev(true);
    },
    device: deviceName,
    day: today,
    status: bgStatus
  });
  /* enlace personal: https://…/Puente-Box/#PBX1.… conecta este dispositivo; el código se borra de la barra de direcciones */
  const code = PBSync.readCode(location.hash);
  if (code) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} linkWith(code); }
}
/* service worker (sin conexión y avisos); antes estaba en línea en index.html, ahora aquí para poder usar CSP sin 'unsafe-inline' */
/* versión de esta página: el build le pone el mismo SHA que a sw.js */
const APPV = 'pb-dev';
/* versión nueva publicada: el service worker nuevo toma el control (controllerchange). Si la página ya es la nueva, nada.
   Si no, y se acaba de volver a la app sin nada a medias (lección, juego, grabación, hoja o texto escrito), se recarga sola;
   si no, aparece «✨ Versión nueva · Actualizar». Antes, la app instalada en el iPad podía seguir días con el código viejo. */
let swReg = null, visAt = Date.now(), updReady = false;
function idleNow() {
  if (window.Gift && Gift.isOpen()) return false;
  if (window.Learn && (Learn.inSession() || Learn.LV.sheet)) return false;
  if (window.Games && Games.GV && Games.GV.g) return false;
  if (window.PBRec && PBRec.recording()) return false;
  if (V.sheet || (window.Teach && Teach.TV.sheet) || (window.Cal && Cal.CV && Cal.CV.form)) return false;
  return ![...document.querySelectorAll('#app input:not([type=checkbox]):not([type=file]):not([readonly]), #app textarea')].some(i => i.value);
}
function updBar() {
  if (document.getElementById('updbar')) return;
  const b = document.createElement('div'); b.id = 'updbar'; b.setAttribute('role', 'status');
  b.innerHTML = `<span>✨ ${esc(t('updNew'))}</span><button class="btn sm" id="updgo">${esc(t('updGo'))}</button>`;
  document.body.appendChild(b); b.querySelector('#updgo').addEventListener('click', () => location.reload());
}
async function onNewVersion() {
  let v = ''; try { v = ((await (await fetch('sw.js?v=' + Date.now(), { cache: 'no-store' })).text()).match(/VERSION = '([^']+)'/) || [])[1] || ''; } catch (e) {}
  if (!v || v === APPV) return;   // la página ya tiene el código nuevo (se abrió después de publicar)
  updReady = true;
  if (idleNow() && Date.now() - visAt < 15000) location.reload(); else updBar();
}
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  let ctl = !!navigator.serviceWorker.controller;
  window.addEventListener('load', () => { try { navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {}); } catch (e) {} });
  try { navigator.serviceWorker.addEventListener('controllerchange', () => { if (!ctl) { ctl = true; return; } onNewVersion(); }); } catch (e) {}   // la primera vez solo es la instalación (try: navegadores o pruebas con un serviceWorker incompleto)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    visAt = Date.now();
    if (updReady && idleNow()) { location.reload(); return; }
    if (swReg) swReg.update().catch(() => {});   // buscar versión nueva al volver a la app
  });
  setInterval(() => { if (swReg && document.visibilityState === 'visible') swReg.update().catch(() => {}); }, 30 * 60 * 1000);
}
/* pasó la medianoche con la app abierta (la tablet en la mesa): se aplica el protector de racha si hace falta y se
   repinta el día nuevo (meta, racha y duelo). Antes quedaba el día anterior hasta tocar algo. */
let lastDay = today();
function dayTick() { const d = today(); if (d === lastDay) return false; lastDay = d; if (window.Learn && Learn.checkFreeze && PBSync.conf()) Learn.checkFreeze(); if (idleNow()) render(); return true; }
setInterval(dayTick, 60000);
/* tema (Perfil › Tema): automático según el sistema, claro u oscuro; por dispositivo */
function applySfx() { if (window.SFX) SFX.set(L.sfx !== false); }
function applyTheme() { const th = L.theme === 'light' || L.theme === 'dark' ? L.theme : ''; if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }
/* para las pruebas */
window.__pb = { APPV, onNewVersion, idleNow, dayTick, S: () => S, L: () => L, V, T, OPTS, lang, me, myOpts, render, PEERS: () => PEERS, setS: n => { S = norm(n); saveS(); PBSync.dirty(); PBSync.soon(); } };
boot();
})();
