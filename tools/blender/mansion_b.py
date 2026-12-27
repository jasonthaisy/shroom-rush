"""The other four rooms of the Funhouse Mansion, all in one file: assets/props/mansion_b.glb.

Basement: wall lanterns. Pendulum Shaft: pendulums, gears, lamps, lintel and window bars. Big Top: spring pads and their posts,
tunnels, bunting, spotlights, trap doors and tent flaps. Bunker: timbers, crates, sandbags, rocks, roots.
Same rules as mansion_a.py: game size, facing +z, and *trim* pieces throw no shadow. Pieces that lie on a wall have the wall at
z = 0; posts, rods and logs are 1 unit long and are stretched by the game. src/mansion-rooms.js places everything.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, build, export, triangles, grey, TAU
from kit import GOLD, GOLD_DARK, GOLD_LIGHT, IRON, IRON_LIGHT

UP, FRONT, WHITE = Vector((0, 1, 0)), Vector((0, 0, 1)), (1, 1, 1)
RED, RED_DARK, RED_LIGHT = rgb(0xe03a50), rgb(0x8c1c3c), rgb(0xff8088)
CREAM, CREAM_DARK, ICING = rgb(0xfff0d8), rgb(0xd8a890), rgb(0xfffaf0)
PINK, PINK_DARK = rgb(0xff8fb0), rgb(0xb83a68)
BLUE, BLUE_DARK, BLUE_LIGHT = rgb(0x58a8e8), rgb(0x2f5a9c), rgb(0xb4e4ff)
LAMP, LAMP_LIGHT = rgb(0xffa838), rgb(0xfff2b0)
NIGHT, DEEP = rgb(0x3a1c4a), rgb(0x160a20)
turn = lambda a, axis='Y': Matrix.Rotation(a, 3, axis)
circle = lambda n, r, x=0.0, y=0.0, start=0.0: [(x + math.sin(k / n * TAU + start) * r, y + math.cos(k / n * TAU + start) * r) for k in range(n)]
starry = lambda r, x=0.0, y=0.0, deep=0.5: [(x + math.sin(k / 10 * TAU) * r * (deep if k % 2 else 1), y + math.cos(k / 10 * TAU) * r * (deep if k % 2 else 1)) for k in range(10)]
brass = lambda lo=0.0, hi=1.0: (lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, lo + (hi - lo) * k))


def star(part, at, r, out, color, glow=0.1, up=UP):
    """A flat star on a surface: five arms round a middle."""
    out = Vector(out).normalized()
    side = Vector(up).cross(out).normalized()
    top = out.cross(side)
    pts = [part._vert(Vector(at) + side * x + top * y, color, glow, 0) for x, y in starry(r)]
    mid = part._vert(Vector(at) + out * r * 0.12, mix(color, WHITE, 0.35), glow, 0)
    part._faces([[pts[k], pts[(k + 1) % 10], mid] for k in range(10)], Vector(at) - out)


def prism(part, rows, paint, glow=0.0, tint=None, top=False):
    """A square column with cut corners: rows of (half its width, corner cut, y). paint(row, 1 on a corner, side number) -> colour."""
    def loop(h, c):
        return [Vector(p) for p in ((c - h, 0, h), (h - c, 0, h), (h, 0, h - c), (h, 0, c - h), (h - c, 0, -h), (c - h, 0, -h), (-h, 0, c - h), (-h, 0, h - c))]
    loops = [[p + UP * y for p in loop(h, c)] for h, c, y in rows]
    for i, (a, b) in enumerate(zip(loops, loops[1:])):
        for k in range(8):
            m = (k + 1) % 8
            quad = [a[k], a[m], b[m], b[k]]
            mid = sum(quad, Vector()) / 4
            n = (quad[1] - quad[0]).cross(quad[3] - quad[0])
            if n.dot(Vector((mid.x, 0, mid.z)) + UP * (0.001 if n.y > 0 else 0)) < 0:
                n = -n
            c = [paint(i, k % 2, k // 2), paint(i + 1, k % 2, k // 2)]
            ids = [part._vert(p, c[j // 2], glow, tint) for j, p in enumerate(quad)]
            for q in ids:
                part.n[q] = n.normalized()
            part._faces([ids], mid - n)
    if top:
        part.poly(loops[-1], UP, paint(len(rows) - 1, 0, 0), glow, tint)
    return part


def strip(part, profile, paint, glow=0.0, x0=-0.5, x1=0.5, closed=False, soft=False):
    """A moulding along x: a profile of (y, z). paint(share along the profile) -> colour. soft: one rounded skin instead of crisp edges."""
    n = len(profile) - 1
    mid = Vector((0, sum(p[0] for p in profile) / (n + 1), sum(p[1] for p in profile) / (n + 1)))
    if soft:
        rows = [[part._vert((x, y, z), paint(k / n), glow, None) for k, (y, z) in enumerate(profile)] for x in (x0, x1)]
        part._faces([[rows[0][k], rows[1][k], rows[1][(k + 1) % (n + 1)], rows[0][(k + 1) % (n + 1)]] for k in range(n + closed)], mid)
        return part
    for k, ((y0, z0), (y1, z1)) in enumerate(zip(profile, profile[1:])):
        out = Vector((0, z0 - z1, y1 - y0))
        if out.dot(Vector((0, (y0 + y1) / 2, (z0 + z1) / 2)) - mid) < 0:
            out = -out
        c = [paint(k / n), paint((k + 1) / n)]
        part_ids = [part._vert(p, q, glow, None) for p, q in (((x0, y0, z0), c[0]), ((x1, y0, z0), c[0]), ((x1, y1, z1), c[1]), ((x0, y1, z1), c[1]))]
        for i in part_ids:
            part.n[i] = out.normalized()
        part._faces([part_ids], Vector((0, (y0 + y1) / 2, (z0 + z1) / 2)) - out)
    return part


def brick(part, quad, z, tone, shadow, glow=0.03):
    """A fat stave on a wall: four corners (x, y), its front a little smaller and z in front."""
    m = Vector((sum(p[0] for p in quad) / 4, sum(p[1] for p in quad) / 4, 0))
    quad = [Vector((x, y, 0)) for x, y in quad]
    front = [part._vert(m + (v - m) * 0.84 + FRONT * z, mix(tone, WHITE, 0.25 if v.y > m.y else 0.0), glow, 0) for v in quad]
    back = [part._vert(v, mix(tone, shadow, 0.5), glow, 0) for v in quad]
    part._faces([front] + [[front[i], front[(i + 1) % 4], back[(i + 1) % 4], back[i]] for i in range(4)], m)


def boulder(part, at, size, seed, seg, rings, lo, main, hi, glow=0.0, tint=None):
    """A lumpy stone, flat where it stands on the ground; light on the bumps, dusk in the hollows."""
    r, at = random.Random(seed), Vector(at)
    bumps = [(Vector((r.uniform(-1, 1), r.uniform(-0.2, 0.9), r.uniform(-1, 1))).normalized(), r.uniform(-0.16, 0.2)) for _ in range(9)]
    way = lambda p: Vector((p.x / size[0], p.y / size[1], p.z / size[2])).normalized()
    lump = lambda d: sum(a * max(0, d.dot(b)) ** 6 for b, a in bumps)
    def bend(p):
        f = 1 + lump(way(p))
        return Vector((p.x * f, max(-at.y, p.y * f), p.z * f))
    part.ball(at, size, seg, rings, lambda p, k, a: mix(lo, mix(main, hi, smooth(0.45, 0.95, k) + lump(way(p - at)) * 2), smooth(0.1, 0.65, k + lump(way(p - at)))), glow, tint, bend=bend)


# ---------- Basement ----------
def cellarlamp():
    """A lantern under a mushroom cap, on a golden hook; its glass takes the colour given by the game. It hangs 0.36 from the wall."""
    g = Part(0)
    g.poly([(-0.12, 0.3, 0.03), (0, 0.18, 0.03), (0.12, 0.3, 0.03), (0.15, 0.62, 0.03), (0, 0.78, 0.03), (-0.15, 0.62, 0.03)], FRONT, lambda p: mix(GOLD_DARK, GOLD_LIGHT, smooth(0.1, 0.8, p.y)), 0.05)
    g.sweep([(0, 0.5, 0.02), (0, 0.68, 0.2), (0, 0.56, 0.36)], (1, 0, 0), 0.07, 0.07, GOLD, glow=0.05, caps=False)
    at = (0, 0, 0.36)
    g.lathe([(0.12, -0.36), (0.25, -0.16), (0.2, 0.2)], 7, lambda p, k, a: mix((1, 1, 1), grey(0.62), abs(k - 0.45) * 1.6), glow=0.8, tint=1, at=at, away=at)
    g.lathe([(0.0, -0.5), (0.16, -0.33)], 5, brass(0.1), glow=0.06, at=at, away=(0, -0.2, 0.36))
    cap = lambda p, k, a: rgb(0xffe8d0) if k < 0.1 else mix(rgb(0xb83a78), rgb(0xff9cc0), k)
    g.lathe([(0.12, 0.12), (0.4, 0.1), (0.3, 0.34), (0.0, 0.48)], 8, cap, at=at, away=(0, 0.2, 0.36), glow=0.1)
    for x, y, z in ((0.0, 0.27, 0.71), (-0.24, 0.25, 0.6), (0.22, 0.33, 0.57)):   # its spots
        d = Vector((x, 0.18, z - 0.36))
        side = Vector((0, 1, 0)).cross(d).normalized()
        top = d.cross(side).normalized()
        o = d.normalized() * 0.02
        g.poly([Vector((x, y, z)) + o + side * a * 0.8 + top * b for a, b in circle(4, 0.08)], d, ICING, 0.15)
    return g


# ---------- Pendulum Shaft ----------
def cog(teeth, both=False):
    """A brass cogwheel of radius 1 (1.13 with its teeth), turning about its middle; 0.5 thick. Tinted by the game.
    It hangs on a wall and has no back; `both`: seen from two sides, as in the foyer window."""
    g = Part(1)
    lo, main, hi = (0.52, 0.34, 0.3), (0.86, 0.76, 0.66), (1, 1, 1)
    edge = []
    for t in range(teeth):
        for d, r in ((-0.3, 0.86), (-0.17, 1.13), (0.17, 1.13), (0.3, 0.86)):
            edge.append(((t + d) / teeth * TAU, r))
    at = lambda a, r, z: Vector((math.sin(a) * r, math.cos(a) * r, z))
    n, m = len(edge), teeth
    rims = [[g._vert(at(a, r - d, z), mix(main, lo, m_), 0.05, None) for a, r in edge] for z, d, m_ in (((-0.25, 0.05, 0.55), (0, 0, 0.8), (0.25, 0.05, 0.55)) if both else ((-0.25, 0, 1), (0.25, 0.05, 0.55)))]
    for back, rim in zip(rims, rims[1:]):
        g._faces([[back[k], back[(k + 1) % n], rim[(k + 1) % n], rim[k]] for k in range(n)], (0, 0, 0))
    for side in range(2 if both else 1):
        start = len(g.v)
        cog_front(g, edge, m, at, lo, main, hi)
        if side:
            g.move(start, turn(math.pi, 'Y'))
    return g


def cog_front(g, edge, teeth, at, lo, main, hi):
    n, m = len(edge), teeth
    face = [g._vert(at(a, r - 0.05, 0.25), hi if r > 1 else mix(main, hi, 0.45), 0.1, None) for a, r in edge]
    ring = [g._vert(at((k + 0.5) / m * TAU, 0.6, 0.25), mix(main, lo, 0.4), 0.06, None) for k in range(m)]
    for i in face + ring:
        g.n[i] = Vector((*(g.v[i].xy * 0.35), 1)).normalized()
    tris = []
    for t in range(teeth):
        a, b, c = [face[(t * 4 + i) % n] for i in range(5)], ring[t - 1], ring[t]
        tris += [[a[0], a[1], a[2]], [a[0], a[2], a[3]], [a[0], a[3], b], [a[3], c, b], [a[3], a[4], c]]
    g._faces(tris, (0, 0, -9))
    deep = [g._vert(at((k + 0.5) / m * TAU, 0.66, -0.1), rgb(0x3e2016), 0, 0) for k in range(m)]
    mid = g._vert((0, 0, -0.1), rgb(0x7a4628), 0, 0)
    g._faces([[deep[k], deep[(k + 1) % m], mid] for k in range(m)], (0, 0, -9))
    lip = [[g._vert(at((k + 0.5) / m * TAU, r, z), mix(main, lo, 0.85), 0.02, None) for k in range(m)] for r, z in ((0.66, -0.1), (0.6, 0.25))]
    for k in range(m):   # the wall of the hollow looks inwards
        a = (k + 1) / m * TAU
        g._faces([[lip[0][k], lip[0][(k + 1) % m], lip[1][(k + 1) % m], lip[1][k]]], at(a, 2, 0))
    for k in range(5):   # spokes
        a, side = k / 5 * TAU, Vector((math.cos(k / 5 * TAU), -math.sin(k / 5 * TAU), 0))
        g.poly([at(a, 0.2, 0.2) - side * 0.12, at(a, 0.2, 0.2) + side * 0.12, at(a, 0.63, 0.2) + side * 0.08, at(a, 0.63, 0.2) - side * 0.08], FRONT, lambda p: mix(main, hi, 0.5 + p.y), 0.06)
    s = len(g.v)
    g.lathe([(0.32, 0.16), (0.28, 0.32), (0.2, 0.35), (0, 0.42)], 7, lambda p, k, a: mix(PINK_DARK, PINK, k) if k > 0.5 else mix(GOLD, GOLD_LIGHT, k), glow=0.1, tint=0, away=(0, 0, 0))
    g.move(s, turn(math.pi / 2, 'X'))


def pivot():
    """The wheel a pendulum hangs from, centred on the ceiling, the same on both sides."""
    g = Part(0)
    edge = []
    for t in range(7):
        for d, r in ((-0.2, 1.24), (0.2, 1.24), (0.3, 1.0), (0.7, 1.0)):
            edge.append(((t + d) / 7 * TAU, r))
    n = len(edge)
    rows = [[g._vert((math.sin(a) * (r - s), math.cos(a) * (r - s), z), c, 0.05, None) for a, r in edge] for s, z, c in ((0, -0.3, GOLD_DARK), (0, 0.3, GOLD))]
    for a, b in zip(rows, rows[1:]):
        g._faces([[a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]] for k in range(n)], (0, 0, 0))
    for s in (-1, 1):
        g.poly([(math.sin(a) * r, math.cos(a) * r, 0.3 * s) for a, r in edge], (0, 0, s), lambda p: mix(GOLD_LIGHT, GOLD, smooth(-1, 0.6, p.y)), 0.06)
        g.poly([(x, y, 0.32 * s) for x, y in circle(8, 0.72)], (0, 0, s), lambda p: mix(PINK, PINK_DARK, smooth(-0.6, 0.6, p.y)), 0.06)
        star(g, (0, 0, 0.34 * s), 0.5, (0, 0, s), GOLD_LIGHT, 0.15)
    return g


def bob():
    """The pendulum's bob, a round clock case 2.8 across, centred on its own middle; the clock faces go on z = 1.2 and -1.2."""
    g, seg = Part(0), 14
    enamel, prof = rgb(0xe0527e), [(1.02, -1.22), (1.22, -0.86), (1.38, -0.36), (1.4, -0.3), (1.4, 0.3), (1.38, 0.36), (1.22, 0.86), (1.02, 1.22)]
    def paint(p, k, a):
        light = 0.5 - 0.5 * math.cos(a)   # up, after the turn below
        if abs(p.y) < 0.33:
            return mix(mix(enamel, PINK_DARK, 0.6), mix(enamel, WHITE, 0.3), light)
        return mix(mix(GOLD_DARK, GOLD, 0.25), GOLD_LIGHT, light)
    g.lathe(prof, seg, paint, glow=0.16, away=(0, 0, 0))
    g.move(0, turn(math.pi / 2, 'X'))
    g.lathe([(0.42, 1.28), (0.4, 1.46), (0.16, 1.6), (0.16, 1.8)], 7, brass(0.2), glow=0.12, away=(0, 1.55, 0))
    for k in range(6):   # golden stars round the enamel
        a = (k + 0.5) / 6 * TAU
        d = Vector((math.sin(a), math.cos(a), 0))
        star(g, d * 1.405, 0.26, d, GOLD_LIGHT, 0.2, up=FRONT)
    return g


