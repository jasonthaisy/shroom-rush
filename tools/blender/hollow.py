"""Moonlit Hollow, all in one file: assets/props/hollow.glb.

Moon well and orb lamps, glowing toadstools for the caverns, fruit trees and their pools, furnace and anvil,
the mineshaft's timber frames, lamps and ore heaps, and the night market: stalls and goods, paper lanterns, crates, barrels.
Same rules as town.py: game size, ground at the origin, facing +z, and *trim* pieces throw no shadow.
src/hollow.js places everything. Toadstools, stall stripes and paper lanterns take their colour in the game.
It is always night here, so the paint is a little cooler and brighter than in town.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, build, export, triangles, TAU
from kit import WOOD, WOOD_DARK, WOOD_LIGHT, GOLD, GOLD_DARK, GOLD_LIGHT, IRON, IRON_LIGHT, grey

WHITE = (1, 1, 1)
NIGHT_DARK, NIGHT, NIGHT_LIGHT = rgb(0x4c4a72), rgb(0x8886b4), rgb(0xd0d2f2)      # moonlit stone
SOOT_DARK, SOOT, SOOT_LIGHT = rgb(0x5a4858), rgb(0x9c8488), rgb(0xd8c0b4)         # the forge's stone
POST_DARK, POST = rgb(0x3e3252), rgb(0x8a74a4)                                    # violet lamp posts
LAMP, LAMP_LIGHT = rgb(0xff9c34), rgb(0xfff0a2)
LEAF_DARK, LEAF, LEAF_LIGHT = rgb(0x2f6a48), rgb(0x5cae5c), rgb(0xb0e07c)
MOSS_DARK, MOSS = rgb(0x3c6a50), rgb(0x7cba6a)
CREAM = rgb(0xfff0d2)
turn = lambda angle, axis: Matrix.Rotation(angle, 3, axis)
# faces between two rings; one of them may be a single point
rows_of = lambda a, b, n: [list(dict.fromkeys([a[k % len(a)], a[(k + 1) % n % len(a)], b[(k + 1) % n % len(b)], b[k % len(b)]])) for k in range(n)]


def join(a, b):
    k = len(a.v)
    a.v += b.v; a.c += b.c; a.g += b.g; a.t += b.t
    a.n.update({i + k: n for i, n in b.n.items()})
    a.f += [tuple(i + k for i in f) for f in b.f]


def ribbon(part, points, width, color, out=(0, 0, 1), glow=0.0, taper=0.4):
    """A flat painted line through 3D points, lying across `out`, thinner at its ends."""
    P, out, rows = [Vector(p) for p in points], Vector(out).normalized(), []
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
        u = 2 * i / (len(P) - 1) - 1
        side = d.cross(out).normalized() * width / 2 * (taper + (1 - taper) * math.sqrt(max(0, 1 - u * u)))
        rows.append([part._vert(q, color(q) if callable(color) else color, glow, 0) for q in (p - side, p + side)])
        for k in rows[-1]:
            part.n[k] = out
    for a, b in zip(rows, rows[1:]):
        part._faces([[a[0], a[1], b[1], b[0]]], sum((part.v[i] for i in a + b), Vector()) / 4 - out)


def disc(part, at, r, out, color, seg=6, glow=0.0, squash=1.0):
    """A small flat dot."""
    out = Vector(out).normalized()
    side = (Vector((0, 1, 0)) if abs(out.y) < 0.9 else Vector((0, 0, 1))).cross(out).normalized()
    up = out.cross(side)
    part.poly([Vector(at) + side * math.cos(k / seg * TAU) * r + up * math.sin(k / seg * TAU) * r * squash for k in range(seg)], out, color, glow)


def blob(part, at, size, seg, rings, paint, spin=None, glow=0.0, tint=None, bend=None):
    """A ball, turned where it stands."""
    start = len(part.v)
    part.ball((0, 0, 0), size, seg, rings, paint, glow, tint, bend=bend)
    return part.move(start, spin or Matrix.Identity(3), at)


def pillow(part, points, out, paint, bulge=0.5, glow=0.0):
    """A flat face lit as if it were a plump stone: its normals lean away from the middle."""
    start, out = len(part.v), Vector(out).normalized()
    part.poly(points, out, paint, glow)
    mid = sum(map(Vector, points), Vector()) / len(points)
    for i in range(start, len(part.v)):
        part.n[i] = (out + (part.v[i] - mid).normalized() * bulge).normalized()


def tube(part, path, radii, seg, paint, glow=0.0, tip=False):
    """A round, tapering branch along a path. paint(point, share of the way). tip: end in a point."""
    P = [Vector(p) for p in path]
    d0 = (P[1] - P[0]).normalized()
    side = d0.cross(Vector((0.31, 0.1, 0.94))).normalized()
    rows = []
    for i, (p, r) in enumerate(zip(P, radii)):
        t = i / (len(P) - 1)
        if tip and i == len(P) - 1:
            rows.append([part._vert(p, paint(p, t), glow, 0)])
            continue
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        side = (side - d * side.dot(d)).normalized()
        up = d.cross(side)
        ring = [p + (side * math.cos(k / seg * TAU) + up * math.sin(k / seg * TAU)) * r for k in range(seg)]
        rows.append([part._vert(q, paint(q, t), glow, 0) for q in ring])
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        part._faces(rows_of(a, b, seg), (P[i] + P[i + 1]) / 2)


def lantern_ball(part, at, size, seg=7, rings=4, glow=0.75):
    """A round lamp, brightest in its middle."""
    blob(part, at, size, seg, rings, lambda p, k, a: mix(LAMP, LAMP_LIGHT, 1 - abs(k - 0.42) * 1.5), glow=glow)


# ---------- Moonlit Hollow ----------
def moonwell():
    """A well of pale stone. The moon rests above it between two tall horns, sound asleep."""
    g, t, w, rnd = Part(0), Part(0), Part(0), random.Random(21)
    seg = 16
    g.lathe([(2.62, 0.0), (2.56, 0.16), (2.28, 0.2), (2.2, 0.26), (2.2, 0.74), (2.4, 0.8), (2.38, 1.0), (1.8, 1.0), (1.72, 0.7)], seg,
            lambda p, k, a: mix(NIGHT_DARK, NIGHT, 0.25) if 0.2 < p.y < 0.78 else mix(NIGHT, NIGHT_LIGHT, 0.7 if p.y > 0.9 else 0.2), away=(0, 0.4, 0))
    n = 12
    for k in range(n):   # fat stones, every third one carved with a glowing crescent
        a0, a1 = (k + 0.05) / n * TAU, (k + 0.95) / n * TAU
        at = lambda u, y: Vector((math.sin(a0 + (a1 - a0) * u) * 2.27, y, math.cos(a0 + (a1 - a0) * u) * 2.27))
        tone = rnd.uniform(-0.1, 0.25)
        lo, hi = mix(NIGHT_DARK, NIGHT, 0.55 + tone), mix(NIGHT, NIGHT_LIGHT, 0.35 + tone)
        out = at(0.5, 0)
        pillow(t, [at(u, y) for u, y in ((0.12, 0.24), (0.88, 0.24), (1, 0.34), (1, 0.66), (0.88, 0.76), (0.12, 0.76), (0, 0.66), (0, 0.34))], out, lambda p: mix(lo, hi, smooth(0.24, 0.72, p.y)))
        if k % 3 == 0:
            o = out.normalized()
            s = Vector((o.z, 0, -o.x))
            q = lambda x, y: o * 2.29 + s * x + Vector((0, 0.5 + y, 0))
            outer = [(0.15 * math.cos(b), 0.17 * math.sin(b)) for b in (0.9, 1.7, 2.5, 3.3, 4.1, 5.0, 5.4)]
            inner = [(0.06 + 0.11 * math.cos(b), 0.13 * math.sin(b)) for b in (0.9, 1.7, 2.5, 3.3, 4.1, 5.0, 5.4)]
            for i in range(0, 6, 2):
                t.poly([q(*outer[i]), q(*outer[i + 1]), q(*outer[i + 2]), q(*inner[i + 2]), q(*inner[i])], o, rgb(0xeef4ff), 0.6)
    # horns that cradle the moon, like a crescent lying on its back
    for s in (-1, 1):
        path = curve([(s * 2.08, 0.8, 0), (s * 2.3, 1.5, 0), (s * 2.02, 2.6, 0), (s * 1.3, 3.5, 0)], 7)
        tube(g, path, [0.34, 0.33, 0.31, 0.27, 0.22, 0.14, 0.0], 7, lambda p, k: mix(mix(NIGHT_DARK, NIGHT, smooth(0.6, 1.6, p.y)), NIGHT_LIGHT, smooth(1.2, 3.4, p.y) * 0.9), glow=0.08, tip=True)
        for i, r in ((1, 0.39), (3, 0.33)):   # golden rings
            d = (path[i + 1] - path[i - 1]).normalized() * 0.09
            tube(t, [path[i] - d, path[i], path[i] + d], [r * 0.9, r, r * 0.86], 7, lambda p, k: mix(GOLD, GOLD_LIGHT, k), glow=0.12)
    # the moon
    moon = Part(0)
    pale, blue = rgb(0xf6f8ff), rgb(0xa9b8ec)
    moon.ball((0, 2.4, 0), (1.64, 1.64, 1.64), 16, 9, lambda p, k, a: mix(blue, pale, smooth(0.0, 0.62, k)), glow=0.55)
    skin = moon.surface()
    dark = rgb(0x55609c)
    spot = lambda x, y, z, size, c, seg=8, glow=0.5, lift=0.008, spin=0.0: t.patch(skin, (0, 2.4, 0), (x, y, z), (0, 1, 0), size, seg, 1, lambda u, v, f: c, glow=glow, lift=lift, turn=spin, away=(0, 2.4, 0))
    for f in (1, -1):
        for x, y, z, r in ((0.55, 0.62, 0.55, 0.17), (-0.7, 0.45, 0.5, 0.11), (-0.3, 0.85, 0.35, 0.13), (0.35, -0.75, 0.5, 0.12)):   # craters
            spot(x, y, z * f, (r, r * 0.92), rgb(0xc3cef6))
        for s in (-1, 1):
            spot(s * 0.5, -0.17, 0.85 * f, (0.13, 0.085), rgb(0xf6b4cc), 8, 0.5)
            line = [Vector((s * 0.27 + math.cos(b) * 0.12, 2.42 - math.sin(b) * 0.08, 0)) for b in (0.0, 0.8, 1.57, 2.34, 3.14)]
            ribbon(t, [Vector((p.x, p.y, f * (math.sqrt(0.815 ** 2 - p.x ** 2 - (p.y - 2.4) ** 2) + 0.012))) for p in line], 0.05, dark, (s * 0.3, 0, f), 0.1, 0.7)
        line = [Vector((math.cos(b) * 0.09, 2.23 - math.sin(b) * 0.06, 0)) for b in (0.0, 1.05, 2.1, 3.14)]
        ribbon(t, [Vector((p.x, p.y, f * (math.sqrt(0.815 ** 2 - p.x ** 2 - (p.y - 2.4) ** 2) + 0.012))) for p in line], 0.045, dark, (0, -0.2, f), 0.1, 0.7)
    join(g, moon)
    # moonlight on the water; the game lays its scrolling water over this
    ring = lambda r, c: [w._vert((math.sin(k / seg * TAU) * r, 0.78, math.cos(k / seg * TAU) * r), c, 0, 0) for k in range(seg)]
    bands = [ring(1.78, rgb(0x6f9cf0)), ring(1.15, rgb(0xa8ccff)), ring(0.6, WHITE)]
    for a, b in zip(bands, bands[1:]):
        w._faces(rows_of(a, b, seg), (0, -9, 0))
    w._faces([[bands[2][0], bands[2][k], bands[2][k + 1]] for k in range(1, seg - 1)], (0, -9, 0))
    # moonflowers round the foot
    for k in range(6):
        a = k / 6 * TAU + rnd.uniform(-0.15, 0.15)
        o, s = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))
        at = o * 2.68
        for d in (-1, 1):
            ribbon(t, [at, at + s * d * 0.12 + o * 0.1 + Vector((0, 0.16, 0)), at + s * d * 0.3 + o * 0.2 + Vector((0, 0.13, 0))], 0.15, lambda p: mix(LEAF_DARK, LEAF, smooth(0, 0.16, p.y)), o + Vector((0, 1.2, 0)), 0.08, 0.2)
        up = (o + Vector((0, 0.9, 0))).normalized()
        disc(t, at + Vector((0, 0.24, 0)) + o * 0.08, 0.13, up, rgb(0xb9d0ff), 5, 0.6)
        disc(t, at + Vector((0, 0.25, 0)) + o * 0.09, 0.05, up, rgb(0xffe88a), 4, 0.6)
    return g, t, w


def orblamp():
    """A round lamp held up by three curling leaves, under a little pointed hat."""
    g, t = Part(0), Part(0)
    g.lathe([(0.34, 0.0), (0.3, 0.14), (0.13, 0.34), (0.09, 2.62), (0.2, 2.84)], 6, lambda p, k, a: mix(POST_DARK, POST, smooth(-0.3, 2.7, p.y)), away=(0, 1.4, 0))
    for y in (0.36, 2.5):
        t.lathe([(0.17, y - 0.05), (0.11, y + 0.06)], 6, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, 0.2 + k * 0.8), glow=0.08, away=(0, y, 0))
    lantern_ball(g, (0, 3.2, 0), (0.74, 0.78, 0.74), 9, 5)
    for k in range(3):
        a = (k + 0.5) / 3 * TAU
        o = Vector((math.sin(a), 0, math.cos(a)))
        ribbon(t, [o * r + Vector((0, y, 0)) for r, y in ((0.16, 2.78), (0.37, 2.94), (0.42, 3.2), (0.52, 3.36))], 0.17, lambda p: mix(POST_DARK, POST, smooth(2.7, 3.3, p.y)), o + Vector((0, -0.4, 0)), 0.05, 0.3)
    start = len(g.v)
    g.lathe([(0.0, 3.5), (0.4, 3.45), (0.2, 3.66), (0.07, 3.9), (0.0, 4.02)], 8, lambda p, k, a: mix(rgb(0x4a3f86), rgb(0x9a86d8), smooth(3.4, 3.95, p.y)), glow=0.08, away=(0, 3.6, 0))
    for i in range(start, len(g.v)):   # the tip droops
        g.v[i].x += 0.12 * smooth(3.6, 4.02, g.v[i].y) ** 2
    return g, t


# ---------- Glow Caverns ----------
def glowcaps():
    """Toadstools round the foot of a crystal rock, bright from within; the caps are coloured in the game."""
    g = Part(0)
    for a, r, h, s in ((0.5, 1.62, 0.62, 0.68), (0.98, 1.86, 0.34, 0.44), (3.9, 1.7, 0.72, 0.76)):
        at = Vector((math.sin(a) * r, 0, math.cos(a) * r))
        lean = Vector((math.sin(a), 0, math.cos(a))) * 0.18 * h
        tube(g, [at, at + lean + Vector((0, h, 0))], [s * 0.17, s * 0.11], 4, lambda p, k: mix(rgb(0xb08ac0), CREAM, k), glow=0.25)
        top = at + lean + Vector((0, h - 0.03, 0))
        g.lathe([(0.0, s * 0.1), (s * 0.52, 0.0), (s * 0.4, s * 0.32), (0.0, s * 0.48)], 7, lambda p, k, a: grey(0.95 if k < 0.2 else 0.62 + 0.38 * smooth(0, s * 0.45, p.y)), glow=0.5, tint=1, at=top, away=top + Vector((0, s * 0.15, 0)))
        for b in (0.4, 3.4):
            o = Vector((math.sin(b), 0.9, math.cos(b))).normalized()
            disc(g, top + Vector((math.sin(b) * s * 0.33, s * 0.35, math.cos(b) * s * 0.33)) + o * 0.02, s * 0.1, o, WHITE, 4, 0.6)
    return g


# ---------- Sunken Orchard ----------
def fruit_tree():
    """An old tree with a wide, moonlit crown and five glowing peaches."""
    g, t = Part(0), Part(0)
    bark = lambda p, k=0: mix(rgb(0x4a3448), rgb(0xa27a62), smooth(-0.2, 2.6, p.y))
    tube(g, [(0, 0, 0), (0.1, 0.5, 0), (-0.1, 1.5, 0.05), (0.05, 2.9, 0)], [0.62, 0.42, 0.36, 0.42], 7, bark)
    for a, r in ((0.4, 1.15), (1.9, 1.05), (3.3, 1.2), (4.9, 1.1)):   # roots gripping the islet
        o = Vector((math.sin(a), 0, math.cos(a)))
        tube(g, [o * 0.2 + Vector((0, 0.62, 0)), o * 0.62 + Vector((0, 0.26, 0)), o * r], [0.25, 0.17, 0.0], 4, bark, tip=True)
    for a in (0.9, 3.0, 5.2):   # boughs
        o = Vector((math.sin(a), 0, math.cos(a)))
        tube(g, [Vector((0, 2.05, 0)), o * 0.7 + Vector((0, 2.7, 0)), o * 1.3 + Vector((0, 3.3, 0))], [0.2, 0.16, 0.1], 4, bark)
    dark, main, light = rgb(0x1f5058), rgb(0x3f9070), rgb(0xa8e8a4)
    def puff(at, r, h, seg, rings, spin):
        y = Vector(at).y
        def bend(p):
            k = 1 + 0.08 * math.sin(math.atan2(p.x, p.z) * 3 + spin + p.y * 2)
            return (p.x * k, max(-0.62 * h, p.y), p.z * k)
        def paint(p, k, a):   # the crown is lit as one: dusk below, moonlight on top
            return mix(mix(dark, main, smooth(2.6, 4.0, p.y + y)), light, smooth(0.5, 1.0, k) * smooth(3.4, 5.2, p.y + y))
        g.ball(at, (r * 2, h * 2, r * 2), seg, rings, paint, glow=0.09, bend=bend)
    puff((0, 4.35, 0), 1.6, 1.3, 9, 5, 0)
    for k in range(5):   # the peaches hang between these
        a = (k + 0.75) / 5 * TAU
        puff((math.sin(a) * 1.3, 3.7 + 0.16 * (k % 2), math.cos(a) * 1.3), 1.02, 0.84, 7, 4, k)
    # peaches, as on the first tree: five round the crown's lower edge
    blush, peach, sun = rgb(0xe8506a), rgb(0xff9a72), rgb(0xffd890)
    for f in range(5):
        at = Vector((math.cos(f * 1.26) * 2.12, 3.14, math.sin(f * 1.26) * 2.12))
        o = Vector((at.x, 0, at.z)).normalized()
        crease = lambda p: Vector((p.x * (1 - 0.1 * (p.z > 0.12 and abs(p.x) < 0.1)), p.y - 0.07 * smooth(0.16, 0.0, math.hypot(p.x, p.z)) * (p.y > 0), p.z))
        blob(t, at, (0.62, 0.6, 0.62), 8, 5, lambda p, k, a: mix(mix(blush, peach, smooth(0.1, 0.55, k)), sun, smooth(0.5, 0.95, k)), turn(math.atan2(o.x, o.z), 'Y'), glow=0.3, bend=crease)
        s = Vector((o.z, 0, -o.x))
        for d in (-1, 1):   # two leaves on the stalk
            b = at + Vector((0, 0.27, 0))
            ribbon(t, [b, b + s * d * 0.2 + o * 0.16 + Vector((0, 0.09, 0)), b + s * d * 0.42 + o * 0.24 + Vector((0, -0.04, 0))], 0.22, lambda p: mix(LEAF, LEAF_LIGHT, 0.6), Vector((0, 1, 0)) + o * 0.7, 0.12, 0.05)
        disc(t, at + (o + s * 0.45 + Vector((0, 0.55, 0))).normalized() * 0.318, 0.07, o + s * 0.45 + Vector((0, 0.55, 0)), WHITE, 5, 0.6)
    return g, t


def pool():
    """The still pool round a tree: mossy bank, a few stones and the islet it stands on."""
    g, w, rnd, seg = Part(0), Part(0), random.Random(12), 16
    shore = [2.86 + 0.13 * math.sin(3 * a + 1) + 0.09 * math.sin(5 * a) for a in (k / seg * TAU for k in range(seg))]
    at = lambda k, r, y: (math.sin(k / seg * TAU) * r, y, math.cos(k / seg * TAU) * r)
    def ring(part, extra, y, c, glow=0.05, share=1.0):
        return [part._vert(at(k, shore[k] * share + extra, y), c, glow, 0) for k in range(seg)]
    bank = [ring(g, -0.06, 0.05, rgb(0x274a60)), ring(g, 0.06, 0.13, MOSS), ring(g, 0.34, 0.0, MOSS_DARK)]
    for a, b in zip(bank, bank[1:]):
        g._faces(rows_of(a, b, seg), (0, -9, 0))
    for k in range(6):   # stones on the bank
        a = (k + rnd.uniform(-0.25, 0.25)) / 6 * TAU
        r, s = shore[round(a / TAU * seg) % seg] + 0.1, rnd.uniform(0.45, 0.72)
        g.lathe([(s * 0.52, 0.0), (s * 0.44, s * 0.32), (0.0, s * 0.5)], 6, lambda p, k, a: mix(NIGHT_DARK, mix(NIGHT, NIGHT_LIGHT, 0.5), k), at=(math.sin(a) * r, 0, math.cos(a) * r), squash=(1.15, 0.85), away=(math.sin(a) * r, 0, math.cos(a) * r))
    g.lathe([(1.36, 0.05), (1.12, 0.2), (0.0, 0.4)], 9, lambda p, k, a: rgb(0x3f4a4c) if k < 0.2 else mix(MOSS_DARK, MOSS, k + 0.2), glow=0.04, away=(0, -1, 0))
    rows = [ring(w, 0.0, 0.075, rgb(0xa4e4f4), 0), ring(w, 0.0, 0.075, rgb(0x5cb0dc), 0, 0.84), ring(w, 0.0, 0.075, rgb(0x3c80c4), 0, 0.44)]
    for a, b in zip(rows, rows[1:]):
        w._faces(rows_of(a, b, seg), (0, -9, 0))
    return g, w


# ---------- Ember Forge ----------
def furnace():
    """A great stone oven, 6 by 4: an arched mouth full of embers, an iron band, and a chimney that still glows."""
    g, t, rnd = Part(0), Part(0), random.Random(33)
    warm = lambda p: smooth(2.6, 0.4, math.hypot(p.x, (p.y - 1.2) * 1.1)) * (p.z > 1.6)   # firelight round the mouth
    def stone(p, n=None):
        c = mix(SOOT_DARK, SOOT, smooth(-0.4, 4.2, p.y))
        return mix(c, rgb(0xd06a3c), warm(p) * 0.65)
    g.box((0, 0.24, 0), (6.0, 0.48, 4.0), lambda p, n: SOOT_LIGHT if n.y > 0.5 else mix(SOOT_DARK, SOOT, 0.5), bevel=0.1, skip=('-y',))
    # body, slightly narrower at the top, then sloping shoulders up to the chimney
    levels = [(0.4, 2.78, -1.8, 1.8), (3.3, 2.6, -1.72, 1.7), (3.75, 2.72, -1.84, 1.82), (3.95, 2.66, -1.8, 1.76), (4.75, 1.25, -1.66, 0.2), (5.1, 0.86, -1.72, -0.24)]
    corner = lambda lv, sx, front: Vector((sx * lv[1], lv[0], lv[3] if front else lv[2]))
    for i, (a, b) in enumerate(zip(levels, levels[1:])):
        paint = (lambda p: stone(p)) if i == 0 else (lambda p: mix(SOOT, SOOT_LIGHT, smooth(3.2, 3.9, p.y))) if i < 3 else (lambda p: mix(SOOT, SOOT_DARK, smooth(3.9, 5.2, p.y) * 0.7))
        for (s0, f0), (s1, f1) in (((-1, 1), (1, 1)), ((1, 1), (1, 0)), ((1, 0), (-1, 0)), ((-1, 0), (-1, 1))):
            pts = [corner(a, s0, f0), corner(a, s1, f1), corner(b, s1, f1), corner(b, s0, f0)]
            mid = sum(pts, Vector()) / 4
            n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized()
            if n.dot(mid - Vector((0, (a[0] + b[0]) / 2 - 0.5, -0.4))) < 0:
                n = -n
            if i == 0 and f0 and f1:   # the front is built round the mouth below
                continue
            g.poly(pts, n, paint)
    # front wall with an arched hole
    z = lambda y: 1.8 - (y - 0.4) / 2.9 * 0.1
    n, R, spring = 8, 1.2, 1.05
    arch = [Vector((-R, 0.48, 0))] + [Vector((-math.cos(k / n * math.pi) * R, spring + math.sin(k / n * math.pi) * R * 0.9, 0)) for k in range(n + 1)] + [Vector((R, 0.48, 0))]
    edge = [Vector((-2.77, 0.48, 0)), Vector((-2.7, 1.5, 0)), Vector((-2.6, 3.3, 0)), Vector((-1.7, 3.3, 0)), Vector((-0.7, 3.3, 0)), Vector((0, 3.3, 0)), Vector((0.7, 3.3, 0)), Vector((1.7, 3.3, 0)), Vector((2.6, 3.3, 0)), Vector((2.7, 1.5, 0)), Vector((2.77, 0.48, 0))]
    for i in range(len(arch) - 1):
        q = [arch[i], arch[i + 1], edge[i + 1], edge[i]]
        g.poly([Vector((p.x, p.y, z(p.y))) for p in q], (0, 0, 1), stone)
        a, b = arch[i], arch[i + 1]   # the inside of the arch, lit by the fire
        g.poly([Vector((a.x, a.y, z(a.y))), Vector((b.x, b.y, z(b.y))), Vector((b.x * 0.9, b.y - 0.05, 0.9)), Vector((a.x * 0.9, a.y - 0.05, 0.9))], Vector((0, 1.0, 0)) - (a + b) / 2, lambda p: mix(rgb(0xff8a30), rgb(0x9a4030), smooth(1.0, 1.7, p.z)), 0.45)
    back = [Vector((p.x * 0.9, p.y - 0.05, 0.9)) for p in arch]
    g.poly(back, (0, 0, 1), lambda p: mix(rgb(0xffe070), rgb(0xf0581c), smooth(0.6, 2.1, p.y)), 0.85)
    for k, (x, r, y) in enumerate(((-0.7, 0.32, 0.5), (-0.2, 0.4, 0.56), (0.34, 0.36, 0.52), (0.78, 0.3, 0.5))):   # coals
        blob(t, (x, y, 1.36 - 0.1 * (y > 0.7)), (r * 2, r * 1.7, r * 1.8), 5, 3, lambda p, q, a: mix(rgb(0xb03a24), rgb(0xffc850), smooth(0.2, 0.8, q)), turn(k * 1.1, 'Y'), glow=0.6)
    for k, (x, h) in enumerate(((-0.62, 0.62), (-0.2, 0.95), (0.24, 0.8), (0.66, 0.55))):   # painted flames
        for w, c, dz, m in ((0.3, rgb(0xff8a24), 0, 1), (0.17, rgb(0xfff08c), 0.02, 0.62)):
            t.poly([(x - w, 0.75, 1.02 + dz), (x + w, 0.75, 1.02 + dz), (x + w * 0.7, 0.75 + h * 0.45 * m, 1.02 + dz), (x + (0.1 if k % 2 else -0.1), 0.75 + h * m, 1.02 + dz), (x - w * 0.7, 0.75 + h * 0.45 * m, 1.02 + dz)], (0, 0, 1), c, 0.9)
    # wedge stones round the mouth, with a golden keystone
    m = 9
    for k in range(m):
        a0, a1 = (k + 0.04) / m * math.pi, (k + 0.96) / m * math.pi
        key = k == m // 2
        r0, r1 = R * 0.99, R * (1.5 if key else 1.38)
        p = lambda a, r: Vector((-math.cos(a) * r, spring + math.sin(a) * r * 0.92, 1.86 if key else 1.83))
        tone = rnd.uniform(-0.1, 0.2)
        lo, hi = (rgb(0xf08a3c), GOLD_LIGHT) if key else (mix(rgb(0xd87848), SOOT, tone + 0.1), mix(SOOT_LIGHT, SOOT, 0.2 - tone))
        pillow(t, [p(a0, r0), p(a1, r0), p(a1, r1), p(a0, r1)], (0, 0, 1), lambda q: mix(lo, hi, smooth(R * 1.0, R * 1.36, math.hypot(q.x, (q.y - spring) / 0.92))), 0.4)
    for s in (-1, 1):
        for y in (0.5, 0.79):
            pillow(t, [(s * 1.2, y, 1.83), (s * 1.66, y, 1.83), (s * 1.66, y + 0.27, 1.83), (s * 1.2, y + 0.27, 1.83)], (0, 0, 1), lambda q: mix(rgb(0xd87848), SOOT_LIGHT, smooth(1.2, 1.7, abs(q.x))), 0.4)
    # single stones showing in the walls
    def slab(mid, right, out, w, h, tone):
        c = [(-1, -0.6), (-0.8, -1), (0.8, -1), (1, -0.6), (1, 0.6), (0.8, 1), (-0.8, 1), (-1, 0.6)]
        lo, hi = mix(SOOT_DARK, SOOT, 0.7 + tone), mix(SOOT, SOOT_LIGHT, 0.5 + tone)
        pillow(t, [mid + right * a * w / 2 + Vector((0, b * h / 2, 0)) for a, b in c], out, lambda p: mix(lo, hi, smooth(mid.y - h / 2, mid.y + h / 2, p.y)), 0.45)
    X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    for x, y, w, h in ((-2.2, 2.75, 0.8, 0.46), (-1.9, 0.98, 0.42, 0.4), (-2.3, 1.7, 0.6, 0.44), (2.1, 2.2, 0.76, 0.48), (2.25, 1.1, 0.62, 0.46), (1.6, 2.95, 0.7, 0.4)):
        slab(Vector((x, y, z(y) + 0.012)), X, Z, w, h, rnd.uniform(-0.2, 0.3))
        slab(Vector((-x, y, -1.8 + (y - 0.4) / 2.9 * 0.08 - 0.012)), X, -Z, w * 1.1, h, rnd.uniform(-0.2, 0.3))
    for s in (-1, 1):
        for zz, y, w, h in ((-1.0, 0.95, 0.9, 0.5), (0.2, 0.9, 0.8, 0.46), (1.1, 1.5, 0.74, 0.46), (-0.4, 1.75, 0.9, 0.5), (0.5, 2.6, 0.9, 0.48)):
            slab(Vector((s * (2.78 - (y - 0.4) / 2.9 * 0.18 + 0.014), y, zz)), Z, X * s, w, h, rnd.uniform(-0.2, 0.3))
    # iron band with rivets, and iron corners
    iron = lambda p, n: IRON_LIGHT if n.y > 0.5 else mix(IRON, IRON_LIGHT, 0.25 + 0.4 * smooth(-0.12, 0.12, p.y))
    g.box((0, 3.52, 0), (5.52, 0.26, 3.72), iron, skip=('-y',))
    for x in (-2.2, -1.1, 0, 1.1, 2.2):
        for f in (-1, 1):
            disc(t, (x, 3.52, f * 1.875), 0.08, (0, 0, f), GOLD_LIGHT, 5, 0.1)
    # chimney
    g.box((0, 6.2, -1), (1.56, 2.5, 1.36), lambda p, n: mix(SOOT_DARK, SOOT, smooth(-1.4, 1.2, p.y)), skip=('-y', '+y'), top=0.92)
    for y, h, w in ((5.1, 0.24, 1.86), (7.45, 0.34, 1.78)):
        g.box((0, y, -1), (w, h, w - 0.12), lambda p, n: SOOT_LIGHT if n.y > 0.5 else mix(SOOT_DARK, SOOT, 0.8), bevel=0.06)
    for s, y, dx in ((1, 5.7, -0.3), (1, 6.3, 0.26), (1, 6.85, -0.2), (-1, 6.2, 0.2)):
        slab(Vector((dx, y, -1 + s * (0.69 - 0.024 * (y - 5)))), X, Z * s, 0.52, 0.34, 0.1)
    for s, y, dz in ((1, 5.9, 0.2), (1, 6.6, -0.2), (-1, 6.2, 0.1)):
        slab(Vector((s * (0.79 - 0.026 * (y - 5)), y, -1 + dz)), Z, X * s, 0.46, 0.32, 0.1)
    t.poly([(-0.6, 7.63, -1.52), (0.6, 7.63, -1.52), (0.6, 7.63, -0.48), (-0.6, 7.63, -0.48)], (0, 1, 0), rgb(0xffa040), 0.8)
    for x, zz, r in ((-0.22, -1.05, 0.28), (0.24, -0.94, 0.25)):
        blob(t, (x, 7.64, zz), (r * 2, r * 1.6, r * 2), 5, 3, lambda p, q, a: mix(rgb(0xc03c24), rgb(0xffcc58), q), glow=0.7)
    return g, t


def anvil():
    """An iron anvil on a tree stump: a horseshoe still red hot, and the smith's hammer."""
    g, t = Part(0), Part(0)
    g.lathe([(0.74, 0.0), (0.62, 0.12), (0.6, 0.52), (0.5, 0.56), (0.0, 0.56)], 10, lambda p, k, a: rgb(0xd8a86a) if p.y > 0.54 else mix(WOOD_DARK, WOOD, (0.9 if round(a / TAU * 10) % 2 else 0.35) * smooth(-0.2, 0.5, p.y)), away=(0, 0.2, 0))
    t.lathe([(0.655, 0.34), (0.645, 0.46)], 10, lambda p, k, a: mix(IRON, IRON_LIGHT, 0.6 * k + 0.2), away=(0, 0.4, 0))
    lo, hi, top = rgb(0x4a4c60), rgb(0x8c90ac), rgb(0xd4dae8)
    steel = lambda p: mix(lo, hi, smooth(0.5, 1.35, p.y))
    rows = []
    for y, x0, x1, d in ((0.56, -0.52, 0.52, 0.34), (0.68, -0.46, 0.46, 0.29), (0.82, -0.24, 0.24, 0.17), (0.94, -0.26, 0.26, 0.18), (1.06, -0.72, 0.52, 0.3), (1.32, -0.78, 0.56, 0.31)):   # foot, waist and face
        rows.append([Vector((x0, y, -d)), Vector((x1, y, -d)), Vector((x1, y, d)), Vector((x0, y, d))])
    for a, b in zip(rows, rows[1:]):
        for k in range(4):
            q = [a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]]
            mid = sum(q, Vector()) / 4
            n = (q[1] - q[0]).cross(q[2] - q[0]).normalized()
            g.poly(q, n if n.dot(mid - Vector((0, mid.y, 0))) > 0 else -n, steel)
    g.poly(rows[-1], (0, 1, 0), top)
    start = len(g.v)   # the horn
    g.lathe([(0.2, 0.0), (0.18, 0.26), (0.1, 0.5), (0.0, 0.64)], 8, lambda p, k, a: mix(lo, top, smooth(-0.6, 0.9, -math.sin(a))), squash=(0.72, 1.35), away=(0, 0.3, 0))
    g.move(start, turn(-math.pi / 2, 'Z'), (0.55, 1.16, 0))
    shoe = [(math.sin(b) * 0.16 - 0.1, 1.345, math.cos(b) * 0.18 + 0.0) for b in (0.6, 1.6, 2.6, 3.7, 4.7, 5.7)]
    t.sweep(shoe, (0, 1, 0), 0.05, 0.075, lambda p: mix(rgb(0xff5a24), rgb(0xffd060), smooth(-0.1, 0.2, p.z)), 0.8)
    t.sweep([(-0.62, 0.02, 0.76), (-0.5, 0.92, 0.5)], (1, 0, 0), 0.08, 0.08, lambda p: mix(WOOD, WOOD_LIGHT, p.y))
    t.box((-0.5, 0.96, 0.49), (0.42, 0.22, 0.22), lambda p, n: IRON_LIGHT if n.y > 0.5 else mix(IRON, IRON_LIGHT, 0.3), turn=turn(-0.3, 'X'))
    return g, t


