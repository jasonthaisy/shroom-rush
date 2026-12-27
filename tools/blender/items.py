"""Drops, items, abilities, pranks and flying bits, all in one file: assets/props/items.glb.

Every piece has the size, middle and direction of the code-built shape it replaces (see src/effects.js), so nothing about
reach or timing changes. Pieces drawn with the see-through paint there are white or grey here and get their colour in the game.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, grey, build, export, triangles, TAU, INK, WHITE

SHADE, SUN = rgb(0x2c1636), rgb(0xfff2cc)
GOLD, GOLD_DARK, GOLD_LIGHT = rgb(0xffc62e), rgb(0xc87a18), rgb(0xfff0a0)
CREAM, RED, PINK, LEAF = rgb(0xfff4e0), rgb(0xe84048), rgb(0xff8cbc), rgb(0x9ad040)
UP = Vector((0, 1, 0))


def lit(c, deep=0.4, high=0.45, low=-0.3, top=0.3):
    """Painted light over the height of a shape."""
    dark, light = mix(c, SHADE, deep), mix(c, SUN, high)
    return lambda p, t=0, a=0: mix(mix(dark, c, smooth(low, (low + top) / 2, p.y)), light, smooth((low + top) / 2, top, p.y))


def turned(part, start, axis, at=(0, 0, 0)):
    """What was added since `start` was made around y: lay it along `axis` and shift it."""
    return part.move(start, UP.rotation_difference(Vector(axis)).to_matrix(), at)


def puffy(part, outline, depth, paint, glow=0.0, tint=None, rows=((1, 0),), at=(0, 0, 0)):
    """A cushion in the picture plane, the same on both sides. outline: (x, y); rows: (share of the outline, share of the depth). paint(share from the middle)."""
    at, n = Vector(at), len(outline)
    rim = [part._vert(at + Vector((x, y, 0)), paint(1), glow, tint) for x, y in outline]
    for s in (1, -1):
        last = rim
        for share, deep in rows[1:]:
            row = [part._vert(at + Vector((x * share, y * share, s * depth * deep)), paint(share), glow, tint) for x, y in outline]
            part._faces([(last[k], last[(k + 1) % n], row[(k + 1) % n], row[k]) for k in range(n)], at)
            last = row
        mid = part._vert(at + Vector((0, 0, s * depth)), paint(0), glow, tint)
        part._faces([(last[k], last[(k + 1) % n], mid) for k in range(n)], at)
    return part


def starry(r, inner, points=5, turn=0.0):
    return [(math.sin(k / points * math.pi + turn) * r * (inner if k % 2 else 1), math.cos(k / points * math.pi + turn) * r * (inner if k % 2 else 1)) for k in range(points * 2)]


def plate(part, points, out, paint, glow=0.0, tint=None):
    return part.poly(points, out, paint, glow, tint)


def dot(part, at, out, r, c, seg=6, glow=0.0, squash=1.0):
    """A small flat disc looking along `out`."""
    at, out = Vector(at), Vector(out).normalized()
    side = (UP if abs(out.y) < 0.9 else Vector((0, 0, 1))).cross(out).normalized()
    top = out.cross(side)
    return part.poly([at + side * math.cos(k / seg * TAU) * r + top * math.sin(k / seg * TAU) * r * squash for k in range(seg)], out, c, glow)


# ---------- power-ups: round toys ----------
def coin(part, r, thick, seg, axis, at, star):
    start = len(part.v)
    rim, face_ = GOLD, mix(GOLD, GOLD_DARK, 0.45)
    part.lathe([(0, -thick * 0.7), (r * 0.82, -thick), (r, 0), (r * 0.82, thick), (0, thick * 0.7)] if star else [(0, -thick), (r, -thick * 0.6), (r, thick * 0.6), (0, thick)], seg,
               lambda p, t, a: mix(mix(face_ if math.hypot(p.x, p.z) < r * 0.75 else rim, GOLD_LIGHT, max(0, -math.cos(a)) * 0.75), GOLD_DARK, max(0, math.cos(a)) * 0.35), glow=0.2)
    if star:
        for s in (-1, 1):
            mid = part._vert((0, s * thick * 1.3, 0), GOLD_LIGHT, 0.35, None)
            ring = [part._vert((x, s * thick * 0.92, -y), mix(GOLD, GOLD_LIGHT, 0.65), 0.3, None) for x, y in starry(r * 0.6, 0.5)]
            part._faces([(mid, ring[k], ring[(k + 1) % 10]) for k in range(10)], (0, -s, 0))
    return turned(part, start, axis, at)


def drop_double():
    """Double coins: a fat gold coin with a star, and a second one across it, so a face shows from every side."""
    d = Part(0)
    coin(d, 0.4, 0.1, 13, (0, 0, 1), (-0.05, 0.06, 0), True)
    coin(d, 0.23, 0.07, 8, (1, 0.15, 0.25), (0.16, -0.24, 0.16), False)
    return d


def drop_instant():
    """Instant poof: a chubby pink star that winks on both sides."""
    d = Part(0)
    pink, deep, pale = rgb(0xff70b0), rgb(0xd83c8c), rgb(0xffc8e2)
    puffy(d, starry(0.5, 0.62), 0.2, lambda f: mix(pale, mix(pink, deep, smooth(0.75, 1, f) * 0.5), smooth(0.1, 0.75, f)), 0.2, rows=((1, 0), (0.62, 0.8)))
    for s in (1, -1):
        z = s * 0.192
        for x in (-0.1, 0.1):
            dot(d, (x, 0.035, z), (0, 0, s), 0.052, INK, 7, squash=1.25)
            dot(d, (x + 0.016, 0.062, z + s * 0.006), (0, 0, s), 0.019, WHITE, 4, 0.9)
        d.poly([(-0.05, -0.05, z), (-0.028, -0.092, z), (0.028, -0.092, z), (0.05, -0.05, z)], (0, 0, s), rgb(0x8a1c50))
    return d


def drop_ammo():
    """Full ammo: a big green acorn, the first gun's own shot."""
    d = Part(0)
    green, dark = rgb(0x70e070), rgb(0x2a9048)
    d.lathe([(0, -0.44), (0.1, -0.36), (0.3, -0.16), (0.33, 0.1)], 9, lambda p, t, a: mix(mix(dark, green, smooth(-0.42, -0.15, p.y)), (1, 1, 1), 0.6 * smooth(0.8, 1, math.cos(a * 2)) * smooth(-0.3, -0.1, p.y)), glow=0.2)
    d.lathe([(0.3, 0.07), (0.39, 0.11), (0.33, 0.24), (0.17, 0.34), (0, 0.36)], 9, lambda p, t, a: GOLD if t < 0.3 else mix(mix(dark, green, 0.1 + 0.5 * t), rgb(0xd8ffb0), 0.4 if (round(a / TAU * 9) + round(t * 4)) % 2 else 0), glow=0.18, away=(0, 0.1, 0))
    d.tube([(0, 0.33, 0), (0.03, 0.46, 0)], [0.05, 0.065], 4, lambda p, t, a: mix(GOLD_DARK, GOLD, t), glow=0.1)
    return d