def rod():
    """A pendulum's rod, 1 long, hanging down from the origin."""
    return Part(0).lathe([(0.13, -1.0), (0.13, 0.0)], 6, lambda p, k, a: mix(GOLD_DARK, GOLD_LIGHT, 0.45 + 0.4 * math.cos(a)), glow=0.1, away=(0, -0.5, 0))


def shaftlamp():
    """A brass standard lamp with a globe of warm glass."""
    g = Part(0)
    g.lathe([(0.42, 0.0), (0.38, 0.12), (0.12, 0.34), (0.085, 0.6)], 7, brass(0.1, 0.9), glow=0.05, away=(0, 0.2, 0))
    g.lathe([(0.085, 0.6), (0.075, 2.45)], 4, brass(0.2, 0.7), glow=0.05, away=(0, 1.5, 0))
    g.lathe([(0.08, 2.4), (0.32, 2.6)], 7, brass(0.3), glow=0.08, away=(0, 2.7, 0))
    g.lathe([(0.26, 2.58), (0.45, 2.86), (0.44, 3.14), (0.2, 3.42)], 8, lambda p, k, a: mix(LAMP, LAMP_LIGHT, 0.2 + smooth(2.6, 3.2, p.y)), glow=0.75, away=(0, 3, 0))
    g.lathe([(0.3, 3.36), (0.08, 3.52), (0.0, 3.74)], 7, brass(0.2), glow=0.1, away=(0, 3.5, 0))
    return g


