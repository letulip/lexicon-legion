#!/usr/bin/env python3
"""make_indonesian: data/sources/indonesian/id-*.psv -> data/groups/id-*.json + data/catalog-id.json.

Usage: python3 tools/make_indonesian.py          (needs wordfreq, see tools/requirements.txt)
Row: word | pos | meanings (;) | other accepted forms (,) | phrase with [word] | phrase in Russian

Refuses to build when a row would make the game unfair: a duplicate word, two words with the same first
meaning (the "translation -> word" card would have two right answers), a phrase whose [bracket] is not the word.
Order: the first group keeps the hand-made teaching order. In the others every "# theme" of the file is spread
evenly over the group, its most needed words first, so one portion is not ten kinds of fruit.
"""
import json, os, re, sys
from wordfreq import zipf_frequency
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'data', 'sources', 'indonesian')
POS = {'n', 'v', 'adj', 'adv', 'pron', 'prep', 'conj', 'num', 'q', 'part', 'phr'}
GROUPS = [  # catalog order = learning order
    ('id-1', 'Первые слова', True),
    ('id-2', 'Еда, покупки, люди, дорога', False),
    ('id-4', 'Разговор и дела', False),
    ('id-3', 'Дом, здоровье, одежда, погода', False),
]
errors, seen, first = [], {}, {}
norm = lambda s: re.sub(r'\s+', ' ', s.lower().strip(' ?!…'))

def rows(name):
    out, theme = [], 0
    for n, line in enumerate(open(os.path.join(SRC, name + '.psv'), encoding='utf-8'), 1):
        if line.startswith('#'): theme += 1; continue
        if not line.strip(): continue
        at, p = f'{name}:{n}', [x.strip() for x in line.rstrip('\n').split('|')]
        if len(p) != 6: errors.append(f'{at}: {len(p)} columns instead of 6'); continue
        w, pos, ru, alt, ex, ex_ru = p
        ru, alt = [x.strip() for x in ru.split(';') if x.strip()], [x.strip() for x in alt.split(',') if x.strip()]
        if pos not in POS: errors.append(f'{at}: unknown pos {pos}')
        if w.lower() in seen: errors.append(f'{at}: {w} already at {seen[w.lower()]}')
        seen[w.lower()] = at
        k = norm(ru[0])
        if k in first: errors.append(f'{at}: "{ru[0]}" is the first meaning of both {w} and {first[k]}')
        first[k] = w
        b = re.findall(r'\[(.+?)\]', ex)
        if len(b) != 1 or b[0].lower() != w.lower(): errors.append(f'{at}: phrase must have exactly one [{w}], got {b}')
        if not ex_ru: errors.append(f'{at}: no translation of the phrase')
        z = max(zipf_frequency(x, 'id') for x in [w] + alt)
        rec = {'id': w.lower(), 'w': w, 'pos': pos, 'ru': ru, 'zipf': round(z, 2), 'ex': [{'t': ex, 'ru': ex_ru}]}
        if alt: rec['alt'] = alt
        out.append((theme, rec))
    return out

catalog = []
built = []
for gid, title, keep in GROUPS:
    ws = rows(gid)
    if not keep:
        size, pos = {}, {}
        for t, _ in ws: size[t] = size.get(t, 0) + 1
        def place(t): pos[t] = pos.get(t, 0) + 1; return (pos[t] - 0.5) / size[t]
        ws = [x for _, x in sorted([(place(t), x) for t, x in ws], key=lambda k: k[0])]
    else: ws = [x for _, x in ws]
    built.append((gid, title, ws))
if errors: sys.exit('\n'.join(errors) + f'\n{len(errors)} errors, nothing written')
for gid, title, ws in built:
    f = f'data/groups/{gid}.json'
    json.dump({'id': gid, 'title': title, 'version': 1, 'lang': 'id', 'words': ws},
              open(os.path.join(ROOT, f), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    catalog.append({'id': gid, 'title': title, 'count': len(ws), 'file': f, 'version': 1})
    print(f'{gid}: {len(ws)} words')
json.dump({'version': 1, 'lang': 'id', 'groups': catalog}, open(os.path.join(ROOT, 'data', 'catalog-id.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('total', sum(len(b[2]) for b in built))
