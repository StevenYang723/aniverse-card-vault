"""Bake the character into every landscape before shipping the card art."""
import hashlib
import io
import json
from collections import defaultdict
from pathlib import Path

from PIL import Image

PIXEL = Path(__file__).resolve().parents[1] / 'dist' / 'pixel'
WIDTH, HEIGHT = 144, 76
COLUMNS, ROWS = 8, 8
BATCH = COLUMNS * ROWS


def build():
    index = json.loads((PIXEL / 'index.js').read_text().partition(' = ')[2].strip().removesuffix(';'))
    size, grid = index['size'], index['grid']
    target = PIXEL / 'frames'
    target.mkdir(exist_ok=True)
    groups = defaultdict(list)
    for tile, scene in index['cards'].values():
        groups[scene].append(tile)

    positions = [None] * len(index['cards'])
    files = []
    atlases = {}
    for scene, tiles in sorted(groups.items()):
        background = Image.open(PIXEL / index['sceneNames'][scene]).convert('RGBA')
        if background.size != (WIDTH, HEIGHT):
            raise ValueError(f'Unexpected map dimensions for scene {scene}')
        tiles.sort()
        for start in range(0, len(tiles), BATCH):
            page = Image.new('RGB', (COLUMNS * WIDTH, ROWS * HEIGHT))
            for slot, tile in enumerate(tiles[start:start+BATCH]):
                sheet, cell = divmod(tile, grid * grid)
                if sheet not in atlases:
                    with Image.open(PIXEL / f'atlas-{sheet:03d}.png') as atlas:
                        atlases[sheet] = atlas.convert('RGBA')
                y, x = divmod(cell, grid)
                sprite = atlases[sheet].crop((x*size, y*size, (x+1)*size, (y+1)*size))
                if not sprite.getbbox() or positions[tile] is not None:
                    raise ValueError(f'Empty or repeated sprite {tile}')
                frame = background.copy()
                frame.alpha_composite(sprite.resize((24, 24), Image.Resampling.NEAREST), (60, 41))
                row, col = divmod(slot, COLUMNS)
                page.paste(frame, (col*WIDTH, row*HEIGHT))
                positions[tile] = len(files)*BATCH + slot
            buf = io.BytesIO()
            page.save(buf, format='PNG', compress_level=6)
            payload = buf.getvalue()
            name = hashlib.sha256(payload).hexdigest()[:16] + '.png'
            (target / name).write_bytes(payload)
            files.append(name)
    if None in positions:
        raise ValueError('Missing character image')
    manifest = dict(width=WIDTH, height=HEIGHT, cols=COLUMNS, rows=ROWS, positions=positions, files=files)
    (PIXEL / 'frames.js').write_text('const NexusFrames = '+json.dumps(manifest,separators=(',', ':'))+';\n')
    print(f'{len(positions):,} baked character scenes on {len(files)} sheets.')


if __name__ == '__main__':
    build()