def lintel():
    """The carved beam over the window: 14 long, 3 high, 4 deep, centred; its front looks into the shaft."""
    g = Part(0)
    lo, main, hi = rgb(0x6a3e24), rgb(0xa86c3c), rgb(0xe0a868)
    g.box((0, 0, 0), (14, 3, 3.9), lambda p, n: mix(lo, main, 0.2 if n.y < 0 else 0.6 + 0.3 * smooth(-1.5, 1.5, p.y)), skip=('-x', '+x', '+y'))
    for k in range(4):   # boards on top, for the menu's view from above
        g.poly([(-7, 1.5, k - 1.98), (7, 1.5, k - 1.98), (7, 1.5, k - 1.04), (-7, 1.5, k - 1.04)], UP, mix(main, rgb(0xe8bc80), 0.45 + 0.35 * (k % 2)))
    for y0, y1, z, a, b in ((-1.55, -1.05, 2.12, lo, hi), (1.05, 1.5, 2.12, lo, hi)):
        strip(g, [(y0, 1.95), (y0 + 0.08, z), (y1 - 0.08, z), (y1, 1.95)], lambda k: mix(a, b, 0.3 + 0.6 * k), x0=-7, x1=7)
    for k in range(5):   # panels with stars
        x = (k - 2) * 2.7
        g.poly([(x - 1.2, -0.85, 1.97), (x + 1.2, -0.85, 1.97), (x + 1.2, 0.85, 1.97), (x - 1.2, 0.85, 1.97)], FRONT, lambda p: mix(hi, main, smooth(-0.9, 0.9, p.y)), 0.02)
        g.poly([(x - 1.05, -0.7, 1.985), (x + 1.05, -0.7, 1.985), (x + 1.05, 0.7, 1.985), (x - 1.05, 0.7, 1.985)], FRONT, lambda p: mix(mix(lo, main, 0.7), mix(lo, main, 0.2), smooth(-0.7, 0.7, p.y)))
        star(g, (x, 0, 2.0), 0.52, FRONT, GOLD if k % 2 else rgb(0xf58cab), 0.1)
    for k in range(7):   # scallops along its lower edge
        x, c = (k - 3) * 2.0, RED if k % 2 else ICING
        g.poly([(x - 0.98, -1.4, 2.04), (x - 0.8, -1.72, 2.05), (x - 0.35, -1.92, 2.05), (x + 0.35, -1.92, 2.05), (x + 0.8, -1.72, 2.05), (x + 0.98, -1.4, 2.04)], FRONT, lambda p: mix(mix(c, PINK_DARK, 0.4), c, smooth(-1.5, -1.9, p.y)), 0.05)
        g.poly([(x - 0.98, -1.4, 2.03), (x - 0.8, -1.72, 2.04), (x - 0.35, -1.92, 2.04), (x + 0.35, -1.92, 2.04), (x + 0.8, -1.72, 2.04), (x + 0.98, -1.4, 2.03)], (0, 0, -1), lambda p: mix(c, PINK_DARK, 0.35), 0.05)   # and from the foyer
    return g


