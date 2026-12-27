"""The Funhouse Mansion's shell and its first three rooms, all in one file: assets/props/mansion_a.glb.

Mouldings, stairs, gates and boarded entrances for the whole mansion; candy pillars, clock, balloons and lollipop lamps for
the Grand Foyer; hedges, topiary and lamps for the Courtyard; shelf boards, books, globes and lamps for the Library.
Same rules as town.py: game size, ground at the origin, facing +z, and *trim* pieces throw no shadow. Pieces that lie on a
wall have the wall at z = 0; mouldings, steps and copings are 1 unit long along x and are stretched by the game.
The pictures on the walls and floors are painted in src/mansion-paint.js; src/mansion-shell.js places everything.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, build, export, triangles, TAU
from kit import WOOD, WOOD_DARK, WOOD_LIGHT, STONE, STONE_DARK, STONE_LIGHT, GOLD, GOLD_DARK, GOLD_LIGHT, IRON, IRON_LIGHT

UP = Vector((0, 1, 0))
CREAM, CREAM_DARK, ICING = rgb(0xfff0d8), rgb(0xdba98e), rgb(0xfffaf0)
PINK, PINK_DARK, PINK_LIGHT = rgb(0xff7aa8), rgb(0xc23f74), rgb(0xffb4cc)
LEAF_DARK, LEAF, LEAF_LIGHT = rgb(0x2f6e34), rgb(0x58b048), rgb(0xa6e070)
GOLDEN = lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, k)


def twist(part, rows, stripes, turn, look, plump=0.0, glow=0.0, at=(0, 0, 0)):
    """Barber-pole stripes round a profile of (y, radius). turn: radians per unit of height. look(stripe, height share) -> colour."""
    at, n = Vector(at), len(rows) - 1
    across = (0, 0.5, 1) if plump else (0, 1)
    for s in range(stripes):
        ids = []
        for i, (y, r) in enumerate(rows):
            row = []
            for u in across:
                a = (s + u) / stripes * TAU + turn * y
                q = r * (1 + (plump if u == 0.5 else 0))
                row.append(part._vert(at + Vector((math.sin(a) * q, y, math.cos(a) * q)), look(s, i / n), glow, None))
                if not plump:
                    part.n[row[-1]] = Vector((math.sin(a), 0.1, math.cos(a))).normalized()
            ids.append(row)
        for a, b in zip(ids, ids[1:]):
            y = (part.v[a[0]].y + part.v[b[0]].y) / 2
            part._faces([[a[k], a[k + 1], b[k + 1], b[k]] for k in range(len(across) - 1)], Vector((at.x, y, at.z)))


def strip(part, profile, paint, glow=0.0, x0=-0.5, x1=0.5, ends=False, tint=None, hollow=False):
    """A moulding along x: a profile of (y, z), every edge crisp. paint(share along the profile) -> colour. hollow: the profile curves inwards and runs upwards."""
    n = len(profile) - 1
    mid = Vector((0, sum(p[0] for p in profile) / (n + 1), sum(p[1] for p in profile) / (n + 1)))
    for k, ((y0, z0), (y1, z1)) in enumerate(zip(profile, profile[1:])):
        out = Vector((0, z0 - z1, y1 - y0))
        if not hollow and out.dot(Vector((0, (y0 + y1) / 2, (z0 + z1) / 2)) - mid) < 0:
            out = -out
        c = [paint(k / n), paint((k + 1) / n)]
        ids = [part._vert(p, q, glow, tint) for p, q in (((x0, y0, z0), c[0]), ((x1, y0, z0), c[0]), ((x1, y1, z1), c[1]), ((x0, y1, z1), c[1]))]
        for i in ids:
            part.n[i] = out.normalized()
        part._faces([ids], Vector((0, (y0 + y1) / 2, (z0 + z1) / 2)) - out)
    if ends:
        for x in (x0, x1):
            part.poly([(x, y, z) for y, z in profile], (x, 0, 0), paint(0.4), glow, tint)
    return part


def slab(part, points, z0, z1, paint, glow=0.0):
    """A flat outline (x, y), going round against the clock, with a front at z1 and sides back to z0."""
    part.poly([(x, y, z1) for x, y in points], (0, 0, 1), paint, glow)
    for (a, b), (c, d) in zip(points, points[1:] + points[:1]):
        part.poly([(a, b, z1), (c, d, z1), (c, d, z0), (a, b, z0)], (d - b, a - c, 0), lambda p: mix(paint(p), (0.25, 0.1, 0.15), 0.35 if a - c < 0.01 else 0), glow)


ring = lambda n, r, y=0.0, flat=1.0, turn=0.0: [(math.cos(k / n * TAU + turn) * r, y + math.sin(k / n * TAU + turn) * r * flat) for k in range(n)]


def heart(r, x=0.0, y=0.0):
    return [(x + px * r, y + py * r) for px, py in ((0, -1), (0.62, -0.4), (0.98, 0.18), (0.86, 0.72), (0.45, 0.86), (0, 0.5), (-0.45, 0.86), (-0.86, 0.72), (-0.98, 0.18), (-0.62, -0.4))]


def lumps(part, at, size, seg, rings, seed, rough=0.09, glow=0.03):
    """A clipped bush: a bumpy ball of leaves, light on top."""
    rnd = random.Random(seed)
    at = Vector(at)
    def bump(p):
        k = 1 + rough * math.sin(p.x * 9 + seed) * math.cos(p.z * 8 + p.y * 7)
        return p * k
    part.ball(at, size, seg, rings, lambda p, t, a: mix(mix(LEAF_DARK, LEAF, smooth(0.0, 0.6, t)), LEAF_LIGHT, smooth(0.55, 1, t) * 0.8 + rnd.uniform(-0.1, 0.1)), glow=glow, bend=bump)
    return part


def leaves(part, at, size, count, seed, big=0.2, low=-0.3):
    """Loose leaves standing out from a bush."""
    rnd, at = random.Random(seed), Vector(at)
    for k in range(count):
        a, h = k * 2.4 + rnd.uniform(-0.3, 0.3), rnd.uniform(low, 0.95)
        w = math.sqrt(1 - h * h)
        n = Vector((math.sin(a) * w, h, math.cos(a) * w))
        p = at + Vector((n.x * size[0], n.y * size[1], n.z * size[2])) / 2
        sprig(part, p, n, big * rnd.uniform(0.8, 1.2), rnd.uniform(0, TAU))


def sprig(part, p, n, r, turn):
    n = Vector(n).normalized()
    side = n.cross(Vector((0.3, 1, 0.2))).normalized()
    up = n.cross(side)
    d = side * math.cos(turn) + up * math.sin(turn)
    s = n.cross(d)
    ids = [part._vert(q, c, 0.04, None) for q, c in ((p - d * r, LEAF), (p + s * r * 0.55 + n * r * 0.3, LEAF_LIGHT), (p + d * r + n * r * 0.35, mix(LEAF_LIGHT, (1, 1, 0.7), 0.25)), (p - s * r * 0.55 + n * r * 0.3, LEAF))]
    for i in ids:
        part.n[i] = (n + UP * 0.6).normalized()
    part._faces([[ids[0], ids[1], ids[2]], [ids[0], ids[2], ids[3]]], p - n)


def rose(part, p, n, r, colour):
    """A plump blossom lying on a surface."""
    n = Vector(n).normalized()
    side = n.cross(Vector((0.2, 1, 0.3))).normalized()
    up = n.cross(side)
    mid = part._vert(p + n * r * 0.55, mix(colour, (1, 1, 0.85), 0.75), 0.1, None)
    rim = [part._vert(p + (side * math.cos(k / 6 * TAU) + up * math.sin(k / 6 * TAU)) * r * (1 if k % 2 else 0.8), mix(colour, (1, 1, 1), 0.2 if k % 2 else 0), 0.08, None) for k in range(6)]
    part._faces([[rim[k], rim[(k + 1) % 6], mid] for k in range(6)], p - n)


# ---------- shell: mouldings, steps, copings ----------
def icing():
    """Two units of icing running down from the top of a wall (y = 0 is the top): three round drips, painted a touch darker at the tips."""
    g = Part(0)
    cols = [(-1, 0.4, 0)]
    for x, w, d in ((-0.62, 0.36, 0.86), (0.02, 0.27, 0.64), (0.64, 0.35, 1.02)):   # middle, half width, length
        cols += [(x - w * 0.66, d - 0.24, -1), (x - w * 0.48, d - 0.06, -0.8), (x, d, 0), (x + w * 0.48, d - 0.06, 0.8), (x + w * 0.66, d - 0.24, 1), (min(1, x + w), 0.4, 0)]
    top, brow, tip = [], [], []
    for x, d, lean in cols:
        fat = 0.27 + 0.16 * smooth(0.4, 0.9, d)
        top.append(g._vert((x, 0.06, 0.2), ICING, 0.2, 0))
        brow.append(g._vert((x, -0.3 - 0.3 * smooth(0.5, 1.1, d), fat), mix(ICING, rgb(0xffeef2), 0.25), 0.2, 0))
        tip.append(g._vert((x, -d, 0.04), mix(rgb(0xf0a8bc), rgb(0xffe6ea), smooth(0.38, 0.7, d)), 0.16, 0))
        g.n[top[-1]] = Vector((0, 0.7, 0.7))
        g.n[brow[-1]] = Vector((lean * 0.7, 0.15, 1)).normalized()
        g.n[tip[-1]] = Vector((lean, -0.6, 0.8)).normalized()
    for a, b in ((top, brow), (brow, tip)):
        g._faces([[a[k], a[k + 1], b[k + 1], b[k]] for k in range(len(cols) - 1)], (0, -0.3, -4))
    g.poly([(-1, 0.06, 0.2), (1, 0.06, 0.2), (1, 0.06, -0.1), (-1, 0.06, -0.1)], UP, ICING, 0.08)
    return g


def chair():
    """The rail over the foyer's panels: a pink ribbon between two rolls of gold."""
    return strip(Part(0), [(-0.14, 0.0), (-0.12, 0.13), (0.0, 0.17), (0.13, 0.13), (0.17, 0.0)], lambda k: mix(rgb(0xc9507c), rgb(0xffd27a), smooth(0.2, 1, k)), glow=0.06)


