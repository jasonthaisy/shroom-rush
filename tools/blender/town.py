"""Shroom Town's landmarks, all in one file: assets/props/town.glb.

Every piece sits on the ground at its own origin and faces +z, at game size. Pieces painted in greys with tint = 1
take a colour in the game (roofs, mushroom caps, orbs, cloths). Small trim is kept in pieces of its own, which throw no
shadow. src/props.js places everything; footprints live in src/map.js.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, build, export, triangles, TAU
from kit import WOOD, WOOD_DARK, WOOD_LIGHT, STONE, STONE_DARK, STONE_LIGHT, GOLD, GOLD_DARK, GOLD_LIGHT, IRON, IRON_LIGHT, grey, wood, stone, gold, shade


# ---------- house: the same timber cottage, plumper, with a swooping scalloped roof ----------
def house():
    g, t, rnd = Part(0), Part(0), random.Random(5)
    g.box((0, 0.38, 0), (6.0, 0.76, 6.0), stone(0.76), bevel=0.12, skip=('-y',))
    for face in (-1, 1):   # a few lighter stones in the footing
        for x, y, w, h in ((-2.3, 0.42, 0.7, 0.3), (-1.35, 0.3, 0.55, 0.26), (1.5, 0.45, 0.62, 0.28), (2.4, 0.28, 0.6, 0.26)):
            c = mix(STONE, STONE_LIGHT, 0.3 + rnd.random() * 0.4)
            t.poly([(x - w / 2, y, face * 3.012), (x - w * 0.3, y - h / 2, face * 3.012), (x + w * 0.35, y - h / 2, face * 3.012), (x + w / 2, y, face * 3.012), (x + w * 0.3, y + h / 2, face * 3.012), (x - w * 0.35, y + h / 2, face * 3.012)], (0, 0, face), c)
    plaster = lambda p: mix(mix(rgb(0xd3a878), rgb(0xf8e8c4), smooth(0.7, 1.7, p.y)), rgb(0xb98a72), smooth(2.5, 3.25, p.y) * 0.75)
    for sx, sz in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        side = Vector((sz, 0, -sx))
        n = Vector((sx, 0, sz))
        for lo, hi in ((0.7, 1.7), (1.7, 2.5), (2.5, 3.32)):
            a, b = n * 2.8 - side * 2.8, n * 2.8 + side * 2.8
            g.poly([a + Vector((0, lo, 0)), b + Vector((0, lo, 0)), b + Vector((0, hi, 0)), a + Vector((0, hi, 0))], n, plaster)
    # timbers
    for x in (-2.78, 2.78):
        for z in (-2.78, 2.78):
            g.box((x, 1.95, z), (0.42, 2.6, 0.42), wood(2.6), bevel=0.07, skip=('-y', '+y'))
    for s in (-1, 1):
        for y, h in ((0.86, 0.24), (3.12, 0.26)):
            t.box((0, y, s * 2.84), (5.3, h, 0.22), wood(h), skip=('-x', '+x', '+z' if s < 0 else '-z'))
            t.box((s * 2.84, y, 0), (0.22, h, 5.3), wood(h), skip=('-z', '+z', '+x' if s < 0 else '-x'))
        t.box((s * 2.84, 1.98, 0), (0.2, 2.05, 0.3), wood(2.05), skip=('-y', '+y', '+x' if s < 0 else '-x'))
        for d in (-1, 1):   # leaning braces on the sides
            t.sweep([(s * 2.84, 1.0, d * 0.35), (s * 2.84, 1.75, d * 1.0), (s * 2.84, 3.0, d * 2.35)], (1, 0, 0), 0.16, 0.24, lambda p: mix(WOOD_DARK, WOOD, smooth(0.8, 3, p.y)), caps=False)

    # roof
    line = curve([(0, 6.12, 0), (0.75, 5.18, 0), (1.7, 4.2, 0), (2.7, 3.45, 0), (3.62, 3.06, 0)], 25)
    def on(v, z, lift=0.0):   # v: 0 at the ridge, 1 at the eaves
        k = max(0, min(1, v)) * 24
        i = min(23, int(k))
        p = line[i].lerp(line[i + 1], k - i)
        d = (line[i + 1] - line[i]).normalized()
        p = p + Vector((-d.y, d.x, 0)) * lift
        return Vector((p.x, p.y + 0.2 * (z / 3.3) ** 2 * (1 - v), z)), Vector((-d.y, d.x, 0))
    rows, cols, Z = 6, 7, 3.3
    for s in (-1, 1):
        flip = lambda p: Vector((p.x * s, p.y, p.z))
        steps = [0, 0.3, 0.65, 1]
        for a, b in zip(steps, steps[1:]):   # the boards seen from below; the shingles overlap, so nothing is needed under them
            low = [on(a, -Z, -0.17)[0], on(a, Z, -0.17)[0], on(b, Z, -0.17)[0], on(b, -Z, -0.17)[0]]
            n = on((a + b) / 2, 0)[1]
            g.poly([flip(p) for p in low], -flip(n), lambda p: mix(WOOD_DARK, WOOD, smooth(4.6, 3.1, p.y) * 0.6))
        # the board along the eaves reaches up to the shingles, and a strip behind their scalloped hem closes the gaps
        g.poly([flip(on(1, -Z, 0.09)[0]), flip(on(1, Z, 0.09)[0]), flip(on(1, Z, -0.17)[0]), flip(on(1, -Z, -0.17)[0])], (s, -0.2, 0), WOOD)
        t.poly([flip(on(0.85, -Z)[0]), flip(on(0.85, Z)[0]), flip(on(1, Z, 0.03)[0]), flip(on(1, -Z, 0.03)[0])], flip(on(0.95, 0)[1]), grey(0.4), tint=1)
        for row in range(rows):
            v0, v1 = max(0, row / rows - 0.07), (row + 1) / rows + 0.025
            w = 2 * Z / cols
            for c in range(cols + row % 2):
                z0 = -Z + (c - (0.5 if row % 2 else 0)) * w
                tone = 0.8 + rnd.random() * 0.2
                clampz = lambda z: max(-Z, min(Z, z))
                pts, cols_ = [], []
                for dz, dv, lift, k in ((0.0, 0, 0.012, 0.5), (1.0, 0, 0.012, 0.5), (1.0, 0.72, 0.065, 0.95), (0.74, 1.0, 0.085, 1.06), (0.26, 1.0, 0.085, 1.06), (0.0, 0.72, 0.065, 0.95)):
                    pts.append(flip(on(v0 + (v1 - v0) * dv, clampz(z0 + dz * w), lift)[0]))
                    cols_.append(grey(min(1, tone * k * (1.0 - 0.1 * row / rows))))
                look = dict(zip([tuple(p) for p in pts], cols_))
                n = flip(on((v0 + v1) / 2, 0)[1])
                t.poly(pts, n, lambda p: look[tuple(p)], glow=0.05, tint=1)
        for z in (-1, 1):   # boards along the gable edges
            g.sweep([flip(on(v, z * (Z + 0.05), -0.06)[0]) for v in (0, 0.3, 0.65, 1.02)], (0, 0, 1), 0.16, 0.36, lambda p: mix(WOOD, WOOD_LIGHT, smooth(3, 6.3, p.y)))
    g.sweep([(0, 6.38, -3.5), (0, 6.2, -1.5), (0, 6.2, 1.5), (0, 6.38, 3.5)], (1, 0, 0), 0.36, 0.26, lambda p: mix(WOOD, WOOD_LIGHT, smooth(6.0, 6.5, p.y)))
    for z in (-1, 1):   # gable ends with a little round window
        gable = [on(v, 0, -0.1)[0] for v in (0, 0.25, 0.5, 0.72)] + [Vector((2.8, 3.2, 0))]
        pts = [Vector((p.x, p.y, z * 2.8)) for p in gable] + [Vector((-p.x, p.y, z * 2.8)) for p in reversed(gable[1:])]
        g.poly(pts, (0, 0, z), lambda p: mix(rgb(0xf3dfb8), rgb(0xb98a72), smooth(3.9, 5.7, p.y)))
        ring = [(math.cos(k / 10 * TAU), math.sin(k / 10 * TAU)) for k in range(10)]
        t.poly([(x * 0.46, 4.35 + y * 0.46, z * 2.83) for x, y in ring], (0, 0, z), WOOD_DARK)
        t.poly([(x * 0.34, 4.35 + y * 0.34, z * 2.85) for x, y in ring], (0, 0, z), lambda p: mix(rgb(0xffa83c), rgb(0xfff0a0), smooth(4.0, 4.7, p.y)), glow=0.7, tint=0)
        for w, h in ((0.7, 0.07), (0.07, 0.7)):
            t.box((0, 4.35, z * 2.87), (w, h, 0.05), WOOD, skip=('-y', '+z' if z < 0 else '-z'))
    # chimney: the smoke rises from (1.6, 6.2, -1.4)
    g.box((1.6, 4.85, -1.4), (0.95, 2.5, 0.95), stone(2.5), bevel=0.08, skip=('-y',))
    g.box((1.6, 6.05, -1.4), (1.2, 0.28, 1.2), stone(0.28), bevel=0.06)
    for y, dx in ((4.95, -0.2), (5.4, 0.16), (5.75, -0.12)):
        for fz in (-1, 1):
            t.poly([(1.6 + dx + a * 0.2, y + b * 0.1, -1.4 + fz * 0.482) for a, b in ((-1, -0.6), (0.8, -1), (1, 0.7), (-0.8, 1))], (0, 0, fz), STONE_LIGHT)

    for f in (-1, 1):
        # round-topped door with a tiny window
        arch = lambda r, y0, n: [(-r, y0)] + [(-math.cos(k / n * math.pi) * r, 1.42 + math.sin(k / n * math.pi) * r * 0.95) for k in range(n + 1)] + [(r, y0)]
        t.poly([(x, y, f * 2.9) for x, y in arch(0.62, 0.12, 6)], (0, 0, f), lambda p: mix(rgb(0x7a3f26), rgb(0xb8693a), smooth(0.2, 2, p.y)))
        for x in (-0.21, 0.21):
            t.poly([(x - 0.02, 0.15, f * 2.91), (x + 0.02, 0.15, f * 2.91), (x + 0.02, 1.9, f * 2.91), (x - 0.02, 1.9, f * 2.91)], (0, 0, f), rgb(0x5c2e1e))
        t.sweep([(x, y, f * 2.92) for x, y in arch(0.72, 0.05, 6)], (0, 0, 1), 0.2, 0.2, lambda p: mix(STONE, STONE_LIGHT, smooth(0.2, 2.1, p.y)), caps=False)
        t.box((0, 0.1, f * 3.2), (1.7, 0.2, 0.7), stone(0.2), bevel=0.05, skip=('-y',))
        t.ball((f * 0.4, 1.05, f * 2.96), (0.14, 0.14, 0.14), 4, 2, lambda p, t, a: mix(GOLD, GOLD_LIGHT, t), glow=0.2)
        t.poly([(math.cos(k / 8 * TAU) * 0.18, 1.62 + math.sin(k / 8 * TAU) * 0.18, f * 2.925) for k in range(8)], (0, 0, f), lambda p: mix(rgb(0xffa83c), rgb(0xfff0a0), smooth(1.4, 1.8, p.y)), glow=0.7, tint=0)
        for w in (-1.6, 1.6):
            back = '+z' if f < 0 else '-z'
            t.poly([(w - 0.42, 1.6, f * 2.82), (w + 0.42, 1.6, f * 2.82), (w + 0.42, 2.45, f * 2.82), (w - 0.42, 2.45, f * 2.82)], (0, 0, f), lambda p: mix(rgb(0xff9d38), rgb(0xfff2ac), smooth(1.55, 2.5, p.y)), glow=0.7, tint=0)
            for dx in (-0.46, 0, 0.46):
                t.box((w + dx, 2.02, f * 2.88), (0.14 if dx else 0.07, 0.95, 0.12), WOOD_LIGHT if dx else WOOD, skip=('-y', '+y', back))
            t.box((w, 2.52, f * 2.9), (1.2, 0.16, 0.18), wood(0.16), skip=(back,))
            t.box((w, 2.05, f * 2.88), (0.85, 0.07, 0.1), WOOD, skip=('-x', '+x', back))
            t.box((w, 1.42, f * 3.02), (1.15, 0.28, 0.36), wood(0.28), skip=(back, '-y'))
            t.ball((w, 1.6, f * 3.02), (1.05, 0.26, 0.34), 6, 2, lambda p, t, a: mix(rgb(0x3f7a34), rgb(0x8fce58), t), glow=0.05)
            for k, c in zip((-1, 0, 1), (0xff7f9c, 0xffdf5a, 0xff7f9c)):
                t.ball((w + k * 0.33, 1.74, f * 3.06), (0.26, 0.24, 0.26), 4, 2, lambda p, t, a, c=rgb(c): mix(mix(c, rgb(0xa03050), 0.35), mix(c, (1, 1, 1), 0.25), t), glow=0.12, tint=0)
    return g, t


# ---------- giant mushrooms: the stem stretches to any height, the cap sits on top ----------
def stem():
    g = Part(0)
    prof = [(1.02, 0.0), (0.86, 0.05), (0.72, 0.2), (0.66, 0.5), (0.68, 0.8), (0.8, 1.02)]
    return g.lathe(prof, 14, lambda p, t, a: mix(mix(rgb(0xd8a878), rgb(0xfff0d2), smooth(0, 0.35, p.y)), rgb(0xb88a86), smooth(0.7, 1.0, p.y) * 0.6), glow=0.2, away=(0, 0.5, 0))


SPOTS = [(0.5, 0.62, 0.52), (-0.75, 0.8, 0.44), (0.1, 1.25, 0.5), (3.3, 0.8, 0.56), (2.0, 0.55, 0.48), (-2.0, 0.55, 0.5), (1.3, 1.0, 0.36), (-1.4, 0.36, 0.3), (-0.12, 0.38, 0.32), (1.25, 0.34, 0.28), (2.7, 0.36, 0.3), (-2.7, 0.36, 0.34)]


def cap():
    g, spots, gills, seg = Part(0), Part(0), Part(0), 24
    prof = curve([(2.86, -0.2), (3.0, -0.08), (3.03, 0.1), (2.9, 0.5), (2.55, 1.0), (1.95, 1.5), (1.15, 1.86), (0.0, 2.02)], 9)
    def paint(p, t, a):
        shine = p.normalized().dot(Vector((0.4, 0.78, 0.48)).normalized())
        return grey(0.62 + 0.26 * smooth(-0.1, 1.2, p.y) + 0.12 * smooth(0.75, 1, shine))
    g.lathe([(max(0, p.x), p.y) for p in prof], seg, paint, glow=0.12, tint=1, away=(0, 0.3, 0))
    dome = g.surface()
    for k in range(seg):   # gills
        a, b = k / seg * TAU, (k + 1) / seg * TAU
        c = rgb(0xf2d9b4) if k % 2 else rgb(0xc99a86)
        rim = lambda t, r, y: (math.sin(t) * r, y, math.cos(t) * r)
        gills.poly([rim(a, 2.87, -0.2), rim(b, 2.87, -0.2), rim(b, 0.6, 0.1), rim(a, 0.6, 0.1)], (0, -1, 0), lambda p, c=c: mix(rgb(0x8a5e62), c, smooth(0.7, 2.4, math.hypot(p.x, p.z))), glow=0.1, tint=0)
    for turn, tilt, size in SPOTS:
        n = (math.sin(turn) * math.cos(tilt), math.sin(tilt) * 0.8, math.cos(turn) * math.cos(tilt))
        spot(spots, dome, n, size)
    return g, spots, gills


def spot(part, dome, n, size):
    n = Vector(n).normalized()
    side = Vector((0, 1, 0.01)).cross(n).normalized()
    up = n.cross(side)
    ring = []
    hit = dome.ray_cast(n * 9, -n)[0]
    mid = part._vert(hit + n * 0.11, rgb(0xfff6e4), 0.1, 0)
    for r, lift, c in ((0.72, 0.09, rgb(0xfdeed8)), (1.0, -0.03, rgb(0xdcb8b0))):
        row = []
        for k in range(10):
            a = k / 10 * TAU
            q = n * 9 + side * math.cos(a) * size * r + up * math.sin(a) * size * r * 0.92
            h = dome.ray_cast(q, -n)[0]
            row.append(part._vert((h or hit) + n * lift, c, 0.1, 0))
        ring.append(row)
    a, b = ring
    part._faces([[mid, a[k], a[(k + 1) % 10]] for k in range(10)] + [[a[k], a[(k + 1) % 10], b[(k + 1) % 10], b[k]] for k in range(10)], (0, 0, 0))


# ---------- trees ----------
def trunk(g, h=1.9):
    g.lathe([(0.46, 0), (0.27, h)], 5, lambda p, t, a: mix(rgb(0x94704a), rgb(0x5e4430), t), away=(0, h / 2, 0))


def pine():
    """Three drooping skirts: dark near the trunk, sunny at the tips."""
    g = Part(0)
    trunk(g, 1.7)
    dark, main, light = rgb(0x1f5038), rgb(0x3a7d42), rgb(0x86b955)
    seg = 8
    for i, (y0, y1, r0, r1) in enumerate(((3.1, 1.35, 0.62, 1.75), (4.45, 2.75, 0.4, 1.38), (5.95, 4.1, 0.0, 1.0))):
        warm = i * 0.18
        top = [g._vert((math.sin(k / seg * TAU) * r0, y0, math.cos(k / seg * TAU) * r0), mix(dark, main, 0.25 + warm) if r0 else mix(main, light, 0.75), 0.05, 1) for k in range(seg if r0 else 1)]
        rim = []
        for k in range(seg):
            a, out = (k + i * 0.5) / seg * TAU, k % 2
            rr = r1 * (1.06 if out else 0.84)
            rim.append(g._vert((math.sin(a) * rr, y1 - (0.16 if out else -0.1), math.cos(a) * rr), mix(main, light, (0.75 if out else 0.2) + warm), 0.05, 1))
        under = g._vert((0, y1 + 0.35, 0), dark, 0, 1)
        n = len(top)
        fs = []
        for k in range(seg):
            m = (k + 1) % seg
            fs.append(list(dict.fromkeys([top[k % n], top[m % n], rim[m], rim[k]])))
        g._faces(fs, (0, y1 - 0.6, 0))
        if i < 2:   # the shaded inside, seen from the ground
            low = [g._vert(g.v[r] + Vector((0, 0.01, 0)), mix(dark, main, 0.2), 0, 1) for r in rim]
            g._faces([[under, low[k], low[(k + 1) % seg]] for k in range(seg)], (0, y1 + 4, 0))
    return g


def puff(g, at, r, seg, rings, lump, dark, main, light, turn=0.0):
    at = Vector(at)
    def bend(p):
        k = 1 + lump * math.sin(math.atan2(p.x, p.z) * 3 + turn + p.y * 2)
        return (p.x * k, p.y, p.z * k)
    g.ball(at, (r * 2, r * 1.8, r * 2), seg, rings, lambda p, t, a: mix(mix(dark, main, smooth(0, 0.55, t)), light, smooth(0.5, 1, t)), glow=0.05, bend=bend)


def oak():
    g = Part(0)
    trunk(g, 2.2)
    c = rgb(0x2a5c36), rgb(0x518c40), rgb(0xa2c65e)
    puff(g, (0, 3.15, 0), 1.55, 7, 4, 0.09, *c)
    g.lathe([(1.2, 3.75), (0.95, 4.55), (0.0, 5.05)], 6, lambda p, t, a: mix(mix(c[0], c[1], 0.5 + t), c[2], smooth(0.4, 1, t) * 0.8), glow=0.05, at=(0.3, 0, 0.15), away=(0.3, 4.2, 0.15))
    return g


def bush():
    g = Part(0)
    c = rgb(0x24503a), rgb(0x437c3e), rgb(0x86b955)
    puff(g, (0, 0.7, 0), 0.95, 8, 5, 0.08, *c)
    puff(g, (0.75, 0.5, 0.2), 0.62, 6, 4, 0.05, *c, turn=1)
    puff(g, (-0.7, 0.45, 0.25), 0.55, 6, 4, 0.05, *c, turn=2)
    return g


def tuft():
    """Three leaning blades, dark at the root."""
    g = Part(0)
    for lean, turn, h in ((0.45, 0.3, 0.36), (-0.4, 1.5, 0.33), (0.08, 2.7, 0.42)):
        m = Matrix.Rotation(turn, 3, 'Y') @ Matrix.Rotation(lean, 3, 'Z')
        base = [g._vert(m @ Vector((math.sin(k / 3 * TAU) * 0.055, 0, math.cos(k / 3 * TAU) * 0.055)), rgb(0x466f36), 0.04, 1) for k in range(3)]
        tip = g._vert(m @ Vector((0, h, 0)), rgb(0x9cc25c), 0.04, 1)
        g._faces([[base[k], base[(k + 1) % 3], tip] for k in range(3)], m @ Vector((0, h * 0.3, 0)))
        for i in base + [tip]:   # light the whole tuft like the ground it stands on
            g.n[i] = Vector((0, 1, 0))
    return g


# ---------- gates ----------
def gate(length):
    g, t, rnd = Part(0), Part(0), random.Random(int(length))
    half = length / 2
    for s in (-1, 1):
        x = s * (half - 0.28)
        g.box((x, 1.45, 0), (0.52, 2.9, 0.7), wood(2.9), bevel=0.08, skip=('-y',))
        g.box((x, 2.94, 0), (0.68, 0.16, 0.86), stone(0.16))
        g.ball((x, 3.2, 0), (0.46, 0.42, 0.46), 7, 4, lambda p, t, a: mix(GOLD_DARK, mix(GOLD, GOLD_LIGHT, smooth(0.6, 1, t)), smooth(0, 0.5, t)), glow=0.1)
    inner = length - 1.1
    count = round(inner / 0.86)
    w = inner / count
    for k in range(count):
        x = -inner / 2 + (k + 0.5) * w
        near = abs(x) / (inner / 2)
        h = 2.72 - 0.3 * near ** 2 + (rnd.random() - 0.5) * 0.08   # a gentle arch
        tone = rnd.random()
        lo, hi = mix(WOOD_DARK, WOOD, 0.45 + tone * 0.2), mix(WOOD, WOOD_LIGHT, 0.35 + tone * 0.5)
        paint = lambda p, lo=lo, hi=hi: mix(lo, hi, smooth(0, 2.4, p.y))
        r = w * 0.48
        shape = [(x - r, 0), (x + r, 0), (x + r, h - 0.24), (x + r * 0.55, h - 0.05), (x, h), (x - r * 0.55, h - 0.05), (x - r, h - 0.24)]
        for f in (-1, 1):
            g.poly([(a, b, f * 0.2) for a, b in shape], (0, 0, f), paint)
        for (a, b), (c, d) in zip(shape[1:], shape[2:] + shape[:1]):
            if b == d == 0 or a == c:   # the sides touch the next plank
                continue
            g.poly([(a, b, -0.2), (a, b, 0.2), (c, d, 0.2), (c, d, -0.2)], (d - b, a - c, 0), lambda p, hi=hi: mix(WOOD_DARK, hi, smooth(1.8, 2.7, p.y)))
    for y in (0.62, 1.9):
        t.box((0, y, 0), (inner, 0.24, 0.52), lambda p, n: IRON_LIGHT if n.y > 0.5 else mix(IRON, IRON_LIGHT, smooth(-0.1, 0.14, p.y) * 0.4), skip=('-x', '+x'))
        for f in (-1, 1):
            for k in range(count):
                x = -inner / 2 + (k + 0.5) * w
                c = t._vert((x, y, f * 0.32), GOLD_LIGHT, 0.1, 1)
                q = [t._vert((x + a * 0.075, y + b * 0.075, f * 0.262), GOLD_DARK, 0.05, 1) for a, b in ((-1, 0), (0, -1), (1, 0), (0, 1))]
                t._faces([[c, q[i], q[(i + 1) % 4]] for i in range(4)], (x, y, 0))
    # a little mushroom crest in the middle, on both sides
    for f in (-1, 1):
        dome = [(math.cos(k / 6 * math.pi) * 0.42, 1.28 + math.sin(k / 6 * math.pi) * 0.4) for k in range(7)]
        t.poly([(0.15, 0.95, f * 0.225), (0.17, 1.3, f * 0.225), (-0.17, 1.3, f * 0.225), (-0.15, 0.95, f * 0.225)], (0, 0, f), rgb(0xffeccb), glow=0.05)
        t.poly([(a, b, f * 0.235) for a, b in dome], (0, 0, f), lambda p: mix(rgb(0xb83a38), rgb(0xf07058), smooth(1.28, 1.68, p.y)), glow=0.05)
        for a, b, r in ((-0.2, 1.42, 0.07), (0.04, 1.54, 0.085), (0.24, 1.38, 0.06)):
            t.poly([(a + math.cos(k / 6 * TAU) * r, b + math.sin(k / 6 * TAU) * r, f * 0.245) for k in range(6)], (0, 0, f), rgb(0xfff6e4), glow=0.1)
    return g, t


# ---------- shops ----------
def counter():
    """Gun shop: a sturdy counter with a cloth in the gun's colour."""
    g = Part(0)
    g.box((0, 0.44, 0), (2.0, 0.88, 0.66), wood(0.88), bevel=0.05, skip=('-y',))
    for f in (-1, 1):
        for x in (-0.66, 0, 0.66):
            g.box((x, 0.46, f * 0.34), (0.5, 0.6, 0.04), lambda p, n: mix(WOOD, WOOD_LIGHT, smooth(-0.3, 0.3, p.y) * 0.7), skip=('+z' if f < 0 else '-z', '-y'))
    g.box((0, 0.97, 0), (2.34, 0.18, 0.94), wood(0.18), bevel=0.05)
    n = 7   # cloth over the top, with a scalloped hem
    W = 1.5
    g.poly([(-W / 2, 1.075, -0.49), (W / 2, 1.075, -0.49), (W / 2, 1.075, 0.49), (-W / 2, 1.075, 0.49)], (0, 1, 0), grey(0.95), glow=0.08, tint=1)
    for f in (-1, 1):
        for k in range(n):
            a, b = -W / 2 + k * W / n, -W / 2 + (k + 1) * W / n
            m = (a + b) / 2
            c = grey(0.95) if k % 2 else (1, 1, 1)
            t = 1 if k % 2 else 0
            z = f * 0.492
            g.poly([(a, 1.075, z), (b, 1.075, z), (b, 0.76, z), (b - 0.03, 0.68, z), (m, 0.64, z), (a + 0.03, 0.68, z), (a, 0.76, z)], (0, 0, f), lambda p, c=c: mix(mix(c, rgb(0x907078), 0.45), c, smooth(0.6, 1.05, p.y)), glow=0.06, tint=t)
    for x in (-1.0, 1.0):   # glowing lamps at the ends
        g.box((x, 1.1, 0), (0.26, 0.08, 0.26), gold(0.08), skip=('-y',))
        g.ball((x, 1.29, 0), (0.24, 0.32, 0.24), 7, 4, lambda p, t, a: mix(rgb(0xff9d38), rgb(0xfff2ac), t), glow=0.65, tint=0)
        g.lathe([(0.15, 1.42), (0.0, 1.56)], 6, lambda p, t, a: mix(GOLD_DARK, GOLD, t), at=(x, 0, 0), away=(x, 1.3, 0))
    return g


