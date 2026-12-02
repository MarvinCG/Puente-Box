"""Importa el contenido base de Polski Box y Tico Box a Puente Box. SOLO LECTURA sobre los repos de origen.

Uso:  python3 tools/import_content.py <ruta a Polski-Box> <ruta a Tico-Box>

Lee  Polski-Box/web/data.js (UNITS, WORDS), web/e/*.svg, web/a/*.mp3, web/audio.json
     Tico-Box/web/data.js   (SITS, ENTRIES), web/e/*.svg
Escribe (solo dentro de Puente Box):
     tools/src/pl.json, tools/src/tico.json   contenido normalizado, con las claves originales
     tools/audio-pl.json                      texto de cada audio generado del curso polaco (para Piper en CI)
     web/e/*.svg                              los emojis que usa el contenido
     web/a/pl/*.mp3                           audios generados del curso polaco (voz generada permitida solo en este curso)
Después corre tools/prep.py para generar web/data-pl.js y web/data-tico.js con la ruta por niveles.

Claves estables (no cambian nunca; son las mismas de las apps de origen, así se importan voz, progreso y ediciones):
  polaco: palabras y frases w### (WORDS[i] → w%03d), líneas de diálogo c<unidad 2 dígitos><línea>
  tico:   entradas e<ID>, líneas de diálogo d<situación>_<posición>
  ID completo de un ítem: <curso>:<clave>, por ejemplo pl:w002 o tico:e19."""
import json, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read_js(path, names):
    s = open(path, encoding='utf-8').read(); out = {}
    for n in names:
        m = re.search(r'window\.' + n + r'\s*=\s*(.*?);\s*(?:\n|$)(?=window\.|\s*$)', s, re.S)
        if not m: raise SystemExit(f'No encontré window.{n} en {path}')
        out[n] = json.loads(m.group(1))
    return out


