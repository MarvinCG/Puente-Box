(function () {
'use strict';
/* Puente Box — aprender (Fase 2). Ruta por niveles, lecciones con ejercicios, repaso espaciado único, favoritas,
   frases (ocultar, editar, eliminar, «Pregunta al tutor»), diálogos, XP, meta diaria, racha con protector y logros.
   Lo mejor de Polski Box (ejercicios, caja) y de Tico Box (ficha con Otra vez / Bien / Fácil, favoritas, tema navideño).
   Voces: curso polaco → la profesora primero y, donde no grabó, la voz generada; curso tico → solo la voz de Aarón. */
let X = null;   // contexto de la app: S(), save(), lang(), render(), toast(), me(), today(), dev(), L(), saveL()
const INT = [0, 1, 2, 4, 8, 16, 32];   // días de espera por caja (0–6)
const SIZE_REVIEW = 20, FAV_MAX = 40, UNIT_REV = 10;
const XP = { ok: 1, lesson: 10, perfect: 5, review: 5, dialog: 10 };
const GOALS = [10, 20, 30, 50];
const ME_SPK = { pl: ['Tú'], tico: ['Yo'] };
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ------------------------------------------------------------ textos (nada en inglés) */
const LT = {
es: {
 path: 'Ruta', review: 'Repaso', fav: 'Favoritas', words: 'Frases', profile: 'Perfil', social: 'Juntos',
 unit: 'Unidad', game: 'Juego de la unidad', level: 'Nivel {n}', lesson: 'Lección {n}', dialog: 'Diálogo', unitRev: 'Repaso de unidad', done: 'hecha', locked: 'bloqueada',
 start: 'Empezar', again: 'Repetir', cont: 'Continuar', check: 'Comprobar', skip: 'No sé', close: 'Cerrar', quit: '¿Salir de la lección?', quitSub: 'Lo que respondiste ya cuenta.', quitYes: 'Salir', keep: 'Seguir',
 goal: 'Meta de hoy', xpToday: '{x} de {g} XP', goalDone: '🎯 ¡Meta del día cumplida!', goalLeft: 'Te faltan {n} XP para la meta de hoy', statXp: 'XP', statAcc: 'Aciertos', statTime: 'Tiempo', progress: 'Avance de la lección', streak: 'racha', streakN: '{n} días seguidos', streakN_1: '{n} día seguido', frz: 'Protectores de racha: {n}', frzSub: 'Ganas uno cada 7 días seguidos (máximo 2). Si un día no practicas, uno protege tu racha.',
 curUnit: 'Vas en', unitPct: '{p} % de la unidad', fDay: 'Frase del día', sDay: 'Unidad del día', open: 'Abrir',
 qMean: '¿Qué significa?', qListen: 'Escucha. ¿Qué significa?', qSay: '¿Cómo se dice?', qWrite: 'Escríbelo', qDict: 'Escucha y escribe lo que oyes', qBuild: 'Arma la frase', chat: 'Preguntar por chat', chatSub: 'Mándale la palabra por WhatsApp, Instagram u otro chat y pregúntale ahí.', copyW: 'Copiar la palabra', copiedW: 'Copiada: pégala en el chat.', chatIg: 'Para Instagram u otro chat: copia la palabra y pégala en la conversación.', back: 'Volver', askEmpty: 'Elige un motivo o escribe tu pregunta.', typeHere: 'Escribe aquí…', stkTitle: '¡{n} días seguidos!', stkTitle_1: '¡1 día seguido!', stkSheet: 'Racha de {n} días', stkSheet_1: 'Racha de {n} día', stkSheet_1: 'Racha de 1 día', stkM1: '¡Empezaste una racha! Practica mañana para que crezca.', stkM: '¡Sigue así! Vuelve mañana para no perderla.', stkMile: '¡Llegaste a {n} días seguidos! Eso es constancia.', stkFrzGot: '¡Ganaste un protector de racha! Cubre un día en que no puedas practicar.', stkSaved: 'Tu protector salvó la racha de ayer.', stkDone: '¡Hoy ya practicaste! Tu racha está a salvo.', stkRisk: '¡Haz una lección hoy para no perder tus {n} días!', stkRisk_1: '¡Haz una lección hoy para no perder tu racha!', stkRisk_1: '¡Haz una lección hoy para no perder tu racha!', stkZero: 'Haz una lección para empezar una racha.', stkWeek: 'Esta semana', stkNext: 'Faltan {n} días para llegar a {m}', stkNext_1: 'Falta 1 día para llegar a {m}', stkBest: 'Mejor racha: {n} días', stkBest_1: 'Mejor racha: {n} día', edEmpty: 'El texto no puede quedar vacío.', stkBest_1: 'Mejor racha: 1 día', sd_done: 'practicaste', sd_frz: 'protegido', sd_today: 'hoy, pendiente', sd_miss: 'sin práctica', sd_fut: 'todavía no',  qFill: 'Completa la frase', qLetters: 'Elige las letras que faltan', qDictB: 'Escucha y arma la frase', qDictL: 'Escucha y elige las letras', phon: '¡Bien por cómo suena! Se escribe así:', kbar: 'Letras especiales', kins: 'Escribir {l}', hint: 'Pista', undo: 'Deshacer', wSet: 'Escribir', wEasy: 'Sin teclado: completar', wType: 'Con teclado y ayudas', wSub: 'Sin teclado: eliges la palabra o las letras que faltan y armas el dictado con fichas. Con teclado: tienes las letras especiales, una pista letra por letra, y se acepta lo que escribas por cómo suena. Se guarda en este dispositivo.',
 right: '¡Bien!', wrong: 'Casi', accent: 'Bien. Ojo con los acentos:', answer: 'Respuesta', newItem: 'Nuevo', gotIt: 'Entendido', introTip: 'Escucha, mira y repite en voz alta.',
 sumTitle: '¡Lección terminada!', sumRev: '¡Repaso terminado!', sumDl: '¡Diálogo terminado!', sumXp: '+{x} XP', sumAcc: '{p} % de aciertos', sumNew: '{n} nuevas', sumNew_1: '{n} nueva', perfect: '¡Perfecta, sin errores!',
 rvTitle: 'Repaso espaciado', rvDue: '{n} para repasar hoy', rvNone: 'Nada pendiente hoy. ¡Al día!', rvStart: 'Repasar ahora', rvShow: 'Mostrar respuesta', rvAgain: 'Otra vez', rvGood: 'Bien', rvEasy: 'Fácil',
 rvNow: 'hoy', rv1: 'mañana', rvN: 'en {n} días', boxes: 'Tus cajas', box: 'Caja {n}', boxNew: 'Sin empezar', mastered: 'Dominadas',
 favSub: 'Tus frases guardadas, para repasarlas sin buscarlas.', favEmpty: 'Todavía no tienes favoritas. Toca ☆ en una frase para guardarla.', favRev: 'Repasar favoritas', favOn: 'Guardar en favoritas', favOff: 'Quitar de favoritas',
 search: 'Busca una frase o su traducción…', noRes: 'No se encontró nada.', more: 'Mostrar más', all: 'Todas', hidden: 'Quitadas', hiddenSub: 'No aparecen en las lecciones ni en el repaso.',
 listen: 'Escuchar', slow: 'Lenta', noVoice: 'sin voz todavía', tutorVoice: 'voz de {n}', genVoice: 'voz generada', playDl: 'Escuchar el diálogo', rolePlay: 'Juego de roles', rpSay: 'Tu turno: dilo en voz alta', rpShow: 'Mostrar y escuchar', rpNext: 'Siguiente',
 note: 'Nota', example: 'Ejemplo', zone: 'Zona', reg: 'Registro', neu: 'Español neutro', pol: 'Polaco', esp: 'Español', status: 'Estado', stNew: 'sin empezar', stBox: 'caja {n} · repaso {d}',
 hide: 'Quitar de mi estudio', unhide: 'Volver a estudiarla', hidToast: 'Quitada. La encuentras en Frases › Quitadas.', unhidToast: 'Volvió a tu estudio.', edit: 'Modificar', editSub: 'Cámbiala a tu gusto. Si cambias el texto, la grabación deja de sonar hasta que el tutor la grabe de nuevo.',
 save: 'Guardar', saved: 'Cambios guardados.', restore: 'Volver al original', restored: 'Se restauró el original.', edited: 'modificada', del: 'Eliminar', delQ: '¿Eliminar para siempre? Toca otra vez', delToast: 'Eliminada.', cancel: 'Cancelar',
 ask: 'Pregunta al tutor', askPh: 'Escribe tu pregunta…', askSend: 'Enviar', askSent: 'Pregunta enviada.', asks: 'Tus preguntas', noAnswer: 'sin respuesta todavía', askNeedSync: 'Para preguntar hace falta conexión.',
 a_tico1: '¿Así se dice en Costa Rica?', a_pl1: '¿Así se dice en Polonia?', a_tr: 'la traducción no calza', a_when: '¿cuándo se usa?', a_audio: 'el audio no coincide',
 settings: 'Ajustes de estudio', goalSet: 'Meta diaria (XP)', xmSet: 'Tema navideño', xmAuto: 'Auto (1 dic – 6 ene)', xmOn: 'Siempre', xmOff: 'No',
 offline: 'Sin conexión', dlAll: 'Descargar todo el audio', dlAllSub: '{n} de {m} grabaciones en este dispositivo. El audio generado se guarda al escucharlo o al descargar.', dlOn: 'Descargando…', dlDone: 'Todo el audio está en este dispositivo.',
 ach: 'Logros', achNew: '¡Logro nuevo: {n}!', ach_les1: 'Primera lección', ach_les10: '10 lecciones', ach_unit1: 'Primera unidad completa', ach_d7: '7 días seguidos', ach_d30: '30 días seguidos', ach_fav10: '10 favoritas', ach_w100: '100 frases empezadas', ach_perf: 'Lección perfecta',
 secRoute: 'Tu ruta', items: '{n} frases', items_1: '{n} frase', dlLines: '{n} líneas', dlLines_1: '{n} línea', xmT: 'Navidad en dos países', xmSub: 'Costa Rica 🇨🇷 y Polonia 🇵🇱: cada día, una tradición de cada lado.', xmHello: '¡Feliz Navidad! · Wesołych Świąt!',
 xmLeft: 'Faltan {n} días para Nochebuena (Wigilia)', xmLeft_1: 'Falta {n} día para Nochebuena (Wigilia)', xmLeft1: 'Mañana es Nochebuena (Wigilia)', xmEve: '¡Hoy es Nochebuena y Wigilia!', xmDay: '¡Feliz Navidad! · Wesołych Świąt!', xmNY: 'Faltan {n} días para Año Nuevo', xmNY_1: 'Falta {n} día para Año Nuevo', xmNY0: '¡Feliz Año Nuevo! · Szczęśliwego Nowego Roku!', xmKings: 'Las fiestas siguen hasta el 6 de enero (Trzech Króli).', xmPrev: 'Tradición anterior', xmNext: 'Tradición siguiente',
 err: 'Algo salió mal. La navegación sigue.', keys: 'Teclado: 1–4 elegir · Enter continuar · Espacio escuchar · Esc volver'
},
pl: {
 path: 'Ścieżka', review: 'Powtórka', fav: 'Ulubione', words: 'Zwroty', profile: 'Profil', social: 'Razem',
 unit: 'Dział', game: 'Gra działu', level: 'Poziom {n}', lesson: 'Lekcja {n}', dialog: 'Dialog', unitRev: 'Powtórka działu', done: 'zrobiona', locked: 'zablokowana',
 start: 'Zacznij', again: 'Powtórz', cont: 'Dalej', check: 'Sprawdź', skip: 'Nie wiem', close: 'Zamknij', quit: 'Wyjść z lekcji?', quitSub: 'Twoje odpowiedzi już się liczą.', quitYes: 'Wyjdź', keep: 'Ćwiczę dalej',
 goal: 'Dzisiejszy cel', xpToday: '{x} z {g} XP', goalDone: '🎯 Dzienny cel osiągnięty!', goalLeft: 'Do dzisiejszego celu brakuje {n} XP', statXp: 'XP', statAcc: 'Trafność', statTime: 'Czas', progress: 'Postęp lekcji', streak: 'seria', streakN: '{n} dni z rzędu', streakN_1: '{n} dzień z rzędu', frz: 'Ochrona serii: {n}', frzSub: 'Dostajesz jedną za każde 7 dni z rzędu (najwyżej 2). Jeśli jednego dnia nie ćwiczysz, chroni twoją serię.',
 curUnit: 'Jesteś w', unitPct: '{p}% działu', fDay: 'Zwrot dnia', sDay: 'Dział dnia', open: 'Otwórz',
 qMean: 'Co to znaczy?', qListen: 'Posłuchaj. Co to znaczy?', qSay: 'Jak to powiedzieć?', qWrite: 'Napisz to', qDict: 'Posłuchaj i napisz, co słyszysz', qBuild: 'Ułóż zdanie', chat: 'Zapytaj na czacie', chatSub: 'Wyślij słowo przez WhatsApp, Instagram lub inny czat i zapytaj tam.', copyW: 'Skopiuj słowo', copiedW: 'Skopiowano: wklej na czacie.', chatIg: 'Na Instagramie lub innym czacie: skopiuj słowo i wklej je w rozmowie.', back: 'Wróć', askEmpty: 'Wybierz powód albo wpisz pytanie.', typeHere: 'Pisz tutaj…', stkTitle: '{n} dni z rzędu!', stkTitle_1: '1 dzień z rzędu!', stkSheet: 'Seria: {n} dni', stkSheet_1: 'Seria: {n} dzień', stkSheet_1: 'Seria: 1 dzień', stkM1: 'Seria się zaczęła! Poćwicz jutro, żeby rosła.', stkM: 'Tak trzymaj! Wróć jutro, żeby jej nie stracić.', stkMile: '{n} dni z rzędu! To się nazywa wytrwałość.', stkFrzGot: 'Masz nową ochronę serii! Chroni dzień, w którym nie możesz ćwiczyć.', stkSaved: 'Ochrona uratowała wczorajszą serię.', stkDone: 'Dzisiejsza lekcja zrobiona! Seria jest bezpieczna.', stkRisk: 'Zrób dziś lekcję, żeby nie stracić {n} dni!', stkRisk_1: 'Zrób dziś lekcję, żeby nie stracić serii!', stkRisk_1: 'Zrób dziś lekcję, żeby nie stracić serii!', stkZero: 'Zrób lekcję, żeby zacząć serię.', stkWeek: 'Ten tydzień', stkNext: 'Jeszcze {n} dni do {m}', stkNext_1: 'Jeszcze 1 dzień do {m}', stkBest: 'Najlepsza seria: {n} dni', stkBest_1: 'Najlepsza seria: {n} dzień', edEmpty: 'Tekst nie może być pusty.', stkBest_1: 'Najlepsza seria: 1 dzień', sd_done: 'ćwiczone', sd_frz: 'chronione', sd_today: 'dziś, do zrobienia', sd_miss: 'bez ćwiczeń', sd_fut: 'jeszcze nie',  qFill: 'Uzupełnij zdanie', qLetters: 'Wybierz brakujące litery', qDictB: 'Posłuchaj i ułóż zdanie', qDictL: 'Posłuchaj i wybierz litery', phon: 'Dobrze, tak to brzmi! Pisze się tak:', kbar: 'Znaki specjalne', kins: 'Wpisz {l}', hint: 'Podpowiedź', undo: 'Cofnij', wSet: 'Pisanie', wEasy: 'Bez klawiatury: uzupełnianie', wType: 'Z klawiaturą i pomocą', wSub: 'Bez klawiatury: wybierasz brakujące słowo albo litery, a dyktando układasz z kafelków. Z klawiaturą: masz znaki specjalne, podpowiedź litera po literze, a odpowiedź napisana tak, jak brzmi, też się liczy. Zapisuje się na tym urządzeniu.',
 right: 'Dobrze!', wrong: 'Prawie', accent: 'Dobrze. Uważaj na akcenty:', answer: 'Odpowiedź', newItem: 'Nowe', gotIt: 'Rozumiem', introTip: 'Posłuchaj, popatrz i powtórz na głos.',
 sumTitle: 'Lekcja skończona!', sumRev: 'Powtórka skończona!', sumDl: 'Dialog skończony!', sumXp: '+{x} XP', sumAcc: '{p}% dobrych odpowiedzi', sumNew: 'nowe: {n}', perfect: 'Idealnie, bez błędów!',
 rvTitle: 'Powtórki', rvDue: '{n} do powtórki dzisiaj', rvNone: 'Na dziś nic. Jesteś na bieżąco!', rvStart: 'Powtarzaj teraz', rvShow: 'Pokaż odpowiedź', rvAgain: 'Jeszcze raz', rvGood: 'Dobrze', rvEasy: 'Łatwe',
 rvNow: 'dziś', rv1: 'jutro', rvN: 'za {n} dni', boxes: 'Twoje przegródki', box: 'Przegródka {n}', boxNew: 'Nierozpoczęte', mastered: 'Opanowane',
 favSub: 'Twoje zapisane zwroty, do powtórki bez szukania.', favEmpty: 'Nie masz jeszcze ulubionych. Dotknij ☆ przy zwrocie, aby go zapisać.', favRev: 'Powtórz ulubione', favOn: 'Dodaj do ulubionych', favOff: 'Usuń z ulubionych',
 search: 'Szukaj zwrotu lub tłumaczenia…', noRes: 'Nic nie znaleziono.', more: 'Pokaż więcej', all: 'Wszystkie', hidden: 'Usunięte', hiddenSub: 'Nie pojawiają się w lekcjach ani w powtórkach.',
 listen: 'Posłuchaj', slow: 'Wolno', noVoice: 'jeszcze bez nagrania', tutorVoice: 'głos: {n}', genVoice: 'głos syntetyczny', playDl: 'Odtwórz dialog', rolePlay: 'Odgrywanie ról', rpSay: 'Twoja kolej: powiedz to na głos', rpShow: 'Pokaż i posłuchaj', rpNext: 'Dalej',
 note: 'Uwaga', example: 'Przykład', zone: 'Region', reg: 'Rejestr', neu: 'Neutralny hiszpański', pol: 'Po polsku', esp: 'Po hiszpańsku', status: 'Stan', stNew: 'nierozpoczęte', stBox: 'przegródka {n} · powtórka {d}',
 hide: 'Usuń z mojej nauki', unhide: 'Ucz się znowu', hidToast: 'Usunięto. Znajdziesz je w Zwroty › Usunięte.', unhidToast: 'Wróciło do nauki.', edit: 'Zmień', editSub: 'Zmień po swojemu. Jeśli zmienisz tekst, nagranie przestanie grać, dopóki nauczyciel nie nagra go ponownie.',
 save: 'Zapisz', saved: 'Zmiany zapisane.', restore: 'Przywróć oryginał', restored: 'Przywrócono oryginał.', edited: 'zmienione', del: 'Usuń', delQ: 'Usunąć na zawsze? Dotknij jeszcze raz', delToast: 'Usunięto.', cancel: 'Anuluj',
 ask: 'Zapytaj nauczyciela', askPh: 'Napisz pytanie…', askSend: 'Wyślij', askSent: 'Pytanie wysłane.', asks: 'Twoje pytania', noAnswer: 'jeszcze bez odpowiedzi', askNeedSync: 'Do wysłania pytania potrzebne jest połączenie.',
 a_tico1: 'Czy tak się mówi w Kostaryce?', a_pl1: 'Czy tak się mówi w Polsce?', a_tr: 'tłumaczenie nie pasuje', a_when: 'kiedy się tego używa?', a_audio: 'nagranie się nie zgadza',
 settings: 'Ustawienia nauki', goalSet: 'Cel dzienny (XP)', xmSet: 'Motyw świąteczny', xmAuto: 'Auto (1 gru – 6 sty)', xmOn: 'Zawsze', xmOff: 'Nie',
 offline: 'Bez połączenia', dlAll: 'Pobierz wszystkie nagrania', dlAllSub: '{n} z {m} nagrań na tym urządzeniu. Głos syntetyczny zapisuje się po odsłuchaniu lub pobraniu.', dlOn: 'Pobieram…', dlDone: 'Wszystkie nagrania są na tym urządzeniu.',
 ach: 'Osiągnięcia', achNew: 'Nowe osiągnięcie: {n}!', ach_les1: 'Pierwsza lekcja', ach_les10: '10 lekcji', ach_unit1: 'Pierwszy cały dział', ach_d7: '7 dni z rzędu', ach_d30: '30 dni z rzędu', ach_fav10: '10 ulubionych', ach_w100: '100 rozpoczętych zwrotów', ach_perf: 'Idealna lekcja',
 secRoute: 'Twoja ścieżka', items: 'zwroty: {n}', dlLines: 'kwestie: {n}', xmT: 'Święta w dwóch krajach', xmSub: 'Kostaryka 🇨🇷 i Polska 🇵🇱: codziennie jedna tradycja z każdej strony.', xmHello: '¡Feliz Navidad! · Wesołych Świąt!',
 xmLeft: 'Do Wigilii (Nochebuena) zostało {n} dni', xmLeft_1: 'Do Wigilii (Nochebuena) został {n} dzień', xmLeft1: 'Jutro Wigilia (Nochebuena)', xmEve: 'Dziś Wigilia i Nochebuena!', xmDay: '¡Feliz Navidad! · Wesołych Świąt!', xmNY: 'Do Nowego Roku zostało {n} dni', xmNY_1: 'Do Nowego Roku został {n} dzień', xmNY0: '¡Feliz Año Nuevo! · Szczęśliwego Nowego Roku!', xmKings: 'Święta trwają do 6 stycznia (Trzech Króli).', xmPrev: 'Poprzednia tradycja', xmNext: 'Następna tradycja',
 err: 'Coś poszło nie tak. Nawigacja działa dalej.', keys: 'Klawiatura: 1–4 wybór · Enter dalej · Spacja posłuchaj · Esc wstecz'
}};
const t = (k, p) => { const D = LT[X.lang()] || LT.es; let s = (p && p.n != null && D[k + PBF(X.lang(), p.n)]) || D[k]; if (s == null) s = LT.es[k] || k; if (p) for (const x in p) s = s.split('{' + x + '}').join(p[x]); return s; };

/* ------------------------------------------------------------ tema navideño (copiado de Tico Box, mismos 14 pares) */
const XMAS = [
  { cr: { w: 'La cena del 24', es: 'Muchas familias cenan tamales o pierna la noche del 24.', pl: 'Wiele rodzin je 24 grudnia wieczorem tamales albo pieczoną wieprzowinę.' }, pl: { w: 'Wigilia', es: 'La cena del 24: se espera la primera estrella, suele haber doce platos sin carne y un lugar libre en la mesa.', pl: 'Kolacja 24 grudnia: czeka się na pierwszą gwiazdkę, zwykle jest dwanaście potraw bez mięsa i wolne miejsce przy stole.' } },
  { cr: { k: 'e287', es: 'Se hacen en familia, en la tamaleada, y se envuelven en hoja de plátano.', pl: 'Robi się je razem z rodziną (tamaleada) i zawija w liście bananowca.' }, pl: { w: 'Pierogi z kapustą i grzybami', es: 'No faltan en la Wigilia y también se preparan en familia.', pl: 'Nie może ich zabraknąć na Wigilii; też lepi się je razem z rodziną.' } },
  { cr: { k: 'e291', es: 'Es quien trae los regalos la noche del 24.', pl: 'To on przynosi prezenty w noc z 24 na 25 grudnia.' }, pl: { w: 'Prezenty pod choinką', es: 'Los regalos se abren el 24 después de la cena; según la región los trae Mikołaj, el Gwiazdor o el Aniołek.', pl: 'Prezenty otwiera się 24 grudnia po kolacji; zależnie od regionu przynosi je Mikołaj, Gwiazdor albo Aniołek.' } },
  { cr: { k: 'e290', es: 'El belén que se arma en la casa.', pl: 'Szopka ustawiana w domu.' }, pl: { w: 'Szopka', es: 'El belén; en Cracovia hay un concurso de belenes muy famoso.', pl: 'W Krakowie odbywa się słynny konkurs szopek.' } },
  { cr: { k: 'e293', es: 'Bebida de huevo, leche y licor.', pl: 'Napój z jajek, mleka i likieru.' }, pl: { w: 'Kompot z suszu', es: 'Bebida de frutas secas que se toma en la Wigilia.', pl: 'Napój z suszonych owoców, pity w Wigilię.' } },
  { cr: { k: 'e297', es: 'Desfile nocturno navideño en San José.', pl: 'Nocna świąteczna parada w San José.' }, pl: { w: 'Jarmark bożonarodzeniowy', es: 'Mercado navideño en las plazas de las ciudades.', pl: 'Świąteczny targ na rynkach miast.' } },
  { cr: { w: 'La misa de gallo', es: 'La misa de la noche del 24.', pl: 'Msza w noc z 24 na 25 grudnia.' }, pl: { w: 'Pasterka', es: 'La misa de medianoche, del 24 al 25.', pl: 'Msza o północy z 24 na 25 grudnia.' } },
  { cr: { k: 'e295', es: 'Pierna de cerdo al horno para la cena navideña.', pl: 'Pieczony udziec wieprzowy na świąteczną kolację.' }, pl: { w: 'Opłatek', es: 'Antes de la cena de Wigilia se comparte una oblea y se dan buenos deseos.', pl: 'Przed kolacją wigilijną dzieli się opłatkiem i składa życzenia.' } },
  { cr: { w: 'Los villancicos', es: 'Las canciones de Navidad.', pl: 'Piosenki bożonarodzeniowe.' }, pl: { w: 'Kolędy', es: 'Villancicos tradicionales que se cantan en familia.', pl: 'Tradycyjne pieśni śpiewane razem z rodziną.' } },
  { cr: { k: 'e296', es: 'Desfile de caballos el 26 de diciembre.', pl: 'Parada koni 26 grudnia.' }, pl: { w: 'Drugi dzień świąt', es: 'El 26 de diciembre también es feriado: se visita a la familia.', pl: '26 grudnia to też dzień wolny: odwiedza się rodzinę.' } },
  { cr: { k: 'e262', es: 'En diciembre empieza la época seca: sol y viento.', pl: 'W grudniu zaczyna się pora sucha: słońce i wiatr.' }, pl: { w: 'Zima', es: 'Frío, a veces nieve, y oscurece muy temprano por la tarde.', pl: 'Zimno, czasem śnieg, a po południu bardzo wcześnie robi się ciemno.' } },
  { cr: { k: 'e310', es: 'Fuegos artificiales y petardos de fin de año.', pl: 'Fajerwerki i petardy na koniec roku.' }, pl: { w: 'Sylwester', es: 'La noche del 31: fiesta y fuegos artificiales a medianoche.', pl: 'Noc 31 grudnia: zabawa i fajerwerki o północy.' } },
  { cr: { k: 'e298', es: 'Feria de fin de año con toros a la tica.', pl: 'Jarmark na koniec roku z «toros a la tica»: ludzie wchodzą na arenę z bykiem, którego się nie zabija.' }, pl: { w: 'Trzech Króli', es: 'El 6 de enero es feriado; en la puerta se escribe con tiza K+M+B y el año.', pl: '6 stycznia to dzień wolny; na drzwiach pisze się kredą K+M+B i rok.' } },
  { cr: { k: 'e292', es: 'Rezo para guardar el portal, en enero o febrero.', pl: 'Modlitwa przy chowaniu szopki, w styczniu albo lutym.' }, pl: { w: 'Kolęda', es: 'En las semanas después de Navidad, el párroco visita las casas.', pl: 'W tygodniach po świętach ksiądz odwiedza domy.' } }
];
const xmasOn = () => { const c = X.L().xmas || 'auto'; if (c === 'on') return true; if (c === 'off') return false; const n = new Date(), m = n.getMonth(), d = n.getDate(); return m === 11 || (m === 0 && d <= 6); };
function xmCount() {
  const n = new Date(), y = n.getMonth() === 0 ? n.getFullYear() - 1 : n.getFullYear(), d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  const days = to => Math.round((to - d0) / 864e5), eve = days(new Date(y, 11, 24)), ny = days(new Date(y + 1, 0, 1));
  return eve > 1 ? t('xmLeft', { n: eve }) : eve === 1 ? t('xmLeft1') : eve === 0 ? t('xmEve') : eve >= -2 ? t('xmDay') : ny > 0 ? t('xmNY', { n: ny }) : ny === 0 ? t('xmNY0') : t('xmKings');
}
/* la tradición del día; el 24 de diciembre empieza por la de Nochebuena. Las flechas mueven desde ahí (antes, el 24 no se movían) */
function xmIdx() { const n = new Date(), base = n.getMonth() === 11 && n.getDate() === 24 ? 0 : X.today(); return ((base + (LV.xp || 0)) % XMAS.length + XMAS.length) % XMAS.length; }

/* ------------------------------------------------------------ estado de la vista */
const LV = { c: null, tab: 'path', sheet: null, sess: null, q: '', wn: 40, wf: 'all', fq: '', xp: 0, dl: false };
/* curso = contenido base + frases que agregó el tutor (courses/<c>/words.json, claves t<n>, unidad «De tu tutor») */
const CMEMO = {}, NOWORDS = [];
function C(c) {
  const base = (window.COURSES || {})[c]; if (!base) return base;
  /* se recalcula cuando cambia la lista de frases del tutor (cada lectura o escritura trae un arreglo nuevo). Antes la clave
     era una suma de «at % 997», que podía repetirse y dejar una frase editada con el texto viejo */
  const w = (window.PBSync && PBSync.files(c) && PBSync.files(c).words) || NOWORDS;
  if (CMEMO[c] && CMEMO[c].w === w && CMEMO[c].base === base) return CMEMO[c].v;
  const key = { w, base };
  /* cada unidad termina con su juego (Fase 6), en el nivel «Repaso de unidad», antes del repaso */
  const withGame = u => Object.assign({}, u, { levels: u.levels.map((lv, i) => i < u.levels.length - 1 || !lv.review ? lv : Object.assign({}, lv, { lessons: lv.lessons.filter(l => l.kind !== 'review').concat([{ id: `${c}:${u.k}:game`, kind: 'game', items: [] }], lv.lessons.filter(l => l.kind === 'review')) })) });
  if (!w.length) { const v = Object.assign({}, base, { units: base.units.map(withGame) }); CMEMO[c] = Object.assign({ v }, key); return v; }
  const items = Object.assign({}, base.items), keys = [];
  w.forEach((x, i) => { if (x.del || !x.tx) return; const k = 't' + i; keys.push(k);
    items[k] = { k, u: 'tutor', t: 'w', tx: x.tx, es: x.es || '', neu: x.neu || '', pl: x.pl || '', r: x.r || (c === 'pl' ? '' : 'N'), n: x.n || '', ej: x.ej || '', p: x.p || '', tch: 1, ft: x.ft || null }; });
  const ls = []; for (let i = 0, n = 1; i < keys.length; i += 6, n++) ls.push({ id: `${c}:tutor:${n}`, kind: 'learn', n, items: keys.slice(i, i + 6) });
  const levels = []; for (let i = 0; i < ls.length; i += 2) levels.push({ n: levels.length + 1, lessons: ls.slice(i, i + 2) });
  if (keys.length) levels.push({ n: levels.length + 1, review: 1, lessons: [{ id: `${c}:tutor:rev`, kind: 'review', items: keys }] });
  const unit = { k: 'tutor', es: c === 'pl' ? 'De tu profesora' : 'De tu tutor', pl: c === 'pl' ? 'Od nauczycielki' : 'Od nauczyciela', ic: '1f9d1-200d-1f3eb', sit: 1, ds: '', dl: [], n: keys.length, levels };
  const v = Object.assign({}, base, { items, units: (keys.length ? base.units.concat([unit]) : base.units).map(withGame), sections: keys.length ? base.sections.concat([{ k: 'tutor', es: unit.es, pl: unit.pl, units: ['tutor'] }]) : base.sections });
  CMEMO[c] = Object.assign({ v }, key); return v;
}
const CSOK = new WeakSet();   // cursos ya revisados (se llama muchas veces por pintado)
function cs(c) {
  const S = X.S(); S.courses = S.courses || {};
  const o = S.courses[c] = S.courses[c] || {};
  if (CSOK.has(o)) return o;
  ['cards', 'fav', 'hid', 'ed', 'les'].forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; });
  CSOK.add(o); return o;
}
const tOf = x => (x && x.t) || 0;
const tutorFiles = c => (window.PBSync && PBSync.files(c)) || { edits: null, asks: [] };
/* ediciones: se aplican campo por campo en orden de fecha (la del tutor y la del estudiante); en cada campo gana la más
   nueva. «reset» borra solo la edición de quien la hizo: si el estudiante vuelve al original, ve la versión del tutor.
   Antes ganaba un objeto entero: si el estudiante cambiaba solo el texto, se perdían la traducción o el ejemplo que había
   corregido el tutor, y el ejemplo (ej) editado por el tutor nunca se aplicaba. La nota y el ejemplo se pueden vaciar. */
