#!/bin/bash
# The full recheck, old against new against miss: every page, all sides side by side, then a summary. About 1 minute per round.
#   recheck.sh <workdir> [rounds]     rounds: how often the tours run (1; use 3 before a commit, since single mansion views vary)
# OLD=<commit> compares with another commit than the game before the Blender art. Results stay in <workdir>/recheck.
set -u
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; W=$(cd "$1" && pwd); N=${2:-1}; R=$W/recheck; rm -rf "$R"; mkdir -p "$R"
keep() { mkdir -p "$R/$3/$1"; mv "$W/$1/$2.json" "$R/$3/$1/$2.json"; }
one() { "$HERE/run.sh" "$W" "$1" "$2" "$4" && keep "$1" "$2" "$3"; }
lane() {
  if [ $1 = miss ]; then for m in town mansion; do one miss tour $m-1 "map=$m&pics=0"; done
  else for r in $(seq $N); do for m in town mansion; do one $1 tour $m-$r "map=$m&pics=0"; done; done; one $1 faces all types=all; one $1 guns all pics=0; one $1 heroes all ''; one $1 moves all ''; one $1 bosses all ''; fi
  if [ $1 = new ]; then one new guest all local; fi
  for p in kinds check stomp play; do one $1 $p all ''; done; one $1 items all do=cost,use
}
for s in old new miss; do lane $s & done; wait
for m in town mansion; do echo "== $m, round 1"; python3 "$HERE/compare.py" "$R/$m-1" | head -8; done
python3 "$HERE/names.py"
python3 - "$R" "$N" <<'P'
import json, os, sys
R, rounds = sys.argv[1], int(sys.argv[2])
def get(side, page, box='all'):
    try: return json.load(open(f'{R}/{box}/{side}/{page}.json'))
    except FileNotFoundError: return None
def say(good, what): print(' ok  ' if good else 'LOOK ', what)
print('== summary')
for side in ('old', 'new', 'miss'):
    for box in sorted(os.listdir(R)):
        for page in ('tour',) if box != 'all' else ('kinds', 'check', 'stomp', 'play', 'items') + (('faces', 'guns', 'heroes', 'moves', 'bosses') if side != 'miss' else ()) + (('guest',) if side == 'new' else ()):
            d = get(side, page, box)
            if d is None:
                if box == 'all' or side != 'miss' or box.endswith('-1'): say(False, f'{side} {page} {box}: no result')
                continue
            bad = [str(e)[:160] for e in d.get('errors', []) if not (side == 'miss' and 'No sculpted' in str(e))] + ([d['err'][:160]] if d.get('err') else [])
            if bad or d.get('glError'): say(False, f'{side} {page} {box}: {len(bad)} errors, GL {d.get("glError")}: {bad[:3]}')
for m in ('town', 'mansion'):
    over = None
    for r in range(1, rounds + 1):
        o, n = get('old', 'tour', f'{m}-{r}'), get('new', 'tour', f'{m}-{r}')
        now = {tuple(a[:3]) for a, b in zip(o['rows'], n['rows']) if any(q > p * 1.04 for p, q in zip(a[3:], b[3:]))}
        over = now if over is None else over & now
    say(not over, f'{m}: {len(over)} of {len(o["rows"])} views over 4% in every one of {rounds} round(s) {sorted(over)[:6]}')
p = {s: get(s, 'play') for s in ('old', 'new', 'miss')}
for k in ('grid', 'gridOpen', 'gates'):
    a, b, c = (str(p[s][k]).split(':')[0] for s in ('old', 'new', 'miss'))
    say(p['new'][k] == p['miss'][k], f'collision, {k}: the same with and without the Blender files ({b}, {c})')
    say(p['old'][k] == p['new'][k], f'collision, {k}: the same as before ({a} -> {b}; differs only if you added or removed something solid)')
say(all(d['mem'][-1] == d['mem'][-2] for d in p.values()), f'memory level after new games: {[d["mem"][-1] for d in p.values()]}')
k = {s: get(s, 'kinds') for s in ('old', 'new')}
for m in ('town', 'mansion'):
    a, b = (k[s][m]['crowd100'] for s in k)
    say(b['main'] <= a['main'] and b['mainTri'] + b['shadowTri'] <= (a['mainTri'] + a['shadowTri']) * 1.04, f'{m}, 100 monsters: calls {a["main"]} + {a["shadow"]} -> {b["main"]} + {b["shadow"]}, triangles {a["mainTri"]} + {a["shadowTri"]} -> {b["mainTri"]} + {b["shadowTri"]}')
    a, b = (k[s][m]['per'] for s in k)
    diff = [t for t in a if t in b and (a[t]['r'], a[t]['root']) != (b[t]['r'], b[t]['root'])]
    say(not diff, f'{m}: hit radius and scale of every monster {diff}')
a, b = get('old', 'faces') or {}, get('new', 'faces') or {}
kinds = [t for t in b if t != 'errors']
more = [t for t in kinds if t in a and (b[t]['meshes'] > a[t]['meshes'] or b[t]['shadowMeshes'] > a[t]['shadowMeshes'] or b[t]['tris'] > a[t]['tris'])]
say(not more, f'{len(kinds)} monsters: none has more meshes, shadow meshes or triangles than before {more}')
for page, skip, what in (('moves', ('gear',), 'mansion heights, collision, pads and pendulums'), ('bosses', ('mem', 'seen', 'withBlob', 'meshes'), 'boss fights with the same random numbers')):
    a, b = get('old', page) or {}, get('new', page) or {}
    diff = [q for q in a if q != 'errors' and q.replace('g-', '') not in skip and a[q] != b.get(q)]
    say(a and b and not diff, f'{what}: the same numbers {diff}')
say(b and not any(b['differentPixels'] + b['g-differentPixels']), 'Mirage and her clone: no pixel differs')
c = (get('new', 'guest') or {}).get('checks', {})
say(c and c['host'] == c['guest'], 'a co-op guest in the same browser sees all monsters')
P