def skirting():
    return strip(Part(0), [(0.0, 0.15), (0.3, 0.13), (0.4, 0.0)], lambda k: mix(rgb(0x8a3058), rgb(0xf58cab), k), glow=0.03)


def cornice():
    """The dark wooden cornice of the Library (y = 0 is the ceiling)."""
    return strip(Part(0), [(-0.75, 0.0), (-0.62, 0.12), (-0.4, 0.14), (-0.2, 0.36), (0.0, 0.4)], lambda k: mix(rgb(0x4a2a1c), rgb(0xc08a54), smooth(0, 1, k)), hollow=True)


def step():
    """One stair step, 1 wide, 1 deep and 0.5 high; its tread is at y = 0, its front at z = 0.5. Tinted by the game."""
    g = Part(1)
    tone = lambda *v: (lambda k: (v[round(k * (len(v) - 1))],) * 3)
    strip(g, [(0.0, 0.5), (0.0, -0.5)], tone(0.88, 0.76))
    strip(g, [(0.0, 0.5), (-0.05, 0.57), (-0.13, 0.55)], tone(1.0, 1.0, 0.8), glow=0.05)
    g.poly([(-0.5, -0.13, 0.55), (0.5, -0.13, 0.55), (0.5, -0.13, 0.5), (-0.5, -0.13, 0.5)], (0, -1, 0), (0.4, 0.36, 0.4))
    g.poly([(-0.5, -0.5, 0.5), (0.5, -0.5, 0.5), (0.5, -0.12, 0.5), (-0.5, -0.12, 0.5)], (0, 0, 1), lambda p: (0.76,) * 3 if p.y < -0.3 else (0.55,) * 3)
    return g


def runner():
    """The carpet on a step: cloth between two golden braids."""
    g = Part(0)
    cloth, dark, braid = rgb(0xd2486c), rgb(0x94284e), rgb(0xf6c050)
    path = [(0.012, -0.5), (0.012, 0.5), (-0.05, 0.585), (-0.14, 0.565), (-0.5, 0.52)]
    for x0, x1, c in ((-0.5, -0.45, braid), (-0.45, 0.45, cloth), (0.45, 0.5, braid)):
        strip(g, path, lambda k: mix(c, dark, 0.5 * smooth(0.6, 1, k) if c is cloth else 0.3 * k), x0=x0, x1=x1, glow=0.03)
    return g