def windowbars():
    """Slim bars that hold the glass of the big window, 14 wide and 5.8 high from y = 0, the same on both sides."""
    g = Part(0)
    lo, hi = rgb(0x8a5630), rgb(0xf0c078)
    wood = lambda p: mix(lo, hi, smooth(-2, 6, p.y))
    for x in (-6.9, -3.5, 0, 3.5, 6.9):
        w = 0.1 if abs(x) < 6 else 0.14
        for s in (-1, 1):
            g.poly([(x - w, 0, 0.12 * s), (x + w, 0, 0.12 * s), (x + w, 5.8, 0.12 * s), (x - w, 5.8, 0.12 * s)], (0, 0, s), wood, 0.03)
            g.poly([(x + w * s, 0, 0.12), (x + w * s, 0, -0.12), (x + w * s, 5.8, -0.12), (x + w * s, 5.8, 0.12)], (s, 0, 0), mix(lo, hi, 0.2))
    for s in (-1, 1):
        g.poly([(-6.9, 4.1, 0.1 * s), (6.9, 4.1, 0.1 * s), (6.9, 4.28, 0.1 * s), (-6.9, 4.28, 0.1 * s)], (0, 0, s), hi, 0.03)
        for x in (-3.5, 0, 3.5):
            g.poly([(x + a, 4.19 + b, 0.15 * s) for a, b in circle(8, 0.3)], (0, 0, s), GOLD_LIGHT, 0.1)
            star(g, (x, 4.19, 0.16 * s), 0.22, (0, 0, s), rgb(0xf27a9c), 0.1)
    g.poly([(-6.9, 4.28, 0.1), (6.9, 4.28, 0.1), (6.9, 4.28, -0.1), (-6.9, 4.28, -0.1)], UP, hi)
    g.poly([(-6.9, 4.1, 0.1), (6.9, 4.1, 0.1), (6.9, 4.1, -0.1), (-6.9, 4.1, -0.1)], -UP, lo)
    return g


# ---------- Big Top ----------
def padpost():
    """The post under a spring pad, 2 wide and 1 high (stretched by the game): a golden ribbon down each side, pale corners. The rest is tinted."""
    g = Part(0)
    h, c, w = 0.9, 0.24, 0.2
    pale, ribbon = rgb(0xffe9b8), rgb(0xffc04a)
    for k in range(4):
        s = len(g.v)
        for x0, x1, tone, tint in ((c - h, -w, WHITE, 1), (-w, w, ribbon, 0), (w, h - c, WHITE, 1)):
            for y0, y1, a, b in ((0, 0.5, 0.62, 0.92), (0.5, 1, 0.92, 1.0)):
                g.poly([(x0, y0, h), (x1, y0, h), (x1, y1, h), (x0, y1, h)], FRONT, lambda p: mix((0.45, 0.2, 0.3), tone, a if p.y == y0 else b), 0.14, tint)
        g.poly([(h - c, 0, h), (h, 0, h - c), (h, 1, h - c), (h - c, 1, h)], (1, 0, 1), lambda p: mix(mix(pale, RED_DARK, 0.35), pale, p.y), 0.14)
        g.move(s, turn(k * math.pi / 2))
    return g


def padfoot():
    g = Part(0)
    prism(g, [(1.0, 0.26, 0.0), (0.98, 0.26, 0.28), (0.9, 0.24, 0.44)], lambda i, corner, side: mix(RED_DARK, rgb(0xffd27a), (0.2, 0.75, 1.0)[i]), glow=0.08)
    return g


def padcap():
    """The head of a post: a golden plate with a scalloped cloth under it. Its top is y = 0."""
    g = Part(0)
    prism(g, [(0.9, 0.24, -0.34), (1.0, 0.26, -0.2), (1.0, 0.26, -0.06), (0.93, 0.25, 0.0)], lambda i, corner, side: mix(GOLD_DARK, GOLD_LIGHT, (0.1, 0.5, 1.0, 0.8)[i]), glow=0.07, top=True)
    g.poly([(x, -0.34, z) for x, z in ((-0.66, 0.9), (0.66, 0.9), (0.9, 0.66), (0.9, -0.66), (0.66, -0.9), (-0.66, -0.9), (-0.9, -0.66), (-0.9, 0.66))], -UP, GOLD_DARK, 0.03)   # seen from the ground
    for k in range(4):
        s = len(g.v)
        for j in range(3):
            x, c = (j - 1) * 0.44, BLUE if j % 2 == 0 else ICING
            g.poly([(x - 0.22, -0.28, 0.925), (x - 0.19, -0.6, 0.95), (x, -0.76, 0.96), (x + 0.19, -0.6, 0.95), (x + 0.22, -0.28, 0.925)], FRONT, lambda p: mix(c, mix(c, BLUE_DARK, 0.4), smooth(-0.6, -0.25, p.y)), 0.05)
        g.move(s, turn(k * math.pi / 2))
    return g


