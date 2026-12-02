"""Pruebas de la Fase 1 (Python): estabilidad de la ruta (prep.py) e importación de datos (import_data.py).
Uso: cd tools && python3 test_f1.py
Si existen los clones de origen (variables PB_POLSKI, PB_TICO, PB_POLSKI_DATA, PB_TICO_DATA, o las rutas por defecto
../../marvincg/polski-box, ../../marvincg/tico-box, ../../polski-box-data, ../../tico-box-data), también compara
el contenido y los conteos contra ellos y comprueba que no cambiaron."""
import json, os, re, shutil, subprocess, sys, tempfile, unittest

T = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(T)
SRC = {'pl': os.environ.get('PB_POLSKI', os.path.join(ROOT, '..', 'marvincg', 'polski-box')),
       'tico': os.environ.get('PB_TICO', os.path.join(ROOT, '..', 'marvincg', 'tico-box'))}
DATA = {'pl': os.environ.get('PB_POLSKI_DATA', os.path.join(ROOT, '..', 'polski-box-data')),
        'tico': os.environ.get('PB_TICO_DATA', os.path.join(ROOT, '..', 'tico-box-data'))}


def run(*a, cwd=None):
    r = subprocess.run([sys.executable, *a], capture_output=True, text=True, cwd=cwd)
    if r.returncode: raise AssertionError(r.stdout + r.stderr)
    return r.stdout


def course(root, c):
    s = open(os.path.join(root, 'web', f'data-{c}.js'), encoding='utf-8').read()
    return json.loads(re.search(r'window\.COURSES\["?%s"?\]=(.*);\s*$' % c, s, re.S).group(1))