def coping():
    """The rounded cake-icing top of a stair rail, 1 long along x, on a wall 2 thick."""
    prof = [(-0.26, 1.02), (-0.2, 1.13), (0.0, 1.15), (0.13, 0.98), (0.17, 0.6), (0.17, -0.6), (0.13, -0.98), (0.0, -1.15), (-0.2, -1.13), (-0.26, -1.02)]
    return strip(Part(0), prof, lambda k: mix(rgb(0xffc4d2), ICING, smooth(0.02, 0.25, 0.5 - abs(k - 0.5))), glow=0.06, ends=True)


def newel():
    """A post at the foot of a stair rail, topped with a swirled sweet; it stands on the rail."""
    g = Part(0)
    g.lathe([(0.62, 0.0), (0.66, 0.12), (0.4, 0.3), (0.34, 0.5), (0.5, 0.6)], 10, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, smooth(0, 0.6, p.y)), glow=0.05, away=(0, 0.3, 0))
    rows = [(math.cos(i / 6 * math.pi) * -0.56 + 1.08, math.sin(i / 6 * math.pi) * 0.56) for i in range(7)]
    twist(g, rows, 6, 1.6, lambda s, k: mix(mix(PINK_DARK, PINK, 0.5 + k) if s % 2 else mix(CREAM_DARK, ICING, 0.4 + k), (1, 1, 1), 0.25 * smooth(0.6, 1, k)), plump=0.07, glow=0.1)
    return g


# ---------- gates ----------
def cane(r, top):
    """One twisted candy cane of a gate with its golden knob. A sixth of a turn swaps its colours."""
    g = Part(0)
    pinks, whites = (rgb(0xd9447a), rgb(0xff7fa8)), (rgb(0xe8c0c0), rgb(0xfff4ea))
    twist(g, [(0, r), (0.92, r), (1.84, r), (top, r)], 6, 1.15, lambda s, h: mix(*(pinks if s % 2 else whites), 0.2 + h), glow=0.08)
    g.lathe([(r * 1.35, top - 0.04), (r * 1.1, top + 0.17), (0, top + 0.27)], 6, GOLDEN, glow=0.1, away=(0, top, 0))
    return g


def gaterail():
    """One unit of a gate's golden rail, for both sides."""
    g = Part(0)
    for f in (1, -1):
        start = len(g.v)
        strip(g, [(-0.11, 0.1), (0.0, 0.25), (0.11, 0.1)], lambda k: mix(GOLD_DARK, GOLD_LIGHT, 0.2 + 0.8 * k), glow=0.08)
        g.move(start, Matrix.Rotation(0 if f > 0 else math.pi, 3, 'Y'))
    return g


def gatelock():
    """The heart-shaped lock, on both sides of a gate."""
    g = Part(0)
    for f in (1, -1):
        start = len(g.v)
        slab(g, heart(0.62), 0.2, 0.36, lambda p: mix(GOLD_DARK, GOLD_LIGHT, smooth(-0.6, 0.5, p.y)), glow=0.08)
        g.poly([(x, y, 0.37) for x, y in heart(0.47, 0, 0.0)], (0, 0, 1), lambda p: mix(rgb(0xd83a68), rgb(0xff9ab4), smooth(-0.4, 0.4, p.y)), glow=0.08)
        g.poly([(x, y, 0.38) for x, y in ring(6, 0.1, 0.07)], (0, 0, 1), rgb(0x4a1a34))
        g.poly([(-0.045, 0.02, 0.38), (-0.09, -0.24, 0.38), (0.09, -0.24, 0.38), (0.045, 0.02, 0.38)], (0, 0, 1), rgb(0x4a1a34))
        g.move(start, Matrix.Rotation(0 if f > 0 else math.pi, 3, 'Y'))
    return g


# ---------- clocks ----------
def clock():
    """A clock face of radius 1 without its hands, on a wall at z = 0 (stretched to size by the game)."""
    g = Part(0)
    seg = 20
    turn = Matrix.Rotation(math.pi / 2, 3, 'X')
    g.lathe([(1.12, 0.0), (1.16, 0.16), (1.06, 0.29), (0.92, 0.26), (0.88, 0.17)], seg, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, smooth(0.0, 0.7, k) * (0.72 + 0.28 * math.cos(a - math.pi))), glow=0.07, away=(0, 0, 0))
    g.move(0, turn)
    face = [g._vert((math.sin(k / seg * TAU) * 0.9, math.cos(k / seg * TAU) * 0.9, 0.18), mix(rgb(0xf0cfa8), rgb(0xfff2d8), smooth(-0.9, 0.6, math.cos(k / seg * TAU))), 0.06, 0) for k in range(seg)]
    mid = g._vert((0, 0, 0.19), rgb(0xfffaec), 0.08, 0)
    g._faces([[face[k], face[(k + 1) % seg], mid] for k in range(seg)], (0, 0, -3))
    g.poly([(x, y, 0.0) for x, y in ring(seg, 1.12)], (0, 0, -1), mix(GOLD_DARK, rgb(0x6a3e24), 0.45), 0.03)   # its back: seen through gates and on the pendulums
    for h in range(12):   # sweets at 12, 3, 6 and 9, drops between
        a = h / 12 * TAU
        r = 0.1 if h % 3 == 0 else 0.05
        g.poly([(math.sin(a) * 0.72 + x, math.cos(a) * 0.72 + y, 0.2) for x, y in ring(6 if h % 3 == 0 else 4, r)], (0, 0, 1), rgb(0xe0507e) if h % 3 == 0 else rgb(0x5a3a58), 0.05)
    return g


def clock_hand():
    """One hand, 1 long, pointing up from the origin; a little tail below."""
    g = Part(0)
    ink = rgb(0x4a2a50)
    g.poly([(0, -0.14, 0.25), (0.05, 0, 0.25), (0.035, 0.66, 0.25), (0.1, 0.74, 0.25), (0, 1, 0.25), (-0.1, 0.74, 0.25), (-0.035, 0.66, 0.25), (-0.05, 0, 0.25)], (0, 0, 1), ink)
    g.poly([(x, y, 0.27) for x, y in ring(6, 0.085)], (0, 0, 1), GOLD_LIGHT, 0.1)
    return g


