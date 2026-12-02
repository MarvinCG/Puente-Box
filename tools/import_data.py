"""Importa los datos de Polski Box y Tico Box al repo de datos de Puente Box. SOLO LECTURA sobre los repos de origen.

Uso:  python3 tools/import_data.py <polski-box-data> <tico-box-data> <puente-box-data> [--informe ARCHIVO.md]

Las tres rutas son clones locales. Este script solo escribe dentro de <puente-box-data>; el commit y el push los
hace quien lo corre. Se puede correr las veces que haga falta: el resultado es el mismo (fusiona por clave y por fecha).

Qué se importa y a dónde:
  Polski Box (curso pl: aprende Aarón, enseña Karolina)
    progress.json  → users/aaron/progress.json  courses.pl (tarjetas, ocultas y ediciones de Aarón), logs por dispositivo
                     courses/pl/edits.json      (ocultas y ediciones de la profesora: by = 't')
    voice.json + voice/*.mp3 → courses/pl/voice.json + voice/*.mp3   (voz de Karolina)
    words.json     → courses/pl/words.json      (frases que agregó la profesora, claves t<n>)
    img.json + img/*.jpg, asks.json → courses/pl/…  (si existen)
  Tico Box (curso tico: aprende Karolina, enseña Aarón)
    progress.json  → users/karolina/progress.json courses.tico (tarjetas, favoritas, ocultas y ediciones de ella), logs
                     courses/tico/edits.json    (ocultas y ediciones del tutor)
    voice.json + voice/*.mp3 → courses/tico/…   (voz de Aarón)
    asks.json      → courses/tico/asks.json     (preguntas y respuestas)
    words.json, img.json + img/*.jpg → courses/tico/…  (si existen)

Claves: las mismas de las apps de origen (pl: w###, c####, t<n>; tico: e<ID>, d<situación>_<n>, t<n>).
Tarjetas de Polski Box: la clave numérica i pasa a w%03d (o t<n> si i ≥ 5000).
Tarjetas de Tico Box: la clave numérica i pasa a e<i> (o t<n> si i ≥ 5000)."""
import json, os, re, shutil, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CB = 5000
TZ = {'pl': -6, 'tico': 1}   # zona de quien aprende cada curso (Costa Rica / Polonia), para pasar timestamps a días
INT = [0, 1, 2, 4, 8, 16, 32]   # intervalos del repaso de Tico Box (cajas 0–6)
okKey = lambda k: bool(re.fullmatch(r'[A-Za-z0-9_-]{1,40}', k or ''))


def jload(path, default=None):
    try: return json.load(open(path, encoding='utf-8'))
    except FileNotFoundError: return default