const EDF = ['tx', 'es', 'neu', 'pl', 'n', 'ej'], CLEARABLE = { n: 1, ej: 1 };
/* hora de cada campo: una corrección guarda solo los campos que se cambiaron, cada uno con su hora (ft). Antes guardaba
   una copia de todos los campos con la hora del último cambio: si el tutor cambiaba solo la nota, volvía a fechar su
   traducción vieja y tapaba la que la estudiante había corregido después (y al revés). Los datos de antes no tienen ft:
   cuentan con la hora del registro. */
const fieldT = (e, f) => (e && e.ft && e.ft[f]) || tOf(e);
/* hora del último «volver al original» de esa persona (rt). Se guarda también en las correcciones que vienen después:
   si no, al corregir otro campo en un dispositivo, lo que se había borrado volvía desde otro que no se había enterado */
const resetT = e => (e ? Math.max(e.reset ? tOf(e) : 0, e.rt || 0) : 0);
/** corrección nueva = la anterior de la misma persona (cada campo con su hora) + los campos cambiados ahora (hora now) */
function withFields(c, prev, ch, now, by) {
  const pp = edPart(c, prev) || {}, e = {}, ft = {}, rt = resetT(prev);
  EDF.forEach(f => { if (f in ch) { e[f] = ch[f]; ft[f] = now; } else if (f in pp && fieldT(prev, f) > rt) { e[f] = pp[f]; ft[f] = fieldT(prev, f); } });
  return Object.assign(e, { ft, t: now, by }, rt ? { rt } : {});
}
function edPart(c, e) {
  if (!e || e.reset) return null;
  const o = {};
  EDF.forEach(f => { if (e[f] == null || (e[f] === '' && !CLEARABLE[f])) return; o[f] = e[f]; });
  if (c === 'pl' && e.pl != null && e.tx == null) { o.tx = e.pl; delete o.pl; }   // formato de Polski Box: pl = texto polaco
  if (e.ne != null && o.n == null) o.n = e.ne;
  return o;
}
function edOf(c, k) {
  const a = cs(c).ed[k], b = ((tutorFiles(c).edits || {}).ed || {})[k], base = C(c).items[k] || {}, o = {}, ot = {};
  /* en cada campo gana la hora más nueva (con empate, la del estudiante). En una frase del tutor, lo que él cambió
     después en la frase misma (base.ft) le gana a una corrección más vieja del estudiante. */
  [a, b].forEach(e => { const p = edPart(c, e); if (!p) return; const rt = resetT(e);
    for (const f in p) { const tf = fieldT(e, f); if (tf <= rt) continue; if (e === a && base.ft && (base.ft[f] || 0) > tf) continue; if (!(f in o) || tf > ot[f]) { o[f] = p[f]; ot[f] = tf; } } });
  return Object.keys(o).length ? o : null;
}
function hidOf(c, k) {   // 0 visible · 1 quitada · 2 eliminada
  const a = cs(c).hid[k], b = ((tutorFiles(c).edits || {}).hid || {})[k], h = tOf(b) > tOf(a) ? b : a;
  return !h || !h.h ? 0 : h.x ? 2 : 1;
}
function item(c, k) {
  const base = C(c).items[k]; if (!base) return null;
  const e = edOf(c, k); return e ? Object.assign({}, base, e, { _ed: 1 }) : base;
}
const gloss = (c, it) => c === 'pl' ? it.es : (it.neu || it.pl || '');
/* líneas o frases de una lección que se ven: sin las ocultas ni las eliminadas */
const liveLines = (c, l) => l.items.filter(k => C(c).items[k] && hidOf(c, k) === 0);
const gloss2 = (c, it) => c === 'tico' ? (it.pl || '') : '';
const words = c => Object.keys(C(c).items).filter(k => C(c).items[k].t === 'w');
const live = c => words(c).filter(k => hidOf(c, k) === 0);

