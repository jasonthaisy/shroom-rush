"""Shroom Town's square and roads, all in one file: assets/props/square.glb.

Fountain, Old Mill and its blades, the square's walls, torches, banners, hay and the monsters' burrows.
Same rules as town.py: game size, ground at the origin, facing +z, and *trim* pieces throw no shadow.
src/map.js and src/scenery.js place everything.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, build, export, triangles, TAU
from kit import WOOD, WOOD_DARK, WOOD_LIGHT, STONE, STONE_DARK, STONE_LIGHT, GOLD, GOLD_DARK, GOLD_LIGHT, IRON, IRON_LIGHT, grey, wood, stone, gold

MORTAR = rgb(0x6a6270)
LEAF_DARK, LEAF, LEAF_LIGHT = rgb(0x3f7a34), rgb(0x6db648), rgb(0xb6e070)


def turned(part, start, angle):
    """Swing everything added since vertex `start` round the middle: angle 0 stays at the front."""
    m = Matrix.Rotation(angle, 3, 'Y')
    for i in range(start, len(part.v)):
        part.v[i] = m @ part.v[i]
        if i in part.n:
            part.n[i] = m @ part.n[i]


def pillow(part, points, out, paint, bulge=0.5, glow=0.0, flat=()):
    """A flat face lit as if it were a plump stone: its normals lean away from the middle.
    flat: x positions where it runs on into the next stone and stays level."""
    start, out = len(part.v), Vector(out).normalized()
    part.poly(points, out, paint, glow)
    mid = sum(map(Vector, points), Vector()) / len(points)
    for i in range(start, len(part.v)):
        lean = (part.v[i] - mid).normalized() * bulge
        if part.v[i].x in flat:
            lean = Vector((0, math.copysign(bulge * 0.8, lean.y), 0))
        part.n[i] = (out + lean).normalized()


def cut(x0, x1, y0, y1, c, left=True, right=True):
    """A rectangle with its corners cut off; a side that runs on into the next cell stays straight."""
    out = [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
    if not left:
        out[5:] = [(x0, y1)]; out[0] = (x0, y0)
    if not right:
        out[1:5] = [(x1, y0), (x1, y1)]
    return out


# ---------- walls round the square: one side of a 2-wide cell, and the top with its battlement ----------
def wall(seed, ivy=False):
    g, t, rnd = Part(0), Part(0), random.Random(seed)
    g.poly([(-1, 0, 1), (1, 0, 1), (1, 2.4, 1), (-1, 2.4, 1)], (0, 0, 1), lambda p: mix(mix(MORTAR, (0, 0, 0), 0.3), MORTAR, smooth(0, 1, p.y)))
    rows = [0.03, 0.62, 1.2, 1.8, 2.37]
    for row in range(4):
        y0, y1 = rows[row] + 0.018, rows[row + 1] - 0.018
        if row % 2:
            a, b = -0.5 + rnd.uniform(-0.1, 0.1), 0.5 + rnd.uniform(-0.1, 0.1)
            spans = [(-1, a, False, True), (a, b, True, True), (b, 1, True, False)]
        else:
            m = rnd.uniform(-0.22, 0.22)
            spans = [(-1, m, True, True), (m, 1, True, True)]
        for x0, x1, left, right in spans:
            tone = rnd.uniform(-0.2, 0.26) if left and right else 0   # halves meet their other half next door, so they match
            warm = mix(STONE, rgb(0xc0a184), 0.6 if rnd.random() < 0.4 and left and right else 0)
            low = smooth(-0.6, 1.5, y0)
            dark, light = mix(STONE_DARK, warm, 0.25 + 0.4 * low + tone), mix(warm, STONE_LIGHT, 0.12 + 0.35 * low + tone)
            pts = cut(x0 + (0.018 if left else 0), x1 - (0.018 if right else 0), y0, y1, 0.07, left, right)
            pillow(t, [(x, y, 1.03) for x, y in pts], (0, 0, 1), lambda p: mix(dark, light, smooth(y0, y1, p.y)), flat=[x for x, own in ((-1, left), (1, right)) if not own])
    # the coping sticks out a little and runs past the corner to meet the next side
    E = 1.09
    lip = lambda p: mix(mix(STONE_DARK, STONE, 0.45), STONE_LIGHT, smooth(2.36, 2.62, p.y))
    g.poly([(-E, 2.36, 1), (E, 2.36, 1), (E, 2.36, E), (-E, 2.36, E)], (0, -1, 0), mix(STONE_DARK, MORTAR, 0.5))
    k = len(g.v)
    g.poly([(-E, 2.36, E), (E, 2.36, E), (E, 2.62, E), (-E, 2.62, E)], (0, 0, 1), lip)
    for i in (k + 2, k + 3):
        g.n[i] = Vector((0, 0.7, 0.7))
    x = rnd.uniform(-0.3, 0.3)
    t.poly([(x - 0.02, 2.37, E + 0.004), (x + 0.02, 2.37, E + 0.004), (x + 0.02, 2.62, E + 0.004), (x - 0.02, 2.62, E + 0.004)], (0, 0, 1), MORTAR)
    if ivy:
        for x, y, r in ((-0.5, 2.5, 0.2), (-0.22, 2.36, 0.19), (-0.62, 2.16, 0.17), (-0.36, 1.96, 0.18), (-0.1, 2.08, 0.13), (-0.5, 1.7, 0.14), (-0.28, 1.5, 0.12), (0.1, 2.5, 0.16)):
            leaf(t, (x, y, E + 0.02 if y > 2.2 else 1.07), r, rnd.uniform(-0.5, 0.5))
    return g, t


def leaf(part, at, r, lean):
    """A pointed leaf hanging flat against a wall."""
    at = Vector(at)
    m = Matrix.Rotation(lean, 3, 'Z')
    pts = [at + m @ Vector(p) * r for p in ((0, 0.9, 0), (-0.85, 0.35, 0.1), (0, -1.1, 0.25), (0.85, 0.35, 0.1))]
    ids = [part._vert(p, c, 0.05, 0) for p, c in zip(pts, (LEAF_DARK, LEAF, LEAF_LIGHT, LEAF))]
    part._faces([[ids[0], ids[1], ids[2]], [ids[0], ids[2], ids[3]]], at - Vector((0, 0, 1)))


def wall_top():
    """The top of a cell, and its battlement."""
    g = Part(0)
    g.poly([(-1.09, 2.62, -1.09), (1.09, 2.62, -1.09), (1.09, 2.62, 1.09), (-1.09, 2.62, 1.09)], (0, 1, 0), mix(STONE, STONE_LIGHT, 0.75))
    rows = []
    for r, y, c in ((0.47, 2.6, mix(STONE_DARK, STONE, 0.4)), (0.49, 2.98, mix(STONE, STONE_LIGHT, 0.4)), (0.37, 3.12, STONE_LIGHT)):
        rows.append([g._vert((a * r, y, b * r), c, 0, 0) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for a, b in zip(rows, rows[1:]):
        g._faces([[a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]] for k in range(4)], (0, 2.8, 0))
    g._faces([rows[2]], (0, 2.8, 0))
    return g


def wall_inside():
    """A cell with walls all round it: only its top can be seen."""
    return Part(0).poly([(-1, 2.62, -1), (1, 2.62, -1), (1, 2.62, 1), (-1, 2.62, 1)], (0, 1, 0), mix(STONE, STONE_LIGHT, 0.75))


# ---------- fountain ----------
def fountain():
    g, t, w = Part(0), Part(0), Part(0)
    seg, rnd = 16, random.Random(3)
    basin = [(2.68, 0.0), (2.66, 0.14), (2.5, 0.24), (2.5, 0.62), (2.78, 0.74), (2.7, 0.96), (2.36, 0.96), (2.28, 0.78)]
    def paint(p, k, a):
        r = math.hypot(p.x, p.z)
        if 0.2 < p.y < 0.65:
            return MORTAR
        return mix(mix(STONE_DARK, STONE, 0.5), STONE_LIGHT, smooth(0.05, 0.95, p.y)) if r > 2.35 else mix(STONE_DARK, STONE, 0.6)
    g.lathe(basin, seg, paint, away=(0, 0.4, 0))
    for k in range(seg):   # fat stones round the basin
        a0, a1 = (k + 0.05) / seg * TAU, (k + 0.95) / seg * TAU
        at = lambda u, y: Vector((math.sin(a0 + (a1 - a0) * u) * 2.56, y, math.cos(a0 + (a1 - a0) * u) * 2.56))
        tone = rnd.uniform(-0.12, 0.22)
        lo, hi = mix(STONE_DARK, STONE, 0.45 + tone), mix(STONE, STONE_LIGHT, 0.45 + tone)
        mid = at(0.5, 0)
        pillow(t, [at(u, y) for u, y in ((0.1, 0.23), (0.9, 0.23), (1, 0.31), (1, 0.56), (0.9, 0.65), (0.1, 0.65), (0, 0.56), (0, 0.31))], mid, lambda p: mix(lo, hi, smooth(0.23, 0.63, p.y)))
    # column and the small dish that spills into the basin
    column = [(0.78, 0.7), (0.74, 1.0), (0.44, 1.16), (0.33, 1.4), (0.36, 1.62), (1.0, 1.92), (1.04, 2.08), (0.86, 2.04)]
    g.lathe(column, 12, lambda p, k, a: mix(mix(STONE_DARK, STONE, 0.35), STONE_LIGHT, max(smooth(1.75, 2.1, p.y), smooth(1.2, 0.9, p.y) * 0.5) if p.y > 1.3 or p.y < 1.2 else 0.2), away=(0, 1.4, 0))
    g.lathe([(0.44, 2.0), (0.4, 2.2), (0.5, 2.32)], 8, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, smooth(2.0, 2.34, p.y)), glow=0.08, away=(0, 2.1, 0))
    ball = Part(0)
    ball.ball((0, 2.82, 0), (1.2, 1.2, 1.2), 12, 7, lambda p, k, a: mix(rgb(0x2f86c4), rgb(0xa4e6fa), smooth(0.1, 0.85, k)), glow=0.15)
    skin = ball.surface()
    for side in (1, -1):
        for n, size in (((0.5, 0.75, 0.75), (0.17, 0.11)), ((0.18, 0.5, 0.95), (0.06, 0.06))):
            ball.patch(skin, (0, 2.82, 0), (n[0] * side, n[1], n[2] * side), (0, 1, 0), size, 8, 1, lambda u, v, f: (1, 1, 1), glow=0.6, away=(0, 2.82, 0))
    join(g, ball)
    # water: white here; the texture that scrolls over it comes from the game
    deep, pale, foam = rgb(0x3f9fdc), rgb(0x86d6f4), rgb(0xe4f8ff)
    ring = lambda r, y, c: [w._vert((math.sin(k / seg * TAU) * r, y, math.cos(k / seg * TAU) * r), c, 0, 0) for k in range(seg)]
    bands = [ring(2.31, 0.84, foam), ring(2.12, 0.84, pale), ring(1.3, 0.84, deep), ring(0.7, 0.84, pale)]
    for a, b in zip(bands, bands[1:]):
        w._faces([[a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]] for k in range(seg)], (0, -9, 0))
    w.poly([(math.sin(k / 10 * TAU) * 0.9, 2.07, math.cos(k / 10 * TAU) * 0.9) for k in range(10)], (0, 1, 0), pale)
    for k in range(4):
        a = (k + 0.5) / 4 * TAU
        o, s = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))
        path = [o * r + Vector((0, y, 0)) for r, y in ((0.82, 2.09), (1.14, 2.1), (1.42, 1.65), (1.54, 0.8))]
        w.sweep(path, s, 0.36, 0.09, lambda p: mix(foam, pale, smooth(0.0, 1.0, abs(p.y - 1.5) * -1.6 + 1.1)), caps=False)
        w.poly([o * 1.55 + (o * math.cos(q / 8 * TAU) + s * math.sin(q / 8 * TAU)) * (0.4 if q % 2 else 0.31) + Vector((0, 0.855, 0)) for q in range(8)], (0, 1, 0), foam)
    return g, t, w


def join(a, b):
    k = len(a.v)
    a.v += b.v; a.c += b.c; a.g += b.g; a.t += b.t
    a.n.update({i + k: n for i, n in b.n.items()})
    a.f += [tuple(i + k for i in f) for f in b.f]


# ---------- Old Mill ----------
def mill():
    g, t, rnd = Part(0), Part(0), random.Random(8)
    seg = 16
    R = lambda y: 2.92 - 0.5 * smooth(0, 7, y) - 0.02 * y   # the tower narrows towards the top
    g.lathe([(3.06, 0), (3.1, 0.2), (3.1, 0.95), (2.94, 1.08), (2.8, 1.08)], seg, lambda p, k, a: mix(mix(STONE_DARK, MORTAR, 0.6), STONE_LIGHT, smooth(0.85, 1.05, p.y)), away=(0, 0.5, 0))
    for row in range(2):   # footing of fat stones
        for k in range(14):
            a0, a1 = (k + 0.03 + row * 0.5) / 14 * TAU, (k + 0.97 + row * 0.5) / 14 * TAU
            r = 3.2
            y0, y1 = 0.05 + row * 0.46, 0.47 + row * 0.44
            at = lambda u, y: Vector((math.sin(a0 + (a1 - a0) * u) * r, y, math.cos(a0 + (a1 - a0) * u) * r))
            tone = rnd.uniform(-0.12, 0.25)
            lo, hi = mix(STONE_DARK, STONE, 0.35 + tone + row * 0.2), mix(STONE, STONE_LIGHT, 0.25 + tone + row * 0.2)
            pillow(t, [at(u, y) for u, y in ((0.1, y0), (0.9, y0), (1, y0 + 0.1), (1, y1 - 0.1), (0.9, y1), (0.1, y1), (0, y1 - 0.1), (0, y0 + 0.1))], at(0.5, 0), lambda p: mix(lo, hi, smooth(y0, y1, p.y)))
    plaster = lambda p, k, a: mix(mix(rgb(0xcf9f70), rgb(0xf8e8c4), smooth(1.0, 2.6, p.y)), rgb(0xb0806e), smooth(5.7, 7.1, p.y) * 0.8)
    g.lathe([(R(y), y) for y in (1.0, 2.6, 4.2, 5.8, 7.15)], seg, plaster, away=(0, 4, 0))
    for y, h in ((4.05, 0.3), (6.75, 0.34)):   # timber hoops
        r = R(y)
        t.lathe([(r - 0.05, y - h / 2), (r + 0.13, y - h / 2), (r + 0.13, y + h / 2), (r - 0.05, y + h / 2)], seg, lambda p, k, a: mix(WOOD_DARK, WOOD_LIGHT, smooth(-h / 2, h / 2, p.y - y) * 0.7 + 0.15), away=(0, y, 0))
    for k in range(8):   # posts between the hoops, leaning with the wall
        start = len(t.v)
        t.sweep([(0, y, R(y) + 0.02) for y in ((1.0, 4.0) if k % 2 else (4.1, 6.7))], (1, 0, 0), 0.26, 0.2, lambda p: mix(WOOD_DARK, WOOD, smooth(0.8, 4, p.y)), caps=False)
        turned(t, start, (k + 0.5) / 8 * TAU)
    for a, y in ((0.75, 2.6), (2.3, 5.4), (-2.0, 3.0), (-0.9, 5.2), (1.3, 5.0), (3.3, 2.2)):   # patches where the bricks show
        for dx, dy, w in ((-0.2, 0.13, 0.36), (0.22, 0.13, 0.4), (0.0, -0.12, 0.44), (0.42, -0.12, 0.3)):
            start, z = len(t.v), R(y) + 0.03
            pillow(t, [(dx - w / 2, y + dy - 0.1, z), (dx + w / 2, y + dy - 0.1, z), (dx + w / 2, y + dy + 0.1, z), (dx - w / 2, y + dy + 0.1, z)], (0, 0, 1), lambda p: mix(rgb(0xb06a4c), rgb(0xd99a70), smooth(-0.1, 0.1, p.y - y - dy)))
            turned(t, start, a)
    # doors front and back, round windows all about
    ring = lambda r, n: [(math.cos(k / n * TAU) * r, math.sin(k / n * TAU) * r) for k in range(n)]
    for a, y, r in ((0, 3.2, 0.42), (math.pi / 2, 3.1, 0.44), (-math.pi / 2, 3.1, 0.44), (math.pi, 5.5, 0.44), (math.pi / 2 + 0.3, 5.6, 0.34), (-math.pi / 2 - 0.3, 5.6, 0.34)):
        start, z = len(t.v), R(y) + 0.02
        frame = [t._vert((x, y + v, z + d), mix(WOOD_DARK, WOOD_LIGHT, smooth(-r, r, v) if d else 0), 0, 0) for q, d in ((r + 0.2, -0.12), (r + 0.17, 0.12), (r, 0.12)) for x, v in ring(q, 10)]
        t._faces([[frame[b * 10 + k], frame[b * 10 + (k + 1) % 10], frame[b * 10 + 10 + (k + 1) % 10], frame[b * 10 + 10 + k]] for b in (0, 1) for k in range(10)], (0, y, z - 2))
        t.poly([(x, y + v, z + 0.06) for x, v in ring(r + 0.02, 10)], (0, 0, 1), lambda p: mix(rgb(0xffa83c), rgb(0xfff0a0), smooth(-r, r, p.y - y)), glow=0.7)
        for w, h in ((r * 2, 0.08), (0.08, r * 2)):
            t.poly([(-w / 2, y - h / 2, z + 0.09), (w / 2, y - h / 2, z + 0.09), (w / 2, y + h / 2, z + 0.09), (-w / 2, y + h / 2, z + 0.09)], (0, 0, 1), WOOD)
        turned(t, start, a)
    for a in (0, math.pi):
        start = len(t.v)
        arch = lambda r, y0, n: [(-r, y0)] + [(-math.cos(k / n * math.pi) * r, 1.5 + math.sin(k / n * math.pi) * r * 0.95) for k in range(n + 1)] + [(r, y0)]
        t.poly([(x, y, 3.2) for x, y in arch(0.68, 0.1, 6)], (0, 0, 1), lambda p: mix(rgb(0x7a3f26), rgb(0xb8693a), smooth(0.2, 2.1, p.y)))
        for x in (-0.23, 0.23):
            t.poly([(x - 0.02, 0.15, 3.21), (x + 0.02, 0.15, 3.21), (x + 0.02, 2.0, 3.21), (x - 0.02, 2.0, 3.21)], (0, 0, 1), rgb(0x5c2e1e))
        rows = [[t._vert((x, y, z), mix(STONE if z > 3 else STONE_DARK, STONE_LIGHT, smooth(0.2, 2.2, y) if z > 3 else 0.3), 0, 0) for x, y in arch(r, 0, 6)] for r, z in ((0.95, 2.6), (0.93, 3.34), (0.68, 3.34), (0.66, 3.15))]
        t._faces([[a[i], a[i + 1], b[i + 1], b[i]] for a, b in zip(rows[:3], rows[1:3]) for i in range(8)], (0, 1.0, 2.4))
        for i in range(8):   # the inner edge looks at the door
            at = (t.v[rows[2][i]] + t.v[rows[2][i + 1]]) / 2
            t._faces([[rows[2][i], rows[2][i + 1], rows[3][i + 1], rows[3][i]]], (at.x * 5, 1.2 + (at.y - 1.2) * 5, 3.2))
        t.box((0, 0.1, 3.42), (1.8, 0.2, 0.6), stone(0.2), bevel=0.05, skip=('-y',))
        t.ball((0.42, 1.1, 3.25), (0.15, 0.15, 0.15), 5, 2, lambda p, k, a: mix(GOLD, GOLD_LIGHT, k), glow=0.2)
        turned(t, start, a)
    # beam that carries the blades
    g.box((0, 6, 2.72), (0.62, 0.62, 1.1), wood(0.62), bevel=0.08, skip=('-z',))
    # a swooping witch-hat roof with rows of round shingles
    line = curve([(0.0, 10.15, 0), (0.55, 9.2, 0), (1.45, 8.2, 0), (2.5, 7.35, 0), (3.5, 6.88, 0)], 25)
    def on(v, lift=0.0):
        k = max(0, min(1, v)) * 24
        i = min(23, int(k))
        d = (line[i + 1] - line[i]).normalized()
        p = line[i].lerp(line[i + 1], k - i) + Vector((-d.y, d.x, 0)) * lift
        return p.x, p.y
    red = rgb(0xb8452f)
    g.lathe([on(v) for v in (0, 0.3, 0.6, 1)] + [(on(1)[0] * 1.02 + 0.05, on(1)[1] + 0.07), (3.46, 6.76), (2.3, 6.95)], seg, lambda p, k, a: mix(rgb(0x6a2a22), red, 0.3) if k < 0.7 else WOOD_DARK if k > 0.9 else WOOD, away=(0, 7.6, 0))
    rows = ((0.16, 6), (0.37, 9), (0.58, 12), (0.79, 15), (1.0, 18))
    v0 = 0.0
    for row, (v1, n) in enumerate(rows):
        for k in range(n):
            tone = rnd.uniform(0.82, 1.04)
            pts, look = [], []
            for u, dv, lift, c in ((0, 0, 0.02, 0.62), (1, 0, 0.02, 0.62), (1, 0.7, 0.07, 1.0), (0.74, 1, 0.1, 1.18), (0.26, 1, 0.1, 1.18), (0, 0.7, 0.07, 1.0)):
                a = (k + u + row * 0.5) / n * TAU
                r, y = on(max(0, v0 - 0.04) + (v1 + 0.015 - max(0, v0 - 0.04)) * dv, lift)
                r /= math.cos(math.pi / n) if u in (0, 1) else 1   # flat shingles on a round roof: push the corners out
                pts.append(Vector((math.sin(a) * r, y, math.cos(a) * r)))
                look.append(tuple(min(1, x * c * tone) for x in red))
            mid = sum(pts, Vector()) / 6
            r, y = on((v0 + v1) / 2)
            r2, y2 = on((v0 + v1) / 2 + 0.05)
            a = (k + 0.5 + row * 0.5) / n * TAU
            nrm = Vector((math.sin(a) * (y - y2), r2 - r, math.cos(a) * (y - y2)))
            ids = [t._vert(p, c, 0.05, 0) for p, c in zip(pts, look)]
            for i in ids:
                t.n[i] = nrm.normalized()
            t._faces([[ids[0], ids[j], ids[j + 1]] for j in range(1, 5)], mid - nrm.normalized())
        v0 = v1
    t.lathe([(0.0, 9.85), (0.2, 9.95), (0.1, 10.08), (0.24, 10.28), (0.2, 10.44), (0.0, 10.6)], 8, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, smooth(9.95, 10.5, p.y)), glow=0.1, away=(0, 10.2, 0))
    return g, t


def blades():
    """Four cloth sails on wooden frames, round a hub at the origin."""
    g = Part(0)
    cream, dusk = rgb(0xfff2d4), rgb(0xd9b48c)
    for k in range(4):
        start = len(g.v)
        g.sweep([(0, 0.1, 0), (0, 2.4, 0.03), (0, 4.85, 0)], (1, 0, 0), 0.2, 0.2, lambda p: mix(WOOD_DARK, WOOD_LIGHT, smooth(0, 5, p.y)))
        rows = [(0.75, 0.62, 0.0), (1.8, 0.86, 0.1), (3.1, 0.98, 0.1), (4.5, 1.06, 0.0)]
        for f in (1, -1):   # cloth filled by the wind, seen from both sides
            ids = [[g._vert((x, y, 0.02 + puff * (0.4 if x < 0.2 or x > w - 0.1 else 1) + f * 0.012), mix(dusk, cream, 0.35 + 0.5 * smooth(0.3, 2.5, y) + (0.2 if x > 0.2 else 0)), 0.06, 0) for x in (0.06, w * 0.55, w)] for y, w, puff in rows]
            g._faces([[a[i], a[i + 1], b[i + 1], b[i]] for a, b in zip(ids, ids[1:]) for i in (0, 1)], (0.5, 2.5, -9 * f))
        for y, w, puff in rows:
            g.box(((w - 0.06) / 2 + 0.02, y, 0.06 + puff * 0.8), (w + 0.1, 0.11, 0.08), lambda p, n: mix(WOOD, WOOD_LIGHT, 0.7 if n.y > 0.5 else 0.25), skip=('-x', '-y'))
        a = [Vector((w, y, 0.05)) for y, w, _ in rows]
        g.sweep([a[0], a[1], a[3]], (0, 0, 1), 0.1, 0.1, lambda p: mix(WOOD, WOOD_LIGHT, 0.3), caps=False)
        m = Matrix.Rotation(k * math.pi / 2, 3, 'Z')
        for i in range(start, len(g.v)):
            g.v[i] = m @ g.v[i]
            if i in g.n:
                g.n[i] = m @ g.n[i]
    spin = Matrix.Rotation(math.pi / 2, 3, 'X')
    start = len(g.v)
    g.lathe([(0.42, -0.2), (0.46, 0.0), (0.42, 0.16), (0.26, 0.2), (0.24, 0.3), (0.0, 0.42)], 10, lambda p, k, a: mix(WOOD_DARK, WOOD_LIGHT, smooth(-0.2, 0.16, p.y)) if p.y < 0.17 else mix(GOLD, GOLD_LIGHT, smooth(0.2, 0.4, p.y)), glow=0.04, away=(0, 0, 0))
    for i in range(start, len(g.v)):
        g.v[i] = spin @ g.v[i]
    return g


# ---------- torch, flame, banner ----------
def torch():
    """Its cup sits at the origin; the pole reaches down 2.4, so a short torch just stands deeper."""
    g = Part(0)
    g.lathe([(0.13, -2.45), (0.085, -1.2), (0.1, -0.1)], 6, lambda p, k, a: mix(WOOD_DARK, WOOD, smooth(-2.4, -0.3, p.y)), away=(0, -1.2, 0))
    g.lathe([(0.12, -0.5), (0.14, -0.46), (0.14, -0.36), (0.12, -0.32)], 6, GOLD_PAINT, glow=0.06, away=(0, -0.41, 0))
    g.lathe([(0.09, -0.17), (0.17, -0.09), (0.25, 0.09), (0.27, 0.14), (0.21, 0.14), (0.0, 0.1)], 8, lambda p, k, a: rgb(0xff8a30) if k > 0.95 else GOLD_LIGHT if p.y > 0.13 else mix(IRON, IRON_LIGHT, smooth(-0.17, 0.12, p.y)), glow=0.08, away=(0, -0.1, 0))
    return g


GOLD_PAINT = lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, k)


def flame():
    """A plump teardrop with a curled tip and a bright heart, standing on the origin."""
    g = Part(0)
    bend = lambda p: (p.x + 0.1 * smooth(0.2, 0.62, p.y) ** 2, p.y, p.z)
    c = [rgb(0xfff2a0), rgb(0xffd048), rgb(0xff9a28), rgb(0xf2602a)]
    g.lathe([(0.0, -0.05), (0.17, 0.02), (0.2, 0.16), (0.12, 0.36), (0.0, 0.64)], 6, lambda p, k, a: mix(mix(c[0], c[1], smooth(-0.02, 0.1, p.y)), mix(c[2], c[3], smooth(0.3, 0.64, p.y)), smooth(0.05, 0.34, p.y)), glow=0.75, bend=bend, away=(0, 0.2, 0))
    return g


def banner():
    """Hangs from its rod against a wall; the origin is the middle of the cloth's old place."""
    g = Part(0)
    dark, red, light = rgb(0x8a2430), rgb(0xc93a38), rgb(0xe8604c)
    xs = [-0.55, -0.28, 0, 0.28, 0.55]
    hem = [-0.86, -0.72, -0.98, -0.72, -0.86]
    wave = [0.0, 0.07, 0.01, 0.07, 0.0]
    top = [g._vert((x, 0.76, 0.03 + w * 0.4), dark, 0.05, 0) for x, w in zip(xs, wave)]
    mid = [g._vert((x, 0.1, 0.03 + w), light if w > 0.05 else red, 0.05, 0) for x, w in zip(xs, wave)]
    low = [g._vert((x, y, 0.03 + w * 1.3), mix(red, dark, 0.35 if w < 0.05 else 0), 0.05, 0) for x, y, w in zip(xs, hem, wave)]
    g._faces([[a[i], a[i + 1], b[i + 1], b[i]] for a, b in ((top, mid), (mid, low)) for i in range(4)], (0, 0, -5))
    for i in range(4):   # golden hem
        a, b = Vector((xs[i], hem[i], 0.045 + wave[i] * 1.3)), Vector((xs[i + 1], hem[i + 1], 0.045 + wave[i + 1] * 1.3))
        g.poly([a, b, b + Vector((0, 0.11, 0)), a + Vector((0, 0.11, 0))], (0, 0, 1), GOLD, glow=0.08)
    # mushroom crest
    z = 0.125
    g.poly([(-0.1, -0.3, z), (0.1, -0.3, z), (0.08, 0.02, z), (-0.08, 0.02, z)], (0, 0, 1), rgb(0xffeccb), glow=0.05)
    g.poly([(-0.27, 0.0, z + 0.01), (0.27, 0.0, z + 0.01)] + [(math.cos(k / 6 * math.pi) * 0.27, 0.03 + math.sin(k / 6 * math.pi) * 0.29, z + 0.01) for k in range(7)], (0, 0, 1), lambda p: mix(GOLD, GOLD_LIGHT, smooth(0, 0.3, p.y)), glow=0.08)
    for x, y, r in ((-0.12, 0.1, 0.045), (0.03, 0.2, 0.055), (0.15, 0.09, 0.04)):
        g.poly([(x + math.cos(k / 6 * TAU) * r, y + math.sin(k / 6 * TAU) * r, z + 0.02) for k in range(6)], (0, 0, 1), rgb(0xfff8e8), glow=0.08)
    # rod with round ends
    g.sweep([(-0.68, 0.78, 0.08), (0.68, 0.78, 0.08)], (0, 0, 1), 0.1, 0.1, lambda p: mix(GOLD_DARK, GOLD_LIGHT, smooth(0.73, 0.83, p.y)), glow=0.06, caps=False)
    for s in (-1, 1):
        g.ball((s * 0.7, 0.78, 0.08), (0.2, 0.2, 0.18), 6, 4, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, k), glow=0.08)
    return g