CHEST_W, CHEST_D, CHEST_H = 2.1, 1.3, 0.86
LID_SEG = 8
lid_arc = lambda k, r=1.0: (math.cos(k / LID_SEG * math.pi) * CHEST_D / 2 * r * 1.03, CHEST_H + 0.08 + math.sin(k / LID_SEG * math.pi) * 0.72 * r)


def lid_slice(g, x0, x1, r, dark, light, glow=0.05, band=False):
    """A slice of the chest's round lid, from x0 to x1, closed at both ends. band: only a hoop around the lid, nothing inside it."""
    H, seg, arc = CHEST_H, LID_SEG, lid_arc
    rows = []
    for x in (x0, x1):
        row = []
        for k in range(seg + 1):
            z, y = arc(k, r)
            row.append(g._vert((x, y, z), mix(dark, light, smooth(H, H + 0.75, y)), glow, 1))
        rows.append(row)
    g._faces([[rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k]] for k in range(seg)], (0, H, 0))
    if band:
        for x, s in ((x0, -1), (x1, 1)):
            for k in range(seg):
                g.poly([(x, arc(j, q)[1], arc(j, q)[0]) for j, q in ((k, r), (k + 1, r), (k + 1, 0.99), (k, 0.99))], (s, 0, 0), lambda p: mix(dark, light, smooth(H, H + 0.75, p.y) * 0.7), glow)
        return
    for x, s in ((x0, -1), (x1, 1)):
        g.poly([(x, arc(k, r)[1], arc(k, r)[0]) for k in range(seg + 1)], (s, 0, 0), lambda p: mix(dark, light, smooth(H, H + 0.75, p.y) * 0.7), glow)