def padcoil():
    """The spring, 1 high from y = 0. The game squashes it."""
    g, turns, seg = Part(0), 3, 8
    rows = []
    for i in range(turns * seg + 1):
        a, y = i / seg * TAU, 0.1 + 0.82 * i / (turns * seg)
        d = Vector((math.sin(a), 0, math.cos(a)))
        rows.append([g._vert(d * r + UP * (y + h), c, 0.08, None) for r, h, c in ((0.68, 0, rgb(0xf4f8ff)), (0.5, 0.1, rgb(0xc4cce8)), (0.5, -0.1, rgb(0x7c80ac)))])
    for a, b in zip(rows, rows[1:]):
        mid = sum((g.v[i] for i in a + b), Vector()) / 6
        g._faces([[a[k], a[(k + 1) % 3], b[(k + 1) % 3], b[k]] for k in range(3)], mid)
    g.lathe([(0.2, 0.0), (0.2, 1.0)], 5, lambda p, k, a: mix(rgb(0x5c5a88), rgb(0x9a9cc4), k), away=(0, 0.5, 0))
    return g


def paddrum():
    """The bouncy cushion: a red square drum with a cream skin and a star. Its top is y = 0."""
    g = Part(0)
    prism(g, [(0.86, 0.28, -0.42), (0.96, 0.3, -0.3), (0.97, 0.3, -0.12)], lambda i, corner, side: mix(RED_DARK, RED, (0.1, 0.6, 1.0)[i]), glow=0.05)
    prism(g, [(0.99, 0.3, -0.13), (0.99, 0.3, -0.03), (0.86, 0.27, 0.02)], lambda i, corner, side: mix(GOLD, GOLD_LIGHT, i / 2), glow=0.1)
    g.poly([(-0.6, 0.02, 0.86), (0.6, 0.02, 0.86), (0.86, 0.02, 0.59), (0.86, 0.02, -0.59), (0.59, 0.02, -0.86), (-0.59, 0.02, -0.86), (-0.86, 0.02, -0.59), (-0.86, 0.02, 0.59)], UP, lambda p: mix(CREAM_DARK, ICING, smooth(-1.3, 0.6, p.z)), 0.08)
    g.poly([(x, 0.03, y) for x, y in circle(12, 0.68)], UP, RED, 0.08)
    g.poly([(x, 0.038, y) for x, y in circle(12, 0.56)], UP, ICING, 0.1)
    star(g, (0, 0.045, 0), 0.46, UP, RED, 0.1, up=(0, 0, -1))
    g.poly([(x, -0.42, y) for x, y in circle(8, 0.86)], -UP, RED_DARK)
    return g


def fringe():
    """Two units of golden fringe for the edge of a landing; y = 0 is the floor."""
    g = Part(0)
    strip(g, [(0.0, 0.0), (0.02, 0.1), (-0.1, 0.17), (-0.24, 0.1), (-0.26, 0.0)], lambda k: mix(GOLD_LIGHT, GOLD_DARK, smooth(0.2, 1, k)), glow=0.08, x0=-1, x1=1)
    for k in range(4):
        x, c = -0.75 + k * 0.5, BLUE if k % 2 else ICING
        g.poly([(x - 0.25, -0.2, 0.03), (x + 0.25, -0.2, 0.03), (x + 0.23, -0.6, 0.06), (x, -0.86, 0.07), (x - 0.23, -0.6, 0.06)], FRONT, lambda p: mix(c, mix(c, BLUE_DARK, 0.5), smooth(-0.6, -0.2, p.y)), 0.06)
        g.poly([(x, -0.8, 0.08), (x + 0.07, -0.9, 0.08), (x, -1.0, 0.08), (x - 0.07, -0.9, 0.08)], FRONT, GOLD_LIGHT, 0.15)
    return g


def tunnel():
    """A tunnel for monsters: a dark arch in the wall with a rim of drum staves and a star on top."""
    g = Part(0)
    arch = [(-1, 0.0)] + [(-math.cos(k / 8 * math.pi), 1.2 + math.sin(k / 8 * math.pi)) for k in range(9)] + [(1, 0.0)]
    ids = [g._vert((x, y, 0.02), mix(NIGHT, rgb(0x6a3a78), 0.3), 0.03, 0) for x, y in arch]
    mid = g._vert((0, 1.0, 0.02), DEEP, 0, 0)
    g._faces([[ids[k], ids[(k + 1) % len(ids)], mid] for k in range(len(ids))], (0, 1, -3))
    for s in (-1, 1):
        for k in range(3):
            brick(g, [(s * 0.98, k * 0.4), (s * 1.42, k * 0.4), (s * 1.42, k * 0.4 + 0.38), (s * 0.98, k * 0.4 + 0.38)], 0.26, CREAM if k % 2 else RED, RED_DARK)
    for k in range(7):
        a, b = (k + 0.03) / 7 * math.pi, (k + 0.97) / 7 * math.pi
        r1 = 1.5 if k != 3 else 1.62
        brick(g, [(math.cos(a) * 0.98, 1.2 + math.sin(a) * 0.98), (math.cos(a) * r1, 1.2 + math.sin(a) * r1), (math.cos(b) * r1, 1.2 + math.sin(b) * r1), (math.cos(b) * 0.98, 1.2 + math.sin(b) * 0.98)], 0.26, CREAM if k % 2 == 0 else RED, RED_DARK)
    star(g, (0, 2.52, 0.29), 0.34, FRONT, GOLD_LIGHT, 0.2)
    strip(g, [(0.0, 0.42), (0.1, 0.38), (0.12, 0.0)], lambda k: mix(rgb(0x5a3a58), rgb(0xa87a90), k), x0=-1.5, x1=1.5)
    return g


def bunting():
    """A line of 13 little flags, 24 long, sagging in the middle; y = 0 is the ceiling."""
    g = Part(0)
    tones, line = [rgb(0xff5f8f), rgb(0xffd24a), rgb(0x6fc8ff), rgb(0xfff0d8)], lambda x: -0.62 - math.sin((x + 12) / 24 * math.pi) * 1.4
    for k in range(12):
        x0, x1 = k * 2 - 12, k * 2 - 10
        for s in (-1, 1):
            g.poly([(x0, line(x0) - 0.04, 0), (x1, line(x1) - 0.04, 0), (x1, line(x1) + 0.04, 0), (x0, line(x0) + 0.04, 0)], (0, 0, s), rgb(0x8a4a60), 0.05)
    for k in range(13):
        x, c = k * 2 - 12, tones[k % 4]
        y, w = line(x), 0.52
        x = max(-11.45, min(11.45, x))
        for s in (-1, 1):
            f = [g._vert(p, q, 0.12, None) for p, q in (((x - w, y, 0.02 * s), mix(c, (0.5, 0.1, 0.4), 0.18)), ((x, y - 0.03, 0.1 * s), mix(c, WHITE, 0.25)), ((x + w, y, 0.02 * s), mix(c, (0.5, 0.1, 0.4), 0.18)), ((x, y - 1.2, 0.02 * s), c))]
            for i in f:
                g.n[i] = Vector((0, 0.3, s)).normalized()
            g._faces([[f[0], f[1], f[3]], [f[1], f[2], f[3]]], (x, y - 0.4, -s))
        if k % 4 == 0:
            for s in (-1, 1):
                g.poly([(x - 0.03, y, 0), (x + 0.03, y, 0), (x + 0.03, 0, 0), (x - 0.03, 0, 0)], (0, 0, s), rgb(0x8a4a60))
    return g