def jsave(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    s = json.dumps(data, ensure_ascii=False, indent=1)
    if os.path.exists(path) and open(path, encoding='utf-8').read() == s: return False
    open(path, 'w', encoding='utf-8').write(s); return True


def head(repo):
    try: return subprocess.run(['git', '-C', repo, 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    except Exception: return ''


tOf = lambda x: (x or {}).get('t', 0) if isinstance(x, dict) else 0
def last_wins(a, b):
    o = dict(a or {})
    for k, v in (b or {}).items():
        if k not in o or tOf(v) > tOf(o[k]): o[k] = v
    return o


def day_of(ts, c): return int((ts / 1000 + TZ[c] * 3600) // 86400)


def card_key(c, i):
    i = int(i)
    if i >= CB: return 't%d' % (i - CB)
    return ('w%03d' % i) if c == 'pl' else ('e%d' % i)


def map_card(c, v):
    """Tarjeta del motor unificado: {b: caja 0–6, due: día, r: repasos, l: último día, t, n1?, k?, ok?, x?}."""
    if c == 'pl':   # Polski Box: {b 1–6, d, s vistas, c aciertos, x fallos, l, t}
        o = {'b': v.get('b', 0), 'due': v.get('d', 0), 'r': v.get('s', 0), 'l': v.get('l', 0), 't': v.get('t', 0)}
        if 'c' in v: o['ok'] = v['c']
        if 'x' in v: o['x'] = v['x']
        return o
    o = {k: v[k] for k in ('b', 'due', 'r', 'l', 't', 'n1', 'k') if k in v}
    if 'b' not in o and v.get('k'):   # «La sé» de antes del repaso espaciado: caja 3, como hoy en Tico Box
        d = day_of(v.get('t', 0), c); o.update(b=3, due=d + INT[3], l=d)
    return o


def course_files(src, dst, c, author, rep, items):
    """voz, fotos, frases del tutor y preguntas"""
    # voz
    sv = jload(os.path.join(src, 'voice.json'), {'v': 1, 'items': {}}) or {}
    dv_path = os.path.join(dst, 'courses', c, 'voice.json'); dv = jload(dv_path, {'v': 1, 'items': {}})
    dv.setdefault('items', {}); r = rep['voice'] = {'origen': len(sv.get('items', {})), 'importadas': 0, 'desactualizadas': [], 'sin_archivo': [], 'clave_invalida': [], 'fuera_del_contenido': []}
    for k, m in (sv.get('items') or {}).items():
        if not okKey(k): r['clave_invalida'].append(k); continue
        f = os.path.join(src, 'voice', k + '.mp3')
        if not os.path.exists(f): r['sin_archivo'].append(k); continue
        tx = m.get('tx', m.get('pl', ''))
        item = {'at': m.get('at', 0), 'tx': tx, 'by': author, 'src': 'importada'}
        cur = dv['items'].get(k)
        if not cur or cur.get('at', 0) <= item['at']:
            if not cur or cur.get('src') == 'importada':
                os.makedirs(os.path.join(dst, 'courses', c, 'voice'), exist_ok=True)
                shutil.copyfile(f, os.path.join(dst, 'courses', c, 'voice', k + '.mp3'))
                dv['items'][k] = item
        r['importadas'] += 1
        it = items.get(k)
        if not it and not k.startswith('t'): r['fuera_del_contenido'].append(k)
        elif it and tx and tx != it['tx']: r['desactualizadas'].append(k)
    jsave(dv_path, dv)
    # fotos
    si = jload(os.path.join(src, 'img.json'), None)
    rep['img'] = {'origen': len((si or {}).get('items', {})), 'importadas': 0, 'sin_archivo': []}
    if si:
        di_path = os.path.join(dst, 'courses', c, 'img.json'); di = jload(di_path, {'v': 1, 'items': {}}); di.setdefault('items', {})
        for k, m in si.get('items', {}).items():
            f = os.path.join(src, 'img', k + '.jpg')
            if not okKey(k) or not os.path.exists(f): rep['img']['sin_archivo'].append(k); continue
            if k not in di['items'] or di['items'][k].get('at', 0) <= m.get('at', 0):
                os.makedirs(os.path.join(dst, 'courses', c, 'img'), exist_ok=True)
                shutil.copyfile(f, os.path.join(dst, 'courses', c, 'img', k + '.jpg')); di['items'][k] = dict(m, src='importada')
            rep['img']['importadas'] += 1
        jsave(di_path, di)
    # frases del tutor: se conservan las posiciones (t<n>), también las borradas (del: true)
    sw = jload(os.path.join(src, 'words.json'), None)
    rep['words'] = {'origen': len((sw or {}).get('words', [])), 'importadas': 0}
    if sw is not None:
        dw_path = os.path.join(dst, 'courses', c, 'words.json'); dw = jload(dw_path, {'v': 1, 'words': []}); dw.setdefault('words', [])
        src_words = sw.get('words', [])
        if len(dw['words']) < len(src_words) or dw['words'][:len(src_words)] != src_words:
            if all(w.get('src') == 'importada' for w in dw['words'][len(src_words):]) or not dw['words']:
                dw['words'] = [dict(w, src='importada') for w in src_words] + dw['words'][len(src_words):]
        rep['words']['importadas'] = len(src_words)
        jsave(dw_path, dw)
    # preguntas
    sa = jload(os.path.join(src, 'asks.json'), None)
    rep['asks'] = {'origen': len((sa or {}).get('items', [])), 'importadas': 0}
    if sa:
        da_path = os.path.join(dst, 'courses', c, 'asks.json'); da = jload(da_path, {'v': 1, 'items': []}); da.setdefault('items', [])
        have = {q.get('id'): n for n, q in enumerate(da['items'])}
        for q in sa.get('items', []):
            q = dict(q, src='importada')
            if q.get('id') in have: da['items'][have[q['id']]] = q
            else: da['items'].append(q)
            rep['asks']['importadas'] += 1
        jsave(da_path, da)


def progress(src, dst, c, profile, rep, items):
    sp = jload(os.path.join(src, 'progress.json'), None)
    r = rep['progress'] = {'tarjetas_origen': 0, 'tarjetas': 0, 'descartadas_por_reinicio': 0, 'fuera_del_contenido': [],
                           'fav': 0, 'hid_estudiante': 0, 'ed_estudiante': 0, 'hid_tutor': 0, 'ed_tutor': 0, 'dispositivos': 0, 'dias_con_registro': 0, 'no_importado': []}
    if not sp: return
    up_path = os.path.join(dst, 'users', profile, 'progress.json')
    up = jload(up_path, None) or {'v': 1, 'p': profile, 'courses': {}, 'logs': {}, 'devs': {}, 'cfg': {}, 'cfgT': 0, 'resetAt': 0}
    cs = up.setdefault('courses', {}).setdefault(c, {})
    for k in ('cards', 'fav', 'hid', 'ed'): cs.setdefault(k, {})
    reset = sp.get('resetAt', 0) or 0
    cards = {}
    for i, v in (sp.get('cards') or {}).items():
        r['tarjetas_origen'] += 1
        if (v.get('t', 0) or 0) < reset: r['descartadas_por_reinicio'] += 1; continue
        k = card_key(c, i); cards[k] = map_card(c, v)
        if k not in items and not k.startswith('t'): r['fuera_del_contenido'].append(k)
    cs['cards'] = last_wins(cs['cards'], cards); r['tarjetas'] = len(cards)
    cs['fav'] = last_wins(cs['fav'], sp.get('fav') or {}); r['fav'] = len(sp.get('fav') or {})
    th, te = {}, {}
    for kind, tdict in (('hid', th), ('ed', te)):
        mine = {}
        for k, v in (sp.get(kind) or {}).items():
            if v.get('by') == 't': tdict[k] = v
            else: mine[k] = v
        cs[kind] = last_wins(cs[kind], mine)
        r[kind + '_estudiante'] = len(mine); r[kind + '_tutor'] = len(tdict)
    # ocultas y ediciones del tutor → courses/<c>/edits.json
    ep = os.path.join(dst, 'courses', c, 'edits.json'); ed = jload(ep, {'v': 1}) or {'v': 1}
    ed.pop('items', None) if not ed.get('items') else None
    ed['hid'] = last_wins(ed.get('hid'), th); ed['ed'] = last_wins(ed.get('ed'), te)
    jsave(ep, ed)
    # registros por dispositivo (los dispositivos viejos quedan solo como historial: no se suman a «devs»)
    logs = up.setdefault('logs', {})
    for dev, days in (sp.get('logs') or {}).items():
        cur = logs.setdefault(dev, {})
        for d, x in days.items():
            y = dict(x)
            if c == 'pl' and 'a' in y and 'v' not in y: y['v'] = y['a']   # Polski Box: a = respuestas del día
            prev = cur.get(d, {}); cur[d] = {kk: max(prev.get(kk, 0), y.get(kk, 0)) for kk in sorted(set(prev) | set(y))}
            r['dias_con_registro'] += 1
    r['dispositivos'] = len(sp.get('logs') or {})
    imp = up.setdefault('imp', {})
    old = {k: sp[k] for k in ('intro', 'q', 'qt', 'gb', 'cfg', 'seenT') if k in sp}
    imp[c] = {'from': os.path.basename(os.path.normpath(src)), 'sha': head(src), 'devs': sp.get('devs', {}), 'old': old, 'resetAt': reset}
    if old: r['no_importado'].append('guardado como referencia en imp.%s.old (lo usará la F2): %s' % (c, ', '.join(sorted(old))))
    jsave(up_path, up)


def main():
    a = sys.argv[1:]; out_md = None
    if '--informe' in a: i = a.index('--informe'); out_md = a[i + 1]; del a[i:i + 2]
    if len(a) != 3: raise SystemExit(__doc__)
    pdata, tdata, dst = a
    content = {c: json.load(open(os.path.join(ROOT, 'tools', 'src', c + '.json'), encoding='utf-8')) for c in ('pl', 'tico')}
    rep = {'fecha': time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime()), 'origen': {'polski-box-data': head(pdata), 'tico-box-data': head(tdata)}, 'pl': {}, 'tico': {}}
    progress(pdata, dst, 'pl', 'aaron', rep['pl'], content['pl']['items']); course_files(pdata, dst, 'pl', 'karolina', rep['pl'], content['pl']['items'])
    progress(tdata, dst, 'tico', 'karolina', rep['tico'], content['tico']['items']); course_files(tdata, dst, 'tico', 'aaron', rep['tico'], content['tico']['items'])
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    if out_md: open(out_md, 'w', encoding='utf-8').write(informe(rep, content))


def informe(rep, content):
    L = ['# Informe de importación (F1)', '', f'Fecha: {rep["fecha"]}. Origen (solo lectura): polski-box-data `{rep["origen"]["polski-box-data"][:7]}`, tico-box-data `{rep["origen"]["tico-box-data"][:7]}`; '
         f'Polski-Box `{content["pl"]["src"]["sha"][:7]}`, Tico-Box `{content["tico"]["src"]["sha"][:7]}`.', '']
    for c, name, who in (('pl', 'Curso polaco (Polski Box)', 'Aarón'), ('tico', 'Curso tico (Tico Box)', 'Karolina')):
        C, R = content[c], rep[c]; P = R['progress']; Vo = R['voice']
        L += [f'## {name}', '', '| Qué | Origen | Puente Box |', '|---|---|---|',
              f'| Unidades | {len(C["units"])} | {len(C["units"])} |',
              f'| Palabras y frases | {C["n_words"]} | {sum(1 for i in C["items"].values() if i["t"] == "w")} |',
              f'| Líneas de diálogo | {C["n_lines"]} | {sum(1 for i in C["items"].values() if i["t"] == "d")} |',
              f'| Grabaciones | {Vo["origen"]} | {Vo["importadas"]} |',
              f'| Fotos | {R["img"]["origen"]} | {R["img"]["importadas"]} |',
              f'| Frases del tutor | {R["words"]["origen"]} | {R["words"]["importadas"]} |',
              f'| Preguntas | {R["asks"]["origen"]} | {R["asks"]["importadas"]} |',
              f'| Tarjetas de repaso ({who}) | {P["tarjetas_origen"]} | {P["tarjetas"]} |',
              f'| Favoritas | {P["fav"]} | {P["fav"]} |',
              f'| Ocultas / ediciones del estudiante | {P["hid_estudiante"]} / {P["ed_estudiante"]} | {P["hid_estudiante"]} / {P["ed_estudiante"]} |',
              f'| Ocultas / ediciones del tutor | {P["hid_tutor"]} / {P["ed_tutor"]} | {P["hid_tutor"]} / {P["ed_tutor"]} |',
              f'| Dispositivos con registro (días) | {P["dispositivos"]} ({P["dias_con_registro"]}) | {P["dispositivos"]} ({P["dias_con_registro"]}) |', '']
        notes = []
        if P['descartadas_por_reinicio']: notes.append(f'{P["descartadas_por_reinicio"]} tarjetas no se importaron porque son anteriores al «Borrar todo el progreso» que se hizo en la app de origen (igual que allá).')
        if Vo['desactualizadas']: notes.append(f'{len(Vo["desactualizadas"])} grabaciones se hicieron con un texto distinto del actual ({", ".join(Vo["desactualizadas"])}): se importan y el panel del tutor las marcará como desactualizadas.')
        for k, why in (('sin_archivo', 'no tienen su MP3'), ('clave_invalida', 'tienen una clave inválida'), ('fuera_del_contenido', 'son de entradas que ya no están publicadas')):
            if Vo[k]: notes.append(f'{len(Vo[k])} grabaciones {why}: {", ".join(Vo[k])}.' + (' Se importan igual, por si se vuelven a publicar.' if k == 'fuera_del_contenido' else ''))
        if P['fuera_del_contenido']: notes.append(f'{len(P["fuera_del_contenido"])} tarjetas son de entradas que ya no están publicadas ({", ".join(P["fuera_del_contenido"])}): se importan igual.')
        notes += P['no_importado']
        if c == 'tico' and P['tarjetas']: notes.append('Las tarjetas «La sé» de Tico Box (sin caja) pasan a la caja 3 con su próximo repaso 4 días después, como hace hoy Tico Box.')
        if c == 'pl' and P['tarjetas']: notes.append('Las tarjetas de Polski Box conservan caja, fecha del próximo repaso, vistas, aciertos y fallos.')
        L += ['**Notas:**', ''] + [f'- {n}' for n in notes] + [''] if notes else ['Sin notas: todo se importó.', '']
    L += ['## Las apps originales', '', 'No se tocaron: los cuatro repos de origen se leyeron desde clones sin permiso de escritura y sin dirección de push.', '']
    return '\n'.join(L)


if __name__ == '__main__':
    main()