def chest():
    """Mystery Chest: a fat round lid, golden bands and light spilling from inside."""
    g = Part(0)
    W, D, H = 2.1, 1.3, 0.86
    g.box((0, H / 2, 0), (W, H, D), shade(rgb(0x5a2c20), rgb(0xa85a34), rgb(0xc87a48), H), bevel=0.06, skip=('-y', '+y'))
    g.box((0, H + 0.03, 0), (W - 0.08, 0.1, D - 0.08), rgb(0xfff0a0), glow=0.9, tint=0, skip=('-y', '+y'))
    lid = lambda *a: lid_slice(g, *a)
    lid(-W / 2, W / 2, 1.0, rgb(0x8a4428), rgb(0xe09050))
    for x in (-0.78, 0.78):
        lid(x - 0.12, x + 0.12, 1.06, GOLD_DARK, GOLD_LIGHT, 0.1)
        g.box((x, H / 2, 0), (0.24, H + 0.02, D + 0.09), gold(H), glow=0.05, skip=('-y', '+y'))
    for f in (-1, 1):
        g.box((0, H - 0.02, f * 0.67), (0.46, 0.5, 0.1), gold(0.5), bevel=0.03, glow=0.1, skip=('+z' if f < 0 else '-z',))
        g.poly([(math.cos(k / 8 * TAU) * 0.09, H + 0.03 + math.sin(k / 8 * TAU) * 0.09, f * 0.726) for k in range(8)], (0, 0, f), rgb(0x3a1c18))
        g.poly([(-0.035, H, f * 0.726), (0.035, H, f * 0.726), (0.055, H - 0.17, f * 0.726), (-0.055, H - 0.17, f * 0.726)], (0, 0, f), rgb(0x3a1c18))
    return g


