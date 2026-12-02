"""Íconos de la PWA de Puente Box: Polonia arriba a la izquierda, Costa Rica abajo a la derecha, y un puente que las une."""
import os
from PIL import Image, ImageDraw

BLUE, WHITE, RED, PLRED, INK = (0, 43, 127, 255), (255, 255, 255, 255), (206, 17, 38, 255), (220, 20, 60, 255), (20, 36, 74, 255)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web', 'icons')


def art(S):
    cr = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(cr); y = 0
    for col, h in ((BLUE, 1), (WHITE, 1), (RED, 2), (WHITE, 1), (BLUE, 1)):
        y2 = y + S * h / 6; d.rectangle([0, round(y), S, round(y2)], fill=col); y = y2
    pl = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(pl)
    d.rectangle([0, 0, S, S / 2], fill=WHITE); d.rectangle([0, S / 2, S, S], fill=PLRED)
    mask = Image.new('L', (S, S), 0); ImageDraw.Draw(mask).polygon([(0, 0), (S, 0), (0, S)], fill=255)
    im = cr.copy(); im.paste(pl, (0, 0), mask)
    d = ImageDraw.Draw(im); w = S * 0.045
    # puente: arco y tablero
    d.arc([S * 0.18, S * 0.36, S * 0.82, S * 0.96], 200, 340, fill=INK, width=int(w))
    d.rectangle([S * 0.12, S * 0.62, S * 0.88, S * 0.62 + w], fill=INK)
    for x in (0.32, 0.5, 0.68):
        d.rectangle([S * x - w / 3, S * 0.43 if x == 0.5 else S * 0.47, S * x + w / 3, S * 0.62], fill=INK)
    return im


os.makedirs(OUT, exist_ok=True)
for px, name, maskable in ((192, 'icon-192.png', False), (512, 'icon-512.png', False), (512, 'maskable-512.png', True), (180, 'apple-touch-icon.png', True)):
    S = px * 4; im = art(S)
    if not maskable:
        m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
        im.putalpha(m)
    im.resize((px, px), Image.LANCZOS).save(os.path.join(OUT, name))
print('íconos listos')
