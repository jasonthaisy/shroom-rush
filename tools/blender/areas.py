"""Shroom Town's outer areas, all in one file: assets/props/areas.glb.

Headstones and lantern posts, crystal rocks, rails and the ore cart, pumpkins and scarecrows, the frosty pond and its snowmen.
Same rules as town.py: game size, ground at the origin, facing +z, and *trim* pieces throw no shadow.
src/map.js and src/scenery.js place everything. The crystals and the snowmen's scarves take their colour in the game.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, build, export, triangles, TAU
from kit import WOOD, WOOD_DARK, WOOD_LIGHT, STONE_DARK, STONE_LIGHT, GOLD_DARK, GOLD_LIGHT, IRON, IRON_LIGHT

LEAF_DARK, LEAF, LEAF_LIGHT = rgb(0x3f7a34), rgb(0x6db648), rgb(0xb6e070)
STRAW_DARK, STRAW, STRAW_LIGHT = rgb(0xa8742c), rgb(0xe6b84a), rgb(0xffe690)
WHITE = (1, 1, 1)
COAL = rgb(0x2a2230)
turn = lambda angle, axis: Matrix.Rotation(angle, 3, axis)


def ribbon(part, points, width, color, out=(0, 0, 1), glow=0.0, taper=0.4, both=False):
    """A flat painted line through 3D points, lying across `out`, thinner at its ends. color: one colour, or a function of the point."""
    P, out = [Vector(p) for p in points], Vector(out).normalized()
    rows = []
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
        u = 2 * i / (len(P) - 1) - 1
        side = d.cross(out).normalized() * width / 2 * (taper + (1 - taper) * math.sqrt(max(0, 1 - u * u)))
        rows.append((p - side, p + side))
    for f in (1, -1) if both else (1,):
        ids = [[part._vert(q, color(q) if callable(color) else color, glow, 0) for q in r] for r in rows]
        for r in ids:
            for i in r:
                part.n[i] = out * f
        for (a, b), (c, d) in zip(ids, ids[1:]):
            part._faces([[a, b, d, c]], sum((part.v[i] for i in (a, b, c, d)), Vector()) / 4 - out * f)


def disc(part, at, r, out, color, seg=6, glow=0.0, squash=1.0):
    """A small flat dot."""
    out = Vector(out).normalized()
    side = (Vector((0, 1, 0)) if abs(out.y) < 0.9 else Vector((0, 0, 1))).cross(out).normalized()
    up = out.cross(side)
    part.poly([Vector(at) + side * math.cos(k / seg * TAU) * r + up * math.sin(k / seg * TAU) * r * squash for k in range(seg)], out, color, glow)


def leaf(part, base, along, up, size, skin=None):
    """A broad leaf with a crease, seen from above; draped over a surface if there is one."""
    base, d, up = Vector(base), Vector(along).normalized(), Vector(up).normalized()
    s = d.cross(up).normalized()
    rim = [(0.05, 0.0, 0), (0.18, 0.42, 0.1), (0.52, 0.5, 0.08), (0.72, 0.28, 0.02), (1.05, 0.0, -0.12), (0.72, -0.28, 0.02), (0.52, -0.5, 0.08), (0.18, -0.42, 0.1)]
    lay = lambda p, h: Vector((p.x, skin.ray_cast(Vector((p.x, 9, p.z)), Vector((0, -1, 0)))[0].y + h, p.z)) if skin else p
    mid = part._vert(lay(base + d * 0.5 * size, 0.06), mix(LEAF_DARK, LEAF, 0.4), 0.05, 0)
    ids = [part._vert(lay(base + (d * a + s * b + up * h) * size, 0.05 + h * 0.6), LEAF_LIGHT if k % 2 else LEAF, 0.05, 0) for k, (a, b, h) in enumerate(rim)]
    for i in [mid] + ids:
        part.n[i] = up
    part._faces([[mid, ids[k], ids[(k + 1) % 8]] for k in range(8)], base + d * 0.5 * size - up)


# ---------- Lantern Graveyard ----------
MOSS_DARK, MOSS = rgb(0x4f7a3c), rgb(0x8cbc54)


def slab(part, outline, depth, bevel, paint):
    """A standing stone: its outline runs from the bottom left, over the top, to the bottom right. paint(x, y, how far out: 0 or 1)."""
    n, half = len(outline), depth / 2
    mid = Vector((0, sum(y for _, y in outline) / n, 0))
    out = []
    for i, (x, y) in enumerate(outline):   # which way the edge looks
        (a, b), (c, d) = outline[max(0, i - 1)], outline[min(n - 1, i + 1)]
        out.append(Vector((b - d, c - a, 0)).normalized())
    rings = []
    for z, inset, lean, edge in ((half, bevel, Vector((0, 0, 1.6)), 0), (half - bevel, 0, Vector((0, 0, 0.35)), 1), (-half, bevel * 0.4, Vector((0, 0, -0.5)), 1)):
        ring = []
        for (x, y), o in zip(outline, out):
            k = part._vert((x - o.x * inset, max(0, y - max(0, o.y) * inset), z), paint(x, y, edge), 0.03, 0)
            part.n[k] = (o + lean).normalized()
            ring.append(k)
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        part._faces([[a[i], a[i + 1], b[i + 1], b[i]] for i in range(n - 1)], mid)
    part._faces([[rings[0][0], rings[0][i], rings[0][i + 1]] for i in range(1, n - 1)], mid)
    part.poly([tuple(part.v[i]) for i in rings[2]], (0, 0, -1), lambda p: paint(p.x, p.y, 0))


def grave_paint(moss):
    def paint(x, y, edge):
        c = mix(rgb(0x6a6678), mix(rgb(0xa5a4aa), rgb(0xd9d6d2), 0.75 * edge), smooth(-0.3, 1.3, y))
        return mix(c, MOSS, 0.9 * edge * smooth(0.0, 0.3, moss(x, y))) if edge else c
    return paint


def grave_foot(t, seed, petals):
    """Earth, grass and tiny flowers round the foot of a stone."""
    rnd = random.Random(seed)
    t.lathe([(0.88, 0.0), (0.0, 0.24)], 8, lambda p, k, a: mix(rgb(0x55743a), rgb(0x8fb052), k), squash=(1, 0.6), away=(0, -1, 0))
    for x, z in ((-0.5, 0.33), (0.38, 0.36), (-0.2, -0.36)):
        at, o = Vector((x + rnd.uniform(-0.06, 0.06), 0.15 + rnd.uniform(0, 0.06), z)), Vector((0, 0.7, 1 if z > 0 else -1))
        disc(t, at, 0.11, o, petals, 5, 0.1)
        disc(t, at + o * 0.012, 0.045, o, rgb(0xffd95e), 4, 0.15)


def arch(w, y0, n=6, tall=None):
    """An outline with a round top; `y0` is where the curve starts."""
    return [(-w * 1.04, 0.0)] + [(-math.cos(k / n * math.pi) * w, y0 + math.sin(k / n * math.pi) * (tall or w)) for k in range(n + 1)] + [(w * 1.04, 0.0)]


def grave_sleepy():
    """A round stone, fast asleep."""
    g, t, z, dark = Part(0), Part(0), 0.206, rgb(0x55506a)
    slab(g, arch(0.56, 1.28), 0.4, 0.09, grave_paint(lambda x, y: y - 1.55 - x * 0.7))
    grave_foot(t, 1, rgb(0xf4f0ff))
    for s in (-1, 1):
        ribbon(t, [(s * 0.21 + math.cos(a) * 0.12, 1.24 - math.sin(a) * 0.09, z) for a in (0.1, 1.1, 2.04, 3.04)], 0.05, dark, taper=0.7)
        disc(t, (s * 0.31, 1.03, z), 0.075, (0, 0, 1), rgb(0xcf98a6), 6, squash=0.7)
    ribbon(t, [(math.cos(a) * 0.1, 1.05 - math.sin(a) * 0.07, z) for a in (0, 1.05, 2.1, 3.14)], 0.045, dark, taper=0.7)
    return g, t


def grave_mushroom():
    """A narrower stone wearing a mushroom cap."""
    g, t = Part(0), Part(0)
    slab(g, [(-0.46, 0), (-0.4, 0.5), (-0.38, 1.3), (0.38, 1.3), (0.4, 0.5), (0.46, 0)], 0.38, 0.08, grave_paint(lambda x, y: -1))
    rose, deep, pale = rgb(0xb5647a), rgb(0x74405f), rgb(0xe39a9c)
    prof = [(0.3, 1.24), (0.64, 1.2), (0.62, 1.44), (0.42, 1.72), (0.0, 1.86)]
    cap = Part(0).lathe(prof, 9, lambda p, k, a: rgb(0xb08a8e) if k < 0.2 else mix(deep, mix(rose, pale, smooth(1.4, 1.85, p.y)), smooth(1.18, 1.45, p.y)), glow=0.06, squash=(1, 0.62), away=(0, 1.45, 0))
    skin = cap.surface()
    for x, y, r in ((-0.27, 1.48, 0.13), (0.17, 1.58, 0.15)):
        for f in (1, -1):
            cap.patch(skin, (x * f, y, 0), (x * f * 0.6, 0.35, f), (0, 1, 0), (r, r), 7, 1, lambda u, v, d: rgb(0xfff0dc), glow=0.08, lift=0.03, away=(0, 1.4, 0))
    k = len(g.v)   # one mesh
    g.v += cap.v; g.c += cap.c; g.g += cap.g; g.t += cap.t; g.f += [tuple(i + k for i in f) for f in cap.f]
    grave_foot(t, 2, rgb(0xffc4d4))
    dark = rgb(0x5d586e)   # a little spiral, for luck
    ribbon(t, [(math.cos(a) * (0.03 + a * 0.021), 0.8 + math.sin(a) * (0.03 + a * 0.021), 0.197) for a in (0.0, 1.4, 2.7, 4.0, 5.2, 6.3, 7.4, 8.5)], 0.05, dark, taper=0.6)
    return g, t


def grave_old():
    """Square shoulders, a chipped corner and a mushroom carved into it."""
    g, t, z = Part(0), Part(0), 0.206
    slab(g, [(-0.6, 0), (-0.56, 1.28), (-0.42, 1.42), (-0.3, 1.46), (-0.22, 1.72), (0.0, 1.84), (0.22, 1.72), (0.3, 1.46), (0.4, 1.3), (0.56, 1.2), (0.6, 0)], 0.4, 0.08, grave_paint(lambda x, y: x * 0.8 + 0.3 if y > 0.9 else -1))
    grave_foot(t, 3, rgb(0xd8b8ff))
    dark, pale = rgb(0x615c74), rgb(0xe6e2dc)
    t.poly([(-0.07, 0.8, z), (0.07, 0.8, z), (0.05, 1.08, z), (-0.05, 1.08, z)], (0, 0, 1), dark)
    t.poly([(-0.25, 1.06, z)] + [(-math.cos(k / 5 * math.pi) * 0.25, 1.09 + math.sin(k / 5 * math.pi) * 0.24, z) for k in range(6)] + [(0.25, 1.06, z)], (0, 0, 1), dark)
    for x, y, r in ((-0.09, 1.18, 0.045), (0.09, 1.2, 0.05)):
        disc(t, (x, y, z + 0.006), r, (0, 0, 1), pale, 5)
    ribbon(t, [(0.52, 0.86, z), (0.36, 0.76, z), (0.38, 0.62, z), (0.22, 0.5, z)], 0.045, dark, taper=0.3)
    return g, t


def lantern():
    """A lamp on a crooked post, with toadstools at its foot."""
    g, t = Part(0), Part(0)
    post = lambda p: mix(rgb(0x3a2834), rgb(0x86604a), smooth(-0.2, 2.8, p.y))
    g.sweep([(0, 0, 0), (0.05, 0.9, 0), (-0.05, 1.9, 0), (0, 2.72, 0)], (0, 0, 1), 0.27, 0.27, post, caps=False)
    t.lathe([(0.42, 0.0), (0.36, 0.2), (0.0, 0.34)], 6, lambda p, k, a: mix(STONE_DARK, STONE_LIGHT, smooth(-0.1, 0.32, p.y)), away=(0, 0, 0))
    for s in (-1, 1):   # brackets holding the lamp
        t.sweep([(s * 0.06, 2.25, 0), (s * 0.31, 2.72, 0)], (0, 0, 1), 0.09, 0.09, lambda p: mix(IRON, IRON_LIGHT, smooth(2.2, 2.7, p.y)), caps=False)
    g.box((0, 2.76, 0), (0.72, 0.12, 0.72), lambda p, n: IRON_LIGHT if n.y > 0.5 else IRON)
    lo, hi, y0, y1 = 0.24, 0.31, 2.8, 3.36
    for k in range(4):
        m = turn(k * math.pi / 2, 'Y')
        g.poly([m @ Vector(p) for p in ((-lo, y0, lo), (lo, y0, lo), (hi, y1, hi), (-hi, y1, hi))], m @ Vector((0, -0.1, 1)), lambda p: mix(rgb(0xff9a30), rgb(0xfff3a8), smooth(3.4, 2.9, p.y)), glow=0.75)
        t.sweep([m @ Vector((lo + 0.02, y0, lo + 0.02)), m @ Vector((hi + 0.02, y1, hi + 0.02))], m @ Vector((1, 0, -1)), 0.09, 0.09, lambda p: mix(IRON, IRON_LIGHT, 0.35), caps=False)
        start = len(t.v)   # a little flame-shaped shine on each pane
        t.poly([(0, 2.86, 0.29), (0.09, 2.98, 0.29), (0, 3.22, 0.3), (-0.09, 2.98, 0.29)], (0, 0, 1), rgb(0xfffce0), glow=0.8)
        t.move(start, m)
    start = len(g.v)
    g.lathe([(0.0, 3.34), (0.6, 3.32), (0.62, 3.4), (0.34, 3.54), (0.13, 3.72)], 4, lambda p, k, a: mix(rgb(0x3b3350), rgb(0x8f7fb0), smooth(3.3, 3.75, p.y)), away=(0, 3.45, 0))
    g.move(start, turn(math.pi / 4, 'Y'))
    t.ball((0, 3.77, 0), (0.2, 0.22, 0.2), 5, 3, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, k), glow=0.1)
    for x, z, h, r in ((0.42, 0.2, 0.36, 0.22), (0.12, 0.46, 0.22, 0.16)):
        t.lathe([(0.07, 0), (0.05, h)], 4, lambda p, k, a: rgb(0xffecd0), glow=0.05, at=(x, 0, z), away=(x, h / 2, z))
        t.lathe([(r, h - 0.02), (r * 0.8, h + r * 0.5), (0, h + r * 0.8)], 7, lambda p, k, a: mix(rgb(0x6a4696), rgb(0xc79af0), smooth(0, 0.9, k)), glow=0.15, at=(x, 0, z), away=(x, h, z))
    return g, t


# ---------- Crystal Mine ----------
def gem(part, base, tip, r, tones, foot, light, glow=0.25, tint=1, spin=0.0, seg=6, neck=0.7):
    """A six-sided crystal with flat faces: dark at its foot, bright towards the tip."""
    base, tip = Vector(base), Vector(tip)
    d = (tip - base).normalized()
    s = d.cross(Vector((0.13, 0.2, 1))).normalized()
    u = s.cross(d)
    ring = lambda t, k, w: base.lerp(tip, t) + (s * math.cos(k / seg * TAU + spin) + u * math.sin(k / seg * TAU + spin)) * r * w
    along = lambda p: (p - base).dot(d) / (tip - base).length
    for k in range(seg):
        tone = tones[k % len(tones)]
        n = s * math.cos((k + 0.5) / seg * TAU + spin) + u * math.sin((k + 0.5) / seg * TAU + spin)
        paint = lambda p: tuple(min(1, c * tone) for c in mix(foot, light, smooth(-0.05, 0.75, along(p))))
        part.poly([ring(0, k, 0.72), ring(0, k + 1, 0.72), ring(neck, k + 1, 1), ring(neck, k, 1)], n, paint, glow, tint)
        part.poly([ring(neck, k, 1), ring(neck, k + 1, 1), tip], n + d * 0.6, tuple(min(1, c * (tone * 0.75 + 0.3)) for c in light), glow * 1.4, tint)
    return ring


def boulder(part, at, size, seed, seg=9, rings=5):
    """A plump rock with a few soft corners."""
    rnd = random.Random(seed)
    bumps = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-0.2, 0.8), rnd.uniform(-1, 1))).normalized(), rnd.uniform(-0.16, 0.2)) for _ in range(12)]
    lump = lambda d: sum(a * max(0, d.dot(b)) ** 7 for b, a in bumps)
    def bend(p):
        d = Vector((p.x / size[0], p.y / size[1], p.z / size[2])).normalized()
        f = 1 + lump(d)
        return Vector((p.x * f, max(-at[1], p.y * f), p.z * f))
    def paint(p, k, a):   # light on the bumps, dusk in the hollows
        d = Vector((p.x / size[0], p.y / size[1], p.z / size[2])).normalized()
        return mix(rgb(0x352c3a), mix(rgb(0x655a60), rgb(0xa49384), smooth(0.45, 0.95, k) + lump(d) * 3), smooth(0.1, 0.7, k + lump(d)))
    part.ball(at, size, seg, rings, paint, bend=bend)


def crystals():
    g = Part(0)
    boulder(g, (0, 0.38, 0), (2.4, 1.42, 2.2), 4)
    boulder(g, (-1.05, 0.14, 0.6), (0.75, 0.5, 0.65), 7, 6, 3)
    foot, light, tones = (0.45, 0.4, 0.72), (1, 1, 1), (1.0, 0.74, 0.9, 0.62, 0.8, 0.95)
    for base, tip, r, spin in (((-0.4, 0.75, 0.05), (-1.02, 2.62, 0.05), 0.35, 0.2), ((0.08, 0.8, -0.1), (0.1, 2.32, -0.2), 0.32, 0.6), ((0.5, 0.75, 0.1), (0.98, 1.92, 0.2), 0.29, 0.0),
                               ((-0.1, 0.8, 0.5), (-0.2, 1.52, 0.95), 0.2, 0.3), ((0.45, 0.7, -0.5), (0.7, 1.4, -0.95), 0.2, 0.5)):
        ring = gem(g, base, tip, r, tones, foot, light, spin=spin)
        if r > 0.25:   # a painted shine down one face, front and back
            for k in (1, 4):
                a, c, d = ring(0.34, k + 0.24, 0.9), ring(0.66, k + 0.42, 0.98), ring(0.66, k + 0.2, 0.98)
                mid = (Vector(base).lerp(Vector(tip), 0.48))
                n = ((a + c) / 2 - mid).normalized()
                g.poly([p + n * 0.012 for p in (a, c, d)], n, WHITE, 0.6)
    for x, z, h in ((1.12, 0.62, 0.42),):   # splinters round the rock
        gem(g, (x, 0, z), (x * 1.1, h, z * 1.1), 0.13, tones, foot, light, seg=4, neck=0.5)
    return g


def sleeper():
    """One tie across the rails: 0.42 wide, 1.75 long, with the iron plates the rails sit on."""
    g = Part(0)
    lo, light = rgb(0x4a2f22), rgb(0xa1764f)
    rows = []
    for x, y, z, c in ((0.21, 0.0, 0.88, lo), (0.17, 0.085, 0.84, light)):
        rows.append([g._vert((a * x, y, b * z), c, 0, 0) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for a, b in zip(rows, rows[1:]):
        g._faces([[a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]] for k in range(4)], (0, -0.2, 0))
    g._faces([rows[1]], (0, -1, 0))
    ribbon(g, [(-0.04, 0.09, -0.7), (0.03, 0.09, 0.1)], 0.035, lo, (0, 1, 0))
    return g


def rail():
    """One unit of rail along x, 0.14 high: stretch it to any length."""
    g = Part(0)
    prof = [(0.1, 0.05), (0.035, 0.085), (0.06, 0.11), (0.05, 0.15)]
    col = [rgb(0x4b4a5c), rgb(0x5a596c), rgb(0x8587a0), rgb(0xb4b8cc)]
    for s in (-1, 1):
        ids = [[g._vert((x, y, s * z), c, 0.04 if y > 0.14 else 0, 0) for x in (-0.5, 0.5)] for (z, y), c in zip(prof, col)]
        g._faces([[a[0], a[1], b[1], b[0]] for a, b in zip(ids, ids[1:])], (0, 0.1, 0))
    g.poly([(-0.5, 0.15, -0.05), (0.5, 0.15, -0.05), (0.5, 0.15, 0.05), (-0.5, 0.15, 0.05)], (0, 1, 0), col[3], 0.04)
    return g


def cart():
    """The ore cart, running along x on rails 1.1 apart."""
    g, t, rnd = Part(0), Part(0), random.Random(6)
    lo, hi = (0.66, 0.44, 0.46), (0.9, 1.14, 0.64)   # half length, height, half width at the bottom and top
    at = lambda sx, sz, k: Vector((sx * (lo[0] + (hi[0] - lo[0]) * k), lo[1] + (hi[1] - lo[1]) * k, sz * (lo[2] + (hi[2] - lo[2]) * k)))
    for a, b, n in (((-1, 1), (1, 1), (0, -0.3, 1)), ((1, -1), (-1, -1), (0, -0.3, -1)), ((1, 1), (1, -1), (1, -0.35, 0)), ((-1, -1), (-1, 1), (-1, -0.35, 0))):
        for row in range(3):   # planks
            k0, k1 = row / 3, (row + 1) / 3
            tone = rnd.uniform(-0.1, 0.18)
            dark, light = mix(WOOD_DARK, WOOD, 0.35 + row * 0.2 + tone), mix(WOOD, WOOD_LIGHT, 0.2 + row * 0.25 + tone)
            y0, y1 = at(1, 1, k0).y, at(1, 1, k1).y
            g.poly([at(*a, k0), at(*b, k0), at(*b, k1), at(*a, k1)], n, lambda p: mix(dark, light, smooth(y0, y0 + (y1 - y0) * 0.9, p.y)))
            if row:
                ribbon(t, [at(*a, k0) + Vector(n) * 0.008, at(*b, k0) + Vector(n) * 0.008], 0.03, WOOD_DARK, n, taper=1)
    iron = lambda p: mix(IRON, IRON_LIGHT, smooth(0.4, 1.2, p.y))
    for sx in (-1, 1):
        for sz in (-1, 1):
            g.sweep([at(sx, sz, -0.02), at(sx, sz, 1.0)], (sx, 0, -sz), 0.17, 0.12, iron, caps=False)
    for s in (-1, 1):   # a fat iron rim
        g.box((0, 1.17, s * hi[2]), (1.96, 0.13, 0.15), lambda p, n: mix(IRON_LIGHT, WHITE, 0.25) if n.y > 0.5 else IRON, skip=('-y',))
        g.box((s * hi[0], 1.17, 0), (0.15, 0.13, 1.16), lambda p, n: mix(IRON_LIGHT, WHITE, 0.25) if n.y > 0.5 else IRON, skip=('-y', '-z', '+z'))
        for x in (-0.42, 0.42):   # rivets
            disc(t, (x, 1.17, s * (hi[2] + 0.08)), 0.04, (0, 0, s), GOLD_LIGHT, 5, 0.08)
    g.box((0, 0.42, 0), (1.5, 0.14, 0.8), lambda p, n: mix(WOOD_DARK, IRON, 0.5), skip=('+y',))
    for x in (-0.46, 0.46):
        for s in (-1, 1):
            start = len(t.v)
            t.lathe([(0.27, -0.06), (0.27, 0.06), (0.17, 0.045), (0.0, 0.1)], 9, lambda p, k, a: IRON_LIGHT if k < 0.5 else mix(IRON, (0, 0, 0), 0.25) if k < 0.8 else GOLD_LIGHT, away=(0, -0.02, 0))
            t.move(start, turn(math.pi / 2 * s, 'X'), (x, 0.41, s * 0.56))
    g.poly([at(a, b, 0.88) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (0, 1, 0), rgb(0x40323c))
    return g, t


def ore():
    """The cart's load: chunks of cyan and violet crystal on a heap of rock."""
    g = Part(0)
    g.lathe([(0.8, 1.02), (0.5, 1.22), (0.0, 1.3)], 8, lambda p, k, a: mix(rgb(0x4a3f4c), rgb(0x8d7c7a), k), squash=(1, 0.68), away=(0, 0, 0))
    cyan, violet = (rgb(0x2f86b0), rgb(0x8cf0fa)), (rgb(0x6c3fa8), rgb(0xd9a0ff))
    for k, (x, z, dx, dz, h, r) in enumerate(((-0.45, 0.2, -0.3, 0.25, 0.5, 0.2), (0.02, 0.26, 0.1, 0.3, 0.42, 0.21), (0.46, 0.14, 0.4, 0.1, 0.46, 0.2), (-0.2, -0.2, -0.1, -0.2, 0.62, 0.22), (0.24, -0.16, 0.16, -0.12, 0.66, 0.2), (-0.56, -0.18, -0.3, -0.16, 0.34, 0.17))):
        foot, light = violet if k % 2 == 0 else cyan
        gem(g, (x, 1.1, z), (x + dx, 1.16 + h, z + dz), r, (1.0, 0.76, 0.92, 0.68, 0.84), foot, light, glow=0.2, tint=0, spin=k, seg=5, neck=0.6)
    return g