# ---------- Deep Mineshaft ----------
def mineframe():
    """Two posts and a crossbeam, 10 wide, that hold up the tunnel."""
    g = Part(0)
    post = lambda p: mix(WOOD_DARK, WOOD_LIGHT, smooth(-0.8, 5.4, p.y))
    for s in (-1, 1):
        g.sweep([(s * 4.72, 0, 0), (s * 4.76, 4.15, 0)], (0, 0, 1), 0.52, 0.52, post, caps=False)
        g.sweep([(s * 4.6, 2.95, 0), (s * 3.45, 4.12, 0)], (0, 0, 1), 0.26, 0.26, lambda p: mix(WOOD_DARK, WOOD, smooth(2.6, 4.2, p.y)), caps=False)
        g.box((s * 4.74, 3.5, 0), (0.6, 0.2, 0.6), lambda p, n: mix(IRON, IRON_LIGHT, 0.7 if n.y > 0.5 else 0.3), skip=('-y',))
    grain = lambda p: mix(WOOD, WOOD_LIGHT, 0.75 if p.y > 4.3 else 0.1)
    g.sweep([(-5.12, 4.4, 0), (0, 4.28, 0), (5.12, 4.4, 0)], (0, 0, 1), 0.5, 0.5, grain)
    return g


def hanglamp():
    """A miner's lamp under the beam."""
    g = Part(0)
    g.sweep([(0, 4.1, 0), (0, 3.66, 0)], (0, 0, 1), 0.05, 0.05, IRON, caps=False)
    lo, hi, y0, y1 = 0.17, 0.22, 3.05, 3.5
    for k in range(4):
        m = turn(k * math.pi / 2, 'Y')
        g.poly([m @ Vector(p) for p in ((-lo, y0, lo), (lo, y0, lo), (hi, y1, hi), (-hi, y1, hi))], m @ Vector((0, -0.1, 1)), lambda p: mix(LAMP, LAMP_LIGHT, smooth(3.55, 3.15, p.y)), glow=0.8)
        ribbon(g, [m @ Vector((lo, y0, lo + 0.012)), m @ Vector((hi, y1, hi + 0.012))], 0.05, IRON, m @ Vector((0.3, 0, 1)), taper=1)
    start = len(g.v)
    g.lathe([(0.0, 3.46), (0.42, 3.46), (0.12, 3.7), (0.0, 3.74)], 4, lambda p, k, a: mix(IRON, IRON_LIGHT, k), away=(0, 3.55, 0))
    g.lathe([(0.0, 2.97), (0.28, 3.06)], 4, lambda p, k, a: mix(IRON, IRON_LIGHT, 0.4), away=(0, 3.1, 0))
    return g.move(start, turn(math.pi / 4, 'Y'))


