"""Bake the brilliant-cut ice foil used by the SP cards and their PNG exports."""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

WIDTH, HEIGHT, SUPERSAMPLE = 288, 412, 3
ICE = [(110, 161, 187), (148, 195, 215), (171, 215, 236), (196, 230, 244),
       (222, 243, 250), (242, 252, 255), (255, 255, 255)]
SPECTRUM = [(170, 231, 235), (207, 214, 242), (227, 214, 234)]


def blend(a, b, amount):
    return tuple(round(p + (q - p) * amount) for p, q in zip(a, b))


def point(position):
    return tuple(round(value * SUPERSAMPLE) for value in position)


def make_tile():
    rng = random.Random(0xD1A)
    surface = Image.new('RGB', (WIDTH * SUPERSAMPLE, HEIGHT * SUPERSAMPLE))
    draw = ImageDraw.Draw(surface)
    grid = {}

    # The pavilion facets share corners, so contrasting adjoining faces fit exactly.
    for row in range(-3, 14):
        for col in range(-3, 9):
            x = col * 70 + (row % 2) * 35 + rng.uniform(-8, 8)
            y = row * 47 + rng.uniform(-9, 9)
            grid[row, col] = (x, y)

    for row in range(-2, 12):
        for col in range(-2, 7):
            offset = col + (row % 2)
            corners = [grid[row, col], grid[row + 1, offset],
                       grid[row, col + 1], grid[row - 1, offset]]
            cx = sum(x for x, y in corners) / 4 + rng.uniform(-2, 2)
            cy = sum(y for x, y in corners) / 4 + rng.uniform(-4, 4)
            table = [(cx + (x - cx) * .48, cy + (y - cy) * .42) for x, y in corners]
            skew = rng.uniform(-.85, .85)

            for k, a in enumerate(corners):
                j = (k + 1) % 4
                b = corners[j]
                mid = (.47 * a[0] + .53 * b[0], .47 * a[1] + .53 * b[1])
                facets = [(a, mid, table[k]), (mid, table[j], table[k]), (mid, b, table[j])]
                angle = math.atan2((a[1] + b[1]) / 2 - cy, (a[0] + b[0]) / 2 - cx)
                for face, normal in zip(facets, (-.48, .78, .31)):
                    reflection = (math.cos(angle + skew + normal) + 1) * .5
                    index = max(0, min(6, int(reflection * 5.1 + rng.uniform(-.75, 1.45))))
                    tone = ICE[index]
                    if rng.random() < .14:
                        tone = blend(tone, rng.choice(SPECTRUM), .35)
                    draw.polygon([point(vertex) for vertex in face], fill=tone)
                if rng.random() < .38:
                    highlight = blend(ICE[6], rng.choice(SPECTRUM), .15)
                    draw.line([point(a), point(mid)], fill=highlight, width=SUPERSAMPLE)

            draw.polygon([point(vertex) for vertex in table],
                         fill=blend(ICE[4], ICE[1], rng.uniform(.04, .80)))
            if rng.random() < .32:
                draw.line([point(table[3]), point(table[0]), point(table[1])],
                          fill=ICE[5], width=SUPERSAMPLE)
    return surface.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)


if __name__ == '__main__':
    target = Path(__file__).resolve().parents[1] / 'dist' / 'materials' / 'SP.png'
    make_tile().save(target, optimize=True)