/* ------------------------------------------------------------ voz: la del tutor primero; generada solo en el curso polaco */
/* frases gemelas: el mismo texto en dos claves (p. ej. una línea de diálogo y la frase suelta). Basta grabar una. */
const TWIN = {};
function twins(c) {
  const its = C(c).items; if (TWIN[c] && TWIN[c].src === its) return TWIN[c].map;
  const by = {}, map = {}; for (const k in its) { const x = its[k]; if (!x || !x.tx) continue; const n = x.tx.trim().toLowerCase().replace(/\s+/g, ' '); (by[n] = by[n] || []).push(k); }
  for (const n in by) if (by[n].length > 1) by[n].forEach(k => { map[k] = by[n].filter(j => j !== k); });
  TWIN[c] = { src: its, map }; return map;
}
/** la gemela que ya tiene grabación del tutor (para no grabar dos veces lo mismo) */
function twinVoice(c, k) { const v = window.PBSync && PBSync.voice(c), it = item(c, k); if (!v || !it) return null; for (const j of twins(c)[k] || []) { const m = v.meta(j), jt = item(c, j); if (m && jt && (!m.tx || m.tx === jt.tx) && jt.tx === it.tx) return j; } return null; }
function voiceSrc(c, k) {
  const it = item(c, k); if (!it) return null;
  const v = window.PBSync && PBSync.voice(c), m = v && v.meta(k);
  if (m && (!m.tx || m.tx === it.tx)) return { kind: 'tutor' };
  const tw = twinVoice(c, k); if (tw) return { kind: 'tutor', key: tw };
  if (c === 'pl' && C('pl').cfg.voices.indexOf('generated') >= 0 && !(it._ed && it.tx !== C(c).items[k].tx)) return { kind: 'gen', url: 'a/pl/' + k + '.mp3' };
  return null;
}
const hasAudio = (c, k) => !!voiceSrc(c, k);
let AU = null;
async function play(c, k, slow) {
  const s = voiceSrc(c, k); if (!s) return false;
  let url = s.url;
  if (s.kind === 'tutor') { const b = await PBSync.voice(c).get(s.key || k); if (!b) return false; url = 'data:audio/mpeg;base64,' + b; }
  try {
    if (!AU) AU = new Audio();
    AU.pause(); AU.src = url; AU.playbackRate = slow ? 0.75 : 1;
    if ('preservesPitch' in AU) AU.preservesPitch = true;
    await AU.play(); return true;
  } catch (e) { return false; }
}
function stopAudio() { try { AU && AU.pause(); } catch (e) {} }
function tutorName(c) {
  const P = X.profiles(); if (!P) return '';
  for (const id in P.profiles) if ((P.profiles[id].roles || []).some(r => r.c === c && r.r === 'teach')) return P.profiles[id].name;
  return '';
}

/* ------------------------------------------------------------ repaso espaciado único (cajas 0–6) */
function grade(c, k, g) {   // g: 0 otra vez · 1 bien · 2 fácil
  const d = X.today(), o = Object.assign({}, cs(c).cards[k] || {}), isNew = o.due == null && !o.b;
  o.b = g === 0 ? 1 : Math.min(6, (o.b || 0) + g);
  o.due = g === 0 ? d : d + Math.max(1, INT[o.b]);
  o.r = (o.r || 0) + 1; o.l = d; o.t = Date.now();
  if (g === 0) o.x = (o.x || 0) + 1; else o.ok = (o.ok || 0) + 1;
  if (isNew) o.n1 = d;
  cs(c).cards[k] = o;
}
const nextIn = (c, k, g) => { const o = cs(c).cards[k] || {}, b = g === 0 ? 1 : Math.min(6, (o.b || 0) + g), n = g === 0 ? 0 : Math.max(1, INT[b]); return n === 0 ? t('rvNow') : n === 1 ? t('rv1') : t('rvN', { n }); };
function dueList(c) {
  const d = X.today(), cards = cs(c).cards;
  return Object.keys(cards).filter(k => C(c).items[k] && C(c).items[k].t === 'w' && hidOf(c, k) === 0 && (cards[k].due == null ? (cards[k].k ? false : true) : cards[k].due <= d))
    .sort((a, b) => (cards[a].due || 0) - (cards[b].due || 0) || (cards[a].b || 0) - (cards[b].b || 0));
}

/* ------------------------------------------------------------ semanas (lunes a domingo, en la zona de cada uno) */
const weekday = d => (new Date(d * 864e5).getUTCDay() + 6) % 7;   // 0 = lunes; d = día local (días desde 1970)
function isoWeek(d) {
  const dt = new Date(d * 864e5), th = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() + 3 - weekday(d)));
  const y = th.getUTCFullYear(), w1 = new Date(Date.UTC(y, 0, 4)), n = 1 + Math.round(((th - w1) / 864e5 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7);
  return y + '-W' + String(n).padStart(2, '0');
}

/* ------------------------------------------------------------ XP, meta, racha con protector, logros */
function logToday() { const S = X.S(), d = X.today(); S.log = S.log || {}; return S.log[d] || (S.log[d] = { v: 0, xp: 0 }); }
function addXP(n) { const l = logToday(); l.xp = (l.xp || 0) + n; }
function allLog() {
  const S = X.S(), out = {};   // suma de todos los dispositivos, por día
  const add = lg => { for (const d in (lg || {})) { const x = lg[d] || {}, o = out[d] || (out[d] = { v: 0, xp: 0 }); o.v += x.v || 0; o.xp += x.xp || 0; } };
  add(S.log); for (const dev in (S.ol || {})) add(S.ol[dev]);
  return out;
}
const goal = () => { const g = Number(X.S().cfg && X.S().cfg.goal); return GOALS.indexOf(g) >= 0 ? g : 20; };
function xpOn(d) { const a = allLog()[d]; return (a && a.xp) || 0; }
function active(d, A) { A = A || allLog(); const x = A[d]; return !!x && ((x.v || 0) + (x.xp || 0)) > 0; }
function streak() {
  const A = allLog(), used = (X.S().frz && X.S().frz.used) || {}, ok = d => active(d, A) || !!used[d];
  let d = X.today(), n = 0; if (!active(d, A)) d--; while (ok(d)) { n++; d--; } return n;
}
/* protector de racha: se gana uno cada 7 días seguidos (máx. 2); si faltaste días y tienes protectores, se usan */
function checkFreeze() {
  const S = X.S(), d = X.today(), A = allLog();
  const f = S.frz = S.frz || { n: 0, used: {}, got: {}, t: 0 }; f.used = f.used || {}; f.got = f.got || {};
  let changed = false;
  if (!active(d - 1, A) && !f.used[d - 1]) {   // ayer no practicó: ¿cuántos días faltó?
    let g = 0, x = d - 1; while (x > d - 4 && !active(x, A) && !f.used[x]) { g++; x--; }
    if (g > 0 && g <= (f.n || 0) && (active(x, A) || f.used[x])) { for (let i = 1; i <= g; i++) f.used[d - i] = 1; f.n -= g; changed = true; }
  }
  const s = streak(), end = active(d, A) ? d : d - 1;
  if (s > 0 && s % 7 === 0 && !f.got[end] && active(end, A)) { f.got[end] = 1; f.n = Math.min(2, (f.n || 0) + 1); changed = true; }
  if (changed) { f.t = Date.now(); X.save(); }
  return changed;
}
/* ------------------------------------------------------------ la racha a lo grande (como Duolingo)
   Al terminar la primera actividad del día (la que alarga la racha) sale una pantalla de celebración;
   el contador 🔥 está siempre arriba y la ruta avisa si hoy todavía no practicaste. */
const MILES = [3, 7, 14, 30, 50, 100, 150, 200, 250, 365, 500, 1000];
const activeToday = () => active(X.today());
function bestStreak() {
  const A = allLog(), used = (X.S().frz && X.S().frz.used) || {};
  const days = [...new Set(Object.keys(A).concat(Object.keys(used)).map(Number))].filter(d => active(d, A) || used[d]).sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const d of days) { run = prev !== null && d === prev + 1 ? run + 1 : 1; prev = d; if (run > best) best = run; }
  return Math.max(best, streak());
}
function weekStrip() {
  const d = X.today(), A = allLog(), used = (X.S().frz && X.S().frz.used) || {}, mon = d - weekday(d);
  const fmt = new Intl.DateTimeFormat(X.lang() === 'pl' ? 'pl-PL' : 'es-CR', { weekday: 'short', timeZone: 'UTC' });
  return [...Array(7)].map((_, i) => {
    const x = mon + i, st = active(x, A) ? 'done' : used[x] ? 'frz' : x === d ? 'today' : x > d ? 'fut' : 'miss';
    const lab = fmt.format(new Date(x * 864e5)).replace('.', '');
    return `<div class="sd ${st}${x === d ? ' isT' : ''}" role="listitem" aria-label="${esc(lab + ': ' + t('sd_' + st))}"><span class="sdl" aria-hidden="true">${esc(lab.charAt(0).toUpperCase())}</span><span class="sdi" aria-hidden="true">${st === 'done' ? '🔥' : st === 'frz' ? '🛡️' : ''}</span></div>`;
  }).join('');
}
/** mode 'end': celebración al alargar la racha; 'sheet': la hoja que se abre desde el contador */
function streakView(mode, okAct) {
  const n = streak(), d = X.today(), today = activeToday(), f = X.S().frz || {};
  const next = MILES.find(m => m > n) || n + 100, prevM = MILES.slice().reverse().find(m => m <= n) || 0, pct = Math.round(100 * (n - prevM) / Math.max(1, next - prevM));
  const msg = mode !== 'end' ? (today ? t('stkDone') : n ? t('stkRisk', { n }) : t('stkZero'))
    : n === 1 ? t('stkM1') : MILES.indexOf(n) >= 0 ? t('stkMile', { n }) : f.got && f.got[d] ? t('stkFrzGot') : t('stkM');
  return `<div class="stk ${mode} ${today ? 'lit' : 'cold'}" id="stk">
    <div class="stk-fire" aria-hidden="true"><span>🔥</span><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="stk-n" aria-hidden="true">${mode === 'end' && n > 1 ? `<span class="o">${n - 1}</span>` : ''}<span class="nw">${n}</span></div>
    <h2>${esc(t(mode === 'end' ? 'stkTitle' : 'stkSheet', { n }))}</h2>
    <p class="stk-msg">${esc(msg)}</p>${mode === 'end' && f.used && f.used[d - 1] ? `<p class="stk-saved">🛡️ ${esc(t('stkSaved'))}</p>` : ''}
    <div class="stk-week" role="list" aria-label="${esc(t('stkWeek'))}">${weekStrip()}</div>
    <div class="stk-next"><div class="small">${esc(t('stkNext', { n: next - n, m: next }))}</div><div class="bar"><i style="width:${pct}%"></i></div></div>
    <p class="small">🛡️ ${esc(t('frz', { n: f.n || 0 }))} · ${esc(t('stkBest', { n: bestStreak() }))}</p>
    ${mode === 'end' ? `<button class="btn mt stk-go" data-a="${okAct || 'lend'}" id="lstreakok">${esc(t('cont'))}</button>` : `<button class="btn s mt" data-a="lclose">${esc(t('close'))}</button>`}
  </div>`;
}
const buzz = () => { try { if (navigator.vibrate) navigator.vibrate([25, 45, 80]); } catch (e) {} };
/** el contador de arriba (lo pinta app.js en el modo aprender). Su nombre para lectores de pantalla empieza con el número que se ve
    («Racha de 3 días. …»): así lo pide la regla «la etiqueta incluye el texto visible» (WCAG 2.5.3) */