def clock_ghost():
    """A small ghost looking over the top of the foyer's clock, and sweets on both sides. The clock's middle is the origin."""
    g = Part(0)
    white, blue = rgb(0xfffaf4), rgb(0xcfc4ec)
    g.lathe([(0.62, 2.1), (0.62, 2.7), (0.56, 3.05), (0.36, 3.34), (0, 3.44)], 12, lambda p, k, a: mix(blue, white, smooth(2.1, 3.0, p.y)), glow=0.12, at=(0, 0, 0.3), squash=(1, 0.55), away=(0, 2.7, 0.3))
    for s in (-1, 1):
        g.poly([(s * 0.21 + x, y, 0.665) for x, y in ring(8, 0.07, 2.92, 1.4)], (0, 0, 1), rgb(0x2a1830))
        g.poly([(s * 0.21 + 0.02 + x, y, 0.675) for x, y in ring(4, 0.025, 2.96)], (0, 0, 1), (1, 1, 1), 0.6)
        g.poly([(s * 0.38 + x, y, 0.6) for x, y in ring(6, 0.08, 2.76, 0.6)], (s * 0.4, 0, 1), rgb(0xffa0b8), 0.15)
        g.ball((s * 0.5, 2.3, 0.62), (0.34, 0.3, 0.26), 6, 4, lambda p, k, a: mix(blue, white, k), glow=0.12)   # its hands on the rim
    g.poly([(math.cos(a) * 0.09, 2.78 + math.sin(a) * 0.08, 0.68) for a in (math.pi, 1.25 * math.pi, 1.5 * math.pi, 1.75 * math.pi, TAU)], (0, 0, 1), rgb(0x5a2440))
    for s in (-1, 1):   # wrapped sweets
        for y, c in ((0.0, PINK), (-1.35, rgb(0x7ac8f4))):
            x = s * (math.sqrt(2.45 ** 2 - y * y) + 0.55)
            g.ball((x, y, 0.22), (0.62, 0.62, 0.4), 8, 5, lambda p, k, a: mix(mix(c, (0.4, 0.1, 0.4), 0.25), mix(c, (1, 1, 1), 0.5), k), glow=0.1)
            for d in (-1, 1):
                g.poly([(x + d * 0.26, y, 0.24), (x + d * 0.62, y + 0.24, 0.26), (x + d * 0.54, y, 0.2), (x + d * 0.62, y - 0.24, 0.26)], (0, 0, 1), lambda p: mix(c, (1, 1, 1), 0.55 if abs(p.y - y) > 0.1 else 0.1), 0.08)
    return g


# ---------- the monsters' entrances ----------
def hole():
    """A hole broken through the wall, rimmed with candy bricks. The opening is about 2.8 wide and 3.2 high."""
    g, rnd = Part(0), random.Random(6)
    night, deep = rgb(0x3a1c4a), rgb(0x160a20)
    inner = [(-1.4, 0), (-1.46, 1.0), (-1.4, 2.0), (-1.05, 2.75), (-0.5, 3.12), (0.1, 3.2), (0.7, 3.02), (1.2, 2.55), (1.42, 1.8), (1.42, 0.9), (1.4, 0)]
    ids = [g._vert((x, y, 0.03), night, 0.03, 0) for x, y in inner]
    mid = g._vert((0, 1.1, 0.03), deep, 0, 0)
    g._faces([[ids[k], ids[(k + 1) % len(ids)], mid] for k in range(len(ids))], (0, 1, -3))
    tones = [rgb(0xff9fc0), rgb(0xfff0d8), rgb(0x9fd8f8), rgb(0xfff0d8), rgb(0xffd98a)]
    for k, ((a, b), (c, d)) in enumerate(zip(inner, inner[1:])):   # a rim of fat bricks, each a little out of line
        p, q = Vector((a, b, 0)), Vector((c, d, 0))
        o = Vector((b - d, c - a, 0)).normalized() * -1
        if o.dot((p + q) / 2 - Vector((0, 1.3, 0))) < 0:
            o = -o
        w, gap, tone = 0.42 + rnd.uniform(-0.06, 0.1), (q - p) * 0.035, tones[k % 5]
        quad = [p + gap - o * 0.05, q - gap - o * 0.05, q - gap + o * w, p + gap + o * w]
        quad = [Vector((v.x, max(0, v.y), 0)) for v in quad]
        m = sum(quad, Vector()) / 4
        front = [g._vert(m + (v - m) * 0.8 + Vector((0, 0, 0.36)), mix(tone, (1, 1, 1), 0.3), 0.05, 0) for v in quad]
        back = [g._vert(v, mix(tone, rgb(0x6a2a50), 0.45), 0.02, 0) for v in quad]
        g._faces([front] + [[front[i], front[(i + 1) % 4], back[(i + 1) % 4], back[i]] for i in range(4)], m)
    for x, z, s, c in ((-1.1, 1.0, 0.42, tones[0]), (0.15, 1.2, 0.3, tones[1]), (1.2, 0.9, 0.46, tones[2]), (0.6, 0.6, 0.24, tones[4])):   # crumbs
        g.ball((x, s * 0.24, z), (s, s * 0.6, s * 0.85), 5, 3, lambda p, k, a: mix(mix(c, rgb(0x6a2a50), 0.4), mix(c, (1, 1, 1), 0.2), k))
    return g