def chest_open():
    """The Mystery Chest's body while it is open: a golden rim around a pool of light. Used with chest_lid (src/chest.js)."""
    g = Part(0)
    W, D, H = CHEST_W, CHEST_D, CHEST_H
    g.box((0, H / 2, 0), (W, H, D), shade(rgb(0x5a2c20), rgb(0xa85a34), rgb(0xc87a48), H), bevel=0.06, skip=('-y', '+y'))
    x, z, low = W / 2 - 0.14, D / 2 - 0.14, H - 0.2
    for s in (-1, 1):   # the rim, and the walls inside, lit from below
        g.box((0, H, s * (D / 2 - 0.06)), (W + 0.04, 0.12, 0.17), gold(0.12), glow=0.12)
        g.box((s * (W / 2 - 0.06), H, 0), (0.17, 0.12, D - 0.28), gold(0.12), glow=0.12, skip=('-z', '+z'))
        inside = lambda p: mix(rgb(0xffc860), rgb(0xa8582c), smooth(low, H, p.y))
        g.poly([(-x, low, s * z), (x, low, s * z), (x, H, s * z), (-x, H, s * z)], (0, 0, -s), inside, glow=0.35)
        g.poly([(s * x, low, -z), (s * x, low, z), (s * x, H, z), (s * x, H, -z)], (-s, 0, 0), inside, glow=0.35)
    # light welling up: brightest in the middle
    rows = [[g._vert((a * x, low + 0.1 * (1 - max(abs(a), abs(b))), b * z), mix(rgb(0xffb838), rgb(0xfffad0), 1 - max(abs(a), abs(b)) * 0.9), 0.95, 0) for a in (-1, -0.5, 0, 0.5, 1)] for b in (-1, 0, 1)]
    g._faces([[rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]] for j in range(2) for i in range(4)], (0, -5, 0))
    for s in (-0.78, 0.78):   # the bands, front and back
        for f in (-1, 1):
            g.box((s, H / 2, f * 0.647), (0.24, H + 0.02, 0.096), gold(H), glow=0.05, skip=('-y', '+y', '+z' if f < 0 else '-z'))
    g.box((0, H - 0.14, 0.67), (0.46, 0.38, 0.1), gold(0.38), bevel=0.03, glow=0.1, skip=('-z',))
    g.poly([(math.cos(k / 8 * TAU) * 0.08, H - 0.08 + math.sin(k / 8 * TAU) * 0.08, 0.726) for k in range(8)], (0, 0, 1), rgb(0x3a1c18))
    g.poly([(-0.03, H - 0.1, 0.726), (0.03, H - 0.1, 0.726), (0.05, H - 0.25, 0.726), (-0.05, H - 0.25, 0.726)], (0, 0, 1), rgb(0x3a1c18))
    return g