# ---------- hay ----------
def hay():
    """A round bale lying on its side, its wound ends facing front and back, settled a little into the ground."""
    g, t, rnd = Part(0), Part(0), random.Random(4)
    seg, R, L = 14, 0.74, 0.8   # L: half its length
    lo, main, light = rgb(0xb9842e), rgb(0xe9bb48), rgb(0xffe88e)
    at = lambda a, r, z: Vector((math.sin(a) * r, max(0.0, 0.67 + math.cos(a) * r), z))   # a = 0 is the top
    low = lambda y: smooth(-0.1, 1.15, y)   # darker towards the ground
    rings = []
    for r, z, edge in ((0.0, -L, 0), (0.6, -L, 0), (0.71, -L + 0.12, 1), (R, 0, 0), (0.71, L - 0.12, 1), (0.6, L, 0), (0.0, L, 0)):
        pts = [at(k / seg * TAU, r, z) for k in range(seg if r else 1)]
        rings.append([g._vert(q, mix(mix(lo, main, 0.25 + 0.75 * low(q.y)), light, 0.45 * smooth(0.8, 1.4, q.y) + 0.2 * edge), 0.04, 0) for q in pts])
    n = len
    g._faces([list(dict.fromkeys([p[k % n(p)], p[(k + 1) % seg % n(p)], q[(k + 1) % seg % n(q)], q[k % n(q)]])) for p, q in zip(rings, rings[1:]) for k in range(seg)], (0, 0.67, 0))
    for f in (-1, 1):   # the winding, painted on both ends
        steps, turns = 27, 2.75
        inner, outer = [], []
        for k in range(steps + 1):
            u = k / steps
            r, a, w = 0.05 + 0.53 * u, u * turns * TAU, 0.014 + 0.022 * math.sin(u * math.pi)
            for row, d in ((inner, -w), (outer, w)):
                q = at(a * f, max(0.0, r + d), f * (L + 0.012))
                row.append(t._vert(q, mix(rgb(0xa06a24), rgb(0xc8923a), low(q.y)), 0, 0))
        for i in inner + outer:
            t.n[i] = Vector((0, 0, f))
        t._faces([[inner[k], inner[k + 1], outer[k + 1], outer[k]] for k in range(steps)], (0, 0.67, 0))
    def strip(a0, a1, z, w, lift, c0, c1, count):   # a band painted round the barrel
        rows = []
        for k in range(count + 1):
            a = a0 + (a1 - a0) * k / count
            r = R - 0.03 * (z / (L - 0.12)) ** 2 + lift
            rows.append([t._vert(at(a, r, z + d), mix(c0, c1, low(at(a, r, 0).y)), 0.03, 0) for d in (-w, w)])
            for i in rows[-1]:
                t.n[i] = Vector((math.sin(a), math.cos(a), 0))
        t._faces([[p[0], p[1], q[1], q[0]] for p, q in zip(rows, rows[1:])], (0, 0.67, 0))
    step = TAU / seg
    for z in (-0.34, 0.34):   # twine; it does not go under the bale
        strip(-5 * step, 5 * step, z, 0.028, 0.02, rgb(0x8c5a30), rgb(0xc08a50), 10)
    for k in range(40):   # straw strokes along the curve: long slivers, light and dark
        a, z = (k * 5 % 11 - 5 + rnd.uniform(-0.4, 0.4)) * step, -0.66 + 1.32 * k / 39
        if min(abs(z - 0.34), abs(z + 0.34)) < 0.05:
            continue
        r, c, flip = R - 0.03 * (z / (L - 0.12)) ** 2 + 0.022, mix(lo, main, 0.35) if k % 2 else mix(main, light, 0.75), -1 if k % 4 > 1 else 1
        ids = [t._vert(at(a + da * flip, r, z + dz), mix(lo, c, 0.35 + 0.65 * low(at(a, r, 0).y)), 0.03, 0) for da, dz in ((0, -0.022), (0, 0.022), (step * 1.1, 0.01))]
        for i in ids:
            t.n[i] = Vector((math.sin(a), math.cos(a), 0))
        t._faces([ids], (0, 0.67, 0))
    for x, y, z, dx, dy, dz in ((0.35, 1.2, 0.74, 0.12, 0.16, 0.12), (-0.5, 1.1, 0.74, -0.2, 0.1, 0.1), (0.1, 1.33, -0.74, -0.08, 0.17, -0.12), (0.62, 0.9, -0.72, 0.2, 0.08, -0.1),
                                (0.45, 0.02, 0.8, 0.3, 0, 0.2), (-0.3, 0.02, 0.8, -0.15, 0, 0.3), (0.65, 0.02, -0.3, 0.32, 0, -0.1), (-0.62, 0.02, 0.2, -0.32, 0, 0.12), (-0.3, 0.02, -0.8, 0.1, 0, -0.32)):   # loose straws
        base, d = Vector((x, y, z)), Vector((dx, dy, dz))
        s = d.cross(Vector((0, 1, 0))).normalized() * 0.03
        ids = [t._vert(q, c, 0.05, 0) for q, c in ((base - s, main), (base + s, main), (base + d, light))]
        for i in ids:
            t.n[i] = Vector((0, 1, 0))
        t._faces([ids], base - (Vector((0, 1, 0)) if y < 0.1 else Vector((0, 0.5, math.copysign(-1, z)))))
    return g, t