def window():
    """An arched window with the night behind it, 3.2 wide, middle 3.2 above the floor."""
    g = Part(0)
    arch = [(-1.6, 1.9)] + [(-math.cos(k / 8 * math.pi) * 1.6, 3.3 + math.sin(k / 8 * math.pi) * 1.35) for k in range(9)] + [(1.6, 1.9)]
    g.poly([(x, y, 0.04) for x, y in arch], (0, 0, 1), lambda p: mix(rgb(0x6a4a9a), rgb(0x241648), smooth(1.9, 4.2, p.y)), glow=0.12)
    g.poly([(x + 0.55, y, 0.06) for x, y in ring(10, 0.42, 3.75)], (0, 0, 1), rgb(0xffe6a0), 0.5)
    g.poly([(x + 0.74, y, 0.07) for x, y in ring(10, 0.34, 3.85)], (0, 0, 1), rgb(0x34235c), 0.12)
    for x, y, r in ((-0.9, 3.9, 0.09), (-0.4, 4.25, 0.06), (-1.15, 3.1, 0.06), (0.2, 3.1, 0.07), (1.2, 2.9, 0.06)):
        g.poly([(x + math.sin(k / 8 * TAU) * r * (1 if k % 2 == 0 else 0.4), y + math.cos(k / 8 * TAU) * r * (1 if k % 2 == 0 else 0.4), 0.06) for k in range(8)], (0, 0, 1), rgb(0xfff0c0), 0.6)
    def frame(points, w, z, lo, hi):
        rows = []
        for i, (x, y) in enumerate(points):
            a, b = Vector(points[max(i - 1, 0)]), Vector(points[min(i + 1, len(points) - 1)])
            d = (b - a).normalized()
            o = Vector((-d.y, d.x))
            rows.append([g._vert((x + o.x * s, y + o.y * s, h), mix(lo, hi, c), 0.02, 0) for s, h, c in ((-0.02, 0.04, 0), (0.05, z, 0.6), (w - 0.05, z, 1), (w, 0.0, 0.2))])
        g._faces([[a[k], a[k + 1], b[k + 1], b[k]] for a, b in zip(rows, rows[1:]) for k in (1, 2)], (0, 3, -2))
        for a, b in zip(rows, rows[1:]):   # the inner edge looks at the glass
            at = g.v[a[0]]
            g._faces([[a[0], a[1], b[1], b[0]]], (at.x * 5, 3 + (at.y - 3) * 5, 0.1))
    frame(arch, 0.34, 0.32, rgb(0x5a3220), rgb(0xd69a5c))
    for w, h, x, y in ((0.13, 2.7, 0, 3.25), (3.2, 0.13, 0, 3.0)):
        g.box((x, y, 0.13), (w, h, 0.14), lambda p, n: mix(rgb(0x7a4a2c), rgb(0xd69a5c), 1 if n.z > 0.5 or n.y > 0.5 else 0.2), skip=('-z',))
    g.box((0, 1.78, 0.28), (4.0, 0.24, 0.56), lambda p, n: mix(rgb(0x6a3e26), rgb(0xe0a868), 1 if n.y > 0.5 else 0.45 if n.z > 0.5 else 0.1), bevel=0.05, skip=('-z',))
    return g


def plank():
    """A board nailed across an opening, 3.5 long, facing +z."""
    g = Part(0)
    lo, hi = rgb(0x9a5f34), rgb(0xe0a868)
    out = [(-1.75, -0.12), (-1.62, -0.18), (1.7, -0.18), (1.75, 0.04), (1.62, 0.18), (-1.7, 0.18)]
    g.poly([(x, y, 0.07) for x, y in out], (0, 0, 1), lambda p: mix(mix(lo, hi, smooth(-0.18, 0.1, p.y)), WOOD_DARK, 0.4 * smooth(1.3, 1.75, abs(p.x))))
    for (a, b), (c, d) in zip(out, out[1:] + out[:1]):
        g.poly([(a, b, 0.07), (c, d, 0.07), (c, d, -0.07), (a, b, -0.07)], (d - b, a - c, 0), mix(WOOD_DARK, hi, 0.75 if a > c else 0.1))
    for x in (-1.42, 1.42):
        g.poly([(x - 0.07, 0, 0.08), (x, -0.07, 0.08), (x + 0.07, 0, 0.08), (x, 0.07, 0.08)], (0, 0, 1), IRON_LIGHT)
    return g


# ---------- Grand Foyer ----------
def pillar():
    """A stick of twisted candy between a golden foot and a golden dish of cream."""
    g = Part(0)
    g.lathe([(1.12, 0.0), (1.14, 0.3), (0.96, 0.5), (0.9, 0.62)], 14, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, 0.25 + 0.75 * k), glow=0.1, away=(0, 0.3, 0))
    rows = [(0.55 + i * 0.83, 0.9 - 0.02 * i) for i in range(8)]
    pink, white = (rgb(0xe85a88), rgb(0xff9abc)), (rgb(0xf6d4d6), rgb(0xfffaf2))
    twist(g, rows, 8, 0.34, lambda s, k: mix(*(pink if s % 2 else white), 0.15 + smooth(0, 0.5, k)), plump=0.09, glow=0.05)
    g.lathe([(0.86, 6.3), (1.02, 6.42), (0.92, 6.62), (1.3, 7.0), (1.36, 7.16), (1.2, 7.2)], 14, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, 0.2 + 0.8 * smooth(6.3, 7.1, p.y)), glow=0.12, away=(0, 6.8, 0))
    g.lathe([(1.2, 7.12), (1.16, 7.42), (0.84, 7.62), (0.8, 7.78), (0.46, 7.98), (0.3, 8.2), (0.0, 8.42)], 10, lambda p, k, a: mix(rgb(0xffc4d4), ICING, smooth(0.0, 0.5, k)), glow=0.1, away=(0, 7.3, 0))
    return g


def balloons():
    """Four balloons tied to a little present. The strings are in balloons_trim."""
    g, t = Part(0), Part(0)
    for b, c in enumerate((rgb(0xff6f91), rgb(0xffd24a), rgb(0x6fc8ff), rgb(0x8ae08a))):
        at = Vector((math.cos(b * 1.6) * 0.8, 4.2 + (b % 2) * 0.8, math.sin(b * 1.6) * 0.8))
        dark, light = mix(c, rgb(0x7a2a78), 0.3), mix(c, (1, 1, 1), 0.45)
        prof = [(0.0, -0.86), (0.12, -0.84), (0.07, -0.76), (0.36, -0.52), (0.62, -0.05), (0.62, 0.3), (0.4, 0.68), (0.0, 0.82)]
        g.lathe(prof, 8, lambda p, k, a: mix(mix(dark, c, smooth(-0.8, 0.1, p.y)), light, smooth(0.1, 0.8, p.y) * 0.7), glow=0.1, at=at, away=at)
        for s in (-1, 1):
            t.poly([at + Vector((x + s * 0.25, y, s * 0.565)) for x, y in ring(7, 0.12, 0.28, 1.6, 0.3)], (s * 0.35, 0.3, s), (1, 1, 1), 0.5)
        low = at + Vector((0, -0.84, 0))
        t.sweep([low, (0, 0.5, 0)], (0.7, 0, 0.7), 0.035, 0.035, lambda p: ICING, glow=0.1, caps=False)
    g.box((0, 0.27, 0), (0.72, 0.54, 0.72), lambda p, n: mix(rgb(0x7a4ab0), rgb(0xc89af4), smooth(-0.3, 0.3, p.y)), bevel=0.05, glow=0.03, skip=('-y',))
    for turn in (0, 1):
        start = len(t.v)
        strip(t, [(0.02, 0.375), (0.55, 0.375), (0.555, -0.375), (0.02, -0.375)], lambda k: GOLD_LIGHT, x0=-0.08, x1=0.08, glow=0.06)
        t.move(start, Matrix.Rotation(turn * math.pi / 2, 3, 'Y'))
        for s in (-1, 1):
            t.poly([(0, 0.57, 0), (s * 0.3, 0.8, 0.1 if turn else -0.1), (s * 0.34, 0.6, 0.16 if turn else -0.16)], (0, 0.4, 1 if turn else -1), GOLD, 0.08)
    return g, t