def spotlight():
    """A stage lamp hanging from the tent, shining down; y = 0 is the ceiling. Its glass takes the colour of the beam."""
    g = Part(0)
    g.lathe([(0.09, 0.0), (0.09, -0.55)], 4, lambda p, k, a: IRON_LIGHT, away=(0, -0.3, 0))
    g.lathe([(0.0, -0.4), (0.36, -0.5), (0.54, -1.0), (0.56, -1.44), (0.7, -1.6)], 8, lambda p, k, a: mix(rgb(0x5a3a70), rgb(0xb088c8), 1 - k) if k < 0.7 else GOLD, glow=0.05, away=(0, -1.0, 0))
    g.lathe([(0.66, -1.58), (0.0, -1.76)], 8, lambda p, k, a: grey(0.8 + 0.2 * k), glow=0.9, tint=1, away=(0, -1.0, 0))
    return g


def lightbeam():
    """A soft cone of light, 13.3 high (up to the glass of the stage lamp) with its foot at y = 0 and 9 wide there. It fades out downwards."""
    g = Part(1)
    prof = [(0.6, 13.3), (1.9, 8.9), (3.2, 4.4), (4.5, 0.0)]
    g.lathe(prof, 16, lambda p, k, a: WHITE, away=(0, 6.6, 0))
    for i in range(len(g.v)):
        g.see[i] = 0.55 * smooth(-1.0, 13.3, g.v[i].y) if g.v[i].y > 0.1 else 0.0
    return g


def trapdoor():
    """A trap door in the sand: a striped wooden frame round a dark hole, its two lids thrown open."""
    g = Part(0)
    hole = [g._vert((x, 0.03, z), mix(NIGHT, rgb(0x6a3a78), 0.3), 0.02, 0) for x, z in ((-1.1, -1.1), (1.1, -1.1), (1.1, 1.1), (-1.1, 1.1))]
    mid = g._vert((0, 0.03, 0), DEEP, 0, 0)
    g._faces([[hole[k], hole[(k + 1) % 4], mid] for k in range(4)], (0, -3, 0))
    for k in range(4):   # the frame, five blocks to a side
        s = len(g.v)
        for j in range(5):
            x0, x1, c = -1.4 + j * 0.56, -1.4 + (j + 1) * 0.56 - 0.03, RED if j % 2 == k % 2 else CREAM
            if j == 4:
                continue
            g.poly([(x0, 0.22, 1.36), (x1, 0.22, 1.36), (x1, 0.22, 1.08), (x0, 0.22, 1.08)], UP, mix(c, WHITE, 0.2), 0.04)
            g.poly([(x0, 0, 1.46), (x1, 0, 1.46), (x1, 0.22, 1.36), (x0, 0.22, 1.36)], (0, 0.3, 1), mix(c, RED_DARK, 0.3), 0.02)
            g.poly([(x0, 0.03, 1.08), (x1, 0.03, 1.08), (x1, 0.22, 1.08), (x0, 0.22, 1.08)], (0, 0, -1), mix(c, NIGHT, 0.6))
        g.move(s, turn(k * math.pi / 2))
    for side in (-1, 1):   # the lids lean outwards on both sides
        s = len(g.v)
        g.box((0, 0, 0), (1.05, 0.12, 2.2), lambda p, n: mix(rgb(0x8a5430), rgb(0xd89a5c), 1 if n.y > 0.5 else 0.2), skip=('-y',))
        for z in (-0.72, 0.72):
            g.poly([(-0.5, 0.07, z - 0.12), (0.5, 0.07, z - 0.12), (0.5, 0.07, z + 0.12), (-0.5, 0.07, z + 0.12)], UP, IRON_LIGHT)
        star(g, (0, 0.075, 0), 0.34, UP, GOLD_LIGHT, 0.1, up=(0, 0, -1))
        g.move(s, turn(-side * 0.16, 'Z'), (side * 1.94, 0.14, 0))
    return g


def flap():
    """A way in through the canvas: a dark opening with its curtains tied back and a scalloped top. About 3.2 wide and 3.5 high."""
    g = Part(0)
    out = [(-1.5, 0.0), (-1.5, 2.6), (-0.9, 3.2), (0.9, 3.2), (1.5, 2.6), (1.5, 0.0)]
    ids = [g._vert((x, y, 0.03), mix(NIGHT, rgb(0x6a3a78), 0.3), 0.03, 0) for x, y in out]
    mid = g._vert((0, 1.3, 0.03), DEEP, 0, 0)
    g._faces([[ids[k], ids[(k + 1) % 6], mid] for k in range(6)], (0, 1, -3))
    for s in (-1, 1):
        rows = []
        for y, inner, puff in ((3.3, 0.02, 0.12), (2.5, 0.45, 0.24), (1.75, 0.95, 0.3), (1.3, 1.24, 0.2), (0.8, 1.08, 0.28), (0.0, 0.82, 0.34)):
            row = []
            for k in range(7):
                u = k / 6
                x, fold = inner + (1.72 - inner) * u, math.cos(k * math.pi) * 0.07
                tone = BLUE if k // 2 % 2 == 0 else CREAM
                row.append(g._vert((s * x, y, 0.06 + puff * (1 - abs(2 * u - 1) ** 2 * 0.8) + fold), mix(tone, BLUE_DARK if tone is BLUE else CREAM_DARK, 0.55 if k % 2 else 0.0), 0.05, 0))
            rows.append(row)
        g._faces([[a[k], a[k + 1], b[k + 1], b[k]] for a, b in zip(rows, rows[1:]) for k in range(6)], (0, 1.7, -6))
        g.poly([(s * 1.16, 1.2, 0.36), (s * 1.76, 1.28, 0.32), (s * 1.76, 1.46, 0.32), (s * 1.16, 1.4, 0.36)], FRONT, GOLD_LIGHT, 0.1)
        g.sweep([(s * 1.74, 0, 0.12), (s * 1.74, 3.4, 0.12)], (1, 0, 0), 0.2, 0.2, lambda p: mix(GOLD_DARK, GOLD_LIGHT, smooth(-1, 3.4, p.y)), glow=0.06, caps=False)
        g.lathe([(0.0, 3.32), (0.22, 3.5), (0.17, 3.72), (0.0, 3.84)], 6, brass(0.2), glow=0.1, at=(s * 1.74, 0, 0.14), away=(s * 1.74, 3.6, 0.14))
    for k in range(6):
        x, c = -1.5 + k * 0.6, ICING if k % 2 else RED
        g.poly([(x - 0.3, 3.55, 0.36), (x - 0.27, 3.08, 0.42), (x, 2.86, 0.43), (x + 0.27, 3.08, 0.42), (x + 0.3, 3.55, 0.36)], FRONT, lambda p: mix(c, mix(c, RED_DARK, 0.4), smooth(3.2, 3.5, p.y)), 0.06)
    strip(g, [(3.4, 0.36), (3.44, 0.46), (3.6, 0.44), (3.64, 0.0)], lambda k: mix(GOLD, GOLD_LIGHT, k), x0=-1.86, x1=1.86, glow=0.08)
    return g