# ---------- the monsters' burrow and its boards ----------
def burrow():
    g, rnd = Part(0), random.Random(12)
    seg = 14
    lump = [rnd.uniform(-1, 1) for _ in range(seg)]
    dark, earth, light = rgb(0x3a2418), rgb(0x7c5232), rgb(0xb98552)
    rings = []
    for r, y, wob, c in ((1.62, 0.0, 0.1, mix(dark, earth, 0.6)), (1.4, 0.2, 0.07, earth), (1.17, 0.3, 0.04, light), (0.98, 0.2, 0.02, mix(dark, earth, 0.5)), (0.88, 0.05, 0.0, rgb(0x1c100c))):
        rings.append([g._vert((math.sin(k / seg * TAU) * (r + lump[k] * wob), y * (1 + 0.22 * lump[k]), math.cos(k / seg * TAU) * (r + lump[k] * wob)), mix(c, light, max(0, lump[k]) * 0.25 if y > 0.1 else 0), 0, 0) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        g._faces([[a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]] for k in range(seg)], (0, -9, 0))
    g.poly([(math.sin(k / seg * TAU) * 0.88, 0.05, math.cos(k / seg * TAU) * 0.88) for k in range(seg)], (0, 1, 0), rgb(0x1c100c))
    for a, r, s in ((0.5, 1.45, 0.42), (2.5, 1.42, 0.34), (3.9, 1.5, 0.46), (5.3, 1.42, 0.32)):   # stones pushed out of the ground
        g.ball((math.sin(a) * r, 0.14, math.cos(a) * r), (s, s * 0.75, s * 0.85), 6, 3, lambda p, k, b: mix(STONE_DARK, STONE_LIGHT, smooth(0.15, 1, k)))
    for a in (1.4, 3.1, 4.7, 6.0):   # sprouts
        for d in (-0.35, 0.0, 0.35):
            o = Vector((math.sin(a), 0, math.cos(a)))
            s = Vector((math.cos(a), 0, -math.sin(a)))
            base = o * 1.42 + Vector((0, 0.16, 0))
            tip = base + o * 0.16 + s * d + Vector((0, 0.34 - abs(d) * 0.3, 0))
            for q in (1, -1):
                ids = [g._vert(p, c, 0.05, 0) for p, c in ((base - s * 0.06, LEAF_DARK), (base + s * 0.06, LEAF_DARK), (tip, LEAF_LIGHT))]
                for i in ids:
                    g.n[i] = Vector((0, 1, 0))
                g._faces([ids], base - o * q)
    return g


def board():
    """One plank with worn ends and two nails, 2.2 long, lying flat round its middle."""
    g = Part(0)
    top = [(-1.1, -0.1), (-1.02, 0.02), (-1.1, 0.17), (1.04, 0.17), (1.1, 0.03), (1.03, -0.17), (-1.04, -0.17)]
    lo, hi = rgb(0x9a5f34), rgb(0xdca566)
    g.poly([(x, 0.06, z) for x, z in top], (0, 1, 0), lambda p: mix(hi, lo, smooth(0.75, 1.15, abs(p.x)) * 0.6))
    for (a, b), (c, d) in zip(top, top[1:] + top[:1]):
        g.poly([(a, 0.06, b), (c, 0.06, d), (c, -0.06, d), (a, -0.06, b)], (d - b, 0, a - c) if (d - b) * (a + c) + (a - c) * (b + d) > 0 else (b - d, 0, c - a), lambda p: mix(WOOD_DARK, lo, smooth(-0.06, 0.06, p.y)))
    for x in (-0.86, 0.86):
        g.poly([(x - 0.05, 0.068, 0), (x, 0.068, 0.05), (x + 0.05, 0.068, 0), (x, 0.068, -0.05)], (0, 1, 0), IRON)
    return g


def run():
    pieces = {}
    for k in range(3):
        pieces[f'wall{k}'], pieces[f'wall{k}_trim'] = wall(k + 1, ivy=k == 2)
    pieces['wall_top'], pieces['wall_inside'] = wall_top(), wall_inside()
    pieces['fountain'], pieces['fountain_trim'], pieces['fountain_water'] = fountain()
    pieces['mill'], pieces['mill_trim'] = mill()
    pieces['hay'], pieces['hay_trim'] = hay()
    pieces.update({'blades': blades(), 'torch': torch(), 'flame': flame(), 'banner_trim': banner(), 'burrow_trim': burrow(), 'board': board()})
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    made = build('square', parts, (0, 24, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'square.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    spots = {'fountain': 0, 'mill': 8, 'blades': 15, 'wall_top': 21, 'wall_inside': 21, 'torch': 31, 'flame': 32, 'banner': 34, 'hay': 37, 'burrow': 41, 'board': 45}
    for n, o in made.items():
        if n != 'root':
            base = n.split('_')[0]
            o.location.x = spots[n] if n in spots else spots.get(base, 21 + (int(base[-1]) * 2.4 if base[-1].isdigit() else 0))
            if n in ('torch', 'blades', 'banner_trim'):
                o.location.z = 2.4 if n != 'blades' else 6
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