# ---------- Pumpkin Patch ----------
def pumpkin(ribs, prof, depth):
    """A plump ribbed pumpkin."""
    g = Part(0)
    seg = ribs * 2
    groove = lambda a: round(a / TAU * seg) % 2
    top = max(y for _, y in prof)
    def bend(p):
        a = math.atan2(p.x, p.z) % TAU
        f = 1 - depth * groove(a) * (1 if p.y > 0.02 else 0.3)
        return Vector((p.x * f, p.y - 0.05 * top * groove(a) * smooth(0.6 * top, top, p.y), p.z * f))
    def paint(p, k, a):
        h = smooth(0.0, top * 0.75, p.y)
        crest = mix(mix(rgb(0xb5491c), rgb(0xf5862a), h), rgb(0xffb552), smooth(0.7 * top, top, p.y) * 0.9)
        return mix(crest, rgb(0x9c3a1a), 0.68) if groove(a) else crest
    return g.lathe(prof, seg, paint, glow=0.05, bend=bend, away=(0, top / 2, 0))


def stalk(g, y, r, h):
    """The curly end of the stem."""
    start = len(g.v)
    g.lathe([(r * 1.9, 0), (r, h * 0.35), (r * 1.1, h), (0, h * 1.02)], 5, lambda p, k, a: mix(rgb(0x4c6b2a), rgb(0xa9c85a), smooth(-0.1, 0.9, k)), glow=0.03,
            bend=lambda p: Vector((p.x + h * 0.55 * smooth(0.1 * h, h, p.y) ** 2, p.y, p.z)), away=(0, h / 2, 0))
    g.move(start, Matrix.Identity(3), (0, y, 0))