# ---------- Bunker ----------
TIMBER, TIMBER_DARK, TIMBER_LIGHT = rgb(0x9a6236), rgb(0x4e2c1c), rgb(0xdca068)


def cavepost():
    """A rough-hewn post, 6.4 high, with an iron strap near the top."""
    g = Part(0)
    rows = [(0.4, 0.0), (0.33, 0.35), (0.31, 3.2), (0.34, 6.4)]
    g.lathe(rows, 7, lambda p, k, a: mix(TIMBER_DARK, mix(TIMBER, TIMBER_LIGHT, 0.6 * (round(a / TAU * 7) % 2)), smooth(-1.4, 3.0, p.y)), away=(0, 3, 0), bend=lambda p: p + Vector((math.sin(p.y * 1.1), 0, math.cos(p.y * 1.3))) * 0.03)
    g.lathe([(0.39, 5.0), (0.4, 5.28)], 7, lambda p, k, a: mix(IRON, IRON_LIGHT, k), away=(0, 5.1, 0))
    for s, x in ((1, 0.0), (-1, 0.05)):   # wedges at its foot
        g.box((x, 0.14, s * 0.42), (0.42, 0.28, 0.3), lambda p, n: mix(TIMBER_DARK, TIMBER_LIGHT, 0.8 if n.y > 0.5 else 0.35), skip=('-y',), top=0.6)
    return g


def cavelog():
    """One unit of a log lying along x, 0.6 thick, stretched by the game."""
    prof = [(math.cos(k / 7 * TAU) * 0.29, math.sin(k / 7 * TAU) * 0.29) for k in range(7)]
    return strip(Part(0), prof, lambda k: mix(TIMBER_DARK, TIMBER_LIGHT, 0.5 + 0.35 * math.cos(k * 6 / 7 * TAU) + (0.2 if round(k * 6) % 2 else 0)), glow=0.07, closed=True, soft=True)


def logstrap():
    """An iron strap round such a log with a studded plate; it hides where timbers meet."""
    g = Part(0)
    prof = [(math.cos(k / 7 * TAU) * 0.34, math.sin(k / 7 * TAU) * 0.34) for k in range(8)]
    strip(g, prof, lambda k: mix(IRON, IRON_LIGHT, 0.5 + 0.5 * math.cos(k * TAU)), x0=-0.17, x1=0.17)
    for s in (-1, 1):
        g.poly([(x, y, 0.36 * s) for x, y in circle(5, 0.07)], (0, 0, s), GOLD, 0.05)
    return g


def cavecrate():
    """A big crate, 2 wide and 1.9 high, with a mushroom painted on it."""
    g, rnd = Part(0), random.Random(5)
    w, h, b = 1.0, 1.9, 0.24
    for k in range(4):
        s = len(g.v)
        for j in range(4):   # boards behind the frame
            x0, tone = -0.92 + j * 0.46, rnd.uniform(0.15, 0.6)
            g.poly([(x0, 0, w - 0.07), (x0 + 0.44, 0, w - 0.07), (x0 + 0.44, h, w - 0.07), (x0, h, w - 0.07)], FRONT, lambda p: mix(TIMBER_DARK, mix(TIMBER, TIMBER_LIGHT, tone), 0.25 + 0.75 * smooth(0, h, p.y)))
        light = lambda p: mix(TIMBER, TIMBER_LIGHT, 0.2 + 0.8 * smooth(0, h, p.y))
        for q in (((-w, 0), (w, 0), (w, b), (-w, b)), ((-w, h - b), (w, h - b), (w, h), (-w, h)), ((-w, b), (b - w, b), (b - w, h - b), (-w, h - b)), ((w - b, b), (w, b), (w, h - b), (w - b, h - b))):
            g.poly([(x, y, w) for x, y in q], FRONT, light, 0.02)
        g.poly([(b - w, b, w), (w - b, b, w), (w - b, b, w - 0.07), (b - w, b, w - 0.07)], UP, TIMBER_LIGHT)
        for x, y in ((-0.88, 0.12), (0.88, 0.12), (-0.88, h - 0.12), (0.88, h - 0.12)):
            g.poly([(x + a, y + c, w + 0.01) for a, c in circle(4, 0.06)], FRONT, IRON_LIGHT)
        # the mark: a cream mushroom with a red cap
        g.poly([(-0.14, 0.5, w - 0.05), (0.14, 0.5, w - 0.05), (0.1, 0.95, w - 0.05), (-0.1, 0.95, w - 0.05)], FRONT, CREAM, 0.05)
        g.poly([(math.cos(a) * 0.44, 0.9 + math.sin(a) * 0.42, w - 0.04) for a in (i / 7 * math.pi for i in range(8))], FRONT, rgb(0xe0605c), 0.05)
        for x, y, r in ((-0.18, 1.08, 0.08), (0.14, 1.12, 0.1)):
            g.poly([(x + a, y + c, w - 0.03) for a, c in circle(5, r)], FRONT, CREAM, 0.05)
        g.move(s, turn(k * math.pi / 2))
    for j in range(4):   # the lid
        x0 = -1.04 + j * 0.52
        g.poly([(x0, h + 0.02, 1.04), (x0 + 0.5, h + 0.02, 1.04), (x0 + 0.5, h + 0.02, -1.04), (x0, h + 0.02, -1.04)], UP, mix(TIMBER, TIMBER_LIGHT, 0.55 + 0.4 * (j % 2)))
    g.poly([(-1, h, -1), (1, h, -1), (1, h, 1), (-1, h, 1)], UP, TIMBER_DARK)
    return g