const streakChip = () => { const n = streak(), on = activeToday(); return `<button class="chip stkc${on ? ' on' : ''}" data-a="lstreak" id="stkchip" aria-label="${esc(t('stkSheet', { n }) + '. ' + (on ? t('stkDone') : n ? t('stkRisk_1') : t('stkZero')))}"><span aria-hidden="true">🔥</span><b>${n}</b></button>`; };
const ACH = ['les1', 'les10', 'unit1', 'perf', 'd7', 'd30', 'fav10', 'w100'];
function checkAch(c, extra) {
  const S = X.S(); S.ach = S.ach && !Array.isArray(S.ach) ? S.ach : {};
  const all = X.myLearn().map(x => x.c); let nles = 0, units = 0, favs = 0, started = 0;
  all.forEach(k => { const o = cs(k); nles += Object.keys(o.les).filter(id => o.les[id].kind === 'learn').length;
    units += Object.keys(o.les).filter(id => /:rev$/.test(id)).length; favs += Object.keys(o.fav).filter(f => o.fav[f].f).length; started += Object.keys(o.cards).length; });
  const s = streak(), got = [];
  const cond = { les1: nles >= 1, les10: nles >= 10, unit1: units >= 1, perf: !!(extra && extra.perfect), d7: s >= 7, d30: s >= 30, fav10: favs >= 10, w100: started >= 100 };
  ACH.forEach(a => { if (cond[a] && !S.ach[a]) { S.ach[a] = { t: Date.now(), c }; got.push(a); } });
  got.forEach((a, i) => setTimeout(() => X.toast(t('achNew', { n: t('ach_' + a) })), 600 + i * 1900));
  return got;
}

/* ------------------------------------------------------------ ruta: lecciones hechas, abiertas y posición actual */
const LMEMO = {};
function lessons(c) {
  const K = C(c); if (LMEMO[c] && LMEMO[c].K === K) return LMEMO[c].v;
  const out = []; K.units.forEach(u => u.levels.forEach(lv => lv.lessons.forEach(l => out.push(Object.assign({ u: u.k, lv: lv.n }, l))))); LMEMO[c] = { K, v: out }; return out;
}
/* durante un mismo pintado, cada lección se evalúa una sola vez */
let DONE = null;
function lessonDone(c, l) {
  if (DONE && DONE.has(c + l.id)) return DONE.get(c + l.id);
  const r = lessonDone0(c, l); if (DONE) DONE.set(c + l.id, r); return r;
}
function lessonDone0(c, l) {
  if (cs(c).les[l.id]) return true;
  if (l.kind === 'learn') { const its = l.items.filter(k => hidOf(c, k) === 0); return its.length > 0 && its.every(k => cs(c).cards[k]); }   // progreso importado
  return false;
}
function lessonOpen(c, l) {
  if (lessonDone(c, l)) return true;
  const u = C(c).units.find(x => x.k === l.u), ls = u.levels.flatMap(lv => lv.lessons), i = ls.findIndex(x => x.id === l.id);
  if (l.kind === 'learn') return i === 0 || lessonDone(c, ls[i - 1]);
  return ls.filter(x => x.kind === 'learn').every(x => lessonDone(c, x)) && (l.kind === 'dialog' || ls.filter(x => x.kind === 'dialog').every(x => lessonDone(c, x)));
}
function current(c) { const all = lessons(c); return all.find(l => !lessonDone(c, l)) || all[all.length - 1]; }
function unitPct(c, u) { const ls = u.levels.flatMap(lv => lv.lessons); return Math.round(100 * ls.filter(l => lessonDone(c, l)).length / ls.length); }
function where(c) {
  const l = current(c), u = C(c).units.find(x => x.k === l.u);
  return { l, u, level: l.lv, pct: unitPct(c, u) };
}

/* ------------------------------------------------------------ sesiones: lección, diálogo, repaso con ficha */
const norm = s => String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[¡!¿?.,;:…"«»„”“()\-–—]/g, ' ').replace(/\s+/g, ' ').trim();
const fold = s => norm(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
const alts = tx => String(tx).split(/\s+\/\s+/).map(x => x.trim()).filter(Boolean);
function checkText(input, tx, c) {
  const n = norm(input); if (!n) return 0;
  for (const a of alts(tx)) { if (norm(a) === n) return 2; }
  for (const a of alts(tx)) { if (fold(a) === fold(input)) return 1; }   // bien, pero con acentos o letras polacas distintas
  if (c && soundsLike(c, input, tx)) return 3;   // escrito como suena
  return 0;
}

/* ------------------------------------------------------------ escribir sin teclado polaco
   Modo por dispositivo (L.wmode[curso]): 'easy' = sin teclado (completar, elegir letras, armar con fichas),
   'type' = con teclado y ayudas (fila de letras especiales, pista, se acepta por cómo suena). */
const wmode = c => ((X.L().wmode || {})[c]) || 'easy';
/* letras que se confunden: para elegir la buena y para los distractores */
const CONF = {
  pl: { 'ą': ['a', 'ę', 'om'], 'ę': ['e', 'ą', 'en'], 'ó': ['u', 'o'], 'u': ['ó'], 'ł': ['l', 'w'], 'l': ['ł'], 'ś': ['s', 'sz'], 'ć': ['c', 'cz'], 'ń': ['n'], 'ź': ['ż', 'z'], 'ż': ['rz', 'ź', 'z'],
    'rz': ['ż', 'sz'], 'sz': ['ś', 'rz'], 'cz': ['ć', 'c'], 'ch': ['h'], 'h': ['ch'], 'e': ['ę'], 'a': ['ą'], 'o': ['ó'], 'z': ['ż', 's'], 's': ['ś', 'sz'], 'c': ['ć', 'cz'], 'n': ['ń'], 'i': ['y'], 'y': ['i'] },
  es: { 'á': ['a'], 'é': ['e'], 'í': ['i'], 'ó': ['o'], 'ú': ['u'], 'ñ': ['n'], 'll': ['y'], 'y': ['ll', 'i'], 'b': ['v'], 'v': ['b'], 'c': ['s', 'z'], 's': ['c', 'z'], 'z': ['s', 'c'], 'g': ['j'], 'j': ['g'], 'qu': ['k', 'c'] }
};
const SPECIAL = { pl: 'ą ć ę ł ń ó ś ź ż'.split(' '), es: 'á é í ó ú ü ñ ¿ ¡'.split(' ') };
const cl = c => c === 'pl' ? 'pl' : 'es';
const capAs = (src, v) => src && src[0] !== src[0].toLowerCase() ? v.charAt(0).toUpperCase() + v.slice(1) : v;
/** la frase con 2 o 3 huecos en las letras difíciles; cada hueco con 2-3 opciones */
function lettersQ(c, tx) {
  const s = alts(tx)[0], conf = CONF[cl(c)], cands = [];
  for (let i = 0; i < s.length;) {
    const two = s.slice(i, i + 2).toLowerCase(), one = s[i].toLowerCase();
    if (conf[two]) { cands.push([i, 2, two]); i += 2; } else if (conf[one]) { cands.push([i, 1, one]); i++; } else i++;
  }
  const hard = x => /[^a-z]/.test(x[2]) || x[1] === 2;
  let ch = shuffle(cands.filter(hard)).slice(0, 3);
  if (ch.length < 2) ch = ch.concat(shuffle(cands.filter(x => !hard(x))).slice(0, 2 - ch.length));
  ch.sort((a, b) => a[0] - b[0]);
  const segs = [], blanks = []; let p = 0;
  ch.forEach(([i, n, key]) => {
    segs.push(s.slice(p, i)); const orig = s.slice(i, i + n);
    const opts = [orig].concat(conf[key].map(v => capAs(orig, v))).filter((v, j, a) => a.indexOf(v) === j).slice(0, 3);
    blanks.push({ a: orig, opts: shuffle(opts) }); p = i + n;
  });
  segs.push(s.slice(p));
  return { segs, blanks, got: [] };
}
/** variantes mal escritas (para elegir la buena): quitar o cambiar letras difíciles */
function misspell(c, w, n) {
  const conf = CONF[cl(c)], out = new Set(), plain = w.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L');
  if (plain !== w) out.add(plain);
  for (let tries = 0; tries < 40 && out.size < n; tries++) {
    const q = lettersQ(c, w); if (!q.blanks.length) break;
    let v = q.segs[0]; q.blanks.forEach((b, i) => { const alt = b.opts.filter(o => o !== b.a); v += (alt.length && Math.random() < 0.7 ? alt[Math.floor(Math.random() * alt.length)] : b.a) + q.segs[i + 1]; });
    if (v !== w) out.add(v);
  }
  return [...out].slice(0, n);
}
/** «Completa la frase»: una palabra en blanco (de preferencia con letras difíciles) y 4 opciones */
function fillEx(c, k) {
  const it = item(c, k), s = alts(it.tx)[0], ws = s.split(/\s+/), clean = w => w.replace(/[^\p{L}'-]/gu, '');
  const idx = ws.map((w, i) => [clean(w), i]).filter(([w]) => w.length >= 2);
  if (!idx.length) return null;
  const score = w => (/[ąćęłńóśźżáéíóúñ]/i.test(w) ? 100 : 0) + w.length;   /* primero las palabras con letras difíciles, luego las largas */
  idx.sort((a, b) => score(b[0]) - score(a[0]));
  const [w, i] = idx[Math.floor(Math.random() * Math.min(2, idx.length))];
  const show = ws.map((x, j) => j === i ? x.replace(w, '＿＿＿') : x).join(' ');
  const L0 = liveIdx(c), pool = shuffle(L0.all.slice(0, 400)).flatMap(x => (item(c, x) || { tx: '' }).tx.split(/\s+/).map(clean)).filter(x => x.length >= 2 && x.toLowerCase() !== w.toLowerCase() && Math.abs(x.length - w.length) <= 3);
  const opts = [w].concat(misspell(c, w, 1));
  for (const x of pool) { if (opts.length >= 4) break; const y = capAs(w, x.toLowerCase()); if (opts.indexOf(y) < 0) opts.push(y); }   /* misma mayúscula que la respuesta: que no se delate sola */
  return { type: 'fill', k, ans: w, show, opts: shuffle(opts) };
}
/* comparar por cómo suena (para quien escribe el polaco como lo oye, con letras del español) */
const VOW = '[aeiouyąęó]';
function plKey(s) {
  let x = String(s || '').toLowerCase().replace(/[^\p{L}\s]/gu, ' ').replace(/ę(?=\s|$)/g, 'e').replace(/\s+/g, '');
  [[/y/g, 'i'], [new RegExp('dzi(?=' + VOW + ')', 'g'), 'y'], [/dż|dź/g, 'y'], [/dzi/g, 'yi'], [new RegExp('(?:zi|si)(?=' + VOW + ')', 'g'), 's'], [/rz|ż|ź|sz|ś/g, 's'], [new RegExp('ci(?=' + VOW + ')', 'g'), 'C'], [/cz|ć/g, 'C'],
   [/ch|h/g, 'X'], [new RegExp('ni(?=' + VOW + ')', 'g'), 'ñ'], [/ń/g, 'ñ'], [/c/g, 'ts'], [/ą/g, 'on'], [/ę/g, 'en'], [/ó/g, 'u'], [/ł/g, 'u'], [/[wv]/g, 'b'], [/j/g, 'y'], [/z/g, 's']].forEach(([a, b]) => { x = x.replace(a, b); });
  return x.replace(/(.)\1+/g, '$1');
}
function esKey(s) {
  let x = String(s || '').toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'ñ').replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, '');
  [[/sh|zh/g, 's'], [/tch|ch/g, 'C'], [/ll/g, 'y'], [/dy(?=[aeiou])/g, 'y'], [/(?:ny|ni)(?=[aeiou])/g, 'ñ'], [/qu(?=[ei])/g, 'k'], [/c(?=[ei])/g, 's'], [/c/g, 'k'], [/g(?=[ei])/g, 'X'], [/j/g, 'X'],
   [/h/g, ''], [/x/g, 'ks'], [/w/g, 'u'], [/v/g, 'b'], [/z/g, 's'], [/y(?=[aeiou])/g, 'Y'], [/y/g, 'i'], [/Y/g, 'y']].forEach(([a, b]) => { x = x.replace(a, b); });
  return x.replace(/(.)\1+/g, '$1');
}
function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const tmp = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = tmp; } } return d[b.length]; }
function soundsLike(c, input, tx) {
  const ins = c === 'pl' ? [plKey(input), esKey(input)] : [esKey(input)];
  return alts(tx).some(a => { const k = c === 'pl' ? plKey(a) : esKey(a), tol = k.length >= 12 ? 2 : k.length >= 6 ? 1 : 0; return ins.some(x => x && lev(x, k) <= tol); });
}
/* fila de letras especiales + pista (modo con teclado) */
function typeBar(c, id, hintAct) {
  return `<div class="kbar" role="group" aria-label="${esc(t('kbar'))}">${SPECIAL[cl(c)].map(ch => `<button class="kch" data-a="lkey" data-t="${id}" data-v="${ch}" aria-label="${esc(t('kins', { l: ch }))}">${ch}</button>`).join('')}${hintAct ? `<button class="kch kh" data-a="${hintAct}" data-t="${id}">💡 ${esc(t('hint'))}</button>` : ''}</div>`;
}
/** la pista: lo bien escrito hasta el primer error, más la letra siguiente */
function hintFor(input, tx) {
  const a = alts(tx)[0], v = String(input || ''); let i = 0;
  while (i < v.length && i < a.length && fold(v[i]) === fold(a[i]) && (v[i].toLowerCase() === a[i].toLowerCase() || !/[^\x00-\x7f]/.test(a[i]))) i++;
  return a.slice(0, Math.min(a.length, i + 1));
}
/* huecos de letras: pintar y elegir */
function lettersHTML(e, fb, pre) {
  const n = e.got.length, ph = e.segs.map((sg, i) => esc(sg) + (i < e.blanks.length ? `<span class="lb${i < n ? ' fill' : i === n && !fb ? ' cur' : ''}${fb && i < n && e.got[i] !== e.blanks[i].a ? ' bad' : ''}">${i < n ? esc(e.got[i]) : '＿'}</span>` : '')).join('');
  const b = e.blanks[n];
  return `<div class="lphr" aria-live="polite">${ph}</div>${!fb && b ? `<div class="toks lopts">${b.opts.map((o, i) => `<button class="tok" data-a="${pre}let" data-i="${i}">${esc(o)}</button>`).join('')}</div>` : ''}${!fb && n ? `<button class="btn g sm" data-a="${pre}letun">↩︎ ${esc(t('undo'))}</button>` : ''}`;
}
const lettersAns = e => e.segs.map((sg, i) => sg + (i < e.got.length ? e.got[i] : '')).join('');
/* frases visibles, agrupadas por unidad (se recalcula solo si cambia lo oculto o el curso) */
/* sello de lo oculto: cantidad y fecha más nueva, del estudiante y del tutor. Antes era solo la cantidad: al volver a
   estudiar una frase (o al ocultar una que ya tenía entrada) la cantidad no cambiaba y quedaba la lista vieja */