def pumpkin_big():
    g, t = pumpkin(9, [(0.55, 0.0), (0.92, 0.3), (1.03, 0.72), (0.87, 1.16), (0.48, 1.45), (0.0, 1.32)], 0.1), Part(0)
    stalk(g, 1.32, 0.12, 0.5)
    leaf(t, (-0.06, 1.42, 0.08), (-0.8, 0, 0.6), (0, 1, 0), 0.78, g.surface())
    ribbon(t, [(-0.7, 0.03, -0.5), (-1.05, 0.04, -0.3), (-1.15, 0.04, 0.1), (-1.0, 0.04, 0.5), (-1.15, 0.04, 0.85), (-1.5, 0.04, 0.95)], 0.09, rgb(0x5d8a38), (0, 1, 0), glow=0.03)
    leaf(t, (-1.1, 0.06, 0.1), (-1, 0.1, 0.1), (0, 1, 0), 0.55)
    return g, t


def pumpkin_face(skin):
    """A happy doze, with a candle still lit inside."""
    t = Part(0)
    surface = skin.surface()
    for width, lift, c, glow in ((0.17, 0.015, rgb(0x7a2c12), 0), (0.085, 0.045, rgb(0xffd860), 0.7)):
        for s in (-1, 1):
            t.stroke(surface, [(s * 0.3 + dx, 0.93 + dy) for dx, dy in ((-0.15, -0.06), (-0.09, 0.04), (0.0, 0.08), (0.09, 0.04), (0.15, -0.06))], width, c, 5, glow, lift=lift, taper=0.7, away=(0, 0.7, 0))
        t.stroke(surface, [(-0.24, 0.66), (-0.14, 0.55), (0, 0.51), (0.14, 0.55), (0.24, 0.66)], width, c, 6, glow, lift=lift, taper=0.7, away=(0, 0.7, 0))
    return t