def orepile():
    """Broken rock with nuggets of gold in it."""
    g, rnd = Part(0), random.Random(8)
    for at, size, seg, rings, seed in (((0, 0.36, 0), (1.7, 1.05, 1.5), 8, 4, 1), ((0.62, 0.3, 0.42), (0.85, 0.7, 0.8), 6, 3, 2), ((-0.72, 0.2, 0.42), (0.7, 0.5, 0.65), 6, 3, 3)):
        r = random.Random(seed)
        bumps = [(Vector((r.uniform(-1, 1), r.uniform(-0.2, 0.9), r.uniform(-1, 1))).normalized(), r.uniform(-0.14, 0.2)) for _ in range(9)]
        way = lambda p: Vector((p.x / size[0], p.y / size[1], p.z / size[2])).normalized()
        lump = lambda d: sum(a * max(0, d.dot(b)) ** 6 for b, a in bumps)
        bend = lambda p: Vector((p.x * (1 + lump(way(p))), max(-at[1], p.y * (1 + lump(way(p)))), p.z * (1 + lump(way(p)))))
        g.ball(at, size, seg, rings, lambda p, k, a: mix(rgb(0x4a3c44), mix(rgb(0x8a7468), rgb(0xc4ab8e), smooth(0.55, 0.95, k)), smooth(0.1, 0.65, k + lump(way(p)))), bend=bend)
    skin = g.surface()
    for x, z, s in ((-0.2, 0.42, 0.2), (0.28, -0.3, 0.17), (0.72, 0.6, 0.15), (-0.45, -0.25, 0.14)):
        hit, n, _, _ = skin.ray_cast(Vector((x, 4, z)), Vector((0, -1, 0)))
        blob(g, hit, (s * 1.7, s * 1.5, s * 1.5), 5, 2, lambda p, k, a: mix(GOLD, GOLD_LIGHT, k), turn(x * 5, 'Y'), glow=0.25)
    return g