CHEST_HINGE = (0, 0.89, -0.65)   # the same as HINGE in src/chest.js


def chest_lid():
    """The lid that goes with chest_open, hollow and lined with plum velvet. It turns around CHEST_HINGE."""
    g = Part(0)
    W, H, seg, r = CHEST_W, CHEST_H, LID_SEG, 0.84
    lid_slice(g, -W / 2, W / 2, 1.0, rgb(0x8a4428), rgb(0xe09050))
    for x in (-0.78, 0.78):
        lid_slice(g, x - 0.12, x + 0.12, 1.06, GOLD_DARK, GOLD_LIGHT, 0.1, band=True)
    # the hollow is drawn a little below the closed ends, so nothing shows through it
    base, x = H + 0.075, W / 2 - 0.12
    at = lambda k: (lid_arc(k, r)[1] - 0.012, lid_arc(k, r)[0])
    velvet = lambda p: mix(rgb(0xd8607c), rgb(0x7c2a50), smooth(H + 0.05, H + 0.6, p.y))
    for k in range(seg):
        (y0, z0), (y1, z1) = at(k), at(k + 1)
        g.poly([(-x, y0, z0), (x, y0, z0), (x, y1, z1), (-x, y1, z1)], (0, H - (y0 + y1) / 2, -(z0 + z1) / 2), velvet, glow=0.12)
    for s in (-1, 1):
        g.poly([(s * x, *at(k)) for k in range(seg + 1)], (-s, 0, 0), velvet, glow=0.12)
        z = lid_arc(0)[0]
        # the golden edge around the hollow
        g.box((0, base - 0.02, s * (z + at(0)[1]) / 2), (W + 0.02, 0.05, z - at(0)[1] + 0.03), gold(0.05), glow=0.1)
        g.box((s * (W / 2 - 0.055), base - 0.02, 0), (0.14, 0.05, at(0)[1] * 2), gold(0.05), glow=0.1, skip=('-z', '+z'))
    g.box((0, H + 0.13, 0.7), (0.3, 0.26, 0.08), gold(0.26), bevel=0.03, glow=0.1, skip=('-z',))   # the clasp
    return g


