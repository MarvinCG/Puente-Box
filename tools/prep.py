"""Genera web/data-pl.js y web/data-tico.js con la ruta por niveles, desde tools/src/<curso>.json.

Uso:  python3 tools/prep.py

Ruta de cada curso: secciones → unidades → niveles → lecciones.
  - Lecciones de aprender: hasta 6 ítems nuevos (unos 3–5 minutos con sus ejercicios); si sobran menos de 3, se suman a la anterior.
  - Niveles: 2 lecciones de aprender por nivel.
  - Último nivel de cada unidad, «Repaso de unidad»: la lección del diálogo (si la unidad tiene) y el repaso de toda la unidad.

Estabilidad: tools/route-<curso>.json guarda en qué lección quedó cada ítem. Al regenerar, nada se mueve:
  - los ítems nuevos van a lecciones nuevas al final de su unidad (las lecciones existentes no cambian);
  - si un ítem deja de publicarse, sale de su lección, pero el número de la lección queda reservado;
  - los IDs de lección (<curso>:<unidad>:<n>) nunca se reutilizan.
Si falta en el contenido un ítem que ya estaba publicado, se avisa (no es un error: puede haberse despublicado a propósito)."""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE, MIN, PER_LEVEL = 6, 3, 2

COURSE = {
  'pl': {
    'es': 'Polaco', 'pl': 'Polski', 'target': 'pl',
    'sections': [
      {'k': 'base', 'es': 'Polaco desde cero', 'pl': 'Polski od zera', 'units': lambda u: not u['sit']},
      {'k': 'sit', 'es': 'Situaciones', 'pl': 'Sytuacje', 'units': lambda u: u['sit']}],
    'cfg': {
      'voices': ['tutor', 'generated'],   # la voz de la profesora primero; donde no grabó, la voz generada
      'regs': {'F': {'es': 'formal', 'pl': 'formalnie'}, 'I': {'es': 'informal', 'pl': 'nieformalnie'}},
      'rules': ['Lo que la profesora aprobó no se cambia sin su revisión.',
                'Sin alcohol en las frases para hablar con el hermano de 16 años.']}},
  'tico': {
    'es': 'Español de Costa Rica', 'pl': 'Hiszpański z Kostaryki', 'target': 'es',
    'sections': [{'k': 'sit', 'es': 'Situaciones', 'pl': 'Sytuacje', 'units': lambda u: True}],
    'cfg': {
      'voices': ['tutor'],   # solo la voz de Aarón; nada de voz sintética
      'regs': {'F': {'es': 'formal', 'pl': 'formalny'}, 'N': {'es': 'neutral', 'pl': 'neutralny'},
               'I': {'es': 'informal', 'pl': 'nieformalny'}, 'C': {'es': 'coloquial', 'pl': 'potoczny'}},
      'rules': ['No inventar jerga: si hay duda, va «dudoso».', 'Sin contenido vulgar.', 'Solo se publica lo aprobado.']}}
}


def chunk(keys):
    out = [keys[i:i + SIZE] for i in range(0, len(keys), SIZE)]
    if len(out) > 1 and len(out[-1]) < MIN: rest = out.pop(); out[-1] = out[-1] + rest
    return out


def build(c, warn):
    src = json.load(open(os.path.join(ROOT, 'tools', 'src', c + '.json'), encoding='utf-8'))
    conf = COURSE[c]; items = src['items']
    lock_path = os.path.join(ROOT, 'tools', f'route-{c}.json')
    lock = json.load(open(lock_path, encoding='utf-8')) if os.path.exists(lock_path) else {'v': 1, 'units': {}}
    units = []
    for u in src['units']:
        words = [k for k, it in items.items() if it['u'] == u['k'] and it['t'] == 'w']
        if not words: continue   # unidad sin nada publicado: no se muestra
        ul = lock['units'].setdefault(u['k'], [])   # lista de lecciones; cada una, lista de claves
        placed = {k for les in ul for k in les}
        gone = [k for k in placed if k not in items]
        if gone: warn.append(f'{c}:{u["k"]}: {len(gone)} ítems ya no están publicados ({", ".join(sorted(gone)[:6])}…)')
        new = [k for k in words if k not in placed]
        if new: ul += chunk(new)   # las lecciones que ya existen no se tocan
        lessons = []
        for n, les in enumerate(ul, 1):
            live = [k for k in les if k in items]
            if live: lessons.append({'id': f'{c}:{u["k"]}:{n}', 'kind': 'learn', 'n': n, 'items': live})
        levels = [{'n': i // PER_LEVEL + 1, 'lessons': lessons[i:i + PER_LEVEL]} for i in range(0, len(lessons), PER_LEVEL)]
        last = []
        if u['dl']: last.append({'id': f'{c}:{u["k"]}:dl', 'kind': 'dialog', 'items': list(u['dl'])})
        last.append({'id': f'{c}:{u["k"]}:rev', 'kind': 'review', 'items': [k for les in lessons for k in les['items']]})
        levels.append({'n': len(levels) + 1, 'review': 1, 'lessons': last})
        units.append(dict(u, n=len(words), levels=levels))
    json.dump(lock, open(lock_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    keys = {u['k'] for u in units}
    sections = []
    for s in conf['sections']:
        us = [u['k'] for u in units if s['units'](u)]
        if us: sections.append({'k': s['k'], 'es': s['es'], 'pl': s['pl'], 'units': us})
    out = {'c': c, 'v': 1, 'es': conf['es'], 'pl': conf['pl'], 'target': conf['target'], 'src': src['src'], 'cfg': conf['cfg'],
           'sections': sections, 'units': units, 'items': {k: it for k, it in items.items() if it['u'] in keys}}
    js = f'/* Generado por tools/prep.py desde tools/src/{c}.json. No editar a mano. */\n'
    js += f'window.COURSES=window.COURSES||{{}};window.COURSES[{json.dumps(c)}]=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(os.path.join(ROOT, 'web', f'data-{c}.js'), 'w', encoding='utf-8').write(js)
    nl = sum(len(lv['lessons']) for u in units for lv in u['levels'])
    print(f'{c}: {len(sections)} secciones, {len(units)} unidades, {sum(len(u["levels"]) for u in units)} niveles, {nl} lecciones, '
          f'{sum(u["n"] for u in units)} ítems, {sum(len(u["dl"]) for u in units)} líneas de diálogo')
    return out


if __name__ == '__main__':
    warn = []
    for c in ('pl', 'tico'): build(c, warn)
    for w in warn: print('aviso:', w)
