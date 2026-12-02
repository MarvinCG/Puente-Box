"""Íconos de la PWA de Puente Box: dos globos de diálogo, uno con la bandera de Polonia («Cześć»)
y otro con la de Costa Rica («Hola»). Uso: python3 icon.py"""
import os
from PIL import Image, ImageDraw, ImageFont

NAVY, BLUE, RED, PLRED = (20, 36, 74, 255), (0, 43, 127, 255), (206, 17, 38, 255), (220, 20, 60, 255)
WHITE, CREAM = (255, 255, 255, 255), (246, 243, 234, 255)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'   # apt: fonts-dejavu-core
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web', 'icons')


def bubble(im, box, tail, bands, tail_color, text, text_y, text_color):
    """Globo redondeado relleno con franjas horizontales (bands = [(color, peso)]) y su cola."""
    S = im.size[0]; x0, y0, x1, y1 = box; r = (y1 - y0) * 0.3; line = S * 0.022
    lay = Image.new('RGBA', im.size); ld = ImageDraw.Draw(lay)
    # las franjas se reparten dentro del borde, para que ninguna quede más delgada que las otras
    total = sum(w for _, w in bands); iy0, iy1 = y0 + line / 2, y1 - line / 2; y = iy0
    for i, (col, w) in enumerate(bands):
        h = (iy1 - iy0) * w / total
        ld.rectangle([x0, y0 if i == 0 else y, x1, y1 if i == len(bands) - 1 else y + h], fill=col); y += h
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle(box, radius=r, fill=255)
    im.paste(lay, (0, 0), m)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(box, radius=r, outline=NAVY, width=int(line))
    # cola: tail = (base izquierda, punta, base derecha), con la base sobre el borde del globo.
    # Primero el contorno; luego el relleno, que entra un poco en el globo para tapar el borde ahí.
    (bx0, by), tip, (bx1, _) = tail
    down = tip[1] > by; sgn = 1 if down else -1
    d.polygon([(bx0 - line * 0.6, by), tip, (bx1 + line * 0.6, by)], fill=NAVY)
    # la punta del relleno se acerca a la base para que quede un borde visible alrededor
    tx = tip[0] + (((bx0 + bx1) / 2) - tip[0]) * 0.12; ty = tip[1] - sgn * line * 2.2
    d.polygon([(bx0 + line * 0.5, by - sgn * line * 1.2), (tx, ty), (bx1 - line * 0.5, by - sgn * line * 1.2)], fill=tail_color)
    f = ImageFont.truetype(FONT, int(S * 0.115))
    d.text(((x0 + x1) / 2, text_y), text, font=f, fill=text_color, anchor='mm')


def art(S, k=1.0):
    """k < 1 achica el dibujo hacia el centro (zona segura de los íconos maskable)."""
    im = Image.new('RGBA', (S, S), CREAM)
    P = lambda x, y: (S / 2 + (x - 0.5) * S * k, S / 2 + (y - 0.5) * S * k)
    B = lambda x0, y0, x1, y1: [*P(x0, y0), *P(x1, y1)]
    # Polonia: blanco arriba, rojo abajo; la cola sale del rojo
    bubble(im, B(0.07, 0.11, 0.63, 0.51), [P(0.17, 0.49), P(0.12, 0.66), P(0.33, 0.49)],
           [(WHITE, 1), (PLRED, 1)], PLRED, 'Cześć', P(0.35, 0.21)[1], NAVY)
    # Costa Rica: azul, blanco, rojo (doble), blanco, azul, completas; la cola sale del azul de abajo
    bubble(im, B(0.37, 0.43, 0.93, 0.83), [P(0.83, 0.81), P(0.88, 0.97), P(0.67, 0.81)],
           [(BLUE, 1), (WHITE, 1), (RED, 2), (WHITE, 1), (BLUE, 1)], BLUE, 'Hola', P(0.65, 0.63)[1], WHITE)
    return im


os.makedirs(OUT, exist_ok=True)
for px, name, maskable in ((192, 'icon-192.png', False), (512, 'icon-512.png', False), (512, 'maskable-512.png', True), (180, 'apple-touch-icon.png', True)):
    S = px * 4; im = art(S, 0.8 if maskable and name.startswith('maskable') else 1.0)
    if not maskable:
        mask = Image.new('L', (S, S), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
        im.putalpha(mask)
    im.resize((px, px), Image.LANCZOS).save(os.path.join(OUT, name))
print('íconos listos')
