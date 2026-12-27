"""compare.py <workdir>: tour results, old against new. The gate: at most 4% over the original, in total, not per batch."""
import json, sys
o, n = (json.load(open(f'{sys.argv[1]}/{s}/tour.json')) for s in ('old', 'new'))
print('map', o['map'], n['map'], '| errors old', o['errors'], 'new', n['errors'], '| GL', n.get('glError'), '| new game ms', o.get('newGameMs'), n.get('newGameMs'), '| views', len(o['rows']), len(n['rows']))
assert [r[:3] for r in o['rows']] == [r[:3] for r in n['rows']], 'the two sides sampled different spots: did collision change?'
avg = lambda x, i: sum(r[i] for r in x['rows']) / max(1, len(x['rows']))
names = {3: 'draw calls, colour', 4: 'draw calls, shadow', 5: 'triangles, colour', 6: 'triangles, colour + shadow'}
for i, name in names.items():
    print(f'{name:28} {avg(o, i):9.0f} -> {avg(n, i):9.0f}  {avg(n, i) / max(1, avg(o, i)) * 100 - 100:+.1f}%')
pairs = list(zip(o['rows'], n['rows']))
print('views over the old cost at all:', sum(any(q > p for p, q in zip(a[3:], b[3:])) for a, b in pairs))
over = sorted(((b[i] / max(1, a[i]) * 100 - 100, names[i], a[:3], a[i], b[i]) for a, b in pairs for i in names if b[i] > a[i] * 1.04), key=lambda v: -v[0])
print('over the 4% limit:', len(over), '(change, what, [x, z, heading], old, new)')
for v in over[:15]: print(f'  {v[0]:+.1f}%', *v[1:])