DOLL_SIZE = 0.68   # drawn 1 high, then made this small; the same as in makeDoll() in src/chest.js


def doll(evil):
    """The evil mushroom doll that comes out of the Mystery Chest: a tiny armless Puffcap, sewn from cloth.
    evil: the same doll with burning eyes and a jagged grin (src/chest.js swaps the two)."""
    g, seg = Part(0), 18
    CREAM, PEACH, SHADE = rgb(0xfbe4c4), rgb(0xe8b48c), rgb(0xb07c94)
    INK, RED = rgb(0x120c12), rgb(0xff2436)
    skin_at = lambda y: mix(mix(PEACH, CREAM, smooth(0.04, 0.3, y)), SHADE, smooth(0.42, 0.58, y) * (0.95 if evil else 0.8))
    for x in (-0.16, 0.16):
        g.ball((x, 0.06, 0.09), (0.22, 0.16, 0.28), 9, 4, lambda p, t, a: mix(rgb(0xc98a70), rgb(0xf8d6ae), smooth(-0.06, 0.06, p.y)), glow=0.1)
    g.lathe([(max(0, p.x), p.y) for p in curve([(0.0, 0.03), (0.16, 0.036), (0.29, 0.08), (0.345, 0.18), (0.35, 0.3), (0.325, 0.44), (0.28, 0.6)], 8)], seg, lambda p, t, a: skin_at(p.y), glow=0.12, squash=(1, 0.96), away=(0, 0.3, 0))
    front, mid, Z = g.surface(), (0, 0.3, 0), (0, 0, 1)
    for s in (-1, 1):
        x, y = s * 0.135, 0.36
        if evil:
            # glowing slanted eyes in dark sockets, under heavy brows
            g.patch(front, (x, y, 0), Z, (0, 1, 0), (0.105, 0.095), 14, 2, lambda u, v, f: mix(rgb(0x3a1030), rgb(0x7a4060), smooth(0.7, 1, f)), lift=0.008, turn=s * 0.35, away=mid)
            g.patch(front, (x, y - 0.006, 0), Z, (0, 1, 0), (0.08, 0.056), 14, 3, lambda u, v, f: mix(rgb(0xffe070), RED, smooth(0.15, 0.65, f)), glow=0.85, lift=0.02, puff=0.022, turn=s * 0.35, away=mid)
            g.patch(front, (x - s * 0.012, y - 0.008, 0), Z, (0, 1, 0), (0.014, 0.04), 8, 1, lambda *_: INK, lift=0.047, away=mid)
            g.stroke(front, [(x - s * 0.1, y + 0.035), (x, y + 0.075), (x + s * 0.095, y + 0.13)], 0.045, INK, 7, lift=0.03, away=mid)
        else:
            # shiny button eyes
            g.patch(front, (x, y, 0), Z, (0, 1, 0), (0.066, 0.084), 14, 3, lambda u, v, f: mix(INK, rgb(0x5b3868), smooth(0.1, -0.95, v) * smooth(1.05, 0.7, f)), glow=0.25, lift=0.012, puff=0.024, away=mid)
            g.patch(front, (x + 0.022, y + 0.034, 0), Z, (0, 1, 0), (0.024, 0.026), 8, 1, lambda *_: (1, 1, 1), glow=0.9, lift=0.037, away=mid)
            g.patch(front, (s * 0.21, y - 0.09, 0), Z, (0, 1, 0), (0.055, 0.036), 10, 2, lambda u, v, f: mix(rgb(0xff8fa8), skin_at(y - 0.09), smooth(0.35, 1, f)), glow=0.2, lift=0.007, away=mid)
    if evil:   # a wide grin full of little teeth
        low = lambda x: 0.215 + 1.5 * x * x
        g.stroke(front, [(-0.18, low(0.18)), (-0.1, low(0.1)), (0, low(0)), (0.1, low(0.1)), (0.18, low(0.18))], 0.092, rgb(0x4a0c1c), 13, lift=0.01, away=mid, taper=0.3)
        for k in range(-3, 4):
            x, up = k * 0.041, 1 if k % 2 else -1
            y, tip = low(abs(x)) + up * 0.034, low(abs(x)) - up * 0.018
            at = [front.ray_cast(Vector((a, b, 3)), Vector((0, 0, -1)))[0] + Vector((0, 0, 0.036)) for a, b in ((x - 0.021, y), (x + 0.021, y), (x, tip))]
            g.poly(at, (0, 0, 1), rgb(0xfff6e0), glow=0.25)
    else:
        g.stroke(front, [(-0.045, 0.27), (-0.022, 0.244), (0, 0.24), (0.022, 0.244), (0.045, 0.27)], 0.022, INK, 9, lift=0.012, away=mid, taper=0.6)
    for y in (0.075, 0.125, 0.175):   # the seam on its belly
        g.stroke(front, [(-0.026, y + 0.008), (0, y), (0.026, y - 0.008)], 0.014, rgb(0x8a4a5a), 3, lift=0.01, away=mid, taper=0.8)
    # the cap, with a patch sewn on
    deep, main, light = rgb(0x5a2ea8), rgb(0x9a62e8), rgb(0xdcbcff)
    def cap_paint(p, t, a):
        if p.y < 0 and math.hypot(p.x, p.z) < 0.42:
            return rgb(0xc99c8e) if round(a / TAU * seg) % 2 else rgb(0xf0d4b4)
        shine = p.normalized().dot(Vector((0.35, 0.8, 0.48)).normalized())
        return mix(mix(deep, main, smooth(-0.03, 0.22, p.y)), light, smooth(0.72, 1, shine) * 0.8)
    top = Part(0)
    top.lathe([(0.22, -0.01), (0.42, -0.038)] + [(max(0, p.x), p.y) for p in curve([(0.475, -0.05), (0.51, -0.02), (0.505, 0.05), (0.45, 0.19), (0.33, 0.33), (0.17, 0.405), (0.0, 0.42)], 9)], seg, cap_paint, glow=0.13, away=(0, 0.12, 0))
    dome = top.surface()
    for turn, tilt, size in ((0.62, 0.5, 0.09), (0.0, 1.15, 0.09), (3.4, 0.7, 0.1), (2.2, 0.5, 0.085), (-2.0, 0.5, 0.08)):
        n = (math.sin(turn) * math.cos(tilt), math.sin(tilt), math.cos(turn) * math.cos(tilt))
        top.patch(dome, (0, 0.02, 0), n, (0, 1, 0.01), (size, size * 0.92), 10, 2, lambda u, v, f: mix(rgb(0xfdf0dc), rgb(0xccb0f0), smooth(0.6, 1.05, f) * 0.7), glow=0.08, lift=0.004, puff=0.022, away=(0, 0.1, 0))
    n = (math.sin(-0.75) * math.cos(0.55), math.sin(0.55), math.cos(-0.75) * math.cos(0.55))
    top.patch(dome, (0, 0.02, 0), n, (0, 1, 0.01), (0.115, 0.115), 4, 2, lambda u, v, f: mix(rgb(0xe8607a), rgb(0xb83a5c), smooth(0.4, 1, f)), glow=0.08, lift=0.012, turn=0.6, away=(0, 0.1, 0))
    k = len(g.v)
    g.v += [p + Vector((0, 0.56, 0)) for p in top.v]; g.c += top.c; g.g += top.g; g.t += top.t
    g.f += [tuple(i + k for i in f) for f in top.f]
    g.v = [p * DOLL_SIZE for p in g.v]
    return g