# ---------- items: gift boxes in a white ring ----------
def gift(c, ribbon=CREAM):
    d = Part(0)
    h = 0.34
    d.box((0, 0, 0), (h * 2, h * 2, h * 2), lambda p, n: mix(c, SUN, 0.4) if n.y > 0.5 else mix(mix(c, SHADE, 0.4), c, smooth(-h, 0.05, p.y)), bevel=0.05, glow=0.2)
    w, e = 0.085, h + 0.012
    for x, z in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        side = Vector((z, 0, -x))
        out = Vector((x, 0, z))
        d.poly([out * e + side * a * w + UP * b * e for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], out, lambda p: mix(mix(ribbon, SHADE, 0.22), ribbon, smooth(-0.3, 0.1, p.y)), 0.25)
    d.poly([(a * w, e, b * e) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], UP, ribbon, 0.3)
    d.poly([(a * e, e + 0.004, b * w) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], UP, ribbon, 0.3)
    # the ring that marks an item
    n, rows = 14, []
    for k in range(n):
        a = k / n * TAU
        rows.append([d._vert((math.sin(a) * (0.65 + dr), y, math.cos(a) * (0.65 + dr)), q, 0.35, None) for dr, y, q in ((-0.06, 0, grey(0.95)), (0.01, 0.055, WHITE), (0.06, 0, grey(0.96)), (0.01, -0.055, grey(0.7)))])
    for k in range(n):
        A, B = rows[k], rows[(k + 1) % n]
        a = (k + 0.5) / n * TAU
        d._faces([(A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]) for i in range(3)], (math.sin(a) * 0.65, 0, math.cos(a) * 0.65))
    return d


def drop_sticky():
    """Green goo with a red fuse light, running over the edge."""
    d = gift(rgb(0x9ad040))
    goo = lit(rgb(0x7ac828), 0.3, 0.6, -0.1, 0.14)
    d.lathe([(0.2, -0.01), (0.19, 0.12), (0.0, 0.2)], 7, goo, glow=0.25, at=(0, 0.35, 0), away=(0, 0.3, 0))
    d.ball((0, 0.58, 0), (0.17, 0.17, 0.17), 5, 3, lambda p, t, a: mix(rgb(0xd01c1c), rgb(0xff9a80), t), glow=0.5)
    return d


def drop_squeak():
    """The toy duck looks out of its box."""
    d = gift(rgb(0xffa0c8))
    d.ball((0, 0.47, 0), (0.36, 0.34, 0.34), 7, 4, lit(rgb(0xff8cbc), 0.2, 0.7, -0.15, 0.17), glow=0.25)
    d.tube([(0, 0.46, 0.14), (0, 0.45, 0.3)], [0.09, 0], 4, lambda p, t, a: mix(rgb(0xff9020), GOLD_LIGHT, t * 0.6), glow=0.3, side=(1, 0, 0), flat=0.55)
    for s in (-1, 1):
        dot(d, (s * 0.085, 0.53, 0.155), (s * 0.45, 0.25, 1), 0.035, INK, 5)
    return d