def lollilamp():
    """A swirled lollipop on a stick, glowing softly. The dark stripes take the colour given in the game."""
    g = Part(0)
    g.lathe([(0.42, 0.0), (0.4, 0.12), (0.16, 0.24), (0.075, 0.34)], 8, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, 1 - k * 0.6), glow=0.05, away=(0, 0.1, 0))
    g.lathe([(0.075, 0.3), (0.07, 3.1)], 5, lambda p, k, a: mix(rgb(0xe8c4b8), ICING, k), glow=0.04, away=(0, 1.5, 0))
    rows = [(3.5 - math.cos(i / 6 * math.pi) * 0.56, math.sin(i / 6 * math.pi) * 0.56) for i in range(7)]
    k0 = len(g.v)
    twist(g, rows, 6, 2.2, lambda s, k: grey(0.8 + 0.2 * k) if s % 2 else mix(rgb(0xffe0dc), (1, 1, 1), k), plump=0.06, glow=0.3)
    for i in range(k0, len(g.v)):
        g.t[i] = 1 if ((i - k0) // (len(rows) * 3)) % 2 else 0
    for s in (-1, 1):   # a bow under the sweet
        g.poly([(0, 2.86, 0.09), (s * 0.36, 3.06, 0.13), (s * 0.36, 2.72, 0.13)], (0, 0, 1), GOLD_LIGHT, 0.08)
        g.poly([(0, 2.86, -0.09), (s * 0.36, 3.06, -0.13), (s * 0.36, 2.72, -0.13)], (0, 0, -1), GOLD, 0.08)
        for (x0, y0, z0), (x1, y1, z1), out in (((0, 2.86, 0.09), (0.36, 3.06, 0.13), (0, 1, 0)), ((0.36, 2.72, 0.13), (0, 2.86, 0.09), (0, -1, 0)), ((0.36, 3.06, 0.13), (0.36, 2.72, 0.13), (s, 0, 0))):
            g.poly([(s * x0, y0, z0), (s * x1, y1, z1), (s * x1, y1, -z1), (s * x0, y0, -z0)], out, GOLD, 0.08)
    return g


grey = lambda v: (v, v, v)


# ---------- Courtyard ----------
def hedge():
    """A clipped hedge, 10 long, 4 deep and 2.8 high, with roses in it."""
    g, t, rnd = Part(0), Part(0), random.Random(9)
    prof = [(-1.95, 0.0), (-2.06, 0.7), (-1.98, 1.7), (-1.5, 2.45), (-0.5, 2.78), (0.5, 2.78), (1.5, 2.45), (1.98, 1.7), (2.06, 0.7), (1.95, 0.0)]
    cols = 11
    rows = []
    for i in range(cols):
        u = i / (cols - 1) * 2 - 1
        end = i in (0, cols - 1)
        row = []
        for k, (z, y) in enumerate(prof):
            f = 0.86 if end else 1
            b = 0 if end else 0.13 * math.sin(i * 2.6 + k * 1.7)
            q = Vector((u * 4.9 if not end else math.copysign(5.02, u), y * (0.9 if end else 1) + (b if y > 1 else 0), z * f + math.copysign(b * 0.6, z)))
            tone = smooth(0.1, 2.7, y)
            row.append(g._vert(q, mix(mix(LEAF_DARK, LEAF, smooth(0, 0.7, tone)), LEAF_LIGHT, smooth(0.6, 1, tone) * 0.7 + rnd.uniform(-0.12, 0.12)), 0.03, 0))
        rows.append(row)
    n = len(prof)
    g._faces([[a[k], a[k + 1], b[k + 1], b[k]] for a, b in zip(rows, rows[1:]) for k in range(n - 1)], (0, 0.6, 0))
    for row, s in ((rows[0], -1), (rows[-1], 1)):
        mid = g._vert((s * 5.1, 1.2, 0), LEAF, 0.03, 0)
        g._faces([[row[k], row[(k + 1) % n], mid] for k in range(n)], (0, 1.2, 0))
    skin = g.surface()
    roses = [rgb(0xff7a9c), rgb(0xffd866), rgb(0xfff4ea), rgb(0xc79aff)]
    for k in range(150):
        a = rnd.uniform(0.12, math.pi - 0.12)
        o = Vector((rnd.uniform(-4.8, 4.8), 0.6, 0))
        d = Vector((rnd.uniform(-0.2, 0.2), math.sin(a), math.cos(a))).normalized()
        hit, normal, _, _ = skin.ray_cast(o + d * 6, -d)
        if hit is None:
            continue
        if normal.dot(d) < 0:
            normal = -normal
        if k % 6 == 0:
            rose(t, hit + normal * 0.03, normal, 0.27, roses[k // 6 % 4])
        else:
            sprig(t, hit, normal, rnd.uniform(0.22, 0.38), rnd.uniform(0, TAU))
    return g, t


def topiary():
    """Two clipped balls of box in a stone pot with a pink ribbon."""
    g, t = Part(0), Part(0)
    g.lathe([(0.62, 0.0), (0.66, 0.12), (0.72, 0.6), (0.98, 0.78), (0.96, 0.98), (0.76, 0.98), (0.7, 0.86), (0, 0.86)], 10,
            lambda p, k, a: rgb(0x5a3826) if k > 0.8 else mix(mix(STONE_DARK, STONE, 0.4), STONE_LIGHT, smooth(0.1, 0.95, p.y)), away=(0, 0.5, 0))
    lumps(g, (0, 1.9, 0), (1.95, 1.8, 1.95), 11, 7, 2)
    lumps(g, (0, 3.2, 0), (1.25, 1.2, 1.25), 9, 6, 5)
    leaves(t, (0, 1.9, 0), (1.95, 1.8, 1.95), 30, 3, 0.22)
    leaves(t, (0, 3.2, 0), (1.25, 1.2, 1.25), 16, 4, 0.18)
    t.lathe([(0.47, 2.62), (0.54, 2.7), (0.47, 2.78)], 9, lambda p, k, a: mix(PINK_DARK, PINK_LIGHT, k), glow=0.06, away=(0, 2.7, 0))
    for s in (-1, 1):
        for f in (1, -1):
            t.poly([(0, 2.7, 0.54 * f), (s * 0.4, 2.92, 0.62 * f), (s * 0.44, 2.6, 0.62 * f)], (0, 0, f), PINK, 0.08)
            t.poly([(0, 2.7, 0.55 * f), (s * 0.1, 2.3, 0.86 * f), (s * 0.28, 2.34, 0.84 * f)], (0, 0.2, f), PINK_LIGHT, 0.08)
    return g, t


def gardenlamp():
    """An iron post with a glowing honey drop under a small pointed hat."""
    g = Part(0)
    iron = lambda p, k, a: mix(rgb(0x3a3048), rgb(0x8a7a9c), k)
    g.lathe([(0.42, 0.0), (0.4, 0.16), (0.17, 0.34), (0.12, 0.6)], 7, iron, away=(0, 0.2, 0))
    g.lathe([(0.12, 0.55), (0.1, 3.0)], 5, iron, away=(0, 1.6, 0))
    g.lathe([(0.1, 2.9), (0.32, 3.06), (0.34, 3.18), (0.2, 3.2)], 7, GOLDEN, glow=0.08, away=(0, 3.1, 0))
    g.lathe([(0.2, 3.14), (0.44, 3.42), (0.45, 3.72), (0.28, 4.0)], 8, lambda p, k, a: mix(rgb(0xffa838), rgb(0xffeda0), smooth(3.1, 3.8, p.y)), glow=0.75, away=(0, 3.6, 0))
    g.lathe([(0.3, 3.92), (0.52, 3.94), (0.24, 4.2), (0.07, 4.36), (0.1, 4.44), (0, 4.54)], 7, lambda p, k, a: mix(rgb(0x8a3a68), rgb(0xf08ab0), k) if p.y < 4.3 else GOLD_LIGHT, glow=0.05, away=(0, 4.1, 0))
    return g


# ---------- Library ----------
def shelves():
    """Everything that sticks out of one unit of bookshelf, 5.2 high: foot, three boards and a cornice. The books are a picture."""
    g = Part(0)
    dark, main, light = rgb(0x5a3220), rgb(0x9a5f38), rgb(0xd29a60)
    strip(g, [(0.0, 0.34), (0.3, 0.32), (0.42, 0.3), (0.42, 0.0)], lambda k: mix(dark, light, smooth(0, 0.75, k) * (1 if k < 0.9 else 0.6)))
    strip(g, [(1.84, 0.26), (1.98, 0.28), (1.98, 0.0)], lambda k: mix(main, light, 1 if 0.3 < k < 0.8 else 0.3))
    for y in (1.84, 3.4):
        g.poly([(-0.5, y, 0.0), (0.5, y, 0.0), (0.5, y, 0.27), (-0.5, y, 0.27)], (0, -1, 0), dark)
    strip(g, [(3.4, 0.26), (3.54, 0.28), (3.54, 0.0)], lambda k: mix(main, light, 1 if 0.3 < k < 0.8 else 0.3))
    strip(g, [(4.92, 0.0), (4.94, 0.28), (5.1, 0.32), (5.32, 0.5), (5.4, 0.5)], lambda k: mix(dark, light, smooth(0.1, 0.9, k)))
    g.poly([(-0.5, 5.4, 0.5), (0.5, 5.4, 0.5), (0.5, 5.4, -0.4), (-0.5, 5.4, -0.4)], UP, main)
    return g


def shelfpost():
    """The upright between two bays."""
    g = Part(0)
    dark, light = rgb(0x6a3e26), rgb(0xc88e56)
    for x, n in ((-0.11, (-1, 0, 0)), (0.11, (1, 0, 0))):
        g.poly([(x, 0.3, 0.0), (x, 0.3, 0.33), (x, 5.0, 0.33), (x, 5.0, 0.0)], n, lambda p: mix(dark, (0.2, 0.08, 0.08), 0.4))
    g.poly([(-0.11, 0.3, 0.33), (0.11, 0.3, 0.33), (0.11, 5.0, 0.33), (-0.11, 5.0, 0.33)], (0, 0, 1), lambda p: mix(dark, light, smooth(0, 4, p.y) * 0.6 + 0.2))
    return g


SPINES = [rgb(c) for c in (0xe0506a, 0x5a8ae0, 0xf0c040, 0x6ac07a, 0xb070e0, 0xf08a40)]


def books(kind):
    """Real books in front of the painted ones; they stand on y = 0. 0: a leaning row, 1: a pile with a candle."""
    g, rnd = Part(0), random.Random(kind + 3)
    def book(at, size, colour, lean=0.0):
        start = len(g.v)
        g.box((0, size[1] / 2, 0), size, lambda p, n: mix(rgb(0xfff2d4), rgb(0xe0c090), 0.3) if n.y > 0.5 and kind == 0 else mix(mix(colour, (0.25, 0.05, 0.2), 0.3), mix(colour, (1, 1, 1), 0.25), smooth(-size[1] / 2, size[1] / 2, p.y)), glow=0.03, skip=('-z', '-y'))
        for y in (0.16, 0.8) if kind == 0 else ():
            g.poly([(-size[0] / 2, size[1] * y, size[2] / 2 + 0.008), (size[0] / 2, size[1] * y, size[2] / 2 + 0.008), (size[0] / 2, size[1] * y + 0.05, size[2] / 2 + 0.008), (-size[0] / 2, size[1] * y + 0.05, size[2] / 2 + 0.008)], (0, 0, 1), GOLD_LIGHT, 0.05)
        g.move(start, Matrix.Rotation(lean, 3, 'Z'), at)
    if kind == 0:
        x = -0.5
        for k, (w, h, lean) in enumerate(((0.24, 1.1, 0), (0.2, 0.95, 0), (0.26, 1.2, 0), (0.2, 1.02, 0.24))):
            book((x + w / 2 + (0.27 if lean else 0), 0, 0.12), (w, h, 0.24 + 0.05 * (k % 2)), SPINES[(k * 2 + 1) % 6], lean)
            x += w + 0.012
    else:
        y = 0
        for k, (w, h) in enumerate(((0.95, 0.2), (0.8, 0.16), (0.86, 0.18))):
            book((rnd.uniform(-0.05, 0.05), y, 0.13), (w, h, 0.3), SPINES[(k * 2 + 4) % 6])
            y += h
        g.lathe([(0.08, y), (0.08, y + 0.3), (0, y + 0.3)], 6, lambda p, k, a: ICING, glow=0.1, at=(0, 0, 0.14), away=(0, y + 0.1, 0.14))
        g.lathe([(0, y + 0.3), (0.05, y + 0.38), (0, y + 0.54)], 5, lambda p, k, a: mix(rgb(0xffa030), rgb(0xfff0a0), 1 - k), glow=0.9, at=(0, 0, 0.14), away=(0, y + 0.4, 0.14))
    return g


def globe():
    """A painted globe in a brass ring on a turned wooden foot."""
    g = Part(0)
    g.lathe([(0.62, 0.0), (0.62, 0.16), (0.34, 0.3), (0.2, 0.5), (0.3, 0.72), (0.24, 0.92), (0.42, 1.08), (0.3, 1.16)], 9, lambda p, k, a: mix(WOOD_DARK, WOOD_LIGHT, smooth(0, 1.1, p.y) * 0.8 + 0.1), away=(0, 0.6, 0))
    ball = Part(0)
    ball.ball((0, 2.0, 0), (1.62, 1.62, 1.62), 12, 8, lambda p, k, a: mix(rgb(0x3a78c8), rgb(0x8adcf4), k), glow=0.06)
    skin = ball.surface()
    for k, (n, size) in enumerate((((0.3, 0.35, 0.9), (0.42, 0.34)), ((-0.8, 0.1, 0.5), (0.34, 0.46)), ((0.9, -0.15, -0.1), (0.36, 0.42)), ((-0.2, -0.4, 0.9), (0.26, 0.2)), ((0.2, 0.3, -0.95), (0.5, 0.36)), ((-0.7, -0.2, -0.6), (0.28, 0.32)))):
        wob = lambda u, v, f: mix(rgb(0xffe29a), mix(rgb(0x6cc06a), rgb(0xa8dc78), smooth(-0.6, 0.8, v)), smooth(1.05, 0.75, f))
        ball.patch(skin, (0, 2.0, 0), n, (0, 1, 0), size, 9, 1, wob, glow=0.05, away=(0, 2.0, 0), turn=k)
    ball.patch(skin, (0, 2, 0), (0.1, 1, 0), (1, 0, 0), (0.3, 0.3), 8, 1, lambda u, v, f: (1, 1, 1), glow=0.08, away=(0, 2, 0))
    k = len(g.v)
    g.v += ball.v; g.c += ball.c; g.g += ball.g; g.t += ball.t
    g.f += [tuple(i + k for i in f) for f in ball.f]
    start = len(g.v)   # the ring, from pole to pole
    g.sweep([(math.sin(a) * 0.95, math.cos(a) * 0.95, 0) for a in (0.0, 0.52, 1.05, 1.57, 2.09, 2.62, 3.14)], (0, 0, 1), 0.16, 0.09, lambda p: mix(GOLD_DARK, GOLD_LIGHT, smooth(-0.9, 0.9, p.y)), glow=0.06)
    g.move(start, Matrix.Rotation(0.35, 3, 'Z'), (0, 2.0, 0))
    g.lathe([(0.1, 2.84), (0.12, 2.94), (0, 3.02)], 6, GOLDEN, glow=0.08, at=(-0.32, -0.03, 0), away=(-0.32, 2.9, 0))
    return g


def readinglamp():
    """A tall lamp with a fringed shade."""
    g = Part(0)
    g.lathe([(0.44, 0.0), (0.42, 0.1), (0.13, 0.24), (0.07, 0.4)], 8, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, 1 - k * 0.6), glow=0.05, away=(0, 0.1, 0))
    g.lathe([(0.065, 0.35), (0.065, 2.6)], 5, lambda p, k, a: mix(GOLD_DARK, GOLD, k), away=(0, 1.4, 0))
    shade = lambda p, k, a: mix(rgb(0xff9e4a), rgb(0xfff0b8), smooth(3.4, 2.5, p.y)) if k < 0.8 else rgb(0xe05a78)
    g.lathe([(0.0, 3.38), (0.22, 3.36), (0.4, 3.0), (0.68, 2.56), (0.7, 2.44)], 10, shade, glow=0.55, away=(0, 2.9, 0))
    g.lathe([(0.68, 2.46), (0.3, 2.62), (0, 2.66)], 10, lambda p, k, a: mix(rgb(0xffb860), rgb(0xfff6cc), k), glow=0.85, away=(0, 3.3, 0))
    g.lathe([(0.05, 3.34), (0.1, 3.44), (0, 3.54)], 5, GOLDEN, glow=0.1, away=(0, 3.44, 0))
    return g


def run():
    pieces = {'icing_trim': icing(), 'chair_trim': chair(), 'skirting_trim': skirting(), 'cornice_trim': cornice(), 'stair_trim': step(), 'runner_trim': runner(),
              'coping_trim': coping(), 'newel': newel(), 'gatepost': cane(0.24, 2.95), 'gatecane': cane(0.17, 2.72), 'gaterail': gaterail(), 'gatelock': gatelock(),
              'clock_trim': clock(), 'clock_hand_trim': clock_hand(), 'clock_ghost_trim': clock_ghost(), 'hole_trim': hole(), 'window_trim': window(), 'plank': plank(),
              'candypillar': pillar(), 'lollilamp': lollilamp(), 'gardenlamp': gardenlamp(),
              'shelves_trim': shelves(), 'shelfpost_trim': shelfpost(), 'books0_trim': books(0), 'books1_trim': books(1), 'globe': globe(), 'readinglamp': readinglamp()}
    pieces['balloons'], pieces['balloons_trim'] = balloons()
    pieces['hedge'], pieces['hedge_trim'] = hedge()
    pieces['topiary'], pieces['topiary_trim'] = topiary()
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    made = build('mansion_a', parts, (0, 130, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'mansion_a.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    x, spots = 0, {}
    for n, o in made.items():
        if n == 'root':
            continue
        base = n.replace('_trim', '')
        if base not in spots:
            wide = max(v.co.x for v in o.data.vertices) - min(v.co.x for v in o.data.vertices)
            spots[base], x = x + wide / 2, x + wide + 0.8
        o.location.x = spots[base]
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
