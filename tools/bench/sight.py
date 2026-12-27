"""sight.py <workdir>: writes the result of the last `run.sh <workdir> new sight` into src/mansion-sight.js.
New pairs are added to the table (rays) or listed and added (?views). Repeat both with other seeds until nothing is new.
After moving walls add `fresh` to a rays run, to start over."""
import json, os, re, sys
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'mansion-sight.js')
found, text = json.load(open(f'{sys.argv[1]}/new/sight.json')), open(path).read()
assert not found['errors'], found['errors']
LETTERS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
rows = re.findall(r"  '(\d\|[^']+)': '(\w+)',", text)
parts = [r[0] for r in rows]
sight = {p: {parts[LETTERS.index(c)] for c in row} for p, row in rows}
before = sum(map(len, sight.values()))
if 'keys' in found:
    parts, old = found['keys'], {} if 'fresh' in sys.argv else sight
    sight = {p: {parts[i] for i in seen} | {p} | old.get(p, set()) for p, seen in zip(parts, found['seen'])}
    for p in parts:          # who is seen can look back
        for q in list(sight[p]): sight[q].add(p)
else:
    print(found['views'], 'views,', len(found['bad']), 'looked different')
    for d, here, who, *_ in found['bad']: print(' ', d, 'pixels from', here, 'missing', who)
    for p, q in found['add']: sight[p].add(q)
table = ''.join(f"  '{p}': '{''.join(LETTERS[parts.index(q)] for q in sorted(sight[p], key=parts.index))}',\n" for p in parts)
open(path, 'w').write(re.sub(r'(const SIGHT = \{\n).*?(\};)', lambda m: m[1] + table + m[2], text, count=1, flags=re.S))
print(before, '->', sum(map(len, sight.values())), 'pairs')