def drop_picnic():
    """A checked hamper with a handle."""
    d = gift(rgb(0xe84848))
    for x, z in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        side, out = Vector((z, 0, -x)), Vector((x, 0, z))
        for a, b in ((-1, 1), (1, -1)):
            mid = out * 0.35 + side * a * 0.2 + UP * b * 0.15
            d.poly([mid + side * u * 0.085 + UP * v * 0.12 for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], out, rgb(0xffb8a8), 0.25)
    d.tube([(-0.27, 0.33, 0), (-0.2, 0.56, 0), (0, 0.66, 0), (0.2, 0.56, 0), (0.27, 0.33, 0)], [0.045] * 5, 3, lambda p, t, a: mix(rgb(0x9a5a28), rgb(0xe8b468), smooth(0.35, 0.65, p.y)), glow=0.2, side=(0, 0, 1))
    return d


def drop_feather():
    """A long golden feather stuck in a cream box."""
    d = gift(rgb(0xfff4c0), GOLD)
    quill = [Vector(p) for p in ((0, 0.32, 0), (0.03, 0.5, 0), (0.09, 0.68, 0), (0.2, 0.84, 0), (0.33, 0.9, 0))]
    wide = (0.02, 0.13, 0.17, 0.13, 0)
    for s in (1, -1):   # both faces of a folded leaf
        rows = []
        for k, (p, w) in enumerate(zip(quill, wide)):
            way = (quill[min(k + 1, 4)] - quill[max(k - 1, 0)]).normalized()
            across = Vector((way.y, -way.x, 0))
            rows.append([d._vert(p + across * u * w + Vector((0, 0, s * 0.004 + (0.05 if u == 0 else 0))), q, 0.35, None) for u, q in ((-1, WHITE), (0, rgb(0xffd860)), (1, rgb(0xffeeb0)))])
        for A, B in zip(rows, rows[1:]):
            for i in (0, 1):
                f = [A[i], A[i + 1], B[i + 1], B[i]]
                d._faces([f], (0.1, 0.6, -s))
    return d


# ---------- what the items do ----------
def sticky_bomb():
    """A gooey spore with stubby spikes, 0.45 across; its light sits on top."""
    b = Part(0)
    green, dark = rgb(0x9ad040), rgb(0x4c8a20)
    b.ball((0, 0, 0), (0.44, 0.42, 0.44), 9, 6, lambda p, t, a: mix(mix(dark, green, smooth(-0.2, 0.02, p.y)), rgb(0xe4ff98), smooth(0.05, 0.2, p.y)), glow=0.2)
    for i in range(6):
        a, y = i / 6 * TAU, 0.05 if i % 2 else -0.07
        n = Vector((math.sin(a), y * 3, math.cos(a))).normalized()
        b.tube([n * 0.17, n * 0.275], [0.062, 0], 4, lambda p, t, k: mix(green, rgb(0xf4ffb0), t), glow=0.25)
    b.lathe([(0.1, 0.16), (0.095, 0.225), (0.0, 0.225)], 7, lambda p, t, a: mix(rgb(0x5a4a58), rgb(0x9a90a8), t), away=(0, 0.1, 0))
    return b


def bomb_bulb():
    """Its light, white here: the game switches it between bright and dark red."""
    return Part(0).ball((0, 0, 0), (0.19, 0.19, 0.19), 7, 4, lambda p, t, a: grey(mix((0.62,), (1,), smooth(-0.07, 0.04, p.y))[0]))


def squeaky():
    """A pink rubber duck."""
    d = Part(0)
    pink, deep, pale = rgb(0xffa0c8), rgb(0xd8609c), rgb(0xffdcec)
    skin = lambda lo, hi: lambda p, t, a: mix(mix(deep, pink, smooth(lo, lo * 0.2 + hi * 0.2, p.y)), pale, smooth(hi * 0.3, hi, p.y) * 0.8)

    def hull(p):   # flat underneath, tail up at the back
        return Vector((p.x * (1 - 0.35 * smooth(-0.05, -0.35, p.z)), max(p.y, -0.14) + 0.16 * smooth(-0.1, -0.36, p.z), p.z))
    d.ball((0, 0, 0), (0.6, 0.46, 0.76), 12, 7, skin(-0.2, 0.24), glow=0.18, bend=hull)
    d.ball((0, 0.38, 0.17), (0.43, 0.42, 0.41), 10, 6, skin(-0.24, 0.2), glow=0.18)
    beak = lambda p, t, a: mix(rgb(0xf08018), rgb(0xffd048), smooth(-0.01, 0.05, p.y))
    d.ball((0, 0.34, 0.4), (0.24, 0.075, 0.2), 7, 4, beak, glow=0.2, bend=lambda p: Vector((p.x, p.y + 0.12 * max(0, p.z), p.z)))
    for s in (-1, 1):
        d.tube([(s * 0.26, 0.06, 0.14), (s * 0.33, 0.07, -0.04), (s * 0.3, 0.15, -0.24)], [0.07, 0.115, 0], 5, lambda p, t, a: mix(pink, pale, 0.4 + 0.4 * t), glow=0.18, side=(0, 1, 0), flat=0.45)
        n = Vector((s * 0.48, 0.28, 0.85)).normalized()
        at = Vector((0, 0.38, 0.17)) + n * 0.213
        dot(d, at, n, 0.047, INK, 7, squash=1.2)
        dot(d, at + n * 0.008 + Vector((0.013, 0.02, 0)), n, 0.018, WHITE, 4, 0.9)
    d.tube([(0, 0.56, 0.17), (0, 0.65, 0.14), (0, 0.67, 0.22)], [0.05, 0.035, 0], 4, lambda p, t, a: mix(pink, pale, t), glow=0.18)
    return d