def pumpkin_small():
    g, t = pumpkin(6, [(0.34, 0.0), (0.6, 0.27), (0.56, 0.62), (0.28, 0.86), (0.0, 0.79)], 0.11), Part(0)
    stalk(g, 0.79, 0.09, 0.34)
    leaf(t, (0.0, 0.85, 0.05), (0.75, 0, 0.7), (0, 1, 0), 0.42, g.surface())
    return g, t


def tuft(part, at, out, spread, size, n, up=(0, 1, 0)):
    """A bunch of straw."""
    at, out = Vector(at), Vector(out).normalized()
    side = out.cross(Vector(up)).normalized()
    up = side.cross(out)
    for k in range(n):
        a = k / n * TAU
        d = (out + (side * math.cos(a) + up * math.sin(a)) * spread).normalized()
        w = (side * -math.sin(a) + up * math.cos(a)) * size * 0.2
        b = at + (side * math.cos(a) + up * math.sin(a)) * size * 0.16
        tip = b + d * size * (1 if k % 2 else 0.78)
        o = side * math.cos(a) + up * math.sin(a)
        for f in (1, -1):
            ids = [part._vert(p, c, 0.05, 0) for p, c in ((b - w, STRAW_DARK), (b + w, STRAW), (tip, STRAW_LIGHT))]
            for i in ids:
                part.n[i] = (o * f + Vector((0, 0.5, 0))).normalized()
            part._faces([ids], (b + tip) / 2 - o * f)


