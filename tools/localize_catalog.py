"""Apply the checked-in Chinese display names without changing collection IDs."""
import json
import re
from collections import defaultdict
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
KANA = re.compile(r'[\u3040-\u30ff\u31f0-\u31ff\uff66-\uff9f]')


def table(filename):
    return json.loads((TOOLS / filename).read_text(encoding='utf-8'))


def localize(rows, dist):
    names = table('zh-people.json') | table('zh-machines.json') | table('zh-pirates.json')
    titles = table('zh-titles.json')
    alternatives = defaultdict(set)
    for c in rows:
        alternatives[c['name']].add(names.get(c['id'], c['name']))
    aliases = {}
    for c in rows:
        original_name = c['name']
        raw_aliases = re.split(r'\s+[/／]\s+', c.get('alias', ''))
        originals = [original_name, *raw_aliases, c['work'], *c.get('series', []), c.get('band', '')]
        c['name'] = names.get(c['id'], original_name)
        for old in [c['work'], *c.get('series', [])]:
            if old in titles and titles[old] != old:
                aliases[old] = titles[old]
        for k in ('work', 'first', 'band', 'instrument', 'reason'):
            if k in c:
                c[k] = titles.get(c[k], c[k])
        if 'series' in c:
            c['series'] = list(dict.fromkeys(titles.get(old, old) for old in c['series']))
        visible = []
        for a in raw_aliases:
            if not a:
                continue
            matches = alternatives.get(a, set())
            if len(matches) == 1:
                label = next(iter(matches))
            elif a in titles:
                label = titles[a]
            elif a.isascii():
                label = a
            else:
                # A raw alias may be a Japanese kanji spelling even if it has no kana.
                # It remains searchable; only identified equivalents appear on the card.
                continue
            if label != c['name'] and not KANA.search(label):
                visible.append(label)
        if 'alias' in c:
            c['alias'] = ' / '.join(dict.fromkeys(visible))
        searchable = [x for x in originals if x and x not in (c['name'],c['work'],c.get('band',''),*visible)]
        if searchable:
            c['searchAlias'] = ' / '.join(dict.fromkeys(searchable))
        for k in ('name','work','first','band','instrument','alias','reason'):
            if KANA.search(c.get(k, '')):
                raise ValueError(f'{c["id"]} has unlocalized {k}: {c[k]}')
    (dist/'series-keys.js').write_text('const seriesRenames = '+json.dumps(aliases, ensure_ascii=False,sort_keys=True)+';\n', encoding='utf-8')