const stampOf = o => { let n = 0, m = 0; for (const k in (o || {})) { n++; const t = (o[k] && o[k].t) || 0; if (t > m) m = t; } return n + '.' + m; };
const hidStamp = c => stampOf(cs(c).hid) + '/' + stampOf((tutorFiles(c).edits || {}).hid);
const LVM = {};
function liveIdx(c) {
  const K = C(c), key = hidStamp(c);
  if (LVM[c] && LVM[c].K === K && LVM[c].key === key) return LVM[c];
  const all = live(c), by = {}; all.forEach(k => { const u = K.items[k].u; (by[u] = by[u] || []).push(k); });
  return (LVM[c] = { K, key, all, by });
}
function distract(c, k, field, n) {
  const it = item(c, k), val = field(it), L = liveIdx(c), same = (L.by[it.u] || []).filter(x => x !== k);
  const pick = [], seen = new Set([val]);
  const tryAdd = x => { if (x === k) return; const v = field(item(c, x)); if (v && !seen.has(v)) { seen.add(v); pick.push(v); } };
  for (const x of shuffle(same)) { tryAdd(x); if (pick.length >= n) break; }
  for (let i = 0; pick.length < n && i < 60; i++) tryAdd(L.all[Math.floor(Math.random() * L.all.length)]);   // si la unidad no alcanza, al azar del curso
  return shuffle(pick.concat([val]));
}
const buildable = tx => !/\//.test(tx) && tx.split(/\s+/).length >= 3 && tx.split(/\s+/).length <= 9;
function exercise(c, k, round) {
  const it = item(c, k), au = hasAudio(c, k), g = x => gloss(c, x), tx = x => x.tx;
  if (round === 1) {
    if (au && Math.random() < 0.4) return { type: 'listen', k, ans: g(it), opts: distract(c, k, g, 3) };
    return { type: 'mean', k, ans: g(it), opts: distract(c, k, g, 3) };
  }
  const kinds = ['say'];
  if (buildable(it.tx)) kinds.push('build', 'build');
  if (it.tx.split(/\s+/).length <= 4) kinds.push('write');
  if (au && it.tx.split(/\s+/).length <= 6) kinds.push('dict');
  let type = kinds[Math.floor(Math.random() * kinds.length)];
  if (wmode(c) === 'easy' && type === 'write') { const f = it.tx.split(/\s+/).length >= 2 && fillEx(c, k); if (f) return f; const q = lettersQ(c, it.tx); if (q.blanks.length) return Object.assign({ type: 'letters', k, ans: alts(it.tx)[0] }, q); type = 'say'; }
  if (wmode(c) === 'easy' && type === 'dict') {
    if (buildable(it.tx)) { const toks = alts(it.tx)[0].split(/\s+/); return { type: 'dictb', k, ans: it.tx, toks: shuffle(toks), pick: [] }; }
    const q = lettersQ(c, it.tx); if (q.blanks.length) return Object.assign({ type: 'dictl', k, ans: alts(it.tx)[0] }, q);
    return { type: 'listen', k, ans: gloss(c, it), opts: distract(c, k, x => gloss(c, x), 3) };
  }
  if (type === 'say') return { type, k, ans: it.tx, opts: distract(c, k, tx, 3) };
  if (type === 'build') { const toks = alts(it.tx)[0].split(/\s+/); const extra = distract(c, k, x => (x.tx.split(/\s+/)[0] || ''), 2).filter(w => toks.indexOf(w) < 0).slice(0, 2); return { type, k, ans: it.tx, toks: shuffle(toks.concat(extra)), pick: [] }; }
  return { type, k, ans: it.tx };
}
function startLesson(c, id) {
  const l = lessons(c).find(x => x.id === id); if (!l) return;
  stopAudio();
  if (l.kind === 'game') {
    const g = window.Games && Games.unitGame(c, l.u); LV.sheet = null;
    if (g) { Games.start(c, g, l.u, l.id); return; }
    cs(c).les[l.id] = { d: X.today(), t: Date.now(), n: 1, kind: 'game' }; X.save(); X.render(); return;   // unidad sin juego posible: se da por hecha
  }
  if (l.kind === 'dialog') {
    /* con las ediciones del tutor (y del estudiante) y sin las líneas que el tutor ocultó o eliminó. Antes salía el texto
       original: Aarón cambió «Andrés» por «Karolina» y grabó así, pero Karolina seguía leyendo «Andrés» con su voz diciendo otra cosa */
    const lines = liveLines(c, l).map(k => item(c, k)).filter(Boolean);
    if (!lines.length) { cs(c).les[l.id] = { d: X.today(), t: Date.now(), n: 1, kind: 'dialog' }; LV.sheet = null; X.save(); X.render(); return; }   // diálogo sin líneas: se da por hecho
    LV.sess = { kind: 'dialog', c, id, lines, i: 0, shown: false, xp: 0, ok: 0, tot: 0, wasOn: activeToday(), t0: Date.now() };
  } else {
    let its = l.items.filter(k => hidOf(c, k) === 0);
    if (l.kind === 'review') {   // repaso de unidad: primero lo más débil
      const cards = cs(c).cards; its = shuffle(its).sort((a, b) => ((cards[a] || {}).b || 0) - ((cards[b] || {}).b || 0)).slice(0, UNIT_REV);
    }
    const steps = [];
    its.forEach(k => { if (!cs(c).cards[k] && l.kind === 'learn') steps.push({ type: 'intro', k }); });
    shuffle(its).forEach(k => steps.push(exercise(c, k, 1)));
    shuffle(its).forEach(k => steps.push(exercise(c, k, 2)));
    LV.sess = { kind: l.kind, c, id, steps, i: 0, res: {}, miss: {}, xp: 0, ok: 0, tot: 0, fb: null, items: its, wasOn: activeToday(), t0: Date.now() };
  }
  LV.sheet = null; X.render(); after();
}
function startReview(c, list, label) {
  stopAudio();
  const ks = (list || dueList(c)).slice(0, label === 'fav' ? FAV_MAX : SIZE_REVIEW);
  if (!ks.length) return;
  LV.sess = { kind: 'cards', c, id: label || 'rev', ks, i: 0, shown: false, xp: 0, ok: 0, tot: 0, again: {}, wasOn: activeToday(), t0: Date.now() };
  LV.sheet = null; X.render(); after();
}
function cur() { const s = LV.sess; return s && s.steps ? s.steps[s.i] : null; }
/* respuesta a un ejercicio (la misma función para los toques y para las pruebas) */
function answer(v) {
  const s = LV.sess, e = cur(); if (!s || !e || s.fb) return;
  let r = 0;
  if (e.type === 'mean' || e.type === 'listen' || e.type === 'say' || e.type === 'fill') r = v === e.ans ? 2 : 0;
  else r = checkText(v, e.ans, s.c);
  s.tot++; s.fb = { ok: r > 0, acc: r === 1, phon: r === 3, v };
  if (r > 0) { if (!s.miss[e.k + e.type] && !e.hint) { s.ok++; s.xp += XP.ok; addXP(XP.ok); } logToday().v++; s.res[e.k] = s.res[e.k] == null ? true : s.res[e.k]; }
  else { s.res[e.k] = false; const m = s.miss[e.k + e.type] = (s.miss[e.k + e.type] || 0) + 1; if (m <= 2) s.steps.push(Object.assign({}, e, { pick: [], pickI: [], used: {}, got: [], draft: '', hint: false, opts: e.opts && shuffle(e.opts.slice()), toks: e.toks && shuffle(e.toks.slice()) }));   /* vuelve al final como nuevo: todas las fichas libres */ logToday().v++; }
  s.fbIn = true; X.saveQuiet(); X.render(); s.fbIn = false;   /* fbIn: la animación de la respuesta corre una sola vez, aunque luego se repinte */
  if (window.SFX) SFX.play(r > 0 ? 'ok' : 'bad');
  after();
}
function nextStep() {
  const s = LV.sess; if (!s) return;
  s.fb = null; s.i++;
  if (s.i >= s.steps.length) return finish();
  X.render(); after();
}
function finish() {
  const s = LV.sess, c = s.c, d = X.today();
  let extra = {};
  if (s.kind === 'learn' || s.kind === 'review') {
    s.items.forEach(k => grade(c, k, s.res[k] === false ? 0 : 1));
    const perfect = s.items.length > 0 && s.items.every(k => s.res[k] !== false);
    let bonus = s.kind === 'learn' ? XP.lesson : XP.review; if (perfect) bonus += XP.perfect;
    addXP(bonus); s.xp += bonus; s.perfect = perfect; extra.perfect = perfect && s.kind === 'learn';
  } else if (s.kind === 'dialog') { addXP(XP.dialog); s.xp += XP.dialog; }
  else if (s.kind === 'cards') { addXP(XP.review); s.xp += XP.review; cs(c).les._rev = { d, t: Date.now(), kind: 'cards' }; }
  if (s.kind !== 'cards') { const prev = cs(c).les[s.id] || {}; cs(c).les[s.id] = { d, t: Date.now(), n: (prev.n || 0) + 1, kind: s.kind, best: Math.max(prev.best || 0, s.tot ? Math.round(100 * s.ok / s.tot) : 100) }; }
  checkFreeze(); s.ach = checkAch(c, extra);
  s.stkUp = !s.wasOn && activeToday();   /* primera actividad del día: la racha crece → pantalla de celebración */
  s.end = true; s.secs = Math.max(1, Math.round((Date.now() - (s.t0 || Date.now())) / 1000)); X.save(); X.syncNow();
  s.fx = true; X.render(); s.fx = false;
  if (window.SFX) { SFX.play('done'); if (s.perfect || (s.ach && s.ach.length)) SFX.play('ach', 0.6); }
  if (window.VFX) { VFX.confetti(); VFX.countUp(document.getElementById('sumxpn')); }
}
function cardStep(g) {
  const s = LV.sess, k = s.ks[s.i]; if (!s.shown) return;
  grade(s.c, k, g); s.tot++; addXP(XP.ok); s.xp += XP.ok; logToday().v++; if (g > 0) s.ok++;
  if (window.SFX) SFX.play('tap');
  if (g === 0 && !s.again[k]) { s.again[k] = 1; s.ks.push(k); }
  s.i++; s.shown = false; X.saveQuiet();
  if (s.i >= s.ks.length) return finish();
  X.render(); after();
}
function dialogStep() {
  const s = LV.sess, ln = s.lines[s.i]; if (!ln) return;
  const mine = ME_SPK[s.c].indexOf(ln.w) >= 0;
  if (mine && !s.shown) { s.shown = true; s.tot++; s.ok++; X.render(); play(s.c, ln.k); return; }
  s.i++; s.shown = false; logToday().v++;
  if (s.i >= s.lines.length) return finish();
  X.render(); after();
}
async function playDialog(c, keys) {
  if (LV.dl) { LV.dl = false; stopAudio(); X.render(); return; }
  LV.dl = true; X.render();
  for (const k of keys) {
    if (!LV.dl) break;
    if (!hasAudio(c, k)) continue;
    const ok = await play(c, k); if (!ok) continue;
    await new Promise(r => { const done = () => { AU.removeEventListener('ended', done); r(); }; AU.addEventListener('ended', done); setTimeout(done, 20000); });
    await new Promise(r => setTimeout(r, 350));
  }
  LV.dl = false; X.render();
}
/* después de pintar: suena la palabra de los ejercicios de escuchar y de la ficha */
function after() {
  const s = LV.sess; if (!s || s.end) return;
  setTimeout(() => {
    if (LV.sess !== s) return;
    if (s.steps) { const e = cur(); if (!e) return; if (!s.fb && (e.type === 'listen' || e.type === 'dict' || e.type === 'dictb' || e.type === 'dictl' || e.type === 'intro' || e.type === 'mean')) play(s.c, e.k);
      const inp = $('#ans'); if (inp) inp.focus(); }
    else if (s.kind === 'cards') play(s.c, s.ks[s.i]);
    else if (s.kind === 'dialog') { const ln = s.lines[s.i]; if (ln && ME_SPK[s.c].indexOf(ln.w) < 0) play(s.c, ln.k); }
  }, 60);
}

/* ------------------------------------------------------------ dibujo */
const pic = (c, it, cls) => {
  const u = window.PBSync && PBSync.img(c).url(it.k); if (u) return `<img class="${cls || 'pic'} photo" src="${u}" alt="">`;
  const p = it.p; if (!p) return '';
  if (/^[0-9a-f]{4,}/.test(p)) return `<img class="${cls || 'pic'}" src="e/${p}.svg" alt="" loading="lazy">`;
  if (p[0] === '#') return `<span class="${cls || 'pic'} tile">${esc(p.slice(1))}</span>`;
  const m = p.match(/^([dm])(\d+)$/); if (m) return `<span class="${cls || 'pic'} tile">${m[1] === 'd' ? ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'][m[2] - 1] : ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][m[2] - 1]}</span>`;
  return '';
};
const playBtns = (c, k) => hasAudio(c, k)
  ? `<span class="pbtns"><button class="btn s sm pl" data-a="lplay" data-c="${c}" data-k="${esc(k)}" aria-label="${esc(t('listen'))}">🔊</button><button class="btn s sm pl" data-a="lplay" data-c="${c}" data-k="${esc(k)}" data-slow="1" aria-label="${esc(t('slow'))}">🐢</button></span>`
  : `<span class="tag nv">${esc(t('noVoice'))}</span>`;
const voiceTag = (c, k) => { const s = voiceSrc(c, k); return !s ? '' : s.kind === 'tutor' ? `<span class="tag tv">🎙️ ${esc(t('tutorVoice', { n: tutorName(c) }))}</span>` : `<span class="tag gv">🤖 ${esc(t('genVoice'))}</span>`; };
function ring(x, g) {
  const p = Math.min(1, x / g), r = 30, L = 2 * Math.PI * r;
  return `<svg class="hring" viewBox="0 0 74 74" aria-hidden="true"><circle cx="37" cy="37" r="${r}" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="8"/><circle cx="37" cy="37" r="${r}" fill="none" stroke="#ffd447" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(L * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 37 37)"/><text x="37" y="42" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${Math.round(p * 100)}%</text></svg>`;
}
function unitName(c, u) { return u[X.lang()] || u.es; }