# ---------- Mushroom Market ----------
def stall():
    """A market stall: plank counter, scalloped awning in two colours, and a lamp to sell by."""
    g, t, rnd = Part(0), Part(0), random.Random(4)
    g.box((0, 0.54, 0), (3.5, 1.08, 1.5), lambda p, n: mix(WOOD_DARK, WOOD, smooth(-0.7, 0.6, p.y)), skip=('-y', '+y'))
    for f in (-1, 1):
        for k in range(6):   # planks
            x, tone = -1.46 + k * 0.584, rnd.uniform(-0.15, 0.3)
            t.poly([(x - 0.26, 0.06, f * 0.765), (x + 0.26, 0.06, f * 0.765), (x + 0.26, 1.0, f * 0.765), (x - 0.26, 1.0, f * 0.765)], (0, 0, f), lambda p: mix(mix(WOOD_DARK, WOOD, 0.6 + tone), mix(WOOD, WOOD_LIGHT, 0.5 + tone), smooth(0.0, 1.0, p.y)))
    g.box((0, 1.1, 0), (3.84, 0.16, 1.84), lambda p, n: mix(WOOD_LIGHT, rgb(0xffd890), 0.45) if n.y > 0.5 else mix(WOOD, WOOD_LIGHT, 0.4), bevel=0.04)
    for x in (-1.8, 1.8):
        for z in (-1.2, 1.2):
            g.sweep([(x, 0, z), (x, 2.86, z)], (0, 0, 1), 0.17, 0.17, lambda p: mix(WOOD_DARK, WOOD_LIGHT, smooth(-0.3, 3, p.y)), caps=False)
            if x > 0:
                g.sweep([(-1.8, 2.72, z), (1.8, 2.72, z)], (0, 0, 1), 0.12, 0.12, lambda p: WOOD, caps=False)
    # awning: a low ridge along x, bellied slopes, scalloped hem
    n, W = 6, 4.05
    slope = [(0.0, 3.36), (0.78, 3.0), (1.5, 2.8)]
    for k in range(n):
        a, b, own = -W / 2 + k * W / n, -W / 2 + (k + 1) * W / n, k % 2 == 0
        c, tint = (grey(0.97), 1) if own else (rgb(0xfff2d8), 0)
        for f in (-1, 1):
            for (z0, y0), (z1, y1) in zip(slope, slope[1:]):
                q = [(a, y0, f * z0), (b, y0, f * z0), (b, y1, f * z1), (a, y1, f * z1)]
                nrm = Vector((0, z1 - z0, f * (y0 - y1)))
                g.poly(q, nrm, lambda p: mix(c, tuple(v * 0.72 for v in c), smooth(3.4, 2.75, p.y) * 0.5), 0.14, tint)
                g.poly([(x, y - 0.03, zz) for x, y, zz in q], -nrm, tuple(v * 0.62 for v in c), 0.1, tint)
            for side in (1, -1):
                z = f * (1.5 + 0.008 * side)
                t.poly([(a, 2.81, z), (b, 2.81, z), (b, 2.52, z), (b - 0.17, 2.41, z), (a + 0.17, 2.41, z), (a, 2.52, z)], (0, 0, f * side), lambda p: mix(tuple(v * 0.7 for v in c), c, smooth(2.4, 2.8, p.y) if side > 0 else 0.2), 0.14, tint)
    for s in (-1, 1):   # gable ends
        x = s * (W / 2 - 0.02)
        g.poly([(x, 2.8, -1.5), (x, 2.8, 1.5), (x, 3.0, 0.78), (x, 3.36, 0), (x, 3.0, -0.78)], (s, 0, 0), grey(0.8), 0.12, 1)
        i = x - s * 0.03   # seen from under the awning
        g.poly([(i, 2.8, -1.5), (i, 2.8, 1.5), (i, 3.0, 0.78), (i, 3.36, 0), (i, 3.0, -0.78)], (-s, 0, 0), grey(0.5), 0.1, 1)
        blob(t, (s * 2.05, 3.4, 0), (0.26, 0.26, 0.26), 5, 3, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, k), glow=0.12)
    t.sweep([(0, 3.3, 0), (0, 2.82, 0)], (0, 0, 1), 0.04, 0.04, IRON, caps=False)
    lantern_ball(t, (0, 2.63, 0), (0.36, 0.38, 0.36), 7, 4, 0.85)
    return g, t