def sandbag():
    """A plump sandbag, 2.1 long along x, tied at one end; it stands on y = 0."""
    g = Part(0)
    lo, main, hi = rgb(0x7a5a34), rgb(0xc8a066), rgb(0xf4dca8)
    def bend(p):
        x = p.x / 1.05
        fat = 1 + 0.16 * (1 - x * x)
        return Vector((p.x, max(-0.4, p.y * fat), p.z * fat))
    g.ball((0, 0.4, 0), (2.1, 0.9, 1.55), 10, 5, lambda p, k, a: mix(lo, mix(main, hi, smooth(0.5, 0.95, k)), smooth(0.05, 0.6, k)), bend=bend)
    skin = g.surface()
    for z in (-0.3, 0.3):   # stitches along the top
        for k in range(4):
            x = -0.54 + k * 0.36
            hit, n, _, _ = skin.ray_cast(Vector((x, 4, z)), Vector((0, -1, 0)))
            n = n if n.y > 0 else -n
            side = Vector((0.1, 0, 0.0))
            across = n.cross(side).normalized() * 0.035
            g.poly([hit + n * 0.015 - side - across, hit + n * 0.015 + side - across, hit + n * 0.015 + side + across, hit + n * 0.015 - side + across], n, mix(lo, main, 0.2))
    return g


def caverock():
    """A heap of three boulders, about 4.4 wide and 3 high."""
    g = Part(0)
    lo, main, hi = rgb(0x42343a), rgb(0x86766c), rgb(0xd0b898)
    boulder(g, (0, 0.95, 0), (4.3, 2.8, 4.0), 4, 11, 7, lo, main, hi)
    boulder(g, (0.8, 2.0, -0.4), (2.4, 1.9, 2.5), 9, 9, 5, mix(lo, main, 0.3), main, hi)
    boulder(g, (-1.35, 0.55, 1.2), (1.9, 1.5, 2.0), 2, 8, 5, lo, mix(main, lo, 0.2), hi)
    skin = g.surface()
    for x, z, r in ((0.7, -0.4, 0.95), (-0.75, 0.15, 0.6)):   # moss on top
        hit, n, _, _ = skin.ray_cast(Vector((x, 6, z)), Vector((0, -1, 0)))
        n = (n if n.y > 0 else -n) + UP
        g.patch(skin, hit, n, (0, 0, 1), (r, r * 0.8), 9, 2, lambda u, v, f: mix(rgb(0xb8cc6c), rgb(0x66783a), f), lift=0.02, puff=0.1, away=(0, 0.5, 0))
    return g


def cavestone():
    """A loose stone, about 1 wide and 0.6 high."""
    g = Part(0)
    boulder(g, (0, 0.18, 0), (1.0, 0.62, 0.84), 6, 7, 4, rgb(0x4a3a38), rgb(0x8c7a6a), rgb(0xd8c09c))
    return g


def caveroot():
    """A root hanging from the ceiling, 1 long from y = 0 down and 1 wide where it leaves the earth; stretched by the game."""
    g = Part(0)
    bark = lambda p, k, a: mix(rgb(0x4e2e20), rgb(0xc8966a), 0.2 + 0.35 * k + 0.35 * math.cos(a))
    g.tube([(0, 0.04, 0), (0.05, -0.12, 0.02), (0.02, -0.4, 0.06), (-0.12, -0.7, 0.0), (0.04, -1.0, 0.06)], [0.5, 0.22, 0.14, 0.08, 0], 6, bark)
    for side, y, seed in ((1, -0.14, 0.1), (-1, -0.32, -0.12)):
        g.tube([(side * 0.06, y, seed * 0.3), (side * 0.34, y - 0.12, seed), (side * 0.4, y - 0.42, seed * 1.6)], [0.1, 0.06, 0], 4, bark)
    return g


def cavemound():
    """A heap of loose earth, 2.7 wide and 0.8 high, with clods and pebbles round it."""
    g = Part(0)
    lo, main, hi = rgb(0x5a3622), rgb(0x8c5c38), rgb(0xb98654)
    g.lathe([(1.4, 0.0), (1.12, 0.26), (0.66, 0.6), (0.28, 0.78), (0, 0.8)], 11, lambda p, k, a: mix(lo, mix(main, hi, smooth(0.4, 1, k)), 0.15 + smooth(0, 0.5, k) * 0.85), away=(0, 0, 0),
            bend=lambda p: Vector((p.x * (1 + 0.1 * math.sin(math.atan2(p.x, p.z) * 3 + 1)), p.y * (1 + 0.12 * math.sin(p.x * 3 + p.z * 4)), p.z * (1 + 0.08 * math.cos(math.atan2(p.x, p.z) * 4)))))
    for x, z, r, s in ((1.2, 0.7, 0.42, 1), (-0.95, 1.05, 0.36, 2), (0.35, 0.8, 0.34, 3), (-0.6, -0.9, 0.4, 4)):
        stony = s % 2 == 0
        boulder(g, (x, r * 0.3 + (0.42 if s == 3 else 0), z), (r, r * 0.8, r), s, 6, 3, lo, rgb(0x8c7a6a) if stony else main, rgb(0xd8c09c) if stony else hi)
    return g


def run():
    pieces = {'cellarlamp_trim': cellarlamp(), 'cog10': cog(10), 'cog8': cog(8), 'cog8_window': cog(8, both=True), 'pendpivot': pivot(), 'pendbob': bob(), 'pendrod': rod(), 'shaftlamp': shaftlamp(),
              'lintel': lintel(), 'windowbars_trim': windowbars(), 'padpost': padpost(), 'padfoot': padfoot(), 'padcap': padcap(), 'padcoil_trim': padcoil(), 'paddrum': paddrum(),
              'fringe_trim': fringe(), 'tunnel_trim': tunnel(), 'bunting_trim': bunting(), 'spotlight_trim': spotlight(), 'lightbeam_trim': lightbeam(), 'trapdoor_trim': trapdoor(), 'tentflap_trim': flap(),
              'cavepost': cavepost(), 'cavelog': cavelog(), 'logstrap_trim': logstrap(), 'cavecrate': cavecrate(), 'sandbag': sandbag(), 'caverock': caverock(),
              'cavestone_trim': cavestone(), 'caveroot_trim': caveroot(), 'cavemound_trim': cavemound()}
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    made = build('mansion_b', parts, (0, 160, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'mansion_b.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    x = 0
    for n, o in made.items():
        if n == 'root':
            continue
        xs = [v.co.x for v in o.data.vertices]
        o.location.x, x = x - min(xs), x + max(xs) - min(xs) + 0.8
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