function pathHTML(c) {
  const K = C(c), w = where(c), x = xpOn(X.today()), g = goal(), s = streak(), f = X.S().frz || {}, xm = xmasOn();
  const hero = `<div class="card hero learn${xm ? ' xm' : ''}">${xm ? '<div class="snow"></div>' : ''}<div class="row">${ring(x, g)}<div style="flex:1">
    <h2>${esc(xm ? t('xmHello') : t('goal'))}</h2><div class="big">${esc(t('xpToday', { x, g }))}</div>
    <button class="hstk${activeToday() ? ' on' : s ? ' risk' : ''}" data-a="lstreak" id="hstk"><span class="hf" aria-hidden="true">🔥</span><b>${s}</b><span>${esc(activeToday() ? t('streakN', { n: s }) : s ? t('stkRisk', { n: s }) : t('stkZero'))}</span><span class="hfz">🛡️ ${f.n || 0}</span></button></div></div>
    <button class="btn w mt" data-a="lstart" data-id="${esc(w.l.id)}" id="lgo">${esc(t('start'))} · ${esc(unitName(c, w.u))} · ${esc(lessonLabel(w.l))}</button></div>`;
  const fd = fday(c), fdh = fd ? `<div class="card fday"><h2>${esc(t('fDay'))}</h2><button class="wrow" data-a="lword" data-k="${esc(fd.k)}">${pic(c, fd)}<span class="wt"><b lang="${K.target}">${esc(fd.tx)}</b><small>${esc(gloss(c, fd))}</small></span></button>${playBtns(c, fd.k)}</div>` : '';
  const sec = K.sections.map(se => `<h3 class="sech">${esc(se[X.lang()] || se.es)}</h3>` + se.units.map(uk => unitCard(c, K.units.find(u => u.k === uk), w)).join('')).join('');
  return hero + (xm && c === 'tico' ? xmCard(c) : '') + (xm && c === 'pl' ? xmCard(c) : '') + fdh + `<div class="card"><h2>${esc(t('curUnit'))}</h2><b>${esc(unitName(c, w.u))}</b> · ${esc(t('level', { n: w.level }))} · ${esc(t('unitPct', { p: w.pct }))}<div class="bar"><i style="width:${w.pct}%"></i></div></div>` + sec;
}
function lessonLabel(l) { return l.kind === 'dialog' ? t('dialog') : l.kind === 'review' ? t('unitRev') : l.kind === 'game' ? t('game') : t('lesson', { n: l.n }); }
function unitCard(c, u, w) {
  const pct = unitPct(c, u), open = LV.open === undefined ? w.u.k === u.k : LV.open === u.k;   /* sin elegir: abierta la unidad actual; luego, la que toques (y se puede cerrar) */
  const nodes = !open ? '' : u.levels.map(lv => `<div class="lvl"><div class="lvh">${esc(lv.review ? t('unitRev') : t('level', { n: lv.n }))}</div><div class="nodes">${lv.lessons.map((l, i) => {
    const L = Object.assign({ u: u.k, lv: lv.n }, l), d = lessonDone(c, L), o = lessonOpen(c, L), here = w.l.id === l.id;
    const ic = l.kind === 'dialog' ? '💬' : l.kind === 'review' ? '🏆' : l.kind === 'game' ? '🎮' : d ? '✓' : String(l.n);
    return `<button class="node${d ? ' done' : ''}${here ? ' here' : ''}${o ? '' : ' lock'}${LV.justDone === l.id ? ' justdone' : ''} k-${l.kind}" data-a="lles" data-id="${esc(l.id)}" style="--o:${(i % 2) * 34}px" aria-label="${esc(lessonLabel(L))}${d ? ' · ' + esc(t('done')) : o ? '' : ' · ' + esc(t('locked'))}">${o || d ? ic : '🔒'}</button>`;
  }).join('')}</div></div>`).join('');
  return `<div class="card unit${open ? ' open' : ''}" id="u-${esc(u.k)}"><button class="uhd" data-a="lunit" data-k="${esc(u.k)}">${u.ic ? `<img class="uic" src="e/${u.ic}.svg" alt="" loading="lazy">` : ''}<span class="ut"><b>${esc(unitName(c, u))}</b><small>${esc(t('items', { n: u.n }))}${u.dl.length ? ' · ' + esc(t('dlLines', { n: u.dl.length })) : ''}</small></span><span class="up">${pct}%</span></button>
   <div class="bar"><i style="width:${pct}%"></i></div>${open ? `<div class="path">${nodes}</div>` : ''}</div>`;
}
const FMEMO = {};
function fday(c) {
  const v0 = window.PBSync && PBSync.voice(c), key = X.today() + ':' + (v0 ? v0.count() : 0) + ':' + hidStamp(c), K = C(c);
  if (FMEMO[c] && FMEMO[c].key === key && FMEMO[c].K === K) return FMEMO[c].v && item(c, FMEMO[c].v.k);
  const v = fday0(c); FMEMO[c] = { key, K, v }; return v;
}
function fday0(c) {
  const ks = live(c); if (!ks.length) return null;
  const v = window.PBSync && PBSync.voice(c), pref = ks.filter(k => v && v.has(k) && voiceSrc(c, k) && voiceSrc(c, k).kind === 'tutor');
  const pool = pref.length ? pref : ks; return item(c, pool[(X.today() * 7) % pool.length]);
}
function xmCard(c) {
  /* la frase tica de la tradición, con las correcciones del tutor (y nada si la eliminó). Antes, en el curso de polaco se
     mostraba el texto original aunque el tutor la hubiera cambiado o eliminado (lo encontró test_f18 el 10 de diciembre) */
  const p = XMAS[xmIdx()], ui = X.lang(), tk = p.cr.k && C('tico') && C('tico').items[p.cr.k] && hidOf('tico', p.cr.k) === 0 ? item('tico', p.cr.k) : null, ce = c === 'tico' ? tk : null;
  const crName = ce ? `<button class="linkbtn" data-a="lword" data-k="${esc(ce.k)}"><b>${esc(ce.tx)}</b></button>` : `<b>${esc(p.cr.w || (tk || {}).tx || '')}</b>`;
  return `<div class="card xm-card"><div class="xm-hd"><h2>🎄 ${esc(t('xmT'))}</h2><span class="xm-cd">${esc(xmCount())}</span></div><p class="small" style="margin:0 0 10px">${esc(t('xmSub'))}</p>
  <div class="xm-pair"><div class="xm-side xcr"><span class="xm-fl">🇨🇷 Costa Rica</span>${crName}${ce ? playBtns('tico', ce.k) : ''}<p>${esc(p.cr[ui])}</p></div>
  <div class="xm-side xpl"><span class="xm-fl">🇵🇱 Polska</span><b lang="pl">${esc(p.pl.w)}</b><p>${esc(p.pl[ui])}</p></div></div>
  <div class="xm-nav"><button class="btn g sm" data-a="lxm" data-v="-1" aria-label="${esc(t('xmPrev'))}">‹</button><span class="small">${xmIdx() + 1}/${XMAS.length}</span><button class="btn g sm" data-a="lxm" data-v="1" aria-label="${esc(t('xmNext'))}">›</button></div></div>`;
}
function reviewHTML(c) {
  const due = dueList(c), cards = cs(c).cards, b = [0, 0, 0, 0, 0, 0, 0];
  Object.keys(cards).forEach(k => { if (C(c).items[k] && hidOf(c, k) === 0) b[Math.min(6, cards[k].b || 0)]++; });
  const fresh = live(c).filter(k => !cards[k]).length;
  return `<div class="card"><h2>🔁 ${esc(t('rvTitle'))}</h2><div class="big2">${esc(due.length ? t('rvDue', { n: due.length }) : t('rvNone'))}</div>
    ${due.length ? `<button class="btn mt" data-a="lrev" id="rvgo">${esc(t('rvStart'))}</button>` : ''}</div>
   <div class="card"><h2>${esc(t('boxes'))}</h2><div class="boxes7">${[1, 2, 3, 4, 5].map(n => `<div class="bx"><b>${b[n]}</b><span>${esc(t('box', { n }))}</span></div>`).join('')}<div class="bx m"><b>${b[6]}</b><span>${esc(t('mastered'))}</span></div></div>
   <div class="small mt">${fresh} · ${esc(t('boxNew').toLowerCase())}</div></div>
   <div class="card"><h2>⭐ ${esc(t('fav'))}</h2><button class="btn s" data-a="ltab" data-k="fav">${esc(t('favRev'))}</button></div>${window.Games ? Games.listHTML(c) : ''}`;
}
function wrow(c, k) {
  const it = item(c, k), o = cs(c).cards[k], f = cs(c).fav[k] && cs(c).fav[k].f;
  return `<div class="wr"><button class="wrow" data-a="lword" data-k="${esc(k)}">${pic(c, it)}<span class="wt"><b lang="${C(c).target}">${esc(it.tx)}</b><small>${esc(gloss(c, it))}${gloss2(c, it) ? ' · ' + esc(gloss2(c, it)) : ''}</small></span>${o ? `<span class="bxs">${o.b >= 6 ? '🏆' : o.b}</span>` : ''}</button><button class="star${f ? ' on' : ''}" data-a="lfav" data-k="${esc(k)}" aria-label="${esc(t(f ? 'favOff' : 'favOn'))}">${f ? '★' : '☆'}</button></div>`;
}
function favList(c) {
  const q = fold(LV.fq), ks = favKeys(c);
  const fl = q ? ks.filter(k => { const it = item(c, k); return [it.tx, gloss(c, it), gloss2(c, it)].some(v => fold(v).includes(q)); }) : ks;
  return fl.length ? fl.map(k => wrow(c, k)).join('') : `<p class="small">${esc(ks.length ? t('noRes') : t('favEmpty'))}</p>`;
}
/* favoritas que se ven: sin las quitadas ni las que el tutor ocultó o eliminó (la lista, el número y el repaso usan lo mismo) */
const favKeys = c => Object.keys(cs(c).fav).filter(k => cs(c).fav[k].f && C(c).items[k] && hidOf(c, k) === 0);
function favHTML(c) {
  const n = favKeys(c).length;
  return `<div class="card"><h2>⭐ ${esc(t('fav'))} · ${n}</h2><p class="small">${esc(t('favSub'))}</p>${n ? `<button class="btn" data-a="lfavrev" id="favgo">${esc(t('favRev'))}</button>` : ''}</div>
   ${n > 8 ? `<input class="field" id="lfq" placeholder="${esc(t('search'))}" value="${esc(LV.fq)}" autocomplete="off">` : ''}<div class="card" id="lfres">${favList(c)}</div>`;
}
function wordsList(c) {
  const q = fold(LV.q), base = words(c).filter(k => LV.wf === 'hid' ? hidOf(c, k) === 1 : hidOf(c, k) === 0);
  const fl = q ? base.filter(k => { const it = item(c, k); return [it.tx, gloss(c, it), gloss2(c, it)].some(v => fold(v).includes(q)); }) : base;
  return (fl.length ? fl.slice(0, LV.wn).map(k => wrow(c, k)).join('') : `<p class="small">${esc(t('noRes'))}</p>`) + (fl.length > LV.wn ? `<button class="btn s sm mt" data-a="lmore">${esc(t('more'))} (${fl.length - LV.wn})</button>` : '');
}
function wordsHTML(c) {
  return `${LV.wf === 'hid' ? `<p class="small">${esc(t('hiddenSub'))}</p>` : ''}<input class="field" id="lq" placeholder="${esc(t('search'))}" value="${esc(LV.q)}" autocomplete="off"><div class="card" id="lwres">${wordsList(c)}</div>`;
}
function settingsHTML(c) {
  const g = goal(), xm = X.L().xmas || 'auto', v = PBSync.voice(c), ach = X.S().ach || {}, s = streak(), f = X.S().frz || {};
  const asks = (tutorFiles(c).asks || []).filter(q => q.by === X.me().id || !q.by);
  return `<div class="card"><h2>⚙️ ${esc(t('settings'))}</h2>
    <div class="srow"><div class="l">${esc(t('goalSet'))}</div><div class="seg">${GOALS.map(n => `<button class="${g === n ? 'on' : ''}" data-a="lgoal" data-v="${n}">${n}</button>`).join('')}</div></div>
    <div class="srow"><div class="l">✍️ ${esc(t('wSet'))}</div><div class="seg">${[['easy', t('wEasy')], ['type', t('wType')]].map(([k, l]) => `<button class="${wmode(c) === k ? 'on' : ''}" data-a="lwmode" data-v="${k}" aria-pressed="${wmode(c) === k}">${esc(l)}</button>`).join('')}</div></div><p class="small">${esc(t('wSub'))}</p>
    <div class="srow"><div class="l">🎄 ${esc(t('xmSet'))}</div><div class="seg">${[['auto', t('xmAuto')], ['on', t('xmOn')], ['off', t('xmOff')]].map(([k, l]) => `<button class="${xm === k ? 'on' : ''}" data-a="lxmset" data-v="${k}">${esc(l)}</button>`).join('')}</div></div>
    <div class="srow"><div class="l">🔥 ${esc(t('streakN', { n: s }))}</div><div class="small">🛡️ ${esc(t('frz', { n: f.n || 0 }))}</div></div><p class="small">${esc(t('frzSub'))}</p>
    <div class="srow"><div class="l">📥 ${esc(t('dlAll'))}</div><button class="btn s sm" style="width:auto" data-a="ldl" id="ldl">${esc(LV.dling ? t('dlOn') : t('dlAll'))}</button></div>
    <p class="small" id="ldls">${esc(t('dlAllSub', { n: v.localCount(), m: v.count() }))}</p></div>
   <div class="card"><h2>🏅 ${esc(t('ach'))}</h2><div class="achs">${ACH.map(a => `<span class="ach${ach[a] ? ' on' : ''}">${ach[a] ? '🏅' : '🔒'} ${esc(t('ach_' + a))}</span>`).join('')}</div></div>
   ${asks.length ? `<div class="card"><h2>💬 ${esc(t('asks'))}</h2>${asks.slice().reverse().map(q => { const it = item(c, q.k); return `<div class="askr"><b>${esc(it ? it.tx : q.k)}</b><div>${esc(q.q)}</div><div class="small">${q.a ? '↳ ' + esc(q.a) : esc(t('noAnswer'))}</div></div>`; }).join('')}</div>` : ''}
   <p class="small">${esc(t('keys'))}</p>`;
}
/* hoja de una frase */
function wordSheet(c, k) {
  const it = item(c, k), o = cs(c).cards[k], f = cs(c).fav[k] && cs(c).fav[k].f, h = hidOf(c, k), s = LV.sheet;
  if (!it) return '';
  if (s.mode === 'edit') {
    const fields = c === 'pl' ? [['tx', t('pol')], ['es', t('esp')], ['n', t('note')]] : [['tx', 'Tico'], ['neu', t('neu')], ['pl', t('pol')], ['n', t('note')]];
    return `<h3>✏️ ${esc(t('edit'))}</h3><p class="small">${esc(t('editSub'))}</p>${fields.map(([fk, l]) => `<label class="small">${esc(l)}</label><input class="field" id="le_${fk}" value="${esc(it[fk] || '')}">`).join('')}
      <div class="btns two mt"><button class="btn s" data-a="ledcancel">${esc(t('cancel'))}</button><button class="btn" data-a="ledsave">${esc(t('save'))}</button></div>${it._ed ? `<button class="btn g sm mt" data-a="ledreset">${esc(t('restore'))}</button>` : ''}`;
  }
  if (s.mode === 'chat') {   /* sin menú de compartir (PC): WhatsApp o copiar */
    const tx = alts(it.tx)[0];
    return `<h3>💬 ${esc(t('chat'))}</h3><p class="small">${esc(t('chatSub'))}</p><p class="wtx" lang="${C(c).target}">${esc(tx)}</p>
      <div class="btns two mt"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(tx)}" target="_blank" rel="noopener" id="lchatwa">WhatsApp</a><button class="btn s" data-a="lchatcopy" id="lchatcopy">📋 ${esc(t('copyW'))}</button></div>
      <p class="small mt">${esc(t('chatIg'))}</p><button class="btn g sm mt" data-a="ledcancel">← ${esc(t('back'))}</button>`;
  }
  if (s.mode === 'ask') {
    const tags = [c === 'tico' ? 'a_tico1' : 'a_pl1', 'a_tr', 'a_when', 'a_audio'];
    return `<h3>💬 ${esc(t('ask'))}</h3><p><b lang="${C(c).target}">${esc(it.tx)}</b></p><div class="tags">${tags.map(g => `<button class="tag sel${s.tag === g ? ' on' : ''}" data-a="lasktag" data-v="${g}">${esc(t(g))}</button>`).join('')}</div>
      <textarea class="field mt" id="laskq" rows="3" placeholder="${esc(t('askPh'))}">${esc(s.q || '')}</textarea>${s.err ? `<div class="fb bad mt small">${esc(s.err)}</div>` : ''}
      <div class="btns two mt"><button class="btn s" data-a="ledcancel">${esc(t('cancel'))}</button><button class="btn" data-a="lasksend" id="lasksend">${esc(t('askSend'))}</button></div>`;
  }
  const rows = [];
  if (c === 'pl') rows.push([t('esp'), it.es]); else { rows.push([t('neu'), it.neu]); rows.push([t('pol'), it.pl]); }
  if (it.ej) rows.push([t('example'), it.ej]);
  if (it.n) rows.push([t('note'), it.n]);
  if (it.r) rows.push([t('reg'), ((C(c).cfg.regs[it.r] || {})[X.lang()]) || it.r]);
  if (it.z) rows.push([t('zone'), it.z]);
  if (it.ipa) rows.push(['IPA', '[' + it.ipa + ']']);
  rows.push([t('status'), o ? t('stBox', { n: o.b, d: o.due <= X.today() ? t('rvNow') : o.due === X.today() + 1 ? t('rv1') : t('rvN', { n: o.due - X.today() }) }) : t('stNew')]);
  const asks = (tutorFiles(c).asks || []).filter(q => q.k === k);
  return `<div class="whd">${pic(c, it, 'bigpic')}<div><div class="wtx" lang="${C(c).target}">${esc(it.tx)}</div>${it._ed ? `<span class="tag">${esc(t('edited'))}</span>` : ''} ${voiceTag(c, k)}</div></div>
    <div class="mt">${playBtns(c, k)}</div>
    <div class="kvs mt">${rows.map(([a, b]) => `<div class="kvr"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>
    ${asks.length ? `<div class="mt">${asks.map(q => `<div class="askr"><div>${esc(q.q)}</div><div class="small">${q.a ? '↳ ' + esc(q.a) : esc(t('noAnswer'))}</div></div>`).join('')}</div>` : ''}
    <div class="btns two mt"><button class="btn s" data-a="lfav" data-k="${esc(k)}">${f ? '★ ' + esc(t('favOff')) : '☆ ' + esc(t('favOn'))}</button><button class="btn s" data-a="lchat" id="lchat">💬 ${esc(t('chat'))}</button></div>
    <div class="btns${h ? ' two' : ''} mt"><button class="btn s" data-a="ledit">✏️ ${esc(t('edit'))}</button>${h ? `<button class="btn s" data-a="lhide">${esc(t('unhide'))}</button>` : ''}</div>
    <button class="btn g sm mt bad" data-a="ldel">${esc(s.del ? t('delQ') : t('del'))}</button>`;
}

/* resumen de una lección, repaso, diálogo o juego: XP (cuenta desde 0 la primera vez), aciertos, tiempo y la meta del día */
const mmss = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
function sumHTML(s, title, act, extraStat) {
  const acc = s.tot ? Math.round(100 * s.ok / s.tot) : 100, nNew = s.steps ? s.steps.filter(x => x.type === 'intro').length : 0;
  const xt = xpOn(X.today()), g = goal(), met = xt >= g, p1 = Math.min(100, Math.round(100 * xt / g)), p0 = Math.min(100, Math.round(100 * Math.max(0, xt - (s.xp || 0)) / g));
  const st = [[t('statXp'), s.fx ? `<b id="sumxpn" data-count="${s.xp}" data-fmt="+{n}">+${s.xp}</b>` : `<b id="sumxpn">+${s.xp}</b>`, 'xp'], extraStat || [t('statAcc'), `<b>${acc} %</b>`, 'acc']];
  if (s.secs) st.push([t('statTime'), `<b>${mmss(s.secs)}</b>`, 'tm']);
  return `<div class="lsum${s.fx ? ' enter' : ''}"><div class="sumic">${s.perfect ? '🌟' : s.icon || '🎉'}</div><h2>${esc(title)}</h2>
      <div class="stats">${st.map(([l, v, k]) => `<div class="stat ${k}"><span>${esc(l)}</span>${v}</div>`).join('')}</div>
      ${s.perfect ? `<p class="perf"><b>${esc(t('perfect'))}</b></p>` : ''}
      <div class="goalbox${met ? ' met' : ''}" id="goalbox"><div class="gl">${esc(met ? t('goalDone') : t('goalLeft', { n: g - xt }))}</div><div class="bar"><i style="width:${s.fx ? p0 : p1}%"${s.fx && p0 !== p1 ? ` data-grow="${p1}"` : ''}></i></div>
        <div class="small">${esc(t('xpToday', { x: xt, g }))}${s.stkUp ? '' : ' · 🔥 ' + esc(t('streakN', { n: streak() }))}${nNew ? ' · ' + esc(t('sumNew', { n: nNew })) : ''}</div></div>
      <button class="btn mt" data-a="${act}" id="${act}">${esc(t('cont'))}</button></div>`;
}
/* sesión en pantalla */
function sessHTML() {
  const s = LV.sess, c = s.c, K = C(c);
  const total = s.steps ? s.steps.length : s.ks ? s.ks.length : s.lines.length, done = s.end ? total : s.i;
  const pct = Math.round(100 * done / Math.max(1, total)), p0 = s.pct0 != null ? s.pct0 : pct, bump = s.xp > (s.xp0 || 0); s.pct0 = pct; s.xp0 = s.xp;   /* la barra crece desde donde estaba y el +XP salta al sumar */
  const top = `<div class="shd"><button class="btn g sm x" data-a="lquit" aria-label="${esc(t('close'))}">✕</button><div class="bar big" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(t('progress'))}"><i style="width:${p0}%"${p0 !== pct ? ` data-grow="${pct}"` : ''}></i></div><span class="sxp${bump ? ' bump' : ''}">+${s.xp}</span></div>`;
  if (s.end && s.stkShow) return streakView('end');
  if (s.end) {
    return top + sumHTML(s, s.kind === 'cards' ? t('sumRev') : s.kind === 'dialog' ? t('sumDl') : t('sumTitle'), 'lend');
  }
  if (s.kind === 'cards') {
    const k = s.ks[s.i], it = item(c, k);
    return top + `<div class="lx flash">${pic(c, it, 'bigpic')}<div class="wtx" lang="${K.target}">${esc(it.tx)}</div>${playBtns(c, k)}
      ${s.shown ? `<div class="ans"><b>${esc(gloss(c, it))}</b>${gloss2(c, it) ? `<div>${esc(gloss2(c, it))}</div>` : ''}${it.n ? `<div class="small">${esc(it.n)}</div>` : ''}</div>
      <div class="grades"><button class="btn bad" data-a="lgrade" data-g="0">${esc(t('rvAgain'))}<small>${esc(nextIn(c, k, 0))}</small></button><button class="btn" data-a="lgrade" data-g="1">${esc(t('rvGood'))}<small>${esc(nextIn(c, k, 1))}</small></button><button class="btn s" data-a="lgrade" data-g="2">${esc(t('rvEasy'))}<small>${esc(nextIn(c, k, 2))}</small></button></div>`
      : `<button class="btn mt" data-a="lshow" id="lshow">${esc(t('rvShow'))}</button>`}</div>`;
  }
  if (s.kind === 'dialog') {
    const shown = s.lines.slice(0, s.i + 1);
    const rows = shown.map((ln, j) => { const mine = ME_SPK[c].indexOf(ln.w) >= 0, hidden = j === s.i && mine && !s.shown;
      return `<div class="dln${mine ? ' me' : ''}"><span class="who">${esc(ln.w || '·')}</span>${hidden ? `<div class="bub"><i>${esc(t('rpSay'))}</i><div class="small">${esc(gloss(c, ln))}</div></div>` : `<div class="bub"><b lang="${K.target}">${esc(ln.tx)}</b><div class="small">${esc(gloss(c, ln))}</div></div>`}${!hidden && hasAudio(c, ln.k) ? `<button class="btn g sm pl" data-a="lplay" data-c="${c}" data-k="${esc(ln.k)}">🔊</button>` : ''}</div>`; }).join('');
    const ln = s.lines[s.i], mine = ME_SPK[c].indexOf(ln.w) >= 0;
    return top + `<div class="lx"><h3>💬 ${esc(t('rolePlay'))}</h3><div class="dlns">${rows}</div>
      <button class="btn mt" data-a="ldstep" id="ldstep">${esc(mine && !s.shown ? t('rpShow') : t('rpNext'))}</button>
      ${s.i === 0 ? `<button class="btn s sm mt" data-a="lplaydl" data-id="${esc(s.id)}">▶ ${esc(LV.dl ? t('close') : t('playDl'))}</button>` : ''}</div>`;
  }
  const e = cur(), it = item(c, e.k), fb = s.fb;
  let body = '';
  if (e.type === 'intro') {
    body = `<div class="tagnew">✨ ${esc(t('newItem'))}</div>${pic(c, it, 'bigpic')}<div class="wtx" lang="${K.target}">${esc(it.tx)}</div>${it.ipa ? `<div class="small">[${esc(it.ipa)}]</div>` : ''}${playBtns(c, e.k)}
      <div class="ans"><b>${esc(gloss(c, it))}</b>${gloss2(c, it) ? `<div>${esc(gloss2(c, it))}</div>` : ''}${it.n ? `<div class="small">${esc(it.n)}</div>` : ''}${it.ej ? `<div class="small"><i>${esc(it.ej)}</i></div>` : ''}</div>
      <p class="small">${esc(t('introTip'))}</p><button class="btn mt" data-a="lnext" id="lnext">${esc(t('gotIt'))}</button>`;
    return top + `<div class="lx">${body}</div>`;
  }
  const q = { mean: 'qMean', listen: 'qListen', say: 'qSay', write: 'qWrite', dict: 'qDict', build: 'qBuild', fill: 'qFill', letters: 'qLetters', dictb: 'qDictB', dictl: 'qDictL' }[e.type];
  let prompt = '';
  if (e.type === 'mean') prompt = `${pic(c, it, 'bigpic')}<div class="wtx" lang="${K.target}">${esc(it.tx)}</div>${hasAudio(c, e.k) ? playBtns(c, e.k) : ''}`;
  else if (e.type === 'listen' || e.type === 'dict' || e.type === 'dictb' || e.type === 'dictl') prompt = `<button class="bigplay" data-a="lplay" data-c="${c}" data-k="${esc(e.k)}" aria-label="${esc(t('listen'))}">🔊</button><button class="btn g sm" data-a="lplay" data-c="${c}" data-k="${esc(e.k)}" data-slow="1">🐢 ${esc(t('slow'))}</button>`;
  else prompt = `${pic(c, it, 'bigpic')}<div class="wtx">${esc(gloss(c, it))}</div>${gloss2(c, it) ? `<div class="small">${esc(gloss2(c, it))}</div>` : ''}${e.type === 'fill' ? `<div class="wtx fillph" lang="${K.target}">${esc(e.show)}</div>` : ''}`;
  let ctl = '';
  if (e.opts) ctl = `<div class="opts">${e.opts.map((o, i) => `<button class="opt${fb ? (o === e.ans ? ' ok' + (s.fbIn ? ' pop' : '') : o === fb.v ? ' bad' + (s.fbIn ? ' shake' : '') : '') : ''}" data-a="lpick" data-i="${i}" ${fb ? 'disabled' : ''}><span class="kn">${i + 1}</span>${esc(o)}</button>`).join('')}</div>`;
  else if (e.type === 'letters' || e.type === 'dictl') ctl = lettersHTML(e, fb, 'l');
  else if (e.type === 'build' || e.type === 'dictb') ctl = `<div class="built${fb && !fb.ok && s.fbIn ? ' shake' : ''}" id="built">${e.pick.map((w, i) => `<button class="tok on" data-a="ltokun" data-i="${i}" ${fb ? 'disabled' : ''}>${esc(w)}</button>`).join('') || '&nbsp;'}</div>
      <div class="toks">${e.toks.map((w, i) => `<button class="tok" data-a="ltok" data-i="${i}" ${fb || e.used && e.used[i] ? 'disabled' : ''}>${esc(w)}</button>`).join('')}</div>${fb ? '' : `<button class="btn mt" data-a="lbuild" id="lcheck">${esc(t('check'))}</button>`}`;
  else ctl = `<input class="field${fb && !fb.ok && s.fbIn ? ' shake' : ''}" id="ans" lang="${K.target}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('typeHere'))}" ${fb ? 'disabled' : ''} value="${esc(fb ? fb.v : (e.draft || ''))}">${fb ? '' : typeBar(c, 'ans', 'lhint')}${fb ? '' : `<div class="btns two mt"><button class="btn s" data-a="lskip">${esc(t('skip'))}</button><button class="btn" data-a="lcheck" id="lcheck">${esc(t('check'))}</button></div>`}`;
  const fbh = fb ? `<div class="fbk ${fb.ok ? 'ok' : 'bad'}${s.fbIn ? ' enter' : ''}" role="status" aria-live="polite"><b>${esc(fb.ok ? (fb.phon ? t('phon') : fb.acc ? t('accent') : t('right')) : t('wrong'))}</b>${!fb.ok || fb.acc || fb.phon || e.type === 'fill' || e.type === 'letters' || e.type === 'dictl' || e.type === 'say' || e.type === 'mean' || e.type === 'listen' ? `<div>${esc(t('answer'))}: <b lang="${K.target}">${esc(e.type === 'mean' || e.type === 'listen' ? e.ans + ' — ' + it.tx : alts(e.ans)[0])}</b></div>` : ''}<button class="btn mt" data-a="lnext" id="lnext">${esc(t('cont'))}</button></div>` : '';
  return top + `<div class="lx"><h3>${esc(t(q))}</h3><div class="prompt">${prompt}</div>${ctl}${fbh}</div>`;
}