TOP = 1.18   # the counter's top


def flask(g, at, r, h, seg, lo, hi):
    """A round bottle of something that glows."""
    at = Vector(at)
    g.lathe([(r * 0.6, 0.0), (r, r * 0.6), (r * 0.34, r * 1.65), (r * 0.3, h)], seg, lambda p, k, a: mix(lo, hi, smooth(0.1, 0.6, k)), glow=0.5, at=at, away=at + Vector((0, r * 0.8, 0)))
    g.lathe([(r * 0.44, h - 0.02), (r * 0.36, h + 0.09), (0.0, h + 0.09)], 5, lambda p, k, a: mix(WOOD, rgb(0xe8bc84), 0.4 + k), at=at, away=at + Vector((0, h, 0)))
    o = Vector((0.45, 0.35, 0.85)).normalized()
    disc(g, at + Vector((0, r * 0.8, 0)) + o * r * 0.98, r * 0.2, o, WHITE, 4, 0.6)


def potions():
    g = Part(0)
    flask(g, (0, TOP, 0), 0.23, 0.56, 7, rgb(0x3a86e0), rgb(0xa8e8ff))
    flask(g, (0.34, TOP, 0.16), 0.16, 0.36, 5, rgb(0x9a4ad8), rgb(0xf0b8ff))
    flask(g, (-0.33, TOP, 0.12), 0.16, 0.4, 5, rgb(0x2a9a8a), rgb(0xa4ffd8))
    return g