def scarecrow():
    """Friendly to birds, really."""
    g, t = Part(0), Part(0)
    g.sweep([(0, 0, 0), (0.03, 1.2, 0)], (0, 0, 1), 0.2, 0.2, lambda p: mix(WOOD_DARK, WOOD_LIGHT, smooth(-0.1, 1.4, p.y)), caps=False)
    g.sweep([(-1.02, 1.93, 0), (1.02, 1.87, 0)], (0, 0, 1), 0.13, 0.13, lambda p: mix(WOOD, WOOD_LIGHT, 0.4))
    dark, red, light = rgb(0x7e2030), rgb(0xc83c36), rgb(0xea6a50)
    shirt = lambda p, k, a: mix(dark, mix(red, light, smooth(1.6, 2.2, p.y)), smooth(1.05, 1.6, p.y))
    g.lathe([(0.0, 1.25), (0.5, 1.12), (0.52, 1.22), (0.45, 1.62), (0.42, 1.95), (0.22, 2.24)], 9, shirt, glow=0.05, squash=(1, 0.68), away=(0, 1.7, 0))
    for s in (-1, 1):
        start = len(g.v)
        g.lathe([(0.24, 0.0), (0.2, 0.3), (0.25, 0.56), (0.0, 0.5)], 7, lambda p, k, a: mix(red, dark, 0.5 * k) if math.cos(a) > -0.4 else mix(red, light, 0.5), glow=0.05, away=(0, 0.3, 0))
        g.move(start, turn(-s * (math.pi / 2 + 0.14), 'Z'), (s * 0.24, 1.94, 0))
        tuft(t, (s * 0.76, 1.87, 0), (s, -0.1, 0), 0.55, 0.36, 5)
    tuft(t, (0, 1.22, 0), (0, -1, 0.001), 1.0, 0.42, 6, (0, 0, 1))
    skin = g.surface()
    for x, y, r, c in ((0.2, 1.42, 0.13, rgb(0xf0c060)), (-0.24, 1.7, 0.1, rgb(0x5f93b8))):   # patches
        t.patch(skin, (x, y, 0), (x * 0.6, 0, 1), (0, 1, 0), (r * 1.25, r * 1.25), 4, 1, lambda u, v, f: c, glow=0.06, lift=0.02, turn=math.pi / 4 + x * 0.4, away=(0, 1.6, 0))
    # head of sackcloth
    head = Part(0).ball((0, 2.6, 0), (0.86, 0.8, 0.8), 11, 6, lambda p, k, a: mix(rgb(0xb98248), rgb(0xf6d79a), smooth(0.05, 0.75, k)), glow=0.06)
    skin = head.surface()
    spot = lambda x, y, size, c, seg=7, glow=0.0, lift=0.012, puff=0.0: t.patch(skin, (x, y, 0), (x, (y - 2.6) * 0.8, 0.8), (0, 1, 0), size, seg, 1, lambda u, v, f: c, glow=glow, lift=lift, puff=puff, away=(0, 2.6, 0))
    for s in (-1, 1):
        spot(s * 0.16, 2.62, (0.075, 0.1), COAL, 8, lift=0.014, puff=0.02)
        spot(s * 0.16 + 0.025, 2.66, (0.028, 0.032), WHITE, 5, 0.4, lift=0.036)
        spot(s * 0.27, 2.49, (0.075, 0.055), rgb(0xf09a78), 7, 0.08)
    spot(0, 2.545, (0.05, 0.045), rgb(0xe0713c), 3, 0.05, lift=0.02, puff=0.03)
    t.stroke(skin, [(-0.17, 2.47), (-0.08, 2.4), (0.0, 2.385), (0.08, 2.4), (0.17, 2.47)], 0.035, rgb(0x5a3020), 6, away=(0, 2.6, 0), taper=0.8)
    for x, y in ((-0.1, 2.412), (0.0, 2.385), (0.1, 2.412)):   # stitches
        t.stroke(skin, [(x - 0.004, y - 0.035), (x + 0.004, y + 0.035)], 0.026, rgb(0x5a3020), 2, away=(0, 2.6, 0), taper=1)
    k = len(g.v)
    g.v += head.v; g.c += head.c; g.g += head.g; g.t += head.t; g.f += [tuple(i + k for i in f) for f in head.f]
    tuft(t, (0, 2.24, 0), (0, -0.35, 1), 1.6, 0.26, 5)
    # straw hat, a little crooked
    start = len(g.v)
    droop = lambda p: Vector((p.x, p.y + (0.06 * math.sin(3 * math.atan2(p.x, p.z) + 0.7) if math.hypot(p.x, p.z) > 0.6 else 0), p.z))
    band = lambda p, k, a: mix(rgb(0x8c5a24), STRAW, 0.4) if k < 0.16 else mix(STRAW_DARK, STRAW, 0.9) if k < 0.3 else rgb(0x9c2f38) if 0.42 < k < 0.72 else mix(STRAW, STRAW_LIGHT, smooth(0.6, 1, k))
    g.lathe([(0.3, 0.0), (0.76, -0.08), (0.78, -0.03), (0.4, 0.07), (0.37, 0.18), (0.34, 0.2), (0.2, 0.46), (0.0, 0.56)], 11, band, glow=0.05, bend=droop, away=(0, 0.1, 0))
    g.move(start, turn(-0.13, 'Z') @ turn(-0.08, 'X'), (0, 2.84, 0))
    return g, t