/* ------------------------------------------------------------ vista y navegación */
const TABS = ['path', 'review', 'words', 'social', 'profile'];
const ICON = {
  path: '<svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 000-6H9a3 3 0 010-6h6.5"/></svg>',
  review: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 5v6h-6"/></svg>',
  fav: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  words: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  social: '<svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c.8-3 3-5 6-5s5.2 2 6 5M14 15.5c.6-.3 1.3-.5 2-.5 3 0 5.2 2 6 5"/></svg>'
};
const segWords = () => `<div class="seg mb"><button class="${LV.tab === 'words' && LV.wf === 'all' ? 'on' : ''}" data-a="lwf" data-v="all">${esc(t('all'))}</button><button class="${LV.tab === 'fav' ? 'on' : ''}" data-a="ltab" data-k="fav">⭐ ${esc(t('fav'))}</button>${LV.wf === 'hid' || words(LV.c).some(k => hidOf(LV.c, k) === 1) ? `<button class="${LV.tab === 'words' && LV.wf === 'hid' ? 'on' : ''}" data-a="lwf" data-v="hid">${esc(t('hidden'))}</button>` : ''}</div>`;
function html(c, profileHTML) {
  DONE = new Map(); try { return html0(c, profileHTML); } finally { DONE = null; }
}
/* las hojas (confirmar salir, frase, lección, racha): también durante una lección o un juego */
function sheetOf(c) {
  let sheet = '';
  if (LV.sheet) {
    let b = '';
    if (LV.sheet.k === 'word') b = safe(() => wordSheet(c, LV.sheet.w));
    else if (LV.sheet.k === 'les') { const l = lessons(c).find(x => x.id === LV.sheet.id), u = C(c).units.find(x => x.k === l.u), o = lessonOpen(c, l), d = lessonDone(c, l);
      const lk = liveLines(c, l);
      b = `<h3>${esc(unitName(c, u))} · ${esc(lessonLabel(l))}</h3><p class="small">${esc(t('level', { n: l.lv }))} · ${lk.length} ${esc(l.kind === 'dialog' ? t('dlLines', { n: '' }).replace(/[:\s]+$/, '') : t('items', { n: '' }).replace(/[:\s]+$/, ''))}</p>
        <div class="minis">${lk.slice(0, 8).map(k => { const it = item(c, k); return it ? `<span class="mini">${esc(it.tx)}</span>` : ''; }).join('')}</div>
        ${o ? `<button class="btn mt" data-a="lstart" data-id="${esc(l.id)}" id="lstart">${esc(d ? t('again') : t('start'))}</button>` : `<p class="small mt">🔒 ${esc(t('locked'))}</p>`}`; }
    else if (LV.sheet.k === 'stk') b = streakView('sheet');
    else if (LV.sheet.k === 'quit') b = `<h3>${esc(t('quit'))}</h3><p class="small">${esc(t('quitSub'))}</p><div class="btns two"><button class="btn s" data-a="lclose">${esc(t('keep'))}</button><button class="btn bad" data-a="lquityes">${esc(t('quitYes'))}</button></div>`;
    /* la hoja de la racha y la de «¿Salir de la lección?» ya traen sus botones: sin el «Cerrar» de abajo (salían repetidos) */
    sheet = `<div class="ov" data-a="lclose" id="ov"><div class="sheet" data-stop="1"><div class="grab"></div>${b}${LV.sheet.k === 'stk' || LV.sheet.k === 'quit' ? '' : `<button class="btn g sm mt2" data-a="lclose">${esc(t('close'))}</button>`}</div></div>`;
  }
  return sheet;
}
function html0(c, profileHTML) {
  LV.c = c;
  if (window.Games && Games.on(c)) return { main: `<main id="main" class="sess">${safe(Games.html)}</main>`, nav: '', sheet: sheetOf(c) };
  if (LV.sess && LV.sess.c === c) return { main: `<main id="main" class="sess">${safe(sessHTML)}</main>`, nav: '', sheet: sheetOf(c) };
  if (LV.sess) LV.sess = null;
  if (TABS.indexOf(LV.tab) < 0 && LV.tab !== 'fav') LV.tab = 'path';
  const body = LV.tab === 'profile' ? profileHTML() + safe(() => settingsHTML(c)) : LV.tab === 'social' ? safe(() => window.Social ? Social.html(c) : '')
    : safe(() => (LV.tab === 'fav' || LV.tab === 'words' ? segWords() : '') + ({ path: pathHTML, review: reviewHTML, fav: favHTML, words: wordsHTML })[LV.tab](c));
  const badge = window.Social ? Social.badge() : 0;
  const nav = `<nav>${TABS.map(k => `<button class="${LV.tab === k || (k === 'words' && LV.tab === 'fav') ? 'on' : ''}" data-a="ltab" data-k="${k}">${ICON[k]}<span>${esc(t(k))}${k === 'social' && badge ? ` <em class="badge">${badge}</em>` : ''}</span></button>`).join('')}</nav>`;
  return { main: `<main id="main">${body}</main>`, nav, sheet: sheetOf(c) };
}
function safe(fn) { try { return fn(); } catch (e) { console.warn(e); return `<div class="card"><p>${esc(t('err'))}</p></div>`; } }