def shrine():
    """Perk shrine: a leafy stone cup holding a glossy orb in the perk's colour."""
    g = Part(0)
    g.box((0, 0.2, 0), (1.8, 0.4, 1.8), stone(0.4), bevel=0.09, skip=('-y',))
    g.lathe([(0.78, 0.4), (0.62, 0.56), (0.36, 0.72), (0.3, 1.05), (0.44, 1.32), (0.66, 1.5), (0.68, 1.6), (0.5, 1.6), (0.0, 1.54)], 12, lambda p, t, a: mix(STONE_DARK, mix(STONE, STONE_LIGHT, smooth(1.1, 1.6, p.y)), smooth(0.3, 0.9, p.y) * 0.7 + 0.3 * smooth(1.2, 1.6, p.y)), away=(0, 1.0, 0))
    for k in range(6):   # leaves folded over the rim
        a = k / 6 * TAU
        o, s = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))
        pts = [o * 0.5 + Vector((0, 1.66, 0)), o * 0.74 + s * 0.2 + Vector((0, 1.62, 0)), o * 0.93 + Vector((0, 1.3, 0)), o * 0.74 - s * 0.2 + Vector((0, 1.62, 0))]
        ids = [g._vert(p, c, 0.06, 0) for p, c in zip(pts, (rgb(0x3f7a34), rgb(0x6db648), rgb(0xb6e070), rgb(0x6db648)))]
        g._faces([[ids[0], ids[1], ids[3]], [ids[1], ids[2], ids[3]]], (0, 1.0, 0))
    orb = Part(0)
    orb.ball((0, 2.0, 0), (1.06, 1.06, 1.06), 14, 8, lambda p, t, a: grey(0.55 + 0.45 * smooth(0.05, 0.75, t)), glow=0.3, tint=1)
    skin = orb.surface()
    for n, size in (((0.5, 0.75, 0.75), (0.15, 0.1)), ((-0.5, 0.75, -0.75), (0.15, 0.1)), ((0.2, 0.5, 0.95), (0.05, 0.05)), ((-0.2, 0.5, -0.95), (0.05, 0.05))):
        orb.patch(skin, (0, 2.0, 0), n, (0, 1, 0), size, 8, 1, lambda u, v, f: (1, 1, 1), glow=0.8, tint=0, lift=0.012, away=(0, 2, 0))
    k = len(g.v)
    g.v += orb.v; g.c += orb.c; g.g += orb.g; g.t += orb.t
    g.f += [tuple(i + k for i in f) for f in orb.f]
    return g