# ---------- Frosty Pond ----------
def pond():
    g, w = Part(0), Part(0)
    seg, rnd = 24, random.Random(9)
    shore = [9.45 + 0.4 * math.sin(3 * a + 1) + 0.25 * math.sin(5 * a + 0.4) for a in (k / seg * TAU for k in range(seg))]
    at = lambda k, r, y: (math.sin(k / seg * TAU) * r, y, math.cos(k / seg * TAU) * r)
    ice, snow = rgb(0x9fdcf4), rgb(0xf4faff)
    def rings(part, rows, away):
        ids = [[part._vert(at(k, f(k), y(k)), c, gl, 0) for k in range(seg)] for f, y, c, gl in rows]
        for a, b in zip(ids, ids[1:]):
            part._faces([[a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]] for k in range(seg)], away)
    lump = [rnd.uniform(0.6, 1.3) for _ in range(seg)]
    rings(g, [(lambda k: shore[k] - 0.05 - 0.5 * (k % 2), lambda k: 0.075, ice, 0.12), (lambda k: shore[k] + 0.12, lambda k: 0.1, mix(ice, snow, 0.55), 0.08), (lambda k: shore[k] + 0.4, lambda k: 0.15 * lump[k], snow, 0.08), (lambda k: shore[k] + 0.85, lambda k: 0.0, rgb(0xdfeaf2), 0.04)], (0, -9, 0))
    deep, mid, pale = rgb(0x3b92cc), rgb(0x66bce6), rgb(0xa8e2f6)
    flat = lambda k: 0.07
    rings(w, [(lambda k: shore[k] + 0.05, flat, pale, 0), (lambda k: shore[k] * 0.84, flat, mid, 0), (lambda k: shore[k] * 0.5, flat, deep, 0)], (0, -9, 0))
    w.poly([at(k, shore[k] * 0.5, 0.07) for k in range(seg)], (0, 1, 0), deep)
    for x, z, r in ((-3.6, 2.6, 1.35), (3.9, -1.6, 1.15), (2.2, 3.9, 0.95), (-2.8, -3.9, 1.1), (5.2, 0.9, 0.6)):   # floes
        n, spin = 7, rnd.uniform(0, 6)
        rad = [r * rnd.uniform(0.78, 1.1) for _ in range(n)]
        ring = lambda f, y, c, gl: [g._vert((x + math.sin(k / n * TAU + spin) * rad[k] * f, y, z + math.cos(k / n * TAU + spin) * rad[k] * f), c, gl, 0) for k in range(n)]
        a, b, c = ring(1.06, 0.06, rgb(0x5fb4e0), 0.1), ring(1.0, 0.17, rgb(0xc4ecfa), 0.1), ring(0.72, 0.19, snow, 0.08)
        for p, q in ((a, b), (b, c)):
            g._faces([[p[k], p[(k + 1) % n], q[(k + 1) % n], q[k]] for k in range(n)], (x, -3, z))
        g._faces([[c[0], c[k], c[k + 1]] for k in range(1, n - 1)], (x, -3, z))
    return g, w