def blanket():
    """A gingham cloth, 7 x 7, with soft folds and a white hem."""
    c = Part(0)
    n, half, hem = 8, 3.28, 3.5
    red, mid, white = rgb(0xe23c40), rgb(0xf79a92), rgb(0xfff6ea)
    lift = lambda x, z: 0.012 + 0.016 * (1 + math.sin(x * 1.7 + z * 0.8) * math.cos(z * 1.5 - x * 0.4))
    normal = lambda x, z: Vector((lift(x - 0.05, z) - lift(x + 0.05, z), 0.1, lift(x, z - 0.05) - lift(x, z + 0.05))).normalized()

    def corner(x, z, q, y=None):
        k = c._vert((x, lift(x, z) if y is None else y, z), mix(q, SHADE, 0.10 * (1 - smooth(0.012, 0.04, lift(x, z)))), 0.05, None)
        c.n[k] = normal(x, z)
        return k
    step = half * 2 / n
    for i in range(n):
        for j in range(n):
            q = (white, mid, red)[i % 2 + j % 2]
            x, z = i * step - half, j * step - half
            c._faces([[corner(x, z, q), corner(x + step, z, q), corner(x + step, z + step, q), corner(x, z + step, q)]], (x, -9, z))
    for s in range(4):   # the hem
        turn = Matrix.Rotation(s * TAU / 4, 3, 'Y')
        pts = [turn @ Vector(p) for p in ((-half, 0, half), (half, 0, half), (hem, 0, hem), (-hem, 0, hem))]
        c._faces([[corner(p.x, p.z, q, y) for p, q, y in zip(pts, (white, white, rgb(0xe8d0c8), rgb(0xe8d0c8)), (None, None, 0.0, 0.0))]], (0, -9, 0))
    return c


def blanket_basket():
    """The hamper on it."""
    b = Part(0)
    straw, dark, light = rgb(0xc08040), rgb(0x7a4820), rgb(0xf0c078)
    weave = lambda p, t, a: mix(mix(dark, straw, smooth(-0.2, 0.1, p.y)), light, 0.45 if (round(a / TAU * 10) + round(t * 3)) % 2 else 0)
    b.lathe([(0.3, -0.2), (0.38, 0.0), (0.42, 0.19), (0.36, 0.2), (0.3, 0.08)], 10, weave, glow=0.06, squash=(1, 0.72), away=(0, 0, 0))
    b.lathe([(0.37, 0.12), (0.22, 0.2), (0, 0.23)], 8, lambda p, t, a: rgb(0xe84850) if round(a / TAU * 8) % 2 else CREAM, glow=0.08, squash=(1, 0.72), away=(0, -1, 0))
    b.tube([(-0.38, 0.15, 0), (-0.29, 0.44, 0), (0, 0.6, 0), (0.29, 0.44, 0), (0.38, 0.15, 0)], [0.036] * 5, 4, lambda p, t, a: mix(dark, light, smooth(0.15, 0.6, p.y)), glow=0.06, side=(0, 0, 1))
    b.tube([(0.02, 0.15, 0.08), (0.2, 0.34, 0.1), (0.3, 0.46, 0.1)], [0.07, 0.075, 0.03], 5, lambda p, t, a: mix(rgb(0xc87830), rgb(0xffd890), smooth(0.1, 0.42, p.y)), glow=0.08)
    return b


# ---------- abilities ----------
def nova():
    """A bursting dome, 1 in radius, thickest where it meets the ground: that is how far it reaches."""
    d = Part(0)
    d.alpha = 0.9
    rows = 8
    d.lathe([(math.cos(b), math.sin(b)) for b in [(-0.5 + k / rows) * math.pi for k in range(1, rows)]] , 18, lambda p, t, a: mix(grey(0.86), WHITE, smooth(0.5, 0.0, abs(p.y)) if round(a / TAU * 18) % 3 else 1), away=(0, 0, 0))
    for i, p in enumerate(d.v):
        d.see[i] = 0.68 + 0.3 * smooth(0.5, 0.0, abs(p.y))
    for s in (-1, 1):
        top = d._vert((0, s, 0), WHITE, 0, None)
        d.see[top] = 0.7
        ring = [i for i, p in enumerate(d.v[:-1]) if abs(p.y - s * math.cos(math.pi / rows)) < 1e-4]
        d._faces([(ring[k], ring[(k + 1) % len(ring)], top) for k in range(len(ring))], (0, 0, 0))
    return d


def frost_nova():
    """The same in ice: a crown of crystals runs along the edge."""
    d = Part(0)
    d.alpha = 0.9
    n = 24
    d.lathe([(1.0, -0.1), (1.0, 0.0), (0.93, 0.36), (0.7, 0.71), (0.36, 0.93), (0, 1)], n, lambda p, t, a: WHITE if round(a / TAU * n) % 4 == 0 else mix(rgb(0xb8e4ff), WHITE, smooth(0.4, 0, p.y)), away=(0, 0, 0))
    for i, p in enumerate(d.v):
        d.see[i] = 0.6 + 0.35 * smooth(0.45, 0.0, p.y)
    d.alpha = 0.985
    for i in range(16):
        a, h = i / 16 * TAU, (0.62, 0.32, 0.46, 0.28)[i % 4]
        o, side = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))
        foot = [o * 0.97 + side * 0.075, o * 0.83, o * 0.97 - side * 0.075]
        tip = o * 0.99 + UP * h
        for k in range(3):
            pts = [foot[k] - UP * 0.06, foot[(k + 1) % 3] - UP * 0.06, tip]
            d.poly(pts, sum(pts, Vector()) / 3 - o * 0.92, lambda p, k=k: mix(mix(rgb(0x7cc4ff), WHITE, 0.25 * k), WHITE, smooth(0.0, 0.35, p.y)))
    return d