def fruits():
    """Peaches from the orchard in a shallow crate."""
    g = Part(0)
    g.box((0, TOP + 0.12, 0), (0.86, 0.24, 0.62), lambda p, n: rgb(0x5a3a2a) if n.y > 0.5 else mix(WOOD, WOOD_LIGHT, 0.4 + 0.6 * smooth(-0.1, 0.12, p.y)), skip=('-y',))
    for x, y, z in ((-0.24, 0.28, 0.12), (0.05, 0.28, 0.14), (0.28, 0.27, -0.02), (-0.1, 0.28, -0.14), (0.02, 0.46, 0.0)):
        blob(g, (x, TOP + y, z), (0.3, 0.28, 0.3), 5, 3, lambda p, k, a: mix(mix(rgb(0xe8506a), rgb(0xff9a72), smooth(0.1, 0.55, k)), rgb(0xffd890), smooth(0.5, 0.95, k)), glow=0.2)
    ribbon(g, [(0.02, TOP + 0.59, 0), (0.12, TOP + 0.66, 0.05), (0.24, TOP + 0.62, 0.08)], 0.11, LEAF_LIGHT, (0, 1, 0.5), 0.1, 0.05)
    return g


def shrooms():
    """A basket of red toadstools."""
    g = Part(0)
    g.lathe([(0.26, 0.0), (0.39, 0.25), (0.0, 0.2)], 8, lambda p, k, a: rgb(0x6a4630) if k > 0.8 else mix(rgb(0x9a6838), rgb(0xe8c07c), smooth(0.0, 0.25, p.y)), at=(0, TOP, 0), away=(0, TOP + 0.1, 0))
    for x, z, h, s in ((-0.13, 0.08, 0.3, 0.36), (0.16, 0.05, 0.36, 0.4), (0.0, -0.16, 0.44, 0.34)):
        at = Vector((x, TOP + h, z))
        g.lathe([(s * 0.2, -0.18), (s * 0.18, 0.02)], 3, lambda p, k, a: CREAM, glow=0.05, at=at, away=at - Vector((0, 0.1, 0)))
        g.lathe([(s * 0.52, -0.02), (s * 0.4, s * 0.32), (0.0, s * 0.46)], 6, lambda p, k, a: mix(rgb(0xb03048), rgb(0xff7a78), smooth(0, s * 0.42, p.y)), glow=0.12, at=at, away=at + Vector((0, s * 0.15, 0)))
        for b in (0.2, 3.3):
            o = Vector((math.sin(b), 1.0, math.cos(b))).normalized()
            disc(g, at + Vector((math.sin(b) * s * 0.3, s * 0.36, math.cos(b) * s * 0.3)) + o * 0.012, s * 0.12, o, rgb(0xfff6e4), 4, 0.12)
    return g


