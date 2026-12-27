"""The Wheatfield and Toadstool Creek, all in one file: assets/props/fields.glb.

Windmill (its sails are the Old Mill's blades from square.py), flour sacks, straw bales, chicken coop and hens, farm fence, wheat;
the creek itself, footbridge, mossy rock, frog, reeds, small toadstools, lily pads and stepping stones.
Same rules as town.py: game size, ground at the origin, facing +z, and *trim* pieces throw no shadow.
src/wheatfield.js and src/creek.js place everything. The small toadstools take their cap colour in the game.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, build, export, triangles, TAU
from kit import WOOD, WOOD_DARK, WOOD_LIGHT, STONE, STONE_DARK, STONE_LIGHT, GOLD, GOLD_DARK, GOLD_LIGHT, grey, wood

WHITE, COAL, BLUSH = (1, 1, 1), rgb(0x2a2230), rgb(0xffa6a0)
STRAW_DARK, STRAW, STRAW_LIGHT = rgb(0xa8742c), rgb(0xe9bb48), rgb(0xffe88e)
MOSS_DARK, MOSS, MOSS_LIGHT = rgb(0x47703a), rgb(0x7fae4a), rgb(0xb9dc72)
CREAM, CREAM_DARK = rgb(0xfff0d2), rgb(0xc9a27c)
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


def blob(part, at, size, seg, rings, paint, spin=None, glow=0.0, bend=None):
    """A ball, turned where it stands."""
    start = len(part.v)
    part.ball((0, 0, 0), size, seg, rings, paint, glow, bend=bend)
    return part.move(start, spin or Matrix.Identity(3), at)


def straw(part, at, d, w=0.03, up=(0, 1, 0), c=STRAW):
    """One loose straw, a thin sliver."""
    at, d, up = Vector(at), Vector(d), Vector(up).normalized()
    s = d.cross(up).normalized() * w
    ids = [part._vert(q, k, 0, 0) for q, k in ((at - s, mix(STRAW_DARK, c, 0.6)), (at + s, c), (at + d, STRAW_LIGHT))]
    for i in ids:
        part.n[i] = up
    part._faces([ids], at + d / 3 - up)


# ---------- windmill ----------
def shingle(part, corners, look, normal):
    """Six corners from the top edge down: a tile with a rounded lower end."""
    ids = [part._vert(p, c, 0, 0) for p, c in zip(corners, look)]
    for i in ids:
        part.n[i] = Vector(normal).normalized()
    part._faces([[ids[0], ids[j], ids[j + 1]] for j in range(1, 5)], sum(map(Vector, corners), Vector()) / 6 - Vector(normal))


TILE = ((0, 0, 0.02, 0.62), (1, 0, 0.02, 0.62), (1, 0.7, 0.06, 0.98), (0.74, 1, 0.09, 1.2), (0.26, 1, 0.09, 1.2), (0, 0.7, 0.06, 0.98))


def windmill():
    """Fieldstones below, cream plaster above, and a crooked straw-brown hat. The sails turn round (0, 6.2, 2.9)."""
    g, t, rnd, seg = Part(0), Part(0), random.Random(12), 12
    R = lambda y: 2.46 - 0.075 * y - 0.05 * math.sin(y / 3.5 * math.pi)
    joint = mix(STONE_DARK, rgb(0x4a4048), 0.45)
    g.lathe([(R(y) - 0.05, y) for y in (0, 1.8, 3.6)], seg, lambda p, k, a: joint, away=(0, 1.8, 0))
    y0 = 0.02
    for row, h in enumerate((0.85, 0.75, 0.7, 0.64, 0.58)):   # courses of plump fieldstones
        n = 11
        for k in range(n):
            a0, a1 = (k + 0.035 + row * 0.5) / n * TAU, (k + 0.965 + row * 0.5) / n * TAU
            if abs(((a0 + a1) / 2 + math.pi) % TAU - math.pi) < 0.2 and row < 2:   # the door goes here
                continue
            tone = rnd.uniform(-0.15, 0.3)
            warm = mix(STONE, rgb(0xd0ab72), rnd.uniform(0.45, 0.9))
            lo, hi = mix(rgb(0x7c6660), warm, 0.5 + tone), mix(warm, rgb(0xf0dcb4), 0.4 + tone)
            pts, mid = [], (a0 + a1) / 2
            for u, v in ((0.05, 0.04), (0.9, 0.03), (1, 0.3), (0.95, 0.94), (0.12, 0.97), (0, 0.72)):
                a, y = a0 + (a1 - a0) * u, y0 + h * v + rnd.uniform(-0.02, 0.02)
                pts.append(Vector((math.sin(a) * (R(y) + 0.05), y, math.cos(a) * (R(y) + 0.05))))
            start, out = len(t.v), Vector((math.sin(mid), 0.05, math.cos(mid)))
            t.poly(pts, out, lambda p: mix(lo, hi, smooth(y0, y0 + h, p.y)))
            c = sum(pts, Vector()) / 6
            for i in range(start, len(t.v)):
                t.n[i] = (out + (t.v[i] - c).normalized() * 0.5).normalized()
        y0 += h
    # plaster storey on a wooden ring
    ring = lambda y, h, r0, r1: t.lathe([(r0, y - h / 2), (r1, y - h / 2), (r1, y + h / 2), (r0, y + h / 2)], seg, lambda p, k, a: mix(WOOD_DARK, WOOD_LIGHT, 0.15 + 0.7 * smooth(-h / 2, h / 2, p.y - y)), away=(0, y, 0))
    ring(3.62, 0.3, 1.9, 2.44)
    Q = lambda y: 2.12 - 0.07 * (y - 3.6)
    g.lathe([(Q(y), y) for y in (3.6, 4.6, 5.7, 6.75)], seg, lambda p, k, a: mix(mix(CREAM_DARK, CREAM, smooth(3.6, 4.7, p.y)), rgb(0xb0806e), smooth(5.6, 6.7, p.y) * 0.75), glow=0.04, away=(0, 5, 0))
    for k in range(6):
        a = (k + 0.5) / 6 * TAU
        o = Vector((math.sin(a), 0, math.cos(a)))
        t.sweep([o * (Q(3.7) + 0.02) + Vector((0, 3.7, 0)), o * (Q(6.7) + 0.02) + Vector((0, 6.7, 0))], (o.z, 0, -o.x), 0.22, 0.2, lambda p: mix(WOOD_DARK, WOOD, smooth(3.4, 5.5, p.y)), caps=False)
    for a, y in ((0, 4.95), (math.pi, 5.0), (math.pi / 2, 4.95), (-math.pi / 2, 4.95)):   # round windows, lit from inside
        start, r = len(g.v), Q(y) * 0.99
        disc(g, (0, y, r + 0.03), 0.4, (0, 0, 1), rgb(0xffcf62), 9, 0.45)
        g.poly([(-0.2, y - 0.2, r + 0.035), (0.05, y - 0.32, r + 0.035), (0.24, y + 0.1, r + 0.035), (-0.02, y + 0.26, r + 0.035)], (0, 0, 1), rgb(0xfff2b0), 0.6)
        rim = [[g._vert((math.sin(k / 9 * TAU) * q, y + math.cos(k / 9 * TAU) * q, r + z), mix(WOOD_DARK, WOOD_LIGHT, 0.55 + 0.4 * math.cos(k / 9 * TAU)), 0, 0) for k in range(9)] for q, z in ((0.54, -0.12), (0.52, 0.12), (0.38, 0.12))]
        for i, j in zip(rim, rim[1:]):
            g._faces(rows_of(i, j, 9), (0, y, r - 0.5))
        for w, h in ((0.05, 0.74), (0.74, 0.05)):
            g.poly([(-w / 2, y - h / 2, r + 0.06), (w / 2, y - h / 2, r + 0.06), (w / 2, y + h / 2, r + 0.06), (-w / 2, y + h / 2, r + 0.06)], (0, 0, 1), WOOD)
        g.move(start, turn(a, 'Y'))
    # arched door
    out = [(-0.56, 0), (-0.56, 1.25), (-0.4, 1.62), (0, 1.8), (0.4, 1.62), (0.56, 1.25), (0.56, 0)]
    for k in range(4):
        x0, x1 = -0.56 + k * 0.28, -0.56 + (k + 1) * 0.28
        top = lambda x: 1.25 + 0.55 * math.sqrt(max(0, 1 - (x / 0.57) ** 2))
        c = mix(WOOD, WOOD_LIGHT, (0.1, 0.45, 0.25, 0.6)[k])
        t.poly([(x0 + 0.012, 0.05, 2.52), (x1 - 0.012, 0.05, 2.52), (x1 - 0.012, top(x1), 2.52), (x0 + 0.012, top(x0), 2.52)], (0, 0, 1), lambda p: mix(mix(WOOD_DARK, c, 0.4), c, smooth(0, 1.2, p.y)))
    for y in (0.5, 1.2):
        t.poly([(-0.52, y - 0.05, 2.535), (0.2, y - 0.03, 2.535), (0.2, y + 0.03, 2.535), (-0.52, y + 0.05, 2.535)], (0, 0, 1), rgb(0x55506a))
    disc(t, (0.36, 0.9, 2.56), 0.07, (0, 0, 1), GOLD_LIGHT, 6)
    frame = [[t._vert((x * f, y * h, z), mix(STONE_DARK, STONE_LIGHT, smooth(-0.6, 1.8, y)), 0, 0) for x, y in out] for f, h, z in ((1.42, 1.14, 2.1), (1.4, 1.13, 2.64), (1.0, 1.0, 2.64), (0.98, 0.99, 2.45))]
    t._faces([[a[i], a[i + 1], b[i + 1], b[i]] for a, b in zip(frame[:2], frame[1:3]) for i in range(6)], (0, 0.8, 1.5))
    t._faces([[frame[2][i], frame[2][i + 1], frame[3][i + 1], frame[3][i]] for i in range(6)], (0, 0.8, 9))
    t.box((0, 0.08, 2.75), (1.5, 0.16, 0.55), lambda p, n: STONE_LIGHT if n.y > 0.5 else STONE_DARK, skip=('-y', '-z'))
    # beam that carries the sails
    g.box((0, 6.2, 2.2), (0.55, 0.55, 1.15), wood(0.55), bevel=0.07, skip=('-z',))
    # the hat: rows of round shingles down a swooping line
    line = curve([(0.0, 9.15, 0), (0.4, 8.45, 0), (1.1, 7.65, 0), (1.9, 6.98, 0), (2.62, 6.62, 0)], 25)
    def on(v, lift=0.0):
        k = max(0, min(1, v)) * 24
        i = min(23, int(k))
        d = (line[i + 1] - line[i]).normalized()
        p = line[i].lerp(line[i + 1], k - i) + Vector((-d.y, d.x, 0)) * lift
        return p.x, p.y
    rust = rgb(0x9c4a30)
    g.lathe([on(v) for v in (0, 0.35, 0.65, 1)] + [(2.58, 6.52), (1.8, 6.62)], seg, lambda p, k, a: mix(rgb(0x5a2a22), rust, 0.3) if k < 0.7 else WOOD_DARK, away=(0, 7.2, 0))
    v0 = 0.0
    for row, (v1, n) in enumerate(((0.22, 5), (0.48, 8), (0.74, 11), (1.0, 14))):
        a0, v = max(0, v0 - 0.04), v1 + 0.02
        for k in range(n):
            tone, pts, look = rnd.uniform(0.82, 1.1), [], []
            for u, dv, lift, c in TILE:
                a = (k + u + row * 0.5) / n * TAU
                r, y = on(a0 + (v - a0) * dv, lift)
                r /= math.cos(math.pi / n) if u in (0, 1) else 1
                pts.append(Vector((math.sin(a) * r, y, math.cos(a) * r)))
                look.append(tuple(min(1, x * c * tone) for x in rust))
            (r, y), (r2, y2), a = on((v0 + v1) / 2), on((v0 + v1) / 2 + 0.05), (k + 0.5 + row * 0.5) / n * TAU
            shingle(t, pts, look, (math.sin(a) * (y - y2), r2 - r, math.cos(a) * (y - y2)))
        v0 = v1
    t.lathe([(0.17, 8.92), (0.09, 9.05), (0.2, 9.2), (0.0, 9.45)], 6, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, smooth(8.95, 9.35, p.y)), away=(0, 9.1, 0))
    return g, t


# ---------- flour sacks ----------
def sack(g, t, at, size, spin, lean=0.0, axis='X', label=False):
    """A plump sack, tied with a cord under its frilly neck."""
    lo, main, light = rgb(0xb08d6a), rgb(0xf0dfbc), rgb(0xfffaea)
    prof = [(0.4, 0.0), (0.53, 0.2), (0.52, 0.48), (0.36, 0.74), (0.13, 0.86), (0.25, 1.06), (0.0, 1.0)]
    def bend(p):   # corners at the foot, folds towards the neck
        a, r = math.atan2(p.x, p.z), math.hypot(p.x, p.z)
        f = 1 + 0.07 * math.cos(4 * a) * smooth(0.7, 0.1, p.y) + 0.12 * math.cos(5 * a) * smooth(0.6, 0.9, p.y)
        return Vector((p.x * f, p.y, p.z * f * 0.88))
    paint = lambda p, k, a: mix(rgb(0x9a7657), mix(mix(lo, main, smooth(-0.1, 0.4, p.y)), light, smooth(0.35, 0.8, p.y) * 0.8), 1 if abs(p.y - 0.86) > 0.05 else 0.3) if k < 0.99 else lo
    one = Part(0).lathe(prof, 9, paint, bend=bend, away=(0, 0.4, 0))
    more = Part(0)
    more.lathe([(0.15, 0.81), (0.2, 0.86), (0.15, 0.91)], 5, lambda p, k, a: rgb(0xb8433a) if k > 0.3 else rgb(0x7c2a30), away=(0, 0.86, 0))
    if label:   # a red patch with an ear of wheat
        skin = one.surface()
        patch = lambda x, y, sx, sy, c, seg, spin=0, lift=0.015: more.patch(skin, (x, y, 0), (0, 0.1, 1), (0, 1, 0), (sx, sy), seg, 1, lambda u, v, f: c, lift=lift, turn=spin, away=(0, 0.4, 0))
        patch(0, 0.36, 0.23, 0.21, rgb(0xc2453a), 8)
        for x, y, a in ((0, 0.47, math.pi / 2), (-0.06, 0.4, 2.2), (0.06, 0.4, 0.94), (-0.06, 0.31, 2.2), (0.06, 0.31, 0.94)):
            patch(x, y, 0.06, 0.03, rgb(0xffdf7c), 4, a, 0.03)
    m = turn(spin, 'Y') @ turn(lean, axis)
    for src, dst in ((one, g), (more, t)):
        for i in range(len(src.v)):
            src.v[i] = m @ (src.v[i] * size) + Vector(at)
            if i in src.n:
                src.n[i] = m @ src.n[i]
        join(dst, src)


def sacks():
    g, t = Part(0), Part(0)
    sack(g, t, (-0.46, 0, 0.38), 0.98, -0.25, label=True)
    sack(g, t, (0.5, 0, 0.34), 0.92, 0.35, 0.04)
    sack(g, t, (-0.42, 0, -0.46), 0.95, 2.6)
    sack(g, t, (0.5, 0, -0.42), 0.98, 1.2)
    sack(g, t, (0.02, 0.72, 0.0), 1.12, 0.1, label=True)
    t.lathe([(0.34, 0.0), (0.0, 0.07)], 7, lambda p, k, a: mix(rgb(0xe8d8b8), WHITE, k), at=(0.12, 0, 0.98), away=(0.1, -1, 0.98))   # a little spilt flour
    return g, t


# ---------- straw bales ----------
def bales():
    """Two square bales, the top one set down a little askew."""
    g, t, rnd = Part(0), Part(0), random.Random(3)
    lo, main, light = rgb(0xb07c2e), rgb(0xe2b040), rgb(0xffe486)
    for y, x, spin in ((0.53, 0, 0.0), (1.57, 0.12, 0.16)):
        m, w, h, d = turn(spin, 'Y'), 0.86, 0.53, 0.62
        paint = lambda p, n: light if n.y > 0.5 else mix(lo, mix(main, light, 0.15 if n.z else 0), smooth(-h, h, p.y) * 0.8 + 0.2)
        g.box((x, y, 0), (w * 2, h * 2, d * 2), paint, bevel=0.13, turn=m)
        for b in (-0.42, 0.42):   # two cords, biting in a little
            o = lambda a, u, v: Vector((x, y, 0)) + m @ Vector((b + a, u, v))
            path = [(-h, d - 0.1), (-h + 0.13, d), (h - 0.13, d), (h, d - 0.13), (h, 0.13 - d), (h - 0.13, -d), (-h + 0.13, -d), (-h, 0.1 - d)]
            for (u0, v0), (u1, v1) in zip(path, path[1:]):
                n = m @ Vector((0, v0 - v1, u1 - u0)).normalized()
                n = n if n.dot(m @ Vector((0, u0 + u1, v0 + v1))) > 0 else -n
                pts = [o(-0.035, u0, v0), o(0.035, u0, v0), o(0.035, u1, v1), o(-0.035, u1, v1)]
                t.poly([p + n * 0.012 for p in pts], n, lambda p: mix(rgb(0x7c4a28), rgb(0xb67c44), smooth(-h, h, p.y - y)))
        for k in range(20):   # painted straws on the sides and the top
            face = k % 5
            u, v = rnd.uniform(-0.66, 0.66), rnd.uniform(-0.34, 0.36)
            n = Vector(((0, 0, 1), (0, 0, -1), (0, 1, 0), (1, 0, 0), (-1, 0, 0))[face])
            at = Vector((u, v, 0)) + n * (d + 0.01) if face < 2 else Vector((u, h + 0.01, v)) if face == 2 else Vector((0, v, u * 0.6)) + n * (w + 0.01)
            along = Vector((1, rnd.uniform(-0.2, 0.2), 0)) if face < 2 else Vector((1, 0, rnd.uniform(-0.2, 0.2))) if face == 2 else Vector((0, rnd.uniform(-0.2, 0.2), 1))
            straw(t, m @ at + Vector((x, y, 0)), m @ along * rnd.choice((-0.34, 0.3)), 0.022, m @ n, mix(lo, main, 0.2) if k % 2 else light)
        for k in range(7):   # and some that stick out
            s = rnd.choice((-1, 1))
            straw(t, m @ Vector((s * w * 0.97, rnd.uniform(-0.3, 0.45), rnd.uniform(-0.5, 0.5))) + Vector((x, y, 0)), m @ Vector((s * 0.2, rnd.uniform(-0.05, 0.14), rnd.uniform(-0.1, 0.1))), 0.03, m @ Vector((0, 1, 0.8 if k % 2 else -0.8)))
    for x, z, dx, dz in ((0.9, 0.5, 0.3, 0.1), (-0.8, 0.66, -0.1, 0.28), (0.2, 0.7, 0.14, 0.26), (-0.95, -0.3, -0.3, 0.06), (0.4, -0.7, 0.1, -0.28)):
        straw(t, (x, 0.02, z), (dx, 0.01, dz))
    return g, t


# ---------- chicken coop ----------
def coop():
    """A red plank coop with cream trim, a ramp and a nest box; the hens live here."""
    g, t, rnd = Part(0), Part(0), random.Random(21)
    red, deep, rose = rgb(0xb5432f), rgb(0x6e2428), rgb(0xe07a55)
    line = curve([(0.0, 2.92, 0), (0.55, 2.55, 0), (1.15, 2.15, 0), (1.95, 1.82, 0)], 13)
    def roof(v, lift=0.0):
        k = max(0, min(1, v)) * 12
        i = min(11, int(k))
        d = (line[i + 1] - line[i]).normalized()
        p = line[i].lerp(line[i + 1], k - i) + Vector((-d.y, d.x, 0)) * lift
        return p.x, p.y
    under = lambda x: next((a.y + (b.y - a.y) * (abs(x) - a.x) / (b.x - a.x) for a, b in zip(line, line[1:]) if a.x <= abs(x) <= b.x), 1.8) - 0.04
    g.box((0, 1.2, 0), (3.02, 1.7, 2.22), deep, skip=('+y',))   # behind the planks; it throws the shadow
    for f in (-1, 1):   # planks of the gable ends
        xs = [-1.56, -1.2, -0.79, -0.4, 0.02, 0.41, 0.8, 1.19, 1.56]
        for a, b in zip(xs, xs[1:]):
            tone, z = rnd.uniform(-0.12, 0.2), f * 1.16
            c0, c1 = mix(deep, red, 0.55 + tone), mix(red, rose, 0.25 + tone)
            t.poly([(a + 0.015, 0.33, z), (b - 0.015, 0.33, z), (b - 0.015, under(b), z), ((a + b) / 2, under((a + b) / 2), z), (a + 0.015, under(a), z)], (0, 0, f), lambda p: mix(c0, c1, smooth(0.3, 1.7, p.y) * (1 - 0.6 * smooth(1.7, 2.7, p.y))))
    for f in (-1, 1):
        for k in range(6):
            a, b = -1.16 + k * 0.387, -1.16 + (k + 1) * 0.387
            tone = rnd.uniform(-0.12, 0.2)
            c0, c1 = mix(deep, red, 0.5 + tone), mix(red, rose, 0.15 + tone)
            t.poly([(f * 1.56, 0.33, a + 0.015), (f * 1.56, 0.33, b - 0.015), (f * 1.56, 1.98, b - 0.015), (f * 1.56, 1.98, a + 0.015)], (f, 0, 0), lambda p: mix(c0, c1, smooth(0.3, 1.5, p.y) * (1 - 0.7 * smooth(1.5, 1.95, p.y))))
    trim = lambda p, n: mix(CREAM_DARK, CREAM, 0.95 if n.y > 0.5 else 0.45 + 0.4 * smooth(-0.8, 0.8, p.y))
    for x in (-1, 1):
        for z in (-1, 1):
            t.box((x * 1.52, 1.12, z * 1.12), (0.2, 1.68, 0.2), trim, skip=('+y', '-y'))
            g.lathe([(0.17, 0.0), (0.13, 0.36)], 5, lambda p, k, a: mix(WOOD_DARK, WOOD, k), at=(x * 1.36, 0, z * 0.98), away=(x * 1.36, 0.2, z * 0.98))
    for z in (-1, 1):
        t.box((0, 0.36, z * 1.18), (3.2, 0.15, 0.12), trim, skip=('-z' if z > 0 else '+z', '-y'))
    # roof: a curved slab with round shingles on it
    brown = rgb(0x8a4a34)
    vs = (0, 0.35, 0.68, 1)
    for s in (-1, 1):
        for z in (-1, 1):   # the slab's gable edges
            g._faces([[g._vert((s * roof(a)[0], roof(a)[1], z * 1.5), WOOD_LIGHT, 0, 0), g._vert((s * roof(b)[0], roof(b)[1], z * 1.5), WOOD_LIGHT, 0, 0), g._vert((s * roof(b)[0], roof(b)[1] - 0.16, z * 1.5), WOOD, 0, 0), g._vert((s * roof(a)[0], roof(a)[1] - 0.16, z * 1.5), WOOD, 0, 0)] for a, b in zip(vs, vs[1:])], (0, 2, 0))
        for low, c in ((0, mix(rgb(0x4e2620), brown, 0.35)), (0.16, WOOD_DARK)):
            ids = [[g._vert((s * roof(v)[0], roof(v)[1] - low, z), c, 0, 0) for z in (-1.5, 1.5)] for v in vs]
            g._faces([[a[0], a[1], b[1], b[0]] for a, b in zip(ids, ids[1:])], (s * 0.6, -5 if not low else 9, 0))
        x, y = roof(1)
        g.poly([(s * x, y, -1.5), (s * x, y, 1.5), (s * x, y - 0.16, 1.5), (s * x, y - 0.16, -1.5)], (s, 0, 0), WOOD)
        v0 = 0.0
        for row, v1 in enumerate((0.36, 0.69, 1.02)):
            n = 6
            for k in range(-(row % 2), n):
                tone, pts, look = rnd.uniform(0.85, 1.14), [], []
                for u, dv, lift, c in TILE:
                    z = max(-1.55, min(1.55, -1.55 + (k + u + (row % 2) * 0.5) * 3.1 / n))
                    v = max(0, v0 - 0.05) + (v1 - max(0, v0 - 0.05)) * dv
                    x, y = roof(v, lift)
                    if v > 1:
                        x += (v - 1) * 1.7
                    pts.append(Vector((s * x, y, z)))
                    look.append(tuple(min(1, q * c * tone) for q in brown))
                shingle(t, pts, look, (s * 0.55, 1, 0))
            v0 = v1
    g.sweep([(0, 2.94, -1.66), (0, 2.9, 0), (0, 2.94, 1.66)], (1, 0, 0), 0.24, 0.17, lambda p: mix(WOOD, WOOD_LIGHT, 0.75))
    # arched doorway with straw on the sill
    arch = lambda w, h, z: [(-w, 0.42, z), (w, 0.42, z)] + [(math.cos(k / 5 * math.pi) * w, h - w + math.sin(k / 5 * math.pi) * w, z) for k in range(6)]
    t.poly(arch(0.56, 1.72, 1.19), (0, 0, 1), lambda p: mix(CREAM_DARK, CREAM, smooth(0.2, 1.4, p.y)))
    t.poly(arch(0.42, 1.55, 1.205), (0, 0, 1), lambda p: mix(rgb(0x6b3b28), rgb(0x2e1c22), smooth(0.4, 1.1, p.y)))
    for x, d in ((-0.3, (-0.14, 0.12, 0.16)), (-0.12, (0.05, 0.16, 0.14)), (0.08, (-0.1, 0.1, 0.2)), (0.24, (0.14, 0.15, 0.12)), (0.34, (0.1, 0.02, 0.2)), (-0.2, (-0.05, 0.02, 0.24))):
        straw(t, (x, 0.45, 1.2), d, 0.045, (0, 1, 0.6))
    # a heart in the gable
    heart = [(0, 2.0), (0.17, 2.19), (0.16, 2.32), (0.07, 2.36), (0, 2.29), (-0.07, 2.36), (-0.16, 2.32), (-0.17, 2.19)]
    for f in (-1, 1):
        t.poly([(x, y, f * 1.185) for x, y in heart], (0, 0, f), WHITE)
    # ramp with slats
    ramp = turn(0.31, 'X')
    g.box((0, 0.24, 1.72), (0.86, 0.09, 1.16), wood(0.1), turn=ramp, skip=('-y',))
    for k in range(4):
        z = -0.42 + k * 0.28
        t.box(Vector((0, 0.24, 1.72)) + ramp @ Vector((0, 0.065, z)), (0.76, 0.05, 0.08), lambda p, n: WOOD_LIGHT if n.y > 0.5 else WOOD, turn=ramp, skip=('-y', '-x', '+x', '-z'))
    # nest box on the side, its lid ajar, two eggs in the straw
    g.box((1.86, 0.78, -0.1), (0.62, 0.56, 1.3), lambda p, n: STRAW if n.y > 0.5 else mix(deep, red, 0.5 + 0.8 * (p.y + 0.28)), skip=('-x',))
    for z in (-0.76, 0.56):
        t.box((1.87, 0.8, z), (0.7, 0.62, 0.09), trim, skip=('-y', '-x'))
    t.box((2.18, 1.02, -0.1), (0.09, 0.18, 1.3), trim, skip=('-y', '-z', '+z'))
    for x, z, a in ((1.86, -0.3, 0.3), (1.9, 0.1, -0.4)):
        blob(t, (x, 1.16, z), (0.26, 0.34, 0.26), 6, 4, lambda p, k, b: mix(rgb(0xd9a98a), rgb(0xfff1e0), smooth(0.2, 0.9, k)), turn(a, 'X') @ turn(0.3, 'Z'))
    for x, z, d in ((2.05, -0.5, (0.18, 0.12, 0.05)), (2.08, 0.3, (0.16, 0.1, -0.1)), (1.7, 0.4, (0, 0.14, 0.1)), (2.05, -0.1, (0.2, 0.08, 0.06)), (1.75, -0.6, (0.02, 0.16, -0.06))):
        straw(t, (x, 1.06, z), d, 0.04, (0.4, 1, 0.2))
    return g, t


# ---------- hen ----------
def hen():
    """Round, snowy and rather pleased with herself."""
    g, t = Part(0), Part(0)
    dusk, snow = rgb(0xc3a9b4), rgb(0xfffaf0)
    paint = lambda lo, hi: lambda p, k, a: mix(dusk, snow, smooth(lo, hi, k))
    def pear(p):   # a high tail end and a full breast
        z = p.z
        return Vector((p.x * (1 - 0.25 * smooth(0.0, -0.45, z)), p.y + 0.2 * smooth(-0.05, -0.45, z) + 0.05 * smooth(0.1, 0.4, z), z))
    body = Part(0).ball((0, 0.49, -0.04), (0.8, 0.64, 0.92), 10, 6, paint(-0.05, 0.62), glow=0.08, bend=pear)
    head = Part(0).ball((0, 0.93, 0.26), (0.56, 0.56, 0.52), 10, 7, paint(-1.2, 0.35), glow=0.08)
    join(g, body); join(g, head)
    for k, (x, y, a) in enumerate(((0, 0.94, 0.0), (0.12, 0.87, 0.35), (-0.12, 0.87, -0.35))):   # tail feathers
        blob(g, (x, y, -0.5), (0.17, 0.42, 0.12), 5, 3, lambda p, k, b: mix(rgb(0xd8c3c4), snow, smooth(0.1, 0.7, k)), turn(-a, 'Z') @ turn(-0.5, 'X'), glow=0.07)
    for s in (-1, 1):   # wings, folded back to a point
        fold = lambda p: Vector((p.x, p.y * (1 - 0.72 * smooth(0.12, -0.34, p.z)) + 0.1 * smooth(0.0, -0.34, p.z), p.z))
        blob(t, (s * 0.38, 0.54, -0.1), (0.13, 0.36, 0.66), 8, 5, lambda p, k, b: mix(rgb(0xc4a9b6), snow, smooth(-0.14, 0.08, p.y + 0.12 * p.z)), turn(s * 0.14, 'Z'), glow=0.06, bend=fold)
        t.lathe([(0.032, 0.0), (0.032, 0.26)], 4, lambda p, k, a: mix(rgb(0xd87a22), rgb(0xffb23e), k), at=(s * 0.14, 0, 0.02), away=(s * 0.14, 0.1, 0.02), glow=0.05)
        for a in (-0.55, 0.0, 0.55, math.pi):   # toes
            d = Vector((math.sin(a), 0, math.cos(a)))
            side = Vector((d.z, 0, -d.x)) * 0.034
            at, n = Vector((s * 0.14, 0.03, 0.02)), 0.17 if a < 3 else 0.09
            t.poly([at - side, at + side, at + d * n + Vector((0, -0.015, 0))], (0, 1, 0), rgb(0xffa836), 0.05)
    red, wine = rgb(0xe8453c), rgb(0xa82834)
    for y, z, r in ((1.2, 0.36, 0.13), (1.245, 0.25, 0.17), (1.19, 0.13, 0.13)):   # comb
        blob(g, (0, y, z), (0.08, r * 1.25, r), 5, 3, lambda p, k, a: mix(wine, red, smooth(0.1, 0.6, k)), glow=0.08)
    skin = head.surface()
    face = lambda x, y, size, c, seg=7, glow=0.0, lift=0.01, puff=0.0: t.patch(skin, (x, y, 0.26), (x * 0.45, (y - 0.93) * 0.7, 0.26), (0, 1, 0), size, seg, 1, lambda u, v, f: c, glow=glow, lift=lift, puff=puff, away=(0, 0.93, 0.26))
    for s in (-1, 1):
        face(s * 0.13, 0.98, (0.044, 0.062), COAL, 8, puff=0.018)
        face(s * 0.13 + 0.014, 1.005, (0.019, 0.022), WHITE, 5, 0.4, lift=0.03)
        face(s * 0.195, 0.885, (0.046, 0.032), BLUSH, 6, 0.12)
    start = len(t.v)   # beak
    t.lathe([(0.075, 0.0), (0.06, 0.07), (0.0, 0.16)], 5, lambda p, k, a: mix(rgb(0xe07c20), rgb(0xffc34a), smooth(-0.5, 0.8, -math.cos(a))), glow=0.08, squash=(1, 0.75), away=(0, 0.05, 0))
    t.move(start, turn(math.pi / 2 + 0.12, 'X'), (0, 0.92, 0.495))
    for s in (-1, 1):   # wattles
        blob(t, (s * 0.034, 0.815, 0.5), (0.07, 0.12, 0.06), 5, 3, lambda p, k, a: mix(wine, red, 0.4 + 0.6 * k), glow=0.08)
    return g, t


# ---------- farm fence: a post every 2 units, two rails between ----------
def fence_post():
    g = Part(0)
    g.box((0, 0.64, 0), (0.25, 1.28, 0.25), lambda p, n: mix(WOOD_DARK, WOOD, smooth(-0.75, 0.6, p.y)), skip=('-y', '+y'), top=0.86)
    ids = [g._vert((x * 0.1075, 1.28, z * 0.1075), WOOD, 0, 0) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    tip = g._vert((0.01, 1.4, 0), WOOD_LIGHT, 0, 0)
    g._faces([[ids[k], ids[(k + 1) % 4], tip] for k in range(4)], (0, 1, 0))
    return g


def fence_rail():
    """From one post to the next, along x."""
    g = Part(0)
    for y, a, b in ((0.52, 0.02, -0.03), (0.98, -0.03, 0.03)):
        g.sweep([(0, y + a, 0.03), (1, y - 0.035, 0.03), (2, y + b, 0.03)], (0, 0, 1), 0.09, 0.17, lambda p: mix(WOOD, WOOD_LIGHT, 0.75 if p.y > y else 0.05), caps=False)
    return g


# ---------- wheat ----------
def wheat():
    """One clump: three heavy, plaited ears. Hundreds are drawn, so every triangle counts."""
    g = Part(0)
    lo, husk, main, light = rgb(0xc47e26), rgb(0xd89a30), rgb(0xf2b83c), rgb(0xffe488)
    for lean, spin, r0, h in ((0.17, 0.3, 0.09, 1.0), (0.22, 2.4, 0.11, 0.84), (0.1, 4.5, 0.1, 1.1)):   # each leans away from the middle
        d = Vector((math.sin(spin), 0, math.cos(spin)))
        on = lambda t: d * (r0 + lean * t ** 2.2) + Vector((0, t * h, 0))
        foot = [g._vert(d * r0 + Vector((math.sin(k / 3 * TAU), 0, math.cos(k / 3 * TAU))) * 0.03, rgb(0x968a38), 0.03, 0) for k in range(3)]
        g._faces(rows_of(foot, [g._vert(on(0.86), rgb(0xe0b040), 0.03, 0)], 3), (d * r0).lerp(on(0.86), 0.33))
        rings = []
        for i, (t, r) in enumerate(((0.8, 0.045), (0.93, 0.088), (1.07, 0.092), (1.2, 0.066))):
            out = [Vector((math.sin(a), 0, math.cos(a))) for a in ((k + i * 0.5) / 3 * TAU + spin for k in range(3))]
            rings.append([(on(t) + o * r, o) for o in out])
        rings.append([(on(1.4), d)])
        for i, (a, b) in enumerate(zip(rings, rings[1:])):   # a twisted band of grains, each dark at its foot and light at its tip
            mid = sum((q for q, _ in a + b), Vector()) / len(a + b)
            for k in range(3):
                m = (k + 1) % 3
                for corners, c in (((a[k], a[m], b[k % len(b)]), (lo, main, light)), ((b[k], b[m], a[m]), (light, main, husk)) if len(b) == 3 else (None, None)):
                    if corners:
                        n = (sum((o for _, o in corners), Vector()) + Vector((0, 1.6, 0))).normalized()
                        ids = [g._vert(q, w, 0.06, 0) for (q, _), w in zip(corners, c)]
                        for v in ids:
                            g.n[v] = n
                        g._faces([ids], mid)
    return g


# ---------- the creek: straight stretches 4 long along z, which the game pulls to about 5, a bend, and an end ----------
BANK = ((2.1, 0.0, rgb(0x566a38), 0.0), (1.74, 0.13, rgb(0x82a24a), 0.0), (1.5, 0.03, rgb(0x8a6a44), 0.0))
FOAM = ((1.56, 0.095, rgb(0xe8fbff), 0.0), (1.36, 0.095, rgb(0xa9e2f2), 0.0))
WET = ((1.64, rgb(0x9fe0f0)), (1.15, rgb(0x5cbcdc)), (0.0, rgb(0x3a97c8)))
LEVEL = 0.085


def pebbles(t, spots, seed):
    rnd = random.Random(seed)
    for x, z, r in spots:
        c = mix(rgb(0x8d8894), rgb(0xc4b49c), rnd.random())
        start = len(t.v)
        t.lathe([(r, 0.0), (r * 0.8, r * 0.6), (0.0, r * 0.85)], 4, lambda p, k, a: mix(mix(STONE_DARK, c, 0.4), mix(c, WHITE, 0.35), k), squash=(1.2, 0.9), away=(0, 0, 0))
        t.move(start, turn(rnd.uniform(0, 6), 'Y'), (x, 0.05, z))


def creek():
    t, w, n = Part(0), Part(0), 4
    for s in (-1, 1):
        wave = lambda u: 0.13 * math.sin(u * TAU + (0.6 if s > 0 else 2.4)) - 0.13 * math.sin(0.6 if s > 0 else 2.4)
        for rows in (BANK, FOAM):
            ids = [[t._vert((s * (r + wave(k / n) * (0.6 if i == 0 else 1)), y, k / n * 4 - 2), c, gl, 0) for k in range(n + 1)] for i, (r, y, c, gl) in enumerate(rows)]
            t._faces([[a[k], a[k + 1], b[k + 1], b[k]] for a, b in zip(ids, ids[1:]) for k in range(n)], (s * 1.7, -9, 0))
    for i, p in enumerate(t.v):   # stretches must meet without a crease
        if abs(p.z) > 1.99:
            t.n[i] = Vector(((0.5 if abs(p.x) > 1.9 else -0.5 if 0.02 < p.y < 0.05 else 0) * math.copysign(1, p.x), 1, 0)).normalized()
    pebbles(t, ((-1.62, 1.1, 0.18),), 5)
    ids = [[w._vert((x, LEVEL, z), c, 0, 0) for z in (-2, 2)] for x, c in [(-r, c) for r, c in WET[:2]] + [(r, c) for r, c in reversed(WET)]]
    w._faces([[a[0], a[1], b[1], b[0]] for a, b in zip(ids, ids[1:])], (0, -9, 0))
    return t, w


def creek_bend():
    """Water comes in from -x and leaves towards -z; 2.4 from the middle to either opening."""
    t, w, H, n = Part(0), Part(0), 2.4, 4
    def path(d, y):   # a line at the distance d from the middle of the stream, with a rounded corner
        r = 1.0 + 0.45 * d
        c = d - r
        return [Vector((-H, y, d))] + [Vector((c + math.sin(k / n * math.pi / 2) * r, y, c + math.cos(k / n * math.pi / 2) * r)) for k in range(n + 1)] + [Vector((d, y, -H))]
    def strips(part, rows):
        ids = [[part._vert(p, c, gl, 0) for p in path(d, y)] for d, y, c, gl in rows]
        part._faces([[a[k], a[k + 1], b[k + 1], b[k]] for a, b in zip(ids, ids[1:]) for k in range(n + 2)], (0, -30, 0))
    for s in (-1, 1):
        strips(t, [(s * r, y, c, gl) for r, y, c, gl in BANK])
        strips(t, [(s * r, y, c, gl) for r, y, c, gl in FOAM])
    strips(w, [(-r, LEVEL, c, 0) for r, c in WET[:2]] + [(r, LEVEL, c, 0) for r, c in reversed(WET)])
    pebbles(t, ((1.05, 1.0, 0.2), (0.75, 1.3, 0.13), (1.6, 0.1, 0.14), (-1.72, -1.72, 0.14)), 8)
    return t, w


def creek_end():
    """The spring at either end: a half-round pool, open towards +z."""
    t, w, n = Part(0), Part(0), 8
    at = lambda r, y, k: ((-math.cos(k / n * math.pi)) * r, y, -math.sin(k / n * math.pi) * r)
    def strips(part, rows):
        ids = [[part._vert(at(r, y, k), c, gl, 0) for k in range(n + 1)] for r, y, c, gl in rows]
        part._faces([[a[k], a[k + 1], b[k + 1], b[k]] for a, b in zip(ids, ids[1:]) for k in range(n)], (0, -30, 0))
    strips(t, BANK); strips(t, FOAM)
    strips(w, [(r, LEVEL, c, 0) for r, c in WET[:2]])
    w.poly([at(1.15, LEVEL, k) for k in range(n + 1)], (0, 1, 0), lambda p: mix(WET[2][1], WET[1][1], math.hypot(p.x, p.z) / 1.15))
    pebbles(t, ((-0.35, -1.55, 0.3), (0.3, -1.65, 0.24), (0.8, -1.4, 0.17), (-0.95, -1.35, 0.16)), 2)
    return t, w


# ---------- footbridge ----------
def bridge():
    """Along z over the creek: a low arch of planks, with a lamp on each corner post."""
    g, t, rnd = Part(0), Part(0), random.Random(9)
    deck = lambda z: 0.09 + 0.3 * (1 - (z / 3.75) ** 2)
    n = 13
    for k in range(n):
        z = -3.54 + k * 0.59
        y, tone, tilt = deck(z), rnd.uniform(-0.25, 0.35), math.atan((deck(z + 0.1) - deck(z - 0.1)) / 0.2)
        side, top = mix(WOOD_DARK, WOOD, 0.35 + tone), mix(WOOD, WOOD_LIGHT, 0.45 + tone)
        g.box((rnd.uniform(-0.04, 0.04), y, z), (3.0 + rnd.uniform(-0.06, 0.12), 0.13, 0.54), lambda p, m: mix(top, WOOD_LIGHT, 0.4 if p.x > 0 else 0) if m.y > 0.5 else side, turn=turn(rnd.uniform(-0.025, 0.025), 'Y') @ turn(-tilt, 'X'), skip=('-y',))
        for x in (-1.12, 1.12) if k % 2 == 0 else ():   # nails
            disc(t, (x, y + 0.072, z), 0.045, (0, 1, 0), rgb(0x4c3a44), 3)
        x, o = rnd.uniform(-0.9, 0.1), turn(-tilt, 'X')
        if k % 3 == 0:   # a stroke of grain
            ribbon(t, [Vector((x + a, y, z)) + o @ Vector((0, 0.075, b)) for a, b in ((0, -0.05), (0.35, 0.0), (0.7, 0.01), (1.05, -0.03))], 0.035, mix(side, top, 0.35), (0, 1, 0))
    for s in (-1, 1):   # curved beams under the edges
        g.sweep([(s * 1.38, deck(z) - 0.12, z) for z in (-3.6, -1.3, 1.3, 3.6)], (1, 0, 0), 0.2, 0.2, lambda p: mix(WOOD_DARK, WOOD, 0.35))
        for z in (-3, 3):
            at = (s * 1.44, 0, z)
            g.lathe([(0.17, 0.0), (0.14, 0.55), (0.15, 1.02)], 6, lambda p, k, a: mix(WOOD_DARK, WOOD_LIGHT, smooth(-0.2, 1.3, p.y)), at=at, away=(at[0], 0.5, z))
            t.lathe([(0.14, 0.61), (0.19, 0.72), (0.14, 0.83)], 6, lambda p, k, a: mix(rgb(0xa8804c), rgb(0xf0d08c), k), at=at, away=(at[0], 0.72, z))   # rope
            t.lathe([(0.21, 1.02), (0.12, 1.1)], 6, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, k), at=at, away=(at[0], 1.05, z), glow=0.08)
            blob(t, (at[0], 1.24, z), (0.34, 0.36, 0.34), 7, 4, lambda p, k, a: mix(rgb(0xf08a20), rgb(0xffdc6a), smooth(-0.1, 0.7, k)), glow=0.5)
    return g, t


# ---------- mossy rock ----------
def rock():
    g, t, rnd = Part(0), Part(0), random.Random(17)
    bumps = [(Vector((rnd.uniform(-1, 1), rnd.uniform(-0.1, 0.9), rnd.uniform(-1, 1))).normalized(), rnd.uniform(-0.14, 0.18)) for _ in range(10)]
    def stone(at, size, seg, rings, seed):
        lump = lambda d: sum(a * max(0, d.dot(b)) ** 6 for b, a in bumps)
        way = lambda p: Vector((p.x / size[0], p.y / size[1], p.z / size[2])).normalized()
        bend = lambda p: Vector((p.x * (1 + lump(way(p))), max(-at[1], p.y * (1 + lump(way(p)))), p.z * (1 + lump(way(p)))))
        def paint(p, k, a):
            c = mix(rgb(0x4f5a50), mix(rgb(0x84906f), rgb(0xbcc6a0), smooth(0.5, 0.95, k)), smooth(0.15, 0.65, k + lump(way(p))))
            return mix(c, MOSS, 0.55 * smooth(0.55, 0.85, k + 0.1 * math.sin(a * 3)))
        return Part(0).ball(at, size, seg, rings, paint, bend=bend)
    big = stone((0, 0.32, 0), (1.72, 1.0, 1.34), 10, 6, 1)
    join(g, big)
    join(g, stone((-0.85, 0.14, 0.42), (0.6, 0.46, 0.5), 6, 3, 2))
    skin, seg = big.surface(), 8   # a cushion of moss with a wavy hem
    rows = []
    for r, lift, c in ((1.0, 0.01, MOSS_DARK), (0.8, 0.075, MOSS), (0.42, 0.12, mix(MOSS, MOSS_LIGHT, 0.6))):
        row = []
        for k in range(seg):
            a, f = k / seg * TAU, r * (1 + (0.1 if k % 2 else -0.08) * (r > 0.9))
            hit, n, _, _ = skin.ray_cast(Vector((0.3 + math.sin(a) * 0.5 * f, 5, 0.05 + math.cos(a) * 0.4 * f)), Vector((0, -1, 0)))
            row.append(t._vert(hit + Vector((0, lift, 0)), c, 0, 0))
        rows.append(row)
    top = t._vert(skin.ray_cast(Vector((0.3, 5, 0.05)), Vector((0, -1, 0)))[0] + Vector((0, 0.14, 0)), MOSS_LIGHT, 0, 0)
    for a, b in (*zip(rows, rows[1:]), (rows[-1], [top])):
        t._faces(rows_of(a, b, seg), (0.3, 0, 0.05))
    for x, z, c in ((0.12, 0.28, rgb(0xfff4f8)), (0.52, 0.16, rgb(0xffc2d6)), (0.34, -0.16, rgb(0xfff4f8))):   # star flowers
        y = skin.ray_cast(Vector((x, 5, z)), Vector((0, -1, 0)))[0].y + 0.15
        disc(t, (x, y, z), 0.085, (0.1, 1, 0.35), c, 5)
        disc(t, (x, y + 0.012, z + 0.004), 0.034, (0.1, 1, 0.35), rgb(0xffd95e), 4)
    return g, t


# ---------- frog ----------
def frog():
    """A small, round, contented frog."""
    g, t = Part(0), Part(0)
    dark, main, light = rgb(0x2f7a3a), rgb(0x66b944), rgb(0xb4ea6a)
    belly = rgb(0xf4f2b8)
    def skin_paint(p, k, a):
        c = mix(dark, mix(main, light, smooth(0.55, 0.95, k)), smooth(0.0, 0.55, k))
        return mix(c, belly, smooth(0.45, 0.8, math.cos(a)) * smooth(0.6, 0.4, k))
    body = Part(0).ball((0, 0.2, 0), (0.6, 0.44, 0.54), 11, 6, skin_paint, glow=0.08, bend=lambda p: Vector((p.x, max(-0.2, p.y), p.z + 0.03 * smooth(0, 0.2, p.y))))
    join(g, body)
    skin = body.surface()
    for s in (-1, 1):
        eye = (s * 0.145, 0.405, 0.1)
        blob(g, eye, (0.19, 0.19, 0.18), 7, 4, lambda p, k, a: mix(main, light, smooth(0.3, 0.9, k)), glow=0.08)
        ball = Part(0).ball(eye, (0.19, 0.19, 0.18), 10, 6, lambda p, k, a: WHITE)
        lid = ball.surface()
        look = lambda x, y, size, c, seg, gl, lift, puff=0.0: t.patch(lid, (x, y, eye[2]), (x - eye[0], y - eye[1], 0.09), (0, 1, 0), size, seg, 1, lambda u, v, f: c, gl, lift=lift, puff=puff, away=eye)
        look(eye[0], 0.408, (0.066, 0.07), rgb(0xfffbe6), 8, 0.15, 0.008)
        look(eye[0], 0.405, (0.042, 0.054), COAL, 7, 0, 0.015, 0.006)
        look(eye[0] + 0.014, 0.428, (0.017, 0.019), WHITE, 5, 0.4, 0.028)
        t.patch(skin, (s * 0.185, 0.235, 0), (s * 0.2, 0.05, 0.25), (0, 1, 0), (0.042, 0.03), 6, 1, lambda u, v, f: BLUSH, 0.12, lift=0.008, away=(0, 0.2, 0))
        # folded back legs and little front feet
        blob(g, (s * 0.27, 0.12, -0.06), (0.18, 0.24, 0.34), 6, 3, lambda p, k, a: mix(dark, mix(main, light, 0.4), smooth(0.0, 0.8, k)), turn(-s * 0.25, 'Z'), glow=0.06)
        for x, z, a in ((s * 0.3, 0.14, s * 0.5), (s * 0.13, 0.27, s * 0.15)):
            m, at = turn(a, 'Y'), Vector((x, 0.025, z))
            toes = [m @ Vector(p) + at for p in ((-0.05, 0, -0.05), (-0.075, 0, 0.06), (-0.03, 0, 0.04), (0, 0, 0.09), (0.03, 0, 0.04), (0.075, 0, 0.06), (0.05, 0, -0.05))]
            mid = t._vert(m @ Vector((0, 0.03, -0.01)) + at, light, 0.06, 0)
            ids = [t._vert(p, main, 0.06, 0) for p in toes]
            t._faces([[mid, ids[k], ids[(k + 1) % 7]] for k in range(7)], at - Vector((0, 1, 0)))
    t.stroke(skin, [(-0.13, 0.25), (-0.07, 0.215), (0, 0.205), (0.07, 0.215), (0.13, 0.25)], 0.022, rgb(0x2c4a30), 7, away=(0, 0.2, 0), taper=0.7)
    for x, z, r in ((0.02, -0.1, 0.05), (-0.11, -0.13, 0.035), (0.13, -0.14, 0.04)):   # spots on the back
        hit, n, _, _ = skin.ray_cast(Vector((x, 2, z)), Vector((0, -1, 0)))
        disc(t, hit + n * 0.008, r, n, mix(dark, main, 0.45), 6, 0.05)
    return g, t


# ---------- plants ----------
def blade(g, at, tip, belly, w, lo, hi):
    """A long flat leaf that bends over near its tip, seen from both sides."""
    at, tip, belly = Vector(at), Vector(tip), Vector(belly)
    side = (tip - at).cross(Vector((0, 1, 0))).normalized()
    out = side.cross(tip - at).normalized()
    for f in (1, -1):
        rows = [[g._vert(c + side * s * r, col, 0.03, 0) for s in (-1, 1)] for c, r, col in ((at, w, lo), (belly, w, mix(lo, hi, 0.6)))]
        end = g._vert(tip, hi, 0.03, 0)
        for i in rows[0] + rows[1] + [end]:
            g.n[i] = (out * f + Vector((0, 0.6, 0))).normalized()
        g._faces([[rows[0][0], rows[0][1], rows[1][1], rows[1][0]], [rows[1][0], rows[1][1], end]], belly - out * f)


REED_LO, REED_HI = rgb(0x3f6634), rgb(0xa6cc5c)


def reed():
    g = Part(0)
    blade(g, (0, 0, 0), (0.2, 1.4, 0.03), (0.03, 0.82, 0), 0.04, REED_LO, REED_HI)
    return g


def cattail():
    g = Part(0)
    g.lathe([(0.034, 0.0), (0.0, 2.0)], 3, lambda p, k, a: mix(REED_LO, rgb(0xa8b85a), k), away=(0, 0.9, 0))
    g.lathe([(0.03, 1.3), (0.092, 1.4), (0.092, 1.68), (0.0, 1.8)], 5, lambda p, k, a: mix(rgb(0x5c3220), rgb(0xb5733e), smooth(1.3, 1.75, p.y)), glow=0.03, away=(0, 1.55, 0))
    blade(g, (0.05, 0, 0.02), (0.34, 1.25, 0.1), (0.1, 0.75, 0.04), 0.045, REED_LO, REED_HI)
    return g


def toadstool():
    """The stem is 1 high and the cap 1 across: the game stretches each to size."""
    s, c = Part(0), Part(0)
    s.lathe([(0.11, 0.0), (0.07, 1.0)], 4, lambda p, k, a: mix(rgb(0xcf9f7c), rgb(0xfff0d6), smooth(0, 0.7, k)), glow=0.08, away=(0, 0.5, 0))
    c.lathe([(0.0, 0.06), (0.44, -0.05)], 8, lambda p, k, a: mix(rgb(0xa87870), rgb(0xf6dcb8), k), glow=0.05, tint=0, away=(0, 1, 0))
    dome = Part(0).lathe([(0.44, -0.05), (0.52, 0.07), (0.38, 0.35), (0.0, 0.5)], 8, lambda p, k, a: grey(0.66 + 0.34 * smooth(-0.1, 0.45, p.y)), glow=0.12, tint=1, away=(0, 0.1, 0))
    skin = dome.surface()
    join(c, dome)
    for a, h, r in ((0.4, 0.95, 0.12), (2.3, 0.55, 0.115), (4.3, 0.6, 0.125)):
        n = Vector((math.sin(a) * math.cos(h), math.sin(h), math.cos(a) * math.cos(h)))
        c.patch(skin, n * 0.3 + Vector((0, 0.05, 0)), n, (0, 1, 0.01), (r, r), 5, 1, lambda u, v, f: rgb(0xfff6e4), 0.1, 0, lift=0.028, away=(0, 0.1, 0))
    return s, c


def pad():
    """A lily pad with a notch and a turned-up rim."""
    g, n = Part(0), 8
    a = lambda k: 0.22 + k / n * (TAU - 0.44)
    mid = g._vert((0, 0.005, 0), rgb(0xa4d860), 0.05, 0)
    inner = [g._vert((math.sin(a(k)) * 0.37, 0.005, math.cos(a(k)) * 0.37), rgb(0x6fbc4a) if k % 2 else rgb(0x57a344), 0.04, 0) for k in range(n + 1)]
    rim = [g._vert((math.sin(a(k)) * 0.47, 0.045, math.cos(a(k)) * 0.47), rgb(0x9ad65c), 0.05, 0) for k in range(n + 1)]
    g._faces([[mid, inner[k], inner[k + 1]] for k in range(n)] + [[inner[k], inner[k + 1], rim[k + 1], rim[k]] for k in range(n)], (0, -5, 0))
    return g


def lily():
    g = Part(0)
    for n, r, h, w, lo, hi, off in ((6, 0.23, 0.1, 0.1, rgb(0xe8689c), rgb(0xffc4da), 0), (4, 0.13, 0.17, 0.085, rgb(0xf490b8), rgb(0xffe6ee), 0.5)):
        for k in range(n):
            m = turn((k + off) / n * TAU, 'Y')
            for f in (1, -1) if off == 0 else (1,):   # the outer petals are seen from both sides
                ids = [g._vert(m @ Vector(p), c, 0.12, 0) for p, c in (((0, 0.01, 0.02), lo), ((w, h * 0.55, r * 0.6), mix(lo, hi, 0.6)), ((0, h, r), hi), ((-w, h * 0.55, r * 0.6), mix(lo, hi, 0.6)))]
                for i in ids:
                    g.n[i] = m @ Vector((0, 0.8, -0.4 * f)).normalized()
                g._faces([ids], m @ Vector((0, h * 0.5 - 0.5 * f, r * 0.6 + 0.4 * f)))
    g.lathe([(0.055, 0.03), (0.05, 0.1), (0.0, 0.13)], 5, lambda p, k, a: mix(rgb(0xf0a020), rgb(0xffee80), k), glow=0.2, away=(0, 0, 0))
    return g.move(0, Matrix.Identity(3), (0, -0.06, 0))   # the game sets it down by its middle


def step():
    """A worn stepping stone with a patch of moss."""
    g, rnd, seg = Part(0), random.Random(31), 8
    r = [rnd.uniform(0.92, 1.06) for _ in range(seg)]
    bend = lambda p: p * r[round((math.atan2(p.x, p.z) % TAU) / TAU * seg) % seg] if math.hypot(p.x, p.z) > 0.1 else p
    def paint(p, k, a):
        c = mix(rgb(0x5d6470), mix(rgb(0xa5a29c), rgb(0xded6c4), smooth(0.1, 0.2, p.y)), smooth(0.02, 0.14, p.y))
        return mix(c, MOSS, 0.75 * smooth(0.3, 0.9, math.cos(a - 2.2)) * smooth(0.1, 0.18, p.y))
    g.lathe([(0.54, 0.0), (0.42, 0.2), (0.0, 0.2)], seg, paint, bend=lambda p: Vector((bend(p).x, p.y, bend(p).z)), away=(0, 0, 0))
    return g.move(0, Matrix.Identity(3), (0, -0.1, 0))


def run():
    pieces = {}
    for n, make in (('windmill', windmill), ('sacks', sacks), ('bales', bales), ('coop', coop), ('hen', hen), ('bridge', bridge), ('rock', rock), ('frog', frog)):
        pieces[n], pieces[f'{n}_trim'] = make()
    for n, make in (('creek', creek), ('creek_bend', creek_bend), ('creek_end', creek_end)):
        pieces[f'{n}_trim'], pieces[f'{n}_water'] = make()
    pieces['toadstem_trim'], pieces['toadcap_trim'] = toadstool()
    pieces.update({'fence_post': fence_post(), 'fence_rail': fence_rail(), 'wheat': wheat(), 'reed_trim': reed(), 'cattail_trim': cattail(), 'pad_trim': pad(), 'lily_trim': lily(), 'step_trim': step()})
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    made = build('fields', parts, (0, 60, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'fields.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    spots = {'windmill': 0, 'sacks': 5, 'bales': 8, 'coop': 12, 'hen': 16, 'fence_post': 18, 'fence_rail': 18, 'wheat': 21, 'bridge': 25, 'rock': 29, 'frog': 31.5, 'creek': 35, 'creek_bend': 41, 'creek_end': 47, 'reed': 50, 'cattail': 51, 'toadstem': 53, 'toadcap': 53, 'pad': 55, 'lily': 55, 'step': 57}
    for n, o in made.items():
        if n != 'root':
            o.location.x = spots[max((s for s in spots if n.startswith(s)), key=len)]
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