def rain_ring():
    """24 leaves around the arrow rain, on a circle of 5. A dark edge keeps them apart from grass."""
    r = Part(0)
    dark, green, pale = rgb(0x2c5a1c), rgb(0xa8ec48), rgb(0xf0ffb0)
    for k in range(24):
        a = k / 24 * TAU
        o, s = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        shape = lambda w, h, y: [o * (5 + v * h) + s * u * w + UP * y for u, v in ((-1, 0), (-0.45, 1), (0.5, 0.9), (1, 0), (0.5, -0.9), (-0.45, -1))]
        r.poly(shape(0.44, 0.2, 0.0), UP, dark, 0.1)
        top = shape(0.36, 0.14, 0.03)
        for half, c in ((top[:4], pale), ([top[3], top[4], top[5], top[0]], green)):
            r.poly(half, UP, c, 0.45)
    return r


BRASS, STEEL, SCREEN, CYAN = rgb(0xf4bc3c), rgb(0x7a8494), rgb(0x28324a), rgb(0x60f0ff)


def turret_legs():
    """Three bent legs with round rubber feet, and the ring the head turns on."""
    t = Part(0)
    steel = lambda p, k, a: mix(mix(STEEL, SHADE, 0.45), mix(STEEL, WHITE, 0.45), smooth(0.05, 0.65, p.y))
    for x, z in ((-0.42, 0.14), (0.42, 0.14), (0, -0.44)):
        t.tube([(x * 0.18, 0.62, z * 0.18), (x * 0.8, 0.42, z * 0.8), (x, 0.07, z)], [0.055, 0.062, 0.05], 5, steel, glow=0.05)
        t.ball((x, 0.055, z), (0.2, 0.13, 0.2), 7, 4, lambda p, k, a: mix(rgb(0xa8502c), rgb(0xffa868), smooth(-0.04, 0.05, p.y)), glow=0.08)
    t.lathe([(0.13, 0.52), (0.21, 0.58), (0.19, 0.66), (0, 0.66)], 9, lambda p, k, a: mix(mix(BRASS, SHADE, 0.45), BRASS, k), glow=0.08, away=(0, 0.55, 0))
    return t


def turret_head():
    """A little brass robot, Tinker's own make: a dark screen with glowing eyes, and a barrel for a nose. Turns around its middle."""
    t = Part(0)
    brass = lambda p, n: mix(mix(mix(BRASS, SHADE, 0.42), BRASS, smooth(-0.22, 0.0, p.y)), rgb(0xffeeb0), smooth(0.05, 0.22, p.y) * 0.8)
    t.box((0, 0.01, 0), (0.62, 0.48, 0.56), brass, bevel=0.1, glow=0.1)
    t.poly([(x * 0.235, 0.03 + y * 0.14, 0.284) for x, y in ((-1, -0.5), (-0.75, -1), (0.75, -1), (1, -0.5), (1, 0.5), (0.75, 1), (-0.75, 1), (-1, 0.5))], (0, 0, 1), SCREEN)
    for s in (-1, 1):
        dot(t, (s * 0.135, 0.07, 0.29), (0, 0, 1), 0.052, CYAN, 7, 0.7, squash=1.25)
        t.ball((s * 0.31, 0.0, 0), (0.12, 0.24, 0.24), 7, 4, lambda p, k, a: mix(rgb(0xa8502c), rgb(0xff9a58), smooth(-0.1, 0.08, p.y)), glow=0.08)
    start = len(t.v)
    t.lathe([(0.075, 0.27), (0.07, 0.68), (0.115, 0.72), (0.12, 0.86), (0.085, 0.9), (0.06, 0.84)], 8, lambda p, k, a: mix(mix(STEEL, SHADE, 0.55), mix(STEEL, WHITE, 0.4), 0.5 + 0.5 * math.cos(a)) if p.y < 0.7 else mix(mix(BRASS, SHADE, 0.3), GOLD_LIGHT, 0.5 + 0.5 * math.cos(a)) if p.y > 0.85 or p.y < 0.88 else SCREEN, glow=0.06, away=(0, 0.6, 0))
    t.poly([(math.cos(k / 8 * TAU) * 0.062, 0.845, math.sin(k / 8 * TAU) * 0.062) for k in range(8)], (0, 1, 0), CYAN, 0.6)
    t.move(start, Matrix.Rotation(math.pi / 2, 3, 'X'), (0, -0.055, 0))
    t.tube([(0, 0.22, 0), (0, 0.32, -0.01)], [0.03, 0.022], 4, lambda p, k, a: STEEL)
    t.ball((0, 0.37, -0.01), (0.17, 0.17, 0.17), 7, 4, lambda p, k, a: mix(rgb(0x28a8d8), rgb(0xd8ffff), smooth(-0.05, 0.05, p.y)), glow=0.6)
    return t