def paperlamp():
    """A paper lantern, centred on its own middle; its colour comes from the game."""
    g = Part(0)
    g.lathe([(0.11, -0.2), (0.235, -0.07), (0.235, 0.07), (0.11, 0.2)], 6, lambda p, k, a: grey(0.8 if k in (0, 1) else 1.0), glow=0.75, tint=1, away=(0, 0, 0))
    g.lathe([(0.13, 0.18), (0.0, 0.29)], 4, lambda p, k, a: mix(GOLD_DARK, GOLD, k), away=(0, 0.2, 0))
    g.lathe([(0.0, -0.38), (0.12, -0.18)], 4, lambda p, k, a: mix(GOLD, GOLD_LIGHT, k), glow=0.1, away=(0, -0.2, 0))
    return g


def rope():
    """The line the paper lanterns hang from: 12 long, starting at the origin, sagging 0.4."""
    g = Part(0)
    tube(g, [(12 * k / 6, 3.58 - math.sin(k / 6 * math.pi) * 0.4, 0) for k in range(7)], [0.045] * 7, 3, lambda p, k: rgb(0xb89484), 0.08)
    return g


def linepost():
    """A post for the lantern line, wound with ribbon."""
    g = Part(0)
    g.lathe([(0.26, 0.0), (0.13, 0.26), (0.11, 3.5)], 6, lambda p, k, a: mix(POST_DARK, POST, smooth(-0.4, 3.4, p.y)), away=(0, 1.7, 0))
    for y in (0.9, 1.7, 2.5):
        r = 0.14
        pts = [(math.sin(a) * r, y + 0.09 * a, math.cos(a) * r) for a in (k / 5 * TAU for k in range(6))]
        for a, b in zip(pts, pts[1:]):
            m = (Vector(a) + Vector(b)) / 2
            g.poly([a, b, (b[0], b[1] + 0.15, b[2]), (a[0], a[1] + 0.15, a[2])], (m.x, 0, m.z), rgb(0xe88aa0), 0.08)
    blob(g, (0, 3.62, 0), (0.34, 0.34, 0.34), 6, 3, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, k), glow=0.15)
    return g


