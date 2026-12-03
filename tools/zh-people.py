"""Rebuild the display-name dictionary without changing the site's identity roster.

Use python3 tools/zh-people.py. The checked-in source snapshot keeps this operation
offline. IDs, original spellings, identities and card ranks belong to the catalog.
When new Japanese-language names appear, add their reviewed Chinese labels to
zh-people-edits.tsv. A missing translation stops the build and lists the IDs.
"""
import argparse
import collections
import json
import re
import unicodedata
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
HAN = re.compile(r'[\u3400-\u9fff\uf900-\ufaff\U00020000-\U0002FA1F]')
KANA = re.compile(r'[ぁ-ゟァ-ヺヽヾ\uff66-\uff9f]')
PROVENANCE = {
    'native': '名册原有中文或原名汉字，按简体字形整理',
    'archive': 'Bangumi 本人档案的中文名或第二中文名',
    'game': '《火焰之纹章 英雄》同键日中文本',
    'reference': '同作品中文角色表的原名配对',
    'transliteration': '参考其他角色档案中同一姓名或姓名构件的写法',
    'editorial': '人工校订、音译或描述性译名',
    'specialist': '按所属作品专项校订',
}


def read(filename):
    return json.loads((TOOLS / filename).read_text())


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n')


def build(catalog, output):
    raw = catalog.read_text().strip()
    roster = json.loads(raw[raw.index('['):raw.rindex(']') + 1])
    material = read('zh-people-material.json')
    convert = str.maketrans({**material['shinjitai'], **material['characters']})
    reviewed = {}
    for line in (TOOLS / 'zh-people-edits.tsv').read_text().splitlines():
        char_id, original, name = line.split('\t')
        if char_id in reviewed:
            raise ValueError('Repeated edited ID: ' + char_id)
        reviewed[char_id] = name
    specialist = {}
    for file in ['zh-machines.json', 'zh-pirates.json']:
        if (TOOLS / file).is_file():
            specialist.update(read(file))
    ids = set()
    names = {}
    methods = collections.Counter()
    errors = []
    for person in roster:
        char_id, original = person['id'], person['name']
        if char_id in ids:
            raise ValueError('Repeated roster ID: ' + char_id)
        ids.add(char_id)
        name, method = original, 'native'
        if char_id in material['attested']:
            name, method, ref = material['attested'][char_id]
        if char_id in reviewed:
            name, method = reviewed[char_id], 'editorial'
        if char_id in specialist:
            name, method = specialist[char_id], 'specialist'
        name = unicodedata.normalize('NFC', name).translate(convert).strip().replace('・', '·')
        if not HAN.search(name) or KANA.search(name) or '{' in name or not 0 < len(name) < 150:
            errors.append((char_id, original, name))
        names[char_id] = name
        methods[method] += 1
    if errors:
        raise ValueError('Missing or malformed translations: ' + str(errors[:50]))
    dump(output, names)
    print(f'{len(names):,} unique IDs. {sum(names[c["id"]] != c["name"] for c in roster):,} display names changed.')
    for method, count in methods.most_common():
        print(f'{count:5d} {PROVENANCE[method]}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=TOOLS.parent / 'dist' / 'catalog.js')
    parser.add_argument('--output', type=Path, default=TOOLS / 'zh-people.json')
    args = parser.parse_args()
    build(args.catalog, args.output)