# ---------- pranks: worn by a teammate ----------
def honey_pool():
    """A thick wavy puddle, 1 in radius and 1 high (the game squashes it to 0.1)."""
    h = Part(0)
    h.alpha = 0.98
    wave = lambda p: Vector((p.x, p.y, p.z)) * 1 if math.hypot(p.x, p.z) < 0.5 else Vector((p.x * (0.96 + 0.04 * math.cos(math.atan2(p.x, p.z) * 5)), p.y, p.z * (0.96 + 0.04 * math.cos(math.atan2(p.x, p.z) * 5))))
    h.lathe([(1.0, -0.6), (0.99, 0.1), (0.88, 0.7), (0.72, 0.6), (0.0, 0.5)], 30, lambda p, t, a: ((0.86, 0.72, 0.7), (0.95, 0.86, 0.8), WHITE, grey(0.96), grey(0.96))[round(t * 4)], bend=wave, away=(0, -3, 0))
    for a, r, w in ((0.5, 0.66, 0.13), (2.9, 0.6, 0.1), (4.4, 0.45, 0.12)):   # shine
        m = Vector((math.sin(a) * r, 0.95, math.cos(a) * r))
        h.poly([m + Vector((math.cos(k / 7 * TAU) * w * 1.6, 0, math.sin(k / 7 * TAU) * w * 0.7)) for k in range(7)], UP, (1, 1, 1), 0)
    return h


def honey_drip():
    """A falling drop, 1 in radius."""
    return Part(0).lathe([(0, -1), (0.75, -0.62), (0.85, -0.1), (0.36, 0.7), (0, 1.35)], 7, lambda p, t, a: mix(rgb(0xf09010), rgb(0xfff0a0), smooth(0.2, 1, math.cos(a - 0.6)) * 0.8), glow=0.45)


def ice_shell():
    """A rough block of clear ice, 1 in radius: flat facets, some brighter."""
    d = Part(0)
    seg = 9
    rows = [(0.62, -0.78, 0), (0.98, -0.42, 0.5), (1.0, 0.2, 0), (0.72, 0.72, 0.5), (0.28, 1.0, 0)]
    grid = [[Vector((math.sin((k + o) / seg * TAU) * r * (1.04 if k % 3 == 0 else 0.97), y + (0.06 if k % 2 else -0.04), math.cos((k + o) / seg * TAU) * r)) for k in range(seg)] for r, y, o in rows]
    count = 0
    for i, (A, B) in enumerate(zip(grid, grid[1:])):
        for k in range(seg):
            m = (k + 1) % seg
            # every second row starts half a step further on, so the facets are triangles
            pair = ((A[k], A[m], B[k]), (A[m], B[m], B[k])) if i % 2 == 0 else ((A[k], B[k], B[m]), (A[k], A[m], B[m]))
            for f in pair:
                count += 1
                d.alpha = (0.55, 0.98, 0.7, 0.5, 0.85)[count * 7 % 5]
                c = (WHITE, rgb(0xd0f0ff), WHITE, rgb(0xb0e0ff))[count * 5 % 4]
                mid = sum(f, Vector()) / 3
                d.poly(f, mid, c)
    d.alpha = 0.95
    d.poly(grid[-1], UP, WHITE)
    return d


def snowflake():
    """Six arms, 1 in radius."""
    return puffy(Part(0), starry(1.25, 0.4, 6), 0.3, lambda f: mix(WHITE, rgb(0xa8e0ff), f * 0.7), 0.6)


def soap_bubble():
    """A bubble, 1 in radius, with a rainbow sheen and two windows of light. The outline is drawn denser by the game."""
    d = Part(0)
    d.alpha = 0.42
    d.ball((0, 0, 0), (2, 2, 2), 18, 10, lambda p, t, a: mix(rgb(0xaee4ff), rgb(0xffc8f0) if math.sin(a * 2 + p.y * 3) > 0 else rgb(0xc8fff0), 0.7 * abs(math.sin(a * 2 + p.y * 3))))
    d.alpha = 1.0
    for a, b, wide, high in ((0.6, 0.6, 0.2, 0.12), (0.95, 0.28, 0.07, 0.07), (math.pi + 0.6, 0.6, 0.2, 0.12)):
        n = Vector((math.sin(-a) * math.cos(b), math.sin(b), math.cos(-a) * math.cos(b)))
        side = UP.cross(n).normalized()
        top = n.cross(side)
        ring = []
        for k in range(9):
            q = k / 9 * TAU
            ring.append((n + side * math.cos(q) * wide + top * math.sin(q) * high + top * -0.35 * (math.cos(q) * wide) ** 2).normalized() * 1.015)
        d.poly(ring, n, WHITE)
        start = len(d.v) - 9
        d.see.update({start + k: 0.98 for k in range(9)})
    return d


