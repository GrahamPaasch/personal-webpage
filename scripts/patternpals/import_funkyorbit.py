#!/usr/bin/env python3
"""Import Project Funky Orbit's pattern list (https://funkyorbit.nl/patterns/, Piet & Mees)
into PatternPals as short factual entries that link back to Funky Orbit.

Usage:
  curl -o /tmp/fo/data.json https://funkyorbit.nl/data.json      # the list behind /patterns/ (one request)
  # dump the current catalog (id, name, aliases, derived) to JSON, e.g. from a vitest one-off
  python3 scripts/patternpals/import_funkyorbit.py /tmp/fo/data.json /tmp/fo/catalog.json

Writes lib/patternpals/funkyorbit.ts:
  - FUNKY_ORBIT_PATTERNS: every Funky Orbit pattern not already in the catalog;
  - FUNKY_ORBIT_MATCHES: catalog ids that already are a Funky Orbit pattern (same 4-handed
    siteswap up to rotation, or the same synchronous pair up to rotation / swapping jugglers),
    so those entries get the Funky Orbit link too.
Only facts are stored (notation, clubs, family, star rating, name); no prose is copied.
"""
from __future__ import annotations

import json
import os
import re
import sys
from urllib.parse import quote

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_TS = os.path.join(REPO, 'lib', 'patternpals', 'funkyorbit.ts')
DIG = '0123456789abcdefghijklmnopqrstuvwxyz'
BASE = 'https://funkyorbit.nl/patterns/'


def canon(s: str) -> str:
    s = s.lower().replace(' ', '')
    return min(s[i:] + s[:i] for i in range(len(s)))


def toks(s: str):
    s = re.sub(r'[\s,*x]', '', s.lower())
    t = re.findall(r'\d(?:\.\d)?p?|[a-f]p?', s)
    if not t or ''.join(t) != s:
        return None
    return [((float(x.rstrip('p')) if x[0].isdigit() else DIG.index(x[0])), x.endswith('p')) for x in t]