def run():
    caps, spots, gills = cap()
    walls, trim = house()
    (g8, t8), (g12, t12) = gate(8), gate(12)
    pieces = {'house': walls, 'house_trim': trim, 'gills': gills, 'stem': stem(), 'cap': caps, 'spots': spots, 'pine': pine(), 'oak': oak(), 'bush': bush(), 'tuft': tuft(),
              'gate8': g8, 'gate8_trim': t8, 'gate12': g12, 'gate12_trim': t12, 'counter': counter(), 'chest': chest(), 'shrine': shrine(), 'chest_open': chest_open(), 'doll': doll(False), 'doll_evil': doll(True)}
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    parts['chest_lid'] = (chest_lid(), 'root', CHEST_HINGE)
    made = build('town', parts, (0, 8, 0))
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props')
    os.makedirs(out, exist_ok=True)
    path = os.path.normpath(os.path.join(out, 'town.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    x = 0
    for n, w in (('house', 0), ('house_trim', 8), ('stem', 0), ('cap', 0), ('gills', 0), ('spots', 7), ('pine', 4), ('oak', 4), ('bush', 3), ('tuft', 2), ('counter', 3), ('chest', 3), ('shrine', 6), ('gate8', 0), ('gate8_trim', 11), ('gate12', 14), ('gate12_trim', 0), ('chest_open', 0), ('chest_lid', 4), ('doll', 2), ('doll_evil', 0)):
        made[n].location.x = x
        if n in ('cap', 'spots', 'gills'):
            made[n].location.z = 4
        if n == 'stem':
            made[n].scale.z = 4
        x += w
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