def zap_bolt():
    """A chubby lightning bolt, about 1 in radius."""
    b = Part(0)
    edge = [(0.1, 1.4), (-0.95, -0.05), (-0.2, -0.05), (-0.55, -1.4), (0.95, 0.35), (0.25, 0.35), (0.85, 1.4)]
    pale, deep = rgb(0xfffcc8), rgb(0xffe050)
    tris = ((0, 1, 5), (0, 5, 6), (1, 2, 5), (2, 4, 5), (2, 3, 4))
    for s in (1, -1):
        for f in tris:
            b.poly([(edge[i][0], edge[i][1], s * 0.17) for i in f], (0, 0, s), lambda p: mix(deep, pale, smooth(-0.8, 0.9, p.y)), 0.7)
    for k, (x, y) in enumerate(edge):
        u, v = edge[(k + 1) % 7]
        n = Vector((v - y, x - u, 0))
        inside = Vector((0.0, 0.1, 0)) - Vector(((x + u) / 2, (y + v) / 2, 0))
        b.poly([(x, y, 0.17), (u, v, 0.17), (u, v, -0.17), (x, y, -0.17)], n if n.dot(inside) < 0 else -n, deep, 0.6)
    return b


def soda_pool():
    """A flat fizzy puddle, 1.1 in radius, with a rim of foam."""
    d = Part(0)
    n = 25
    d.alpha = 0.9
    d.lathe([(1.1, 0.0), (1.0, 0.02), (0.88, 0.012), (0.0, 0.01)], n, lambda p, t, a: (WHITE, WHITE, grey(0.86), grey(0.92))[round(t * 3)], away=(0, -1, 0),
            bend=lambda p: Vector((p.x * (0.97 + 0.03 * math.cos(math.atan2(p.x, p.z) * 5)), p.y, p.z * (0.97 + 0.03 * math.cos(math.atan2(p.x, p.z) * 5)))) if math.hypot(p.x, p.z) > 0.5 else p)
    for i, p in enumerate(d.v):
        r = math.hypot(p.x, p.z)
        d.see[i] = 0.98 if r > 0.93 else 0.75
    return d


def soda_bead():
    """A bubble on it: half a ball, 1 in radius."""
    return Part(0).lathe([(1, 0), (0.75, 0.7), (0, 1)], 7, lambda p, t, a: mix(rgb(0xbfe8ff), WHITE, smooth(0.1, 0.8, p.y)), glow=0.6, away=(0, -1, 0))


def launch_ring():
    """A shock ring lying flat, 1 in radius: bright along the middle, with sixteen points outwards."""
    d = Part(0)
    n = 32
    rows = []
    for r, y, c, see, point in ((0.88, 0, grey(0.8), 0.6, 0), (1.0, 0.1, WHITE, 1, 0), (1.06, 0.02, grey(0.95), 0.95, 0.09)):
        rows.append([d._vert((math.sin(k / n * TAU) * (r + (point if k % 2 else 0)), y, math.cos(k / n * TAU) * (r + (point if k % 2 else 0))), c, 0, None) for k in range(n)])
        d.see.update({i: see for i in rows[-1]})
    for a, b in zip(rows, rows[1:]):
        d._faces([(a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]) for k in range(n)], (0, -9, 0))
    return d


# ---------- shots and flying bits ----------
def bit_star():
    """Half of all flying bits. White: every bit has its own colour."""
    return puffy(Part(0), starry(0.8, 0.52), 0.32, lambda f: grey(1 - 0.22 * f))


def bit_ball():
    """The other half, and every droplet, crumb and clod."""
    return Part(0).ball((0, 0, 0), (1, 1, 1), 7, 4, lambda p, t, a: grey(0.74 + 0.26 * smooth(-0.35, 0.3, p.y)))