def prechac_global(seq):
    n = len(seq)
    g = []
    for v, p in seq:
        if abs(v * 2 - round(v * 2)) > 1e-9:
            return None
        gg = round(v * 2)
        if p != (gg % 2 == 1):
            return None
        g.append(gg)
    if n % 2:
        step = (n + 1) // 2
        out = [g[(k * step) % n] for k in range(n)]
    else:
        out = [x for i in range(n) for x in (g[i], g[(i + n // 2) % n])]
    return ''.join(DIG[x] for x in out)


def pair_key(a: str, b: str):
    ta, tb = toks(a), toks(b)
    if not ta or not tb or len(ta) != len(tb):
        return None
    n = len(ta)
    best = None
    for A, B in ((ta, tb), (tb, ta)):
        for k in range(n):
            c = (tuple(A[k:] + A[:k]), tuple(B[k:] + B[:k]))
            if best is None or c < best:
                best = c
    return best


def valid_siteswap(ss: str) -> bool:
    t = [DIG.index(c) for c in ss]
    n = len(t)
    return sum(t) % n == 0 and len({(i + x) % n for i, x in enumerate(t)}) == n


def norm(s: str) -> str:
    return re.sub(r'[^a-z0-9]', '', s.lower())


def ts(s: str) -> str:
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


def main(data_path: str, catalog_path: str) -> None:
    data = json.load(open(data_path, encoding='utf-8'))
    catalog = json.load(open(catalog_path, encoding='utf-8'))
    catalog = [p for p in catalog if 'source:funkyorbit' not in p.get('tags', [])]

    ss_idx: dict[str, list[str]] = {}
    pair_idx: dict[tuple, list[str]] = {}
    names = {norm(p['name']) for p in catalog}
    for p in catalog:
        dv = p.get('derived') or {}
        cands = set()
        if dv.get('siteswap'):
            cands.add(dv['siteswap'])
        if (dv.get('anthology') or {}).get('global'):
            cands.add(dv['anthology']['global'])
        if dv.get('prechac'):
            t = toks(dv['prechac'])
            g = t and prechac_global(t)
            if g:
                cands.add(g)
        for c in cands:
            if re.fullmatch(r'[0-9a-z]+', c.replace(' ', '')):
                ss_idx.setdefault(canon(c), []).append(p['id'])
        if dv.get('syncPair'):
            k = pair_key(*dv['syncPair'])
            if k:
                pair_idx.setdefault(k, []).append(p['id'])

    # The list repeats a few patterns under two families; keep one entry per key.
    fo: dict[str, dict] = {}
    for x in data['all']:
        if x['key'] in fo:
            fo[x['key']]['families'].append(x['family'])
            continue
        fo[x['key']] = dict(x, families=[x['family']])

    present, new, skipped = [], [], []
    for x in fo.values():
        if x.get('ss'):
            if not valid_siteswap(x['ss']):
                skipped.append((x['key'], 'invalid siteswap'))
                continue
            hits = ss_idx.get(canon(x['ss']), [])
        else:
            hits = pair_idx.get(pair_key(x['a'], x['b']) or (), [])
        (present if hits else new).append((x, sorted(set(hits))))

    name_count: dict[str, int] = {}
    for x, _ in new:
        for n in (x.get('name') or '').split(';')[:1]:
            if n.strip():
                name_count[norm(n)] = name_count.get(norm(n), 0) + 1

    def ref(x) -> str:
        notation = x['ss'] if x.get('ss') else (x['a'] + x['b']).replace(' ', '')
        parts = [
            f"key: {ts(x['key'])}",
            f"url: {ts(BASE + '?q=' + quote(notation))}",
            f"family: {ts(' / '.join(x['families']))}",
            f"stars: {x['stars']}",
        ]
        if x.get('name'):
            parts.append(f"name: {ts(x['name'])}")
        return '{ ' + ', '.join(parts) + ' }'

    out = [
        '// GENERATED by scripts/patternpals/import_funkyorbit.py — do not edit by hand.',
        '// Project Funky Orbit (Piet & Mees, https://funkyorbit.nl/patterns/): every two-person club',
        '// passing pattern on their list. Facts only (notation, clubs, family, star rating, name) plus a',
        f"// link back to each pattern; list updated {data.get('updated', '?')}.",
        "import type { FunkyOrbitRef, Pattern } from './types';",
        '',
        'export const FUNKY_ORBIT_HOME = ' + ts(BASE) + ';',
        '',
        '/** Catalog entries that already are a Funky Orbit pattern (same notation); they get the link too. */',
        'export const FUNKY_ORBIT_MATCHES: Record<string, FunkyOrbitRef> = {',
    ]
    matched_ids = set()
    for x, hits in present:
        for h in hits:
            if h not in matched_ids:
                matched_ids.add(h)
                out.append(f'  {ts(h)}: {ref(x)},')
    out += ['};', '', 'export const FUNKY_ORBIT_PATTERNS: Pattern[] = [']

    used_ids: set[str] = set()
    for x, _ in new:
        sync = not x.get('ss')
        if sync:
            t = toks(x['a']) + toks(x['b'])
            clubs = round(sum(v for v, _ in t) / (len(t) / 2))
            notation = f"{x['a']} | {x['b']}"
            pid = 'fo_sync_' + re.sub(r'[^0-9a-z]+', '_', f"{x['a']} {x['b']}".lower()).strip('_')
        else:
            clubs = sum(DIG.index(c) for c in x['ss']) // len(x['ss'])
            notation = x['ss']
            pid = 'fo_' + x['ss']
        assert pid not in used_ids, pid
        used_ids.add(pid)
        fo_names = [n.strip() for n in (x.get('name') or '').split(';') if n.strip()]
        if fo_names:
            name = fo_names[0]
            if name_count.get(norm(name), 0) > 1 or norm(name) in names:
                name = f'{name} ({notation})'
        else:
            name = f'{notation} (sync)' if sync else notation
        assert norm(name) not in names, name
        names.add(norm(name))
        aliases = fo_names[1:]
        if fo_names:
            aliases.append(notation)
        family = ' / '.join(x['families'])
        tags = ['passing', 'source:funkyorbit', 'funkyorbit:' + x['kind'].lower()]
        if 'popcorn' in family.lower():
            tags.append('popcorn')
        derived = [
            "numJugglers: 2",
            "jugglersProvenance: 'Funky Orbit (two-person, 4-handed)'",
            f'numClubs: {clubs}',
            "clubsProvenance: 'Funky Orbit family / average throw'",
        ]
        if sync:
            derived.append(f"syncPair: [{ts(x['a'])}, {ts(x['b'])}]")
            if x.get('alt'):
                derived.append(f"syncSiteswap: {ts(x['alt'])}")
        else:
            derived.append(f"siteswap: {ts(x['ss'])}")
        derived.append("notationSource: 'Project Funky Orbit'")
        derived.append(f'funkyOrbit: {ref(x)}')
        level = 'Advanced' if x['stars'] >= 2.5 or clubs >= 8 else 'Intermediate'
        out += [
            '  {',
            f'    id: {ts(pid)},',
            f'    name: {ts(name)},',
            f"    difficulty: '{level}',",
            '    difficultyProvenance: { confidence: \'curated\', source: \'community\', note: '
            + ts(f"Funky Orbit difficulty {x['stars']}★ (their {x['score']} score), mapped to a level.") + ' },',
            '    requiredJugglers: 2,',
            '    numJugglers: 2,',
            f'    numObjects: {clubs},',
            "    props: ['clubs'],",
            f"    description: {ts(f'{clubs}-club two-person pattern from Project Funky Orbit ({family}).')},",
            f"    tags: [{', '.join(ts(t) for t in tags)}],",
            '    prerequisites: [],',
            "    patternType: 'passing',",
            f"    timing: '{'sync' if sync else 'async'}',",
        ]
        if aliases:
            out.append(f"    aliases: [{', '.join(ts(a) for a in aliases)}],")
        out += ['    derived: { ' + ', '.join(derived) + ' },', '  },']
    out += ['];', '']
    open(OUT_TS, 'w', encoding='utf-8').write('\n'.join(out))
    print(f'funky orbit: {len(fo)} patterns; already present {len(present)} '
          f'({len(matched_ids)} catalog ids linked); added {len(new)}; skipped {len(skipped)} {skipped}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