def snowman():
    """Coal eyes, carrot nose, top hat; the scarf is coloured in the game."""
    g, t = Part(0), Part(0)
    blue, snow = rgb(0xa4b6dc), rgb(0xfbfdff)
    paint = lambda lo, hi: lambda p, k, a: mix(blue, snow, smooth(lo, hi, k))
    body = Part(0).lathe([(0.62, 0.0), (0.93, 0.32), (1.02, 0.78), (0.9, 1.25), (0.55, 1.6)], 14, paint(-0.1, 0.75), glow=0.08, away=(0, 0.8, 0))
    head = Part(0).ball((0, 2.12, 0), (1.34, 1.24, 1.3), 13, 7, paint(0.05, 0.6), glow=0.08)
    for part in (body, head):
        k = len(g.v)
        g.v += part.v; g.c += part.c; g.g += part.g; g.t += part.t; g.f += [tuple(i + k for i in f) for f in part.f]
    skin = head.surface()
    def spot(x, y, size, c, seg=7, glow=0.0, lift=0.012, puff=0.0):
        t.patch(skin, (x, y, 0), (x, (y - 2.12) * 0.7, 0.62), (0, 1, 0), size, seg, 1, lambda u, v, f: c, glow=glow, lift=lift, puff=puff, away=(0, 2.12, 0))
    for s in (-1, 1):
        spot(s * 0.21, 2.29, (0.09, 0.12), COAL, 9, lift=0.012, puff=0.035)
        spot(s * 0.21 + 0.03, 2.34, (0.034, 0.04), WHITE, 5, 0.4, lift=0.05)
        spot(s * 0.38, 2.11, (0.11, 0.075), rgb(0xffb0b4), 7, 0.1)
    for x, y in ((-0.24, 2.02), (-0.13, 1.955), (0.0, 1.93), (0.13, 1.955), (0.24, 2.02)):
        spot(x, y, (0.042, 0.042), COAL, 5, lift=0.012, puff=0.02)
    start = len(g.v)   # carrot
    g.lathe([(0.15, 0.0), (0.12, 0.22), (0.0, 0.66)], 7, lambda p, k, a: mix(rgb(0xd8622a), rgb(0xffa648), smooth(-0.6, 0.9, -math.cos(a))), glow=0.08, away=(0, 0.2, 0))
    g.move(start, turn(math.pi / 2 - 0.06, 'X'), (0, 2.15, 0.58))
    skin = body.surface()
    for y in (0.72, 1.06, 1.38):
        t.patch(skin, (0, y, 0), (0, 0.15 * (y - 0.7), 1), (0, 1, 0), (0.08, 0.08), 6, 1, lambda u, v, f: COAL, lift=0.01, puff=0.03, away=(0, 0.8, 0))
    # scarf
    wrap = lambda lo, hi: lambda p, k=0, a=0: mix((0.62, 0.55, 0.66), WHITE, smooth(lo, hi, p.y))
    g.lathe([(0.5, 1.48), (0.66, 1.52), (0.68, 1.66), (0.52, 1.76)], 11, wrap(1.45, 1.72), glow=0.05, tint=1, away=(0, 1.6, 0))
    tail = [(0.3, 1.6, 0.62), (0.36, 1.36, 0.84), (0.4, 1.02, 0.98)]
    g.sweep(tail, (1, 0, -0.3), 0.27, 0.07, wrap(0.8, 1.5), glow=0.05, tint=1)
    for dx in (-0.09, 0.0, 0.09):   # fringe
        t.poly([(0.4 + dx - 0.035, 1.02, 1.0), (0.4 + dx + 0.035, 1.02, 1.0), (0.41 + dx, 0.88, 1.03)], (0, 0, 1), rgb(0xfff4dc), 0.08)
    # twig arms
    twig = lambda p: mix(WOOD_DARK, WOOD, smooth(1.0, 1.7, p.y))
    for s in (-1, 1):
        g.sweep([(s * 0.78, 1.2, 0.1), (s * 1.1, 1.36, 0.16), (s * 1.38, 1.66 if s > 0 else 1.28, 0.2)], (0, 0, 1), 0.075, 0.075, twig, caps=False)
        t.sweep([(s * 1.12, 1.37, 0.16), (s * 1.38, 1.4 if s > 0 else 1.52, 0.24)], (0, 0, 1), 0.05, 0.05, twig, caps=False)
    # top hat
    start = len(g.v)
    felt = lambda p, k, a: rgb(0x2b2838) if k < 0.2 else rgb(0x5c5876) if k < 0.4 or k > 0.8 else mix(rgb(0x353244), rgb(0x4c4964), smooth(0.1, 0.6, p.y))
    g.lathe([(0.36, 0.0), (0.62, 0.0), (0.63, 0.07), (0.4, 0.09), (0.45, 0.6), (0.0, 0.64)], 11, felt, away=(0, 0.3, 0))
    g.lathe([(0.42, 0.1), (0.44, 0.24)], 11, lambda p, k, a: rgb(0xd04a44), glow=0.06, away=(0, 0.17, 0))
    g.move(start, turn(-0.1, 'Z') @ turn(-0.06, 'X'), (0.02, 2.63, 0))
    return g, t


def run():
    pieces = {}
    for n, make in (('grave0', grave_sleepy), ('grave1', grave_mushroom), ('grave2', grave_old), ('lantern', lantern), ('cart', cart), ('pumpkin', pumpkin_big), ('pumpkin_small', pumpkin_small), ('scarecrow', scarecrow), ('snowman', snowman)):
        pieces[n], pieces[f'{n}_trim'] = make()
    pieces['pumpkin_face_trim'] = pumpkin_face(pieces['pumpkin'])
    pieces['pond_trim'], pieces['pond_water'] = pond()
    pieces.update({'crystals': crystals(), 'sleeper_trim': sleeper(), 'rail_trim': rail(), 'cart_ore': ore()})
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    made = build('areas', parts, (0, 40, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'areas.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    spots = {'grave0': 0, 'grave1': 2, 'grave2': 4, 'lantern': 6.5, 'crystals': 9.5, 'cart': 13, 'sleeper': 15, 'rail': 16, 'pumpkin': 19, 'pumpkin_small': 21.5, 'scarecrow': 24, 'snowman': 27, 'pond': 40}
    for n, o in made.items():
        if n != 'root':
            o.location.x = spots[max((s for s in spots if n.startswith(s)), key=len)]
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