def flash_star():
    """A muzzle flash: a spiky star from every side, white in the middle, coloured at its six tips."""
    b = Part(1)
    tips = [b._vert(p, WHITE, 0.9, 1) for p in ((0.8, 0, 0), (-0.8, 0, 0), (0, 0.8, 0), (0, -0.8, 0), (0, 0, 0.8), (0, 0, -0.8))]
    inner = {}   # between every two neighbouring tips
    for i in range(6):
        for k in range(i + 1, 6):
            if i // 2 != k // 2:
                inner[i, k] = inner[k, i] = b._vert((b.v[i] + b.v[k]) * 0.27, WHITE, 1.0, 1)
    for i in range(6):
        around = [k for k in ((2, 4, 3, 5), (4, 0, 5, 1), (0, 2, 1, 3))[i // 2]]
        b._faces([(tips[i], inner[i, around[k]], inner[i, around[(k + 1) % 4]]) for k in range(4)], (0, 0, 0))
    for x in (0, 1):
        for y in (2, 3):
            for z in (4, 5):
                b._faces([[b._vert(b.v[inner[p]] * 1.12, WHITE, 1.0, 0) for p in ((x, y), (y, z), (x, z))]], (0, 0, 0))
    return b


def tracer_streak():
    """A shot, 1 long along z and stretched by the game: thin at the gun, thick and white-hot at the front."""
    s = Part(1)
    rows = []
    for z, r, tint, glow in ((-0.5, 0.03, 1, 1.0), (0.3, 0.046, 1, 1.0), (0.47, 0.046, 0, 1.0)):
        rows.append([s._vert((math.cos(k / 3 * TAU) * r, math.sin(k / 3 * TAU) * r, z), WHITE, glow, tint) for k in range(3)])
    tip = s._vert((0, 0, 0.5), WHITE, 1.0, 0)
    for a, b in zip(rows, rows[1:]):
        s._faces([(a[k], a[(k + 1) % 3], b[(k + 1) % 3], b[k]) for k in range(3)], (0, 0, 0))
    s._faces([(rows[-1][k], rows[-1][(k + 1) % 3], tip) for k in range(3)], (0, 0, 0))
    return s


def tracer_bolt():
    """The Spark Coil's: a jagged arc from end to end."""
    s = Part(1)
    n = 9
    path = [Vector((0, 0, -0.5))] + [Vector(((-1) ** k * (0.13 if k % 3 else 0.2), (0.08, -0.12, 0.05)[k % 3], -0.5 + k / n)) for k in range(1, n)] + [Vector((0, 0, 0.5))]
    rows = []
    for i, p in enumerate(path):
        end = i in (0, n)
        rows.append([s._vert(p + Vector((math.cos(k / 3 * TAU + 0.5), math.sin(k / 3 * TAU + 0.5), 0)) * 0.045, WHITE, 1.0, 0 if i % 2 else 1) for k in range(1 if end else 3)])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        s._faces([list(dict.fromkeys([a[k % len(a)], a[(k + 1) % 3 % len(a)], b[(k + 1) % 3 % len(b)], b[k % len(b)]])) for k in range(3)], (path[i] + path[i + 1]) / 2)
    return s


def fizz_band():
    """Rubber Band Fizz's band, 1 long along z and stretched by the game: plump at both ends, thinner in between, with a shine along the top."""
    band = Part()
    deep, main, light = rgb(0xc81c78), rgb(0xff3fa4), rgb(0xffc0e2)
    band.tube([(0, 0, z) for z in (-0.5, -0.49, -0.4, -0.15, 0.15, 0.4, 0.49, 0.5)], [0, 0.6, 0.76, 0.52, 0.52, 0.76, 0.6, 0], 8,
              lambda p, t, a: mix(mix(deep, main, smooth(-0.4, 0.1, p.y)), light, smooth(0.4, 0.5, p.y) if abs(p.x) < 0.05 else 0), side=(1, 0, 0))
    return band


def puff_cloud():
    """The puff of a farewell: one lumpy skin, 0.5 in radius, so nothing shows through."""
    d = Part(0)
    d.alpha = 0.985

    def lumps(p):   # five lobes around, a shifted five above and below
        n = p.normalized()
        a, high = math.atan2(n.x, n.z), abs(n.y)
        return n * (0.56 if high > 0.97 else 0.42 + 0.17 * math.sqrt(abs(math.cos(a * 2.5 + (math.pi / 2 if high > 0.55 else 0)))))
    d.ball((0, 0, 0), (1, 1, 1), 20, 7, lambda p, t, a: mix(rgb(0xd4c8f4), WHITE, smooth(-0.4, 0.15, p.y)), bend=lumps)
    return d


def poof_star():
    """The little gold star that floats up."""
    return puffy(Part(0), starry(0.33, 0.55), 0.13, lambda f: mix(rgb(0xfff8b8), mix(GOLD, rgb(0xf09a18), smooth(0.7, 1, f)), smooth(0.1, 0.8, f)), 0.4, rows=((1, 0), (0.6, 0.75)))


def rocket():
    """A firework rocket flying along z: its body takes the colour of the rocket, the nose stays white."""
    r = Part(0)
    r.lathe([(0, -0.2), (0.055, -0.2), (0.078, -0.12), (0.075, 0.13)], 7, lambda p, t, a: mix(grey(0.72), WHITE, 0.5 + 0.5 * math.cos(a)), glow=0.6, tint=1)
    r.lathe([(0.075, 0.13), (0.105, 0.14), (0.07, 0.24), (0, 0.33)], 7, lambda p, t, a: mix(rgb(0xd0c4e8), WHITE, 0.6 + 0.4 * math.cos(a)), glow=0.6, away=(0, 0.2, 0))
    for k in range(3):
        a = k / 3 * TAU + math.pi
        o, n = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))
        for s in (1, -1):
            r.poly([o * 0.06 + UP * -0.03 + n * s * 0.003, o * 0.155 + UP * -0.2 + n * s * 0.003, o * 0.05 + UP * -0.17 + n * s * 0.003], n * s, rgb(0xffe14a), 0.5)
    return r.move(0, Matrix.Rotation(math.pi / 2, 3, 'X'))


PIECES = (drop_double, drop_instant, drop_ammo, drop_sticky, drop_squeak, drop_picnic, drop_feather,
          sticky_bomb, bomb_bulb, squeaky, blanket, blanket_basket,
          nova, frost_nova, rain_ring, turret_legs, turret_head,
          honey_pool, honey_drip, ice_shell, snowflake, soap_bubble, zap_bolt, soda_pool, soda_bead, launch_ring,
          bit_star, bit_ball, flash_star, tracer_streak, tracer_bolt, fizz_band, puff_cloud, poof_star, rocket)


def run():
    made = build('items', {'root': (None, None, (0, 0, 0)), **{make.__name__: (make(), 'root', (0, 0, 0)) for make in PIECES}}, (40, 12, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'items.glb'))
    export(made, path)
    for i, make in enumerate(PIECES):   # side by side in Blender, all at the middle in the file
        made[make.__name__].location = (i % 9 * 2, -(i // 9) * 2.5, 0) if make not in (rain_ring, blanket) else (i % 9 * 2 + 30, 0, 0)
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