def head(repo):
    try: return subprocess.run(['git', '-C', repo, 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    except Exception: return ''


def copy_emoji(src_repo, code, used):
    if not code or code in used or not re.fullmatch(r'[0-9a-f]{4,6}(-[0-9a-f]{2,6})*', code): return   # «#30», «d1», «m1»: fichas dibujadas por la app
    f = os.path.join(src_repo, 'web', 'e', code + '.svg')
    if os.path.exists(f): shutil.copy(f, os.path.join(ROOT, 'web', 'e', code + '.svg')); used.add(code)
    else: raise SystemExit(f'Falta el emoji {code} en {src_repo}')


def polski(repo, used):
    d = read_js(os.path.join(repo, 'web', 'data.js'), ['UNITS', 'WORDS'])
    U, W = d['UNITS'], d['WORDS']
    units, items = [], {}
    for ui, u in enumerate(U):
        if u.get('tch'): continue
        copy_emoji(repo, u.get('ic'), used)
        dl = []
        for c in u.get('ctx', []):
            k = c['a']; dl.append(k)
            items[k] = {'k': k, 'u': u['id'], 't': 'd', 'w': c.get('w', ''), 'tx': c['pl'], 'es': c['es']}
        units.append({'k': u['id'], 'es': u['es'], 'pl': u['pl'], 'ic': u.get('ic', ''), 'sit': 1 if u.get('sit') else 0,
                      'ds': u.get('ds', ''), 'dl': dl})
    for w in W:
        k = 'w%03d' % w['i']
        assert w.get('a', k) == k, (k, w.get('a'))
        it = {'k': k, 'u': U[w['u']]['id'], 't': 'w', 'tx': w['pl'], 'es': w['es'], 'ipa': w.get('ipa', '')}
        if w.get('ne'): it['n'] = w['ne']
        if w.get('r'): it['r'] = w['r']
        if w.get('p'): it['p'] = w['p']; copy_emoji(repo, w['p'], used)
        items[k] = it
    order = [k for u in units for k in [i['k'] for i in items.values() if i['u'] == u['k'] and i['t'] == 'w']]
    return {'c': 'pl', 'units': units, 'items': items, 'n_words': len(W), 'n_lines': sum(len(u['dl']) for u in units), 'order': order}


def tico(repo, used):
    d = read_js(os.path.join(repo, 'web', 'data.js'), ['SITS', 'ENTRIES'])
    S, E = d['SITS'], d['ENTRIES']
    units, items = [], {}
    for si, s in enumerate(S):
        copy_emoji(repo, s.get('ic'), used)
        dl = []
        for ln in s.get('dl', []):
            k = ln['vk']; dl.append(k)
            it = {'k': k, 'u': s['k'], 't': 'd', 'w': ln.get('w', ''), 'tx': ln['tx'], 'neu': ln.get('ne', ''), 'pl': ln.get('pl', '')}
            if ln.get('u'): it['ref'] = ['e%d' % i for i in ln['u']]
            items[k] = it
        units.append({'k': s['k'], 'es': s['es'], 'pl': s['pl'], 'ic': s.get('ic', ''), 'sit': 1, 'ds': s.get('ds', ''), 'dp': s.get('dp', ''), 'dl': dl})
    for e in E:
        k = e['vk']; assert k == 'e%d' % e['i'], k
        it = {'k': k, 'u': S[e['s']]['k'], 't': 'w', 'tx': e['tx'], 'neu': e.get('ne', ''), 'pl': e.get('pl', ''), 'r': e.get('r', 'N')}
        for a, b in (('ej', 'ej'), ('nc', 'n'), ('z', 'z'), ('p', 'p')):
            if e.get(a): it[b] = e[a]
        if it.get('p'): copy_emoji(repo, it['p'], used)
        items[k] = it
    return {'c': 'tico', 'units': units, 'items': items, 'n_words': len(E), 'n_lines': sum(len(u['dl']) for u in units)}


def main():
    if len(sys.argv) != 3: raise SystemExit(__doc__)
    pb, tb = sys.argv[1], sys.argv[2]
    os.makedirs(os.path.join(ROOT, 'tools', 'src'), exist_ok=True)
    edir = os.path.join(ROOT, 'web', 'e'); shutil.rmtree(edir, ignore_errors=True); os.makedirs(edir)
    used = set()
    P = polski(pb, used); P['src'] = {'repo': 'MarvinCG/Polski-Box', 'sha': head(pb)}
    T = tico(tb, used); T['src'] = {'repo': 'MarvinCG/Tico-Box', 'sha': head(tb)}
    for code in ('1f9d1-200d-1f3eb', '1f4dd'): copy_emoji(tb, code, used)   # unidad «De tu tutor» y emoji por defecto de sus frases
    P.pop('order')
    for name, data in (('pl', P), ('tico', T)):
        json.dump(data, open(os.path.join(ROOT, 'tools', 'src', name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # audios generados del curso polaco: los de Polski Box (eSpeak); CI los reemplaza por Piper si puede
    audio = json.load(open(os.path.join(pb, 'web', 'audio.json'), encoding='utf-8'))
    keys = [k for k in P['items']]
    missing = [k for k in keys if k not in audio or not os.path.exists(os.path.join(pb, 'web', 'a', k + '.mp3'))]
    if missing: raise SystemExit(f'Faltan audios generados: {missing[:10]}')
    adir = os.path.join(ROOT, 'web', 'a', 'pl'); shutil.rmtree(adir, ignore_errors=True); os.makedirs(adir)
    for k in keys: shutil.copy(os.path.join(pb, 'web', 'a', k + '.mp3'), os.path.join(adir, k + '.mp3'))
    json.dump({k: audio[k] for k in keys}, open(os.path.join(ROOT, 'tools', 'audio-pl.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(f"polaco: {len(P['units'])} unidades, {P['n_words']} palabras y frases, {P['n_lines']} líneas de diálogo, {len(keys)} audios generados")
    print(f"tico:   {len(T['units'])} situaciones, {T['n_words']} frases publicadas, {T['n_lines']} líneas de diálogo")
    print(f"emojis: {len(used)}")


if __name__ == '__main__':
    main()