const A = {
  ltab: d => { LV.tab = d.k; LV.sheet = null; X.render(); },
  lunit: d => { const cur = LV.open === undefined ? where(LV.c).u.k : LV.open; LV.open = cur === d.k ? null : d.k; X.render(); },
  lles: d => { LV.sheet = { k: 'les', id: d.id }; X.render(); },
  lstart: d => startLesson(LV.c, d.id),
  lrev: () => startReview(LV.c),
  lfavrev: () => { const c = LV.c, cards = cs(c).cards, d = X.today(); const ks = Object.keys(cs(c).fav).filter(k => cs(c).fav[k].f && C(c).items[k] && hidOf(c, k) === 0)
    .sort((a, b) => ((cards[a] || {}).due == null ? -1 : cards[a].due <= d ? 0 : 1) - ((cards[b] || {}).due == null ? -1 : cards[b].due <= d ? 0 : 1)); startReview(c, ks, 'fav'); },
  lplay: d => play(d.c, d.k, !!d.slow),
  lplaydl: d => { const l = lessons(LV.c).find(x => x.id === d.id); if (l) playDialog(LV.c, liveLines(LV.c, l)); },
  lword: d => { LV.sheet = { k: 'word', w: d.k }; X.render(); },
  lclose: () => { if (LV.sheet && LV.sheet.k === 'quit') { LV.sheet = null; X.render(); return; } LV.sheet = null; X.render(); },
  lfav: d => { const o = cs(LV.c), was = !!(o.fav[d.k] && o.fav[d.k].f); o.fav[d.k] = { f: !was, t: Date.now() }; checkAch(LV.c); X.save();
    if (LV.tab === 'fav' && !LV.sheet) { const r = $('#lfres'); if (r) { r.innerHTML = favList(LV.c); return; } }
    if (LV.tab === 'words' && !LV.sheet) { const r = $('#lwres'); if (r) { r.innerHTML = wordsList(LV.c); return; } }
    X.render(); },
  lmore: () => { LV.wn += 120; const r = $('#lwres'); if (r) r.innerHTML = wordsList(LV.c); },
  lwf: d => { LV.tab = 'words'; LV.wf = d.v === 'hid' ? 'hid' : 'all'; LV.wn = 40; X.render(); },
  ledit: () => { LV.sheet.mode = 'edit'; X.render(); },
  ledcancel: () => { LV.sheet.mode = null; X.render(); },
  ledsave: () => { const c = LV.c, k = LV.sheet.w, it = item(c, k), ch = {};
    if (!(($('#le_tx') || {}).value || '').trim()) { X.toast(t('edEmpty')); const i = $('#le_tx'); if (i) i.focus(); return; }
    /* solo lo que cambió respecto a lo que se veía; guardar sin cambios no crea ni borra nada */
    (c === 'pl' ? ['tx', 'es', 'n'] : ['tx', 'neu', 'pl', 'n']).forEach(f => { const v = (($('#le_' + f) || {}).value || '').trim(); if (v !== (it[f] || '')) ch[f] = v; });
    if (Object.keys(ch).length) { cs(c).ed[k] = withFields(c, cs(c).ed[k], ch, Date.now(), X.me().id); X.save(); }
    LV.sheet.mode = null; X.render(); X.toast(t('saved')); },
  ledreset: () => { const c = LV.c; cs(c).ed[LV.sheet.w] = { reset: true, t: Date.now(), by: X.me().id }; LV.sheet.mode = null; X.save(); X.render(); X.toast(t('restored')); },
  lhide: () => { const c = LV.c, k = LV.sheet.w, h = hidOf(c, k); cs(c).hid[k] = { h: !h, t: Date.now(), by: X.me().id }; X.save(); LV.sheet = null; X.render(); X.toast(t(h ? 'unhidToast' : 'hidToast')); },
  ldel: () => { const s = LV.sheet; if (!s.del) { s.del = true; X.render(); return; } const c = LV.c; cs(c).hid[s.w] = { h: true, x: true, t: Date.now(), by: X.me().id }; delete cs(c).cards[s.w]; X.save(); LV.sheet = null; X.render(); X.toast(t('delToast')); },
  /* preguntar por chat: el menú de compartir del teléfono (WhatsApp, Instagram…) con solo la palabra */
  lchat: async () => { const c = LV.c, text = alts(item(c, LV.sheet.w).tx)[0];
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    LV.sheet.mode = 'chat'; X.render(); },
  lchatcopy: async () => { const text = alts(item(LV.c, LV.sheet.w).tx)[0]; try { await navigator.clipboard.writeText(text); } catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) {} ta.remove(); } X.toast(t('copiedW')); },
  lask: () => { LV.sheet.mode = 'ask'; LV.sheet.q = ''; LV.sheet.tag = ''; X.render(); const q = $('#laskq'); if (q) q.focus(); },
  lasktag: d => { const s = LV.sheet; s.q = (($('#laskq') || {}).value || ''); s.tag = s.tag === d.v ? '' : d.v; X.render(); },
  lasksend: async () => {
    const s = LV.sheet, c = LV.c; let q = (($('#laskq') || {}).value || '').trim(); if (!q && !s.tag) { X.toast(t('askEmpty')); const i = $('#laskq'); if (i) i.focus(); return; }
    if (s.tag) q = t(s.tag) + (q ? ' — ' + q : '');
    const b = $('#lasksend'); if (b) b.disabled = true;
    try { await PBSync.ask(c, s.w, q, X.dev()); s.mode = null; X.render(); X.toast(t('askSent')); }
    catch (e) { s.err = e.message === 'offline' || e.message === 'nosync' ? t('askNeedSync') : X.err(e.message); s.q = q; X.render(); }
  },
  lpick: d => { const e = cur(); if (e && e.opts) answer(e.opts[Number(d.i)]); },
  lcheck: () => { const v = ($('#ans') || {}).value || ''; if (v.trim()) answer(v); },
  lskip: () => answer('\u0000'),
  ltok: d => { const e = cur(); if (!e || LV.sess.fb) return; e.used = e.used || {}; const i = Number(d.i); if (e.used[i]) return; e.used[i] = true; e.pick.push(e.toks[i]); e.pickI = (e.pickI || []).concat(i); X.render(); },
  ltokun: d => { const e = cur(); if (!e || LV.sess.fb) return; const i = Number(d.i); const ti = e.pickI[i]; e.pick.splice(i, 1); e.pickI.splice(i, 1); delete e.used[ti]; X.render(); },
  lbuild: () => { const e = cur(); if (e && e.pick.length) answer(e.pick.join(' ')); },
  llet: d => { const e = cur(); if (!e || !e.blanks || LV.sess.fb) return; const b = e.blanks[e.got.length]; if (!b) return; e.got.push(b.opts[Number(d.i)]); if (e.got.length === e.blanks.length) answer(lettersAns(e)); else X.render(); },
  lletun: () => { const e = cur(); if (!e || !e.got || LV.sess.fb) return; e.got.pop(); X.render(); },
  lkey: d => { const i = document.getElementById(d.t); if (!i || i.disabled) return; const a = i.selectionStart == null ? i.value.length : i.selectionStart, b = i.selectionEnd == null ? a : i.selectionEnd; i.value = i.value.slice(0, a) + d.v + i.value.slice(b); i.focus(); try { i.setSelectionRange(a + d.v.length, a + d.v.length); } catch (x) {} i.dispatchEvent(new Event('input', { bubbles: true })); },
  lhint: d => { const e = cur(), i = document.getElementById(d.t || 'ans'); if (!e || !i || LV.sess.fb) return; e.hint = true; i.value = hintFor(i.value, e.ans); e.draft = i.value; i.focus(); },
  lwmode: d => { const L = X.L(); L.wmode = L.wmode || {}; L.wmode[LV.c || 'pl'] = d.v === 'type' ? 'type' : 'easy'; X.saveL(); X.render(); },
  lnext: () => nextStep(),
  lshow: () => { LV.sess.shown = true; X.render(); },
  lgrade: d => cardStep(Number(d.g)),
  ldstep: () => dialogStep(),
  lquit: () => { if (LV.sess && LV.sess.end) return A.lend(); LV.sheet = { k: 'quit' }; X.render(); },
  lquityes: () => { stopAudio(); LV.dl = false; LV.sess = null; LV.sheet = null; X.save(); X.render(); },
  lend: () => { const s = LV.sess; if (s && s.end && s.stkUp && !s.stkShow) { s.stkShow = true; X.render(); buzz(); if (window.SFX) SFX.play('streak'); const b = $('#lstreakok'); if (b) b.focus(); return; } LV.justDone = s && s.end ? s.id : null; LV.sess = null; LV.sheet = null; X.render(); LV.justDone = null; },   /* al volver a la ruta, la lección recién hecha da un saltito */
  lstreak: () => { LV.sheet = { k: 'stk' }; X.render(); },
  lgoal: d => { const S = X.S(); S.cfg = S.cfg || {}; S.cfg.goal = Number(d.v); S.cfgT = Date.now(); X.save(); X.render(); },
  lxmset: d => { X.L().xmas = ['on', 'off'].indexOf(d.v) >= 0 ? d.v : 'auto'; X.saveL(); X.render(); },
  lxm: d => { LV.xp = (LV.xp || 0) + Number(d.v); X.render(); },
  ldl: async () => {
    const c = LV.c; if (LV.dling) return; LV.dling = true; X.render();
    try {
      await PBSync.downloadAll(c, true);
      if (c === 'pl') { const ks = Object.keys(C('pl').items); for (let i = 0; i < ks.length; i += 8) await Promise.all(ks.slice(i, i + 8).map(k => fetch('a/pl/' + k + '.mp3').catch(() => null))); }
      X.toast(t('dlDone'));
    } finally { LV.dling = false; X.render(); }
  }
};
/* teclado: 1–4 elegir, Enter continuar, Espacio escuchar */
function key(ev) {
  if (window.Games && Games.GV.g) return Games.key(ev);
  const s = LV.sess; if (!s || s.end && ev.key !== 'Enter') return false;
  const tg = ev.target, typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA');
  if (ev.key === 'Enter') {
    if (s.end) { A.lend(); return true; }
    if (s.steps) { if (s.fb || (cur() && cur().type === 'intro')) { nextStep(); return true; } if (typing && tg.id === 'ans') { A.lcheck(); return true; } if (cur() && cur().type === 'build') { A.lbuild(); return true; } }
    if (s.kind === 'cards' && !s.shown) { A.lshow(); return true; }
    if (s.kind === 'dialog') { dialogStep(); return true; }
    return false;
  }
  if (typing) return false;
  if (/^[1-4]$/.test(ev.key)) {
    if (s.steps && cur() && cur().opts && !s.fb) { answer(cur().opts[Number(ev.key) - 1]); return true; }
    if (s.kind === 'cards' && s.shown && Number(ev.key) <= 3) { cardStep(Number(ev.key) - 1); return true; }
  }
  if (ev.key === ' ') { const k = s.steps ? (cur() || {}).k : s.ks ? s.ks[s.i] : s.lines[s.i].k; if (k) play(s.c, k); return true; }
  return false;
}
function input(ev) {
  if (ev.target.id === 'lq') { LV.q = ev.target.value; LV.wn = 40; const r = $('#lwres'); if (r) r.innerHTML = wordsList(LV.c); return true; }
  if (ev.target.id === 'lfq') { LV.fq = ev.target.value; const r = $('#lfres'); if (r) r.innerHTML = favList(LV.c); return true; }
  if (ev.target.id === 'ans') { const e = cur(); if (e) e.draft = ev.target.value; return true; }
  return false;
}
/* resumen que ve el otro (se suma a summary.json) */
function extra() {
  const ls = X.myLearn(); if (!ls.length || !window.COURSES) return {};
  const c = ls[0].c; if (!C(c)) return {};
  const w = where(c), d = X.today(), wk = isoWeek(d), mon = d - weekday(d), A = allLog(), g = goal();
  const met = [], pmet = []; let xpw = 0, pxpw = 0;
  for (let i = 0; i < 7; i++) { const x = (A[mon + i] || {}).xp || 0, y = (A[mon - 7 + i] || {}).xp || 0; met.push(mon + i <= d && x >= g); pmet.push(y >= g); if (mon + i <= d) xpw += x; pxpw += y; }
  return { course: c, unit: w.u.k, unitName: w.u.es, unitNamePl: w.u.pl, level: w.level, pct: w.pct, lid: w.l.id, lname: lessonLabel(w.l), frz: (X.S().frz || {}).n || 0,
    goal: g, wk, met, xpw, pwk: isoWeek(d - 7), pmet, pxpw, rev: dueList(c).length };
}
/* pruebas: respuesta correcta del paso actual y recorrido completo de una lección con las mismas funciones de la interfaz */
function correct() { const e = cur(); return e ? e.ans : null; }
/* lección jugada sola (pruebas): sin sonidos ni confeti */
function autoplay(c, id, mistakes) { return window.SFX && SFX.quiet ? SFX.quiet(() => autoplay0(c, id, mistakes)) : autoplay0(c, id, mistakes); }
function autoplay0(c, id, mistakes) {
  const l = lessons(c).find(x => x.id === id);
  if (l && l.kind === 'game') { startLesson(c, id); const r = window.Games && Games.GV.g ? Games.autoplay() : { end: true }; if (window.Games) Games.exit(); return { end: r.end, xp: 0, ok: r.ok || 0, tot: 0, steps: 1, types: ['game:' + (r.kind || 'ninguno')] }; }
  startLesson(c, id); let guard = 0; const s = LV.sess;
  while (LV.sess === s && !s.end && guard++ < 500) {
    if (s.kind === 'dialog') { dialogStep(); continue; }
    const e = cur(); if (e.type === 'intro') { nextStep(); continue; }
    const wrong = mistakes && !s.miss[e.k + e.type] && Math.random() < mistakes;
    answer(wrong ? '\u0000' : (e.type === 'build' ? alts(e.ans)[0] : e.ans)); nextStep();
  }
  return { end: s.end, xp: s.xp, ok: s.ok, tot: s.tot, steps: s.steps ? s.steps.length : s.lines.length, types: s.steps ? s.steps.map(x => x.type) : [] };
}
window.LearnCourse = C;
window.Learn = {
  init(ctx) { X = ctx; checkFreeze(); },
  twinVoice, sumHTML, mmss, hidStamp, stampOf, live, liveIdx, withFields, edPart,
  streakView, streakChip, activeToday, bestStreak, buzz,
  wmode, lettersQ, lettersHTML, lettersAns, typeBar, hintFor, misspell, soundsLike, plKey, esKey, t,
  html, A, key, input, extra, isoWeek, weekday, allLog, addXP, cs, lessonLabel, save: () => X.save(), inSession: () => !!LV.sess, LV, lessons, lessonDone, lessonOpen, where, streak, checkFreeze, dueList, grade, item, hidOf, voiceSrc, hasAudio, checkText, exercise, startLesson, startReview, answer, nextStep, correct, autoplay, cardStep, xpOn, goal, XMAS, xmasOn, t, play, stop: stopAudio,
  reset() { stopAudio(); if (window.Games && Games.abort) Games.abort(); LV.sess = null; LV.sheet = null; LV.tab = 'path'; LV.q = ''; LV.fq = ''; LV.wn = 40; LV.wf = 'all'; }
};
})();