def crates():
    """Two crates, one on the other, with cabbages on top."""
    g, t = Part(0), Part(0)
    def crate(at, w, h, spin, open_=False):
        a, b = len(g.v), len(t.v)
        g.box((0, h / 2, 0), (w, h, w), lambda p, n: rgb(0x5a3a2a) if n.y > 0.5 and open_ else WOOD_LIGHT if n.y > 0.5 else mix(WOOD_DARK, WOOD, 0.35 + 0.5 * smooth(-h / 2, h / 2, p.y)), skip=('-y',))
        for k in range(4):
            m, s = turn(k * math.pi / 2, 'Y'), len(t.v)
            z, e, y0, y1 = w / 2 + 0.035, w / 2 + 0.035, 0.0, h + 0.02
            light = lambda p: mix(WOOD, WOOD_LIGHT, 0.35 + 0.6 * smooth(0, h, p.y))
            b_ = w * 0.13
            for q in (((-e, y0), (e, y0), (e, y0 + b_), (-e, y0 + b_)), ((-e, y1 - b_), (e, y1 - b_), (e, y1), (-e, y1)), ((-e, y0 + b_), (-e + b_, y0 + b_), (-e + b_, y1 - b_), (-e, y1 - b_)), ((e - b_, y0 + b_), (e, y0 + b_), (e, y1 - b_), (e - b_, y1 - b_))):
                t.poly([(x, y, z) for x, y in q], (0, 0, 1), light)
            t.poly([(-e + b_, y0 + b_, z - 0.012), (-e + b_ * 2.3, y0 + b_, z - 0.012), (e - b_, y1 - b_, z - 0.012), (e - b_ * 2.3, y1 - b_, z - 0.012)], (0, 0, 1), lambda p: mix(WOOD, WOOD_LIGHT, 0.25))
            if open_:
                t.poly([(-e, y1, z), (e, y1, z), (e - b_, y1, z - b_), (-e + b_, y1, z - b_)], (0, 1, 0), WOOD_LIGHT)
            t.move(s, m)
        g.move(a, turn(spin, 'Y'), at); t.move(b, turn(spin, 'Y'), at)
    crate((0, 0, 0), 1.4, 1.4, 0)
    crate((0.1, 1.4, -0.1), 0.98, 0.72, 0.28, True)
    for x, z, s, y in ((-0.12, -0.22, 0.5, 2.2), (0.32, -0.05, 0.52, 2.2), (0.04, 0.14, 0.46, 2.18), (0.12, -0.08, 0.44, 2.46)):
        blob(g, (x, y, z), (s, s * 0.84, s), 7, 3, lambda p, k, a: mix(rgb(0x3f8a50), rgb(0xc8f09c), smooth(0.05, 0.95, k) * (1 if round(a / TAU * 7) % 2 else 0.7)))
    return g, t


def barrel():
    """A fat barrel with iron hoops, full to the brim."""
    g, t, seg = Part(0), Part(0), 10
    def staves(p, k, a):
        c = mix(WOOD_DARK, WOOD, smooth(-0.5, 0.9, p.y))
        return mix(c, WOOD_LIGHT, (0.75 if round(a / TAU * seg) % 2 else 0.2) * smooth(-0.3, 1.2, p.y))
    g.lathe([(0.5, 0.0), (0.65, 0.68), (0.54, 1.46), (0.43, 1.4)], seg, staves, away=(0, 0.75, 0))
    t.poly([(math.sin(k / 10 * TAU) * 0.44, 1.36, math.cos(k / 10 * TAU) * 0.44) for k in range(10)], (0, 1, 0), lambda p: mix(rgb(0xf0a03c), rgb(0xffe08a), smooth(-0.4, 0.4, p.x)), 0.25)
    for y, r in ((0.3, 0.59), (1.12, 0.61)):
        t.lathe([(r + 0.01, y - 0.08), (r + 0.01, y + 0.08)], seg, lambda p, k, a: mix(IRON, IRON_LIGHT, 0.2 + k * 0.7), away=(0, y, 0))
    return g, t


def pavilion():
    """Lights on the market's giant mushroom (cap 1.55 times town.py's, 5 up): eight glowing spots."""
    g, S, H = Part(0), 1.55, 5.0
    dome = Part(0)
    prof = curve([(2.86, -0.2), (3.0, -0.08), (3.03, 0.1), (2.9, 0.5), (2.55, 1.0), (1.95, 1.5), (1.15, 1.86), (0.0, 2.02)], 9)
    dome.lathe([(max(0, p.x) * S, p.y * S) for p in prof], 24, lambda p, t, a: WHITE, away=(0, 0.3, 0), at=(0, H, 0))
    skin = dome.surface()
    for k in range(8):   # where the simple version has its lights
        a, r = k * 0.785, 2.4 if k % 2 else 3.4
        p = Vector((math.cos(a) * r, 0, math.sin(a) * r))
        hit, n, _, _ = skin.ray_cast(p + Vector((0, 20, 0)), Vector((0, -1, 0)))
        size = 0.52 if k % 2 else 0.6
        g.patch(skin, hit, n if n.y > 0 else -n, (0, 1, 0.01), (size, size * 0.92), 9, 2, lambda u, v, f: mix(rgb(0xfff8d0), rgb(0xffc860), smooth(0.3, 1, f)), glow=0.7, lift=0.03, puff=0.16, away=(0, H - 3, 0))
    return g


def run():
    pieces = {}
    pieces['moonwell'], pieces['moonwell_trim'], pieces['moonwell_water'] = moonwell()
    pieces['pool_trim'], pieces['pool_water'] = pool()
    for n, make in (('orblamp', orblamp), ('fruit_tree', fruit_tree), ('furnace', furnace), ('anvil', anvil), ('stall', stall), ('crates', crates), ('barrel', barrel)):
        pieces[n], pieces[f'{n}_trim'] = make()
    pieces.update({'glowcaps_trim': glowcaps(), 'mineframe': mineframe(), 'hanglamp_trim': hanglamp(), 'orepile': orepile(), 'potions_trim': potions(), 'fruits_trim': fruits(), 'shrooms_trim': shrooms(),
                   'paperlamp_trim': paperlamp(), 'rope_trim': rope(), 'linepost': linepost(), 'pavilion_trim': pavilion()})
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    made = build('hollow', parts, (0, 80, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'hollow.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    spots = {'moonwell': 0, 'orblamp': 4.5, 'glowcaps': 8, 'fruit_tree': 14, 'pool': 14, 'furnace': 22, 'anvil': 27, 'mineframe': 34, 'hanglamp': 34, 'orepile': 41, 'stall': 45, 'potions': 44, 'fruits': 45, 'shrooms': 46,
             'crates': 49, 'barrel': 51.5, 'linepost': 54, 'rope': 54, 'paperlamp': 53, 'pavilion': 72}
    for n, o in made.items():
        if n != 'root':
            o.location.x = spots[max((s for s in spots if n.startswith(s)), key=len)]
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