def git_state(repo):
    h = subprocess.run(['git', '-C', repo, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    st = subprocess.run(['git', '-C', repo, 'status', '--porcelain'], capture_output=True, text=True).stdout
    return h, st


class Ruta(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        for d in ('tools/src', 'web'): os.makedirs(os.path.join(self.tmp, d))
        shutil.copy(os.path.join(T, 'prep.py'), os.path.join(self.tmp, 'tools'))
        for c in ('pl', 'tico'):
            shutil.copy(os.path.join(T, 'src', c + '.json'), os.path.join(self.tmp, 'tools', 'src'))
            shutil.copy(os.path.join(T, f'route-{c}.json'), os.path.join(self.tmp, 'tools'))

    def tearDown(self): shutil.rmtree(self.tmp)

    def test_regenerar_no_cambia_nada(self):
        run(os.path.join(self.tmp, 'tools', 'prep.py'))
        for c in ('pl', 'tico'):
            self.assertEqual(open(os.path.join(self.tmp, 'web', f'data-{c}.js'), encoding='utf-8').read(),
                             open(os.path.join(ROOT, 'web', f'data-{c}.js'), encoding='utf-8').read(), c)

    def test_quitar_y_agregar_no_mueve_lecciones(self):
        p = os.path.join(self.tmp, 'tools', 'src', 'tico.json'); src = json.load(open(p, encoding='utf-8'))
        before = course(ROOT, 'tico'); u0 = before['units'][0]
        first = u0['levels'][0]['lessons'][0]; gone = first['items'][0]
        del src['items'][gone]   # se despublica un ítem de la primera lección
        for n in range(4):   # y se publican 4 nuevos en la misma unidad
            src['items'][f'e{900 + n}'] = {'k': f'e{900 + n}', 'u': u0['k'], 't': 'w', 'tx': f'nueva {n}', 'neu': '', 'pl': '', 'r': 'N'}
        json.dump(src, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
        out = run(os.path.join(self.tmp, 'tools', 'prep.py'))
        self.assertIn('ya no están publicados', out)
        after = course(self.tmp, 'tico'); a0 = after['units'][0]
        learn_b = [l for lv in u0['levels'] for l in lv['lessons'] if l['kind'] == 'learn']
        learn_a = [l for lv in a0['levels'] for l in lv['lessons'] if l['kind'] == 'learn']
        self.assertEqual(learn_a[0]['items'], first['items'][1:], 'la lección pierde solo el ítem despublicado')
        for b, a in zip(learn_b[1:], learn_a[1:]): self.assertEqual(a, b, 'las demás lecciones no cambian')
        self.assertEqual(learn_a[-1]['items'], [f'e{900 + n}' for n in range(4)], 'los nuevos van a una lección nueva al final')
        self.assertEqual(learn_a[-1]['n'], len(learn_b) + 1)
        ids = [l['id'] for u in after['units'] for lv in u['levels'] for l in lv['lessons']]
        self.assertEqual(len(ids), len(set(ids)), 'IDs de lección únicos')


class Importacion(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(); j = lambda *p: os.path.join(self.tmp, *p)
        os.makedirs(j('pd', 'voice')); os.makedirs(j('td', 'voice')); os.makedirs(j('dst'))
        pl_items = list(json.load(open(os.path.join(T, 'src', 'pl.json'), encoding='utf-8'))['items'])
        self.k0 = 'w000'; assert self.k0 in pl_items
        json.dump({'v': 2, 'cards': {'0': {'b': 4, 'd': 20800, 's': 5, 'c': 4, 'x': 1, 'l': 20790, 't': 2000}, '5001': {'b': 1, 'd': 1, 's': 1, 'c': 0, 'x': 1, 'l': 1, 't': 2100}},
                   'intro': {'d': 1, 'n': 2}, 'q': [], 'gb': {'mem': 3}, 'cfg': {'npd': 8}, 'logs': {'dA': {'20790': {'a': 9, 'ok': 7, 'n': 2, 'x': 3}}},
                   'devs': {'dA': {'n': 'iPad', 't': 1}}, 'resetAt': 0,
                   'hid': {'w001': {'h': True, 't': 10, 'by': 's'}, 'w002': {'h': True, 't': 11, 'by': 't', 'x': True}},
                   'ed': {'w003': {'pl': 'X', 't': 12, 'by': 's'}}}, open(j('pd', 'progress.json'), 'w'))
        json.dump({'v': 1, 'items': {'w000': {'at': 5, 'sha': 'a', 'pl': 'Dzień dobry'}, 'w001': {'at': 6, 'sha': 'b', 'pl': 'otro texto'}, 'w999': {'at': 7, 'sha': 'c', 'pl': 'x'}}}, open(j('pd', 'voice.json'), 'w'))
        for k in ('w000', 'w001'): open(j('pd', 'voice', k + '.mp3'), 'wb').write(b'ID3' + k.encode())
        json.dump({'v': 1, 'words': [{'pl': 'a', 'es': 'b', 'at': 1}, {'pl': 'c', 'es': 'd', 'del': True}]}, open(j('pd', 'words.json'), 'w'))
        json.dump({'v': 1, 'cards': {'0': {'k': 1, 't': 86400000 * 20000}, '3': {'k': 1, 't': 50}}, 'logs': {'dB': {'20000': {'v': 3}}}, 'devs': {}, 'resetAt': 100,
                   'hid': {'e19': {'h': True, 't': 20, 'by': 't', 'x': True}}, 'ed': {}, 'fav': {'e0': {'f': True, 't': 30}}}, open(j('td', 'progress.json'), 'w'))
        json.dump({'v': 1, 'items': {'e0': {'at': 8, 'sha': 'd', 'tx': '¡Upe!'}}}, open(j('td', 'voice.json'), 'w'))
        open(j('td', 'voice', 'e0.mp3'), 'wb').write(b'ID3e0')
        json.dump({'v': 1, 'items': [{'id': 'q1', 'k': 'e0', 'q': '¿?', 'at': 1, 'a': 'sí', 'at2': 2}]}, open(j('td', 'asks.json'), 'w'))
        # el repo de Puente Box ya tiene progreso propio (de la F0) que debe conservarse
        os.makedirs(j('dst', 'users', 'aaron'))
        json.dump({'v': 1, 'p': 'aaron', 'courses': {}, 'logs': {'dNEW': {'20800': {'v': 1}}}, 'devs': {'dNEW': {'n': 'Windows', 't': 9}}, 'cfg': {}, 'cfgT': 0, 'resetAt': 0}, open(j('dst', 'users', 'aaron', 'progress.json'), 'w'))
        self.j = j

    def tearDown(self): shutil.rmtree(self.tmp)

    def imp(self): return run(os.path.join(T, 'import_data.py'), self.j('pd'), self.j('td'), self.j('dst'), '--informe', self.j('informe.md'))

    def snapshot(self):
        out = {}
        for d, _, fs in os.walk(self.j('dst')):
            for f in fs: out[os.path.relpath(os.path.join(d, f), self.j('dst'))] = open(os.path.join(d, f), 'rb').read()
        return out

    def test_importa_y_es_idempotente(self):
        self.imp(); a = self.snapshot(); self.imp(); b = self.snapshot()
        self.assertEqual(a, b, 'correr la importación dos veces da lo mismo')
        J = lambda *p: json.load(open(self.j('dst', *p), encoding='utf-8'))
        ap = J('users', 'aaron', 'progress.json'); cs = ap['courses']['pl']
        self.assertEqual(cs['cards']['w000'], {'b': 4, 'due': 20800, 'r': 5, 'l': 20790, 't': 2000, 'ok': 4, 'x': 1})
        self.assertIn('t1', cs['cards'], 'tarjeta de una frase del tutor (5001) → t1')
        self.assertEqual(list(cs['hid']), ['w001'], 'ocultas del estudiante en su progreso')
        self.assertEqual(list(cs['ed']), ['w003'])
        self.assertEqual(ap['devs'], {'dNEW': {'n': 'Windows', 't': 9}}, 'los dispositivos de Puente Box se conservan; los viejos no se suman')
        self.assertEqual(ap['logs']['dNEW'], {'20800': {'v': 1}}); self.assertEqual(ap['logs']['dA']['20790']['v'], 9, 'registros viejos: a → v')
        self.assertEqual(ap['imp']['pl']['old']['gb'], {'mem': 3})
        e = J('courses', 'pl', 'edits.json'); self.assertEqual(list(e['hid']), ['w002'], 'ocultas de la profesora en courses/pl/edits.json')
        v = J('courses', 'pl', 'voice.json')['items']
        self.assertEqual(set(v), {'w000', 'w001'}, 'sin el MP3 no se importa la grabación')
        self.assertEqual(v['w000']['by'], 'karolina'); self.assertEqual(v['w000']['tx'], 'Dzień dobry')
        self.assertEqual(open(self.j('dst', 'courses', 'pl', 'voice', 'w000.mp3'), 'rb').read(), b'ID3w000')
        self.assertEqual(len(J('courses', 'pl', 'words.json')['words']), 2, 'frases del tutor con sus posiciones, también las borradas')
        kp = J('users', 'karolina', 'progress.json')['courses']['tico']
        self.assertEqual(list(kp['cards']), ['e0'], 'tarjetas anteriores al reinicio no se importan')
        self.assertEqual((kp['cards']['e0']['b'], kp['cards']['e0']['due'] - kp['cards']['e0']['l']), (3, 4), '«La sé» → caja 3, repaso en 4 días')
        self.assertEqual(kp['fav'], {'e0': {'f': True, 't': 30}})
        self.assertEqual(list(J('courses', 'tico', 'edits.json')['hid']), ['e19'])
        self.assertEqual(J('courses', 'tico', 'voice.json')['items']['e0']['by'], 'aaron')
        self.assertEqual(len(J('courses', 'tico', 'asks.json')['items']), 1, 'preguntas sin duplicar')
        inf = open(self.j('informe.md'), encoding='utf-8').read()
        self.assertIn('| Grabaciones | 3 | 2 |', inf); self.assertIn('no tienen su MP3: w999', inf)
        self.assertIn('w001', inf, 'avisa de la grabación desactualizada'); self.assertIn('anteriores al «Borrar todo el progreso»', inf)

    def test_no_pisa_lo_nuevo(self):
        self.imp()
        p = self.j('dst', 'users', 'aaron', 'progress.json'); d = json.load(open(p))
        d['courses']['pl']['cards']['w000'] = {'b': 6, 'due': 30000, 'r': 9, 'l': 29000, 't': 999999}   # estudiada después en Puente Box
        json.dump(d, open(p, 'w'))
        vp = self.j('dst', 'courses', 'pl', 'voice.json'); v = json.load(open(vp))
        v['items']['w000'] = {'at': 99999, 'tx': 'Dzień dobry', 'by': 'karolina'}; json.dump(v, open(vp, 'w'))   # regrabada en Puente Box
        open(self.j('dst', 'courses', 'pl', 'voice', 'w000.mp3'), 'wb').write(b'NUEVA')
        self.imp()
        self.assertEqual(json.load(open(p))['courses']['pl']['cards']['w000']['b'], 6, 'gana la tarjeta más nueva')
        self.assertEqual(open(self.j('dst', 'courses', 'pl', 'voice', 'w000.mp3'), 'rb').read(), b'NUEVA', 'no pisa una grabación nueva')


@unittest.skipUnless(all(os.path.isdir(x) for x in list(SRC.values()) + list(DATA.values())), 'sin los clones de origen')
class ContraOrigen(unittest.TestCase):
    def test_contenido_igual_al_origen(self):
        def js(path, names):
            s = open(path, encoding='utf-8').read()
            return [json.loads(re.search(r'window\.' + n + r'\s*=\s*(.*?);\s*\n', s, re.S).group(1)) for n in names]
        U, W = js(os.path.join(SRC['pl'], 'web', 'data.js'), ['UNITS', 'WORDS'])
        P = course(ROOT, 'pl'); it = P['items']
        self.assertEqual(len([u for u in U if not u.get('tch')]), len(P['units']))
        self.assertEqual(len(W), sum(1 for x in it.values() if x['t'] == 'w'))
        self.assertEqual(sum(len(u.get('ctx', [])) for u in U), sum(1 for x in it.values() if x['t'] == 'd'))
        for w in W:
            x = it['w%03d' % w['i']]; self.assertEqual((x['tx'], x['es'], x['u']), (w['pl'], w['es'], U[w['u']]['id']))
        S, E = js(os.path.join(SRC['tico'], 'web', 'data.js'), ['SITS', 'ENTRIES'])
        C = course(ROOT, 'tico'); it = C['items']
        self.assertEqual(len(S), len(C['units']))
        self.assertEqual(len(E), sum(1 for x in it.values() if x['t'] == 'w'))
        self.assertEqual(sum(len(s['dl']) for s in S), sum(1 for x in it.values() if x['t'] == 'd'))
        for e in E:
            x = it[e['vk']]; self.assertEqual((x['tx'], x['neu'], x['pl'], x['r']), (e['tx'], e['ne'], e['pl'], e['r']))

    def test_origen_intacto(self):
        for r in list(SRC.values()) + list(DATA.values()):
            h, st = git_state(r)
            self.assertEqual(st, '', f'{r}: sin cambios locales')
            push = subprocess.run(['git', '-C', r, 'remote', 'get-url', '--push', 'origin'], capture_output=True, text=True).stdout.strip()
            self.assertEqual(push, 'SOLO-LECTURA', f'{r}: el clon no tiene dirección de push')
            f = os.path.join(r, 'README.md') if os.path.exists(os.path.join(r, 'README.md')) else os.path.join(r, 'progress.json')
            self.assertEqual(os.stat(f).st_mode & 0o222, 0, f'{r}: archivos sin permiso de escritura')


if __name__ == '__main__':
    unittest.main(verbosity=2)
