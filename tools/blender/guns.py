"""The fourteen guns, all in one file: assets/props/guns.glb.

Every gun is one mesh in the space of the hand: the grip is at the origin and the barrel points along +z, at the size of
the code-built guns in src/models.js, which places them. The popper's wind-up key is a piece of its own, around its own axis.
Seen from behind and above in a hero's hand, and from the side on a counter at 1.8 times the size.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, build, export, triangles, TAU

FORWARD = Matrix.Rotation(math.pi / 2, 3, 'X')   # what kit spins around y lies along z
SHADE, SUN = rgb(0x2c1636), rgb(0xfff2cc)
OAK, IRON, DARK, BRASS, SILVER = rgb(0xa2602c), rgb(0x76828f), rgb(0x474a5c), rgb(0xf0b440), rgb(0xd2dae6)
CREAM, RED = rgb(0xfff0d8), rgb(0xe8304a)


def lit(c, deep=0.55, high=0.4):
    """Painted light: u is -1 underneath, 1 on top."""
    low, top = mix(c, SHADE, deep), mix(c, SUN, high)
    return lambda u: mix(mix(low, c, smooth(-0.9, 0.15, u)), top, smooth(0.3, 0.95, u))


def metal(c):
    """The same with a bright streak along the shoulder."""
    base, shine = lit(c, 0.6, 0.25), mix(c, (1, 1, 1), 0.7)
    return lambda u: mix(base(u), shine, smooth(0.25, 0.6, u) * smooth(1.0, 0.7, u))


def spin(part, profile, seg, paint, at=(0, 0, 0), glow=0.0, bend=None, squash=(1, 1), half=True):
    """A turned shape along z: barrels, rings, bells. profile: (radius, z). paint(u, z, angle)."""
    start, r0 = len(part.v), at
    step = 0.5 / seg * TAU if half else 0   # flat side up reads rounder than a corner
    twist = Matrix.Rotation(step, 3, 'Y')
    part.lathe(profile, seg, lambda p, t, a: paint(-math.cos(a + step), p.y, a + step), glow, squash=squash, bend=bend)
    return part.move(start, FORWARD @ twist, at)


def loft(part, rows, seg, paint, glow=0.0, square=0.55, open_=''):
    """A plump rounded beam along z: stocks and bodies. rows: (z, middle y, half width, half height). paint(u, z, share across). open_: ends that are out of sight, 'b' back and 'f' front."""
    rings = []
    for z, y, w, h in rows:
        ring = []
        for k in range(seg):
            a = (k + 0.5) / seg * TAU
            c, s = math.cos(a), math.sin(a)
            c, s = math.copysign(abs(c) ** square, c), math.copysign(abs(s) ** square, s)
            ring.append(part._vert((c * w, y + s * h, z), paint(s, z, c), glow, None))
        rings.append(ring)
    mid = lambda i: (0, rows[i][1], rows[i][0])
    for i in range(len(rows) - 1):
        a, b = rings[i], rings[i + 1]
        part._faces([[a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]] for k in range(seg)], (Vector(mid(i)) + Vector(mid(i + 1))) / 2)
    for i, back in ((0, 1), (-1, -1)):   # rounded ends
        if ('b' if back > 0 else 'f') in open_:
            continue
        z, y, w, h = rows[i]
        tip = part._vert((0, y, z - back * min(w, h) * 0.12), paint(0.1, z, 0), glow, None)
        part._faces([[rings[i][k], rings[i][(k + 1) % seg], tip] for k in range(seg)], Vector((0, y, z + back)))
    return part


def body(z0, z1, y, w, h, soft=0.02):
    """Rows for a plain rounded box."""
    return [(z0, y, w - soft, h - soft), (z0 + soft, y, w, h), (z1 - soft, y, w, h), (z1, y, w - soft, h - soft)]


def grip(part, c, top, low, w, d, lean=0.03, seg=8, z=0.0, flare=1.15):
    """A curved handle, a little wider at its foot."""
    main, dark, light = c, mix(c, SHADE, 0.5), mix(c, SUN, 0.35)
    n = Vector((0, 1, 0))
    path = [(0, top, z), (0, top * 0.45 + low * 0.55, z - lean * 0.35), (0, low + (top - low) * 0.1, z - lean), (0, low, z - lean)]
    part.tube(path, [w, w * 0.92, w * flare, w * 0.55], seg, lambda p, t, a: mix(mix(main, dark, smooth(0.35, 1, t)), light, max(0, -math.sin(a)) * 0.5), side=(1, 0, 0), flat=d / w)
    k = len(part.v) - seg
    part._faces([[k, k + i, k + i + 1] for i in range(1, seg - 1)], (0, low + 0.05, z - lean))
    return part


def guard(part, z0, z1, top, low, c=BRASS, r=0.011):
    """Trigger and the ring around it."""
    m = (z0 + z1) / 2
    part.tube([(0, top, z0), (0, low + 0.012, z0 + 0.015), (0, low, m), (0, low + 0.012, z1 - 0.015), (0, top, z1)], [r] * 5, 4, lambda p, t, a: mix(mix(c, SHADE, 0.3), mix(c, SUN, 0.4), t), side=(1, 0, 0))
    part.tube([(0, top, m), (0, (top + low) / 2, m + 0.004), (0, low + 0.02, m - 0.012)], [r, r * 0.8, 0], 3, lambda p, t, a: mix(DARK, SHADE, 0.3), side=(1, 0, 0))


def thorn(part, at, out, size, c, tip=rgb(0xfff6c0), seg=4):
    at, out = Vector(at), Vector(out).normalized()
    part.tube([at - out * size * 0.2, at + out * size], [size * 0.42, 0], seg, lambda p, t, a: mix(c, tip, t))


def leaf(part, at, to, wide, c, up=(0, 1, 0)):
    """A folded leaf, seen from both sides."""
    at, to = Vector(at), Vector(to)
    d = to - at
    side = d.cross(Vector(up)).normalized() * wide
    n = side.cross(d).normalized()
    n = n if n.dot(Vector(up)) >= 0 else -n
    m = at + d * 0.45
    pts = [at, m + side + n * wide * 0.35, to, m - side + n * wide * 0.35, m]
    dark, light = mix(c, SHADE, 0.3), mix(c, SUN, 0.35)
    for s in (1, -1):
        ids = [part._vert(p + n * 0.001 * s, q, 0, None) for p, q in zip(pts, (dark, light, c, light, dark))]
        for i in ids:
            part.n[i] = n * s
        part._faces([[ids[0], ids[1], ids[4]], [ids[1], ids[2], ids[4]], [ids[2], ids[3], ids[4]], [ids[3], ids[0], ids[4]]], m - n * s)


def knobbly(p, much, count, turn=0.0):
    """Ridges around a turned shape, for bend. Only outwards: moving points along the axis too makes the ends jagged."""
    k = 1 + much * math.cos(math.atan2(p.x, p.z) * count + turn)
    return Vector((p.x * k, p.y, p.z * k))


def band(part, r, z, half, seg, c=BRASS, at=(0, 0, 0)):
    """A thin metal ring around a barrel."""
    paint = metal(c)
    return spin(part, [(r - 0.012, z - half), (r, z - half * 0.5), (r, z + half * 0.5), (r - 0.012, z + half)], seg, lambda u, zz, a: paint(u), at)


def bore(part, r, z, seg, at, c=rgb(0x241a2a), out=1, glow=0.0):
    """The dark inside of a barrel, or any round plate that looks forward (out=1) or back."""
    return part.poly([(at[0] + math.cos((k + 0.5) / seg * TAU) * r, at[1] + math.sin((k + 0.5) / seg * TAU) * r, z) for k in range(seg)], (0, 0, out), c, glow)


def star(part, at, out, up, r, c, points=5, inner=0.5, glow=0.25, puff=0.012):
    """A puffy little star lying on a surface."""
    at, out = Vector(at), Vector(out).normalized()
    side = Vector(up).cross(out).normalized()
    top = out.cross(side)
    mid = part._vert(at + out * puff, mix(c, (1, 1, 1), 0.6), glow, None)
    ring = [part._vert(at + (side * math.sin(k / points * math.pi) + top * math.cos(k / points * math.pi)) * r * (inner if k % 2 else 1), c, glow, None) for k in range(points * 2)]
    part._faces([[mid, ring[k], ring[(k + 1) % len(ring)]] for k in range(len(ring))], at - out)



# ---------- wood and iron ----------
def acorn():
    """A big acorn, cap to the back, with a stubby iron barrel growing out of its tip."""
    g = Part(0)
    nut, cap = lit(rgb(0xd8893a), 0.5, 0.5), lit(rgb(0x8a5426), 0.5, 0.3)
    y = 0.066
    spin(g, [(0.06, 0.006), (0.088, 0.0), (0.0905, -0.035), (0.074, -0.09), (0.0, -0.135)], 12, lambda u, z, a: mix(cap(u), SHADE, 0.25 if round(a / TAU * 24) % 4 < 2 else 0), (0, y, 0), bend=lambda p: knobbly(p, 0.045, 6, p.y / 0.04 * math.pi))
    g.tube([(0, y, -0.125), (0, y + 0.012, -0.15), (0, y + 0.036, -0.172)], [0.018, 0.014, 0], 5, lambda p, t, a: mix(rgb(0x6a4220), rgb(0xb07a40), t))
    spin(g, [(0.078, 0.0), (0.079, 0.05), (0.066, 0.105), (0.044, 0.14)], 12, lambda u, z, a: nut(u), (0, y, 0))
    iron = metal(IRON)
    spin(g, [(0.046, 0.13), (0.046, 0.205), (0.068, 0.225), (0.069, 0.252), (0.056, 0.27), (0.034, 0.262)], 10, lambda u, z, a: iron(u), (0, y, 0))
    bore(g, 0.036, 0.262, 10, (0, y))
    band(g, 0.057, 0.145, 0.016, 10, at=(0, y, 0))
    grip(g, OAK, 0.0, -0.183, 0.047, 0.056, z=0.012, lean=0.028)
    guard(g, 0.05, 0.125, 0.0, -0.062)
    return g


def bramble():
    """A little dark machine pistol overgrown by a thorny vine; the magazine is a fat green thorn."""
    g = Part(0)
    dark, vine = metal(rgb(0x5a5668)), rgb(0x86cc48)
    loft(g, [(-0.1, 0.035, 0.045, 0.055), (-0.08, 0.04, 0.056, 0.074), (0.1, 0.04, 0.06, 0.08), (0.3, 0.045, 0.054, 0.07), (0.34, 0.05, 0.038, 0.05)], 10, lambda u, z, c: dark(u))
    iron = metal(IRON)
    spin(g, [(0.034, 0.33), (0.034, 0.45), (0.05, 0.47), (0.054, 0.54), (0.044, 0.57), (0.03, 0.562)], 8, lambda u, z, a: iron(u), (0, 0.06, 0))
    bore(g, 0.031, 0.562, 8, (0, 0.06))
    path = [(0, -0.02, 0.15), (0, -0.1, 0.158), (0, -0.19, 0.18), (0, -0.27, 0.215), (0, -0.303, 0.24)]
    green = rgb(0x58a83e)
    g.tube(path, [0.05, 0.052, 0.046, 0.032, 0], 8, lambda p, t, a: mix(mix(green, SUN, max(0, -math.sin(a)) * 0.3), rgb(0xd8e07a), smooth(0.55, 1, t)), side=(1, 0, 0), flat=1.1)
    # the vine winds round body and barrel
    n, turns, line, r = 15, 2.6, [], []
    for k in range(n):
        t = k / (n - 1)
        a = t * turns * TAU + 2.2
        w, h = (0.062, 0.078) if t < 0.72 else (0.045, 0.05)
        line.append(Vector((math.sin(a) * w * 0.98, 0.043 + 0.012 * t + math.cos(a) * h, -0.07 + t * 0.5)))
        r.append(0.023 * (1 - 0.4 * t) if 0 < k < n - 1 else 0)
    line = [Vector((max(-0.054, min(0.054, p.x)), p.y, p.z)) for p in line]
    g.tube(line, r, 4, lambda p, t, a: mix(mix(vine, SHADE, 0.25), mix(vine, SUN, 0.35), 0.5 - 0.5 * math.sin(a)))
    for z, y in ((-0.02, 0.118), (0.12, 0.122), (0.25, 0.117)):
        thorn(g, (0, y - 0.012, z), (0, 1, -0.9), 0.045, vine)
    for s in (-1, 1):
        thorn(g, (s * 0.028, -0.12, 0.2), (s * 0.6, 0.1, 1), 0.05, green)
    leaf(g, (0.02, 0.112, 0.3), (0.058, 0.125, 0.42), 0.036, rgb(0x7cc04a))
    leaf(g, (-0.02, 0.112, 0.3), (-0.06, 0.122, 0.18), 0.034, rgb(0x7cc04a))
    grip(g, OAK, -0.01, -0.19, 0.042, 0.05, z=-0.045, lean=0.03)
    return g


def rings(part, z, y, w, h, out, c=rgb(0xe8b878), dark=OAK):
    """Tree rings on a sawn end that looks along `out` (+1 or -1)."""
    for k, share in enumerate((1.0, 0.72, 0.4)):
        part.poly([(math.cos(i / 8 * TAU) * w * share, y + math.sin(i / 8 * TAU) * h * share, z + out * 0.002 * k) for i in range(8)], (0, 0, out), c if k % 2 == 0 else mix(c, dark, 0.55))


def ironbark():
    """Logs held together with iron: a sawn stock, a bark-covered handguard and a sprouting leaf."""
    g = Part(0)
    oak, bark, iron = lit(OAK, 0.5, 0.4), lit(rgb(0x8a5230), 0.6, 0.3), metal(IRON)
    loft(g, [(-0.31, -0.012, 0.058, 0.082), (-0.27, -0.005, 0.066, 0.086), (-0.12, 0.018, 0.048, 0.056), (0.03, 0.03, 0.056, 0.07)], 10, lambda u, z, c: oak(u), square=0.7, open_='f')
    rings(g, -0.318, -0.012, 0.05, 0.07, -1)
    loft(g, body(0.0, 0.4, 0.042, 0.07, 0.086, 0.022), 8, lambda u, z, c: iron(u), open_='b')
    for s in (-1, 1):   # a brass oak leaf let into either side
        g.poly([(s * 0.0712, 0.043 + b * 0.046, 0.2 + a * 0.1) for a, b in ((-1, -0.25), (-0.35, -0.8), (0.45, -0.75), (1, 0), (0.45, 0.75), (-0.35, 0.8), (-1, 0.25))], (s, 0, 0), lambda p: mix(BRASS, SUN, smooth(0.02, 0.09, p.y) * 0.6))
        g.poly([(s * 0.072, 0.043 + b, 0.2 + a) for a, b in ((-0.13, -0.006), (0.06, -0.004), (0.06, 0.004), (-0.13, 0.006))], (s, 0, 0), mix(BRASS, SHADE, 0.45))
    # the log under the barrel, with ridges of bark
    spin(g, [(0.052, 0.385), (0.069, 0.405), (0.068, 0.6), (0.052, 0.62)], 10, lambda u, z, a: mix(bark(u), SHADE, 0.18 if int(a / TAU * 10) % 2 else 0), (0, 0.022, 0), bend=lambda p: knobbly(p, 0.03, 5), squash=(1, 0.92))
    bore(g, 0.05, 0.621, 10, (0, 0.022), rgb(0xe8b878))
    spin(g, [(0.032, 0.6), (0.032, 0.725), (0.049, 0.745), (0.05, 0.8), (0.04, 0.82), (0.028, 0.812)], 8, lambda u, z, a: iron(u), (0, 0.07, 0))
    bore(g, 0.029, 0.812, 8, (0, 0.07))
    for z in (0.44, 0.57):
        band(g, 0.0755, z, 0.018, 10, at=(0, 0.022, 0))
    g.tube([(0, -0.02, 0.21), (0, -0.12, 0.225), (0, -0.22, 0.26), (0, -0.295, 0.3), (0, -0.302, 0.302)], [0.045, 0.046, 0.044, 0.042, 0], 8, lambda p, t, a: mix(mix(DARK, SHADE, t * 0.5), IRON, max(0, -math.sin(a)) * 0.7), side=(1, 0, 0), flat=1.45)
    leaf(g, (0, 0.09, 0.49), (0.066, 0.12, 0.6), 0.036, rgb(0x7cc04a))
    guard(g, 0.04, 0.13, -0.035, -0.1)
    return g


def thunder():
    """Twin trumpets that flare like a blunderbuss, with a golden bolt on either side."""
    g = Part(0)
    oak, iron, dark, gold = lit(OAK, 0.5, 0.4), metal(IRON), metal(rgb(0x5c6076)), metal(BRASS)
    loft(g, [(-0.29, -0.022, 0.058, 0.082), (-0.25, -0.02, 0.07, 0.088), (-0.1, 0.0, 0.05, 0.062), (0.05, 0.01, 0.07, 0.075)], 10, lambda u, z, c: oak(u), square=0.7, open_='f')
    rings(g, -0.298, -0.022, 0.05, 0.07, -1)
    loft(g, body(0.02, 0.26, 0.018, 0.09, 0.088, 0.022), 8, lambda u, z, c: iron(u), open_='b')
    for s in (-1, 1):
        spin(g, [(0.044, 0.24), (0.038, 0.66)], 8, lambda u, z, a: dark(u), (s * 0.053, 0.063, 0))
        spin(g, [(0.038, 0.655), (0.044, 0.72), (0.051, 0.765), (0.046, 0.782), (0.034, 0.765)], 8, lambda u, z, a: gold(u), (s * 0.053, 0.063, 0))
        bore(g, 0.036, 0.765, 8, (s * 0.053, 0.063))
        bolt = [(0.215, 0.085), (0.125, 0.012), (0.155, 0.006), (0.075, -0.055), (0.175, -0.004), (0.142, 0.006)]
        # drawn as two triangles and a waist, so every piece is convex
        x = s * 0.0945
        for tri in ((0, 1, 4), (0, 4, 5), (2, 3, 4), (1, 2, 4)):
            g.poly([(x, bolt[i][1] + 0.012, bolt[i][0]) for i in tri], (s, 0, 0), lambda p: mix(rgb(0xffc21e), rgb(0xfff59a), smooth(-0.05, 0.1, p.y)), glow=0.4)
    loft(g, [(0.3, -0.03, 0.062, 0.036), (0.34, -0.036, 0.09, 0.05), (0.52, -0.028, 0.074, 0.038)], 8, lambda u, z, c: oak(u), square=0.7)
    loft(g, [(0.6, 0.063, 0.096, 0.046), (0.63, 0.063, 0.096, 0.046)], 10, lambda u, z, c: gold(u), square=0.6)
    guard(g, 0.05, 0.15, -0.055, -0.108)
    return g


def longreach():
    """A very long rifle with a fat brass spyglass of ice-blue glass."""
    g = Part(0)
    oak, iron, dark, gold = lit(OAK, 0.5, 0.4), metal(IRON), metal(rgb(0x565a74)), metal(BRASS)
    loft(g, [(-0.33, -0.01, 0.045, 0.072), (-0.29, -0.004, 0.057, 0.078), (-0.13, 0.008, 0.042, 0.046), (0.02, 0.02, 0.055, 0.066), (0.2, 0.03, 0.055, 0.056), (0.36, 0.04, 0.042, 0.042)], 10, lambda u, z, c: oak(u), square=0.7)
    rings(g, -0.337, -0.01, 0.038, 0.06, -1)
    spin(g, [(0.035, 0.34), (0.03, 0.9)], 8, lambda u, z, a: iron(u), (0, 0.06, 0))
    spin(g, [(0.03, 0.89), (0.046, 0.91), (0.051, 1.02), (0.042, 1.05), (0.026, 1.04)], 8, lambda u, z, a: gold(u), (0, 0.06, 0))
    bore(g, 0.027, 1.04, 8, (0, 0.06))
    for z in (0.38, 0.62):
        band(g, 0.047, z, 0.022, 8, at=(0, 0.06, 0))
    spin(g, [(0.036, -0.056), (0.044, -0.04), (0.034, -0.005), (0.034, 0.14), (0.052, 0.19), (0.053, 0.255), (0.042, 0.268)], 9, lambda u, z, a: gold(u) if z < -0.01 or z > 0.18 else dark(u), (0, 0.175, 0))
    for z, back in ((-0.052, -1), (0.262, 1)):   # glass at both ends
        for r, c, lift, glow in ((0.042 if back > 0 else 0.035, rgb(0x58b8e8), 0, 0.3), (0.02, rgb(0xd8f8ff), 0.002, 0.45)):
            g.poly([(math.cos(k / 8 * TAU) * r + (0 if lift == 0 else 0.01), 0.175 + math.sin(k / 8 * TAU) * r + (0 if lift == 0 else 0.012), z + back * lift) for k in range(8)], (0, 0, back), c, glow)
    for z in (0.03, 0.12):
        g.box((0, 0.112, z), (0.034, 0.085, 0.03), lambda p, n: mix(mix(BRASS, SHADE, 0.4), BRASS, smooth(-0.04, 0.04, p.y)), skip=('-y', '+y'))
    guard(g, -0.03, 0.07, -0.035, -0.083)
    return g


# ---------- the odd ones ----------
def glass(part, at, size, seg, count, deep, clear, froth=None, bubbles=()):
    """A glass ball painted as if light shone through it: deep below, a bright edge, a window of light on top and bubbles inside."""
    part.ball(at, size, seg, count, lambda p, t, a: mix(deep, clear, smooth(-0.42, 0.42, p.y / size[1])), glow=0.16)
    for (dx, dy, dz), r in bubbles:
        n = Vector((dx, dy, dz)).normalized()
        out = Vector(at) + Vector((n.x * size[0], n.y * size[1], n.z * size[2])) / 2
        up = Vector((0, 1, 0)) if abs(n.y) < 0.9 else Vector((0, 0, 1))
        side = up.cross(n).normalized()
        top = n.cross(side)
        mid = part._vert(out + n * r * 0.25, (1, 1, 1), 0.35, None)
        ring = [part._vert(out + (side * math.cos(k / 6 * TAU) + top * math.sin(k / 6 * TAU)) * r - n * r * r * 2.4, mix(clear, (1, 1, 1), 0.35), 0.2, None) for k in range(6)]
        part._faces([[mid, ring[k], ring[(k + 1) % 6]] for k in range(6)], out - n)
    return part


def bubble():
    """A soap tank in blue glass on a coral body, blowing through a brass horn with a bubble-wand rim."""
    g = Part(0)
    coral, gold, aqua = lit(rgb(0xe8703c), 0.45, 0.4), metal(BRASS), lit(rgb(0x7fdcf8), 0.35, 0.6)
    glass(g, (0, 0.225, 0.02), (0.36, 0.352, 0.356), 12, 8, rgb(0x3aa0dc), rgb(0xc4f4ff),
          bubbles=(((-0.75, 0.5, 0.35), 0.034), ((-0.8, 0.1, 0.6), 0.02), ((0.75, 0.45, 0.4), 0.034), ((0.8, 0.05, 0.6), 0.02), ((0.5, 0.75, -0.55), 0.04), ((-0.35, 0.6, -0.8), 0.028), ((0.25, 0.3, -1), 0.02)))
    loft(g, body(-0.13, 0.21, 0.02, 0.1, 0.1, 0.035), 10, lambda u, z, c: coral(u), square=0.65)
    spin(g, [(0.07, 0.19), (0.062, 0.26), (0.074, 0.36), (0.11, 0.47)], 10, lambda u, z, a: gold(u), (0, 0.04, 0))
    spin(g, [(0.1, 0.455), (0.131, 0.47), (0.133, 0.51), (0.112, 0.53), (0.0, 0.43)], 12, lambda u, z, a: rgb(0x3a86c0) if z == 0.43 else aqua(u), (0, 0.04, 0), glow=0.12)
    grip(g, OAK, -0.06, -0.24, 0.046, 0.05, z=-0.03, lean=0.02)
    guard(g, 0.02, 0.11, -0.075, -0.14)
    return g


def honey():
    """A straw beehive full of glowing honey, dripping onto a wooden cannon."""
    g = Part(0)
    straw, wood, brown = lit(rgb(0xffc238), 0.35, 0.55), lit(rgb(0xa8642c), 0.5, 0.4), lit(rgb(0x9a6424), 0.5, 0.35)
    amber, bright = rgb(0xf59a12), rgb(0xffdc62)
    # four fat coils and a knob
    coils = [(0.128, 0.09), (0.168, 0.13), (0.15, 0.17), (0.166, 0.21), (0.138, 0.25), (0.13, 0.285), (0.09, 0.32), (0.05, 0.355), (0.036, 0.38), (0.0, 0.39)]
    dip = {0.17, 0.25, 0.32}
    g.lathe(coils, 10, lambda p, t, a: mix(rgb(0xffc238), rgb(0xffe890), smooth(0.1, 0.36, p.y)) if round(p.y, 3) not in dip else rgb(0xd07c14), glow=0.2)
    door = [(math.cos(k / 8 * TAU) * 0.04, 0.17 + math.sin(k / 8 * TAU) * 0.036, -0.172) for k in range(8)]
    g.poly(door, (0, 0, -1), rgb(0x5a2c10))
    loft(g, body(-0.17, 0.22, 0.0, 0.1, 0.108, 0.035), 8, lambda u, z, c: brown(u), square=0.65, open_='f')
    # honey running down both sides from under the hive
    for s in (-1, 1):
        for z, low, r in ((-0.075, 0.01, 0.028), (0.0, -0.055, 0.034)):
            g.tube([(s * 0.088, 0.1, z), (s * 0.1, 0.05 + low * 0.5, z), (s * 0.1, low, z), (s * 0.1, low - r * 0.9, z)], [r, r * 0.72, r, 0], 4, lambda p, t, a: mix(bright, amber, t), glow=0.22, side=(0, 0, 1), flat=0.4)
    spin(g, [(0.098, 0.2), (0.098, 0.41), (0.112, 0.45), (0.112, 0.515), (0.076, 0.53)], 10, lambda u, z, a: wood(u), (0, 0.03, 0))
    bore(g, 0.078, 0.529, 10, (0, 0.03), rgb(0xc8700c))
    for z in (0.27, 0.38):
        band(g, 0.109, z, 0.018, 10, at=(0, 0.03, 0))
    grip(g, mix(DARK, OAK, 0.35), -0.08, -0.25, 0.046, 0.05, z=-0.04, lean=0.02)
    # a drop hanging from the mouth
    g.tube([(0, -0.03, 0.52), (0, -0.07, 0.533), (0, -0.105, 0.53), (0, -0.13, 0.53)], [0.05, 0.03, 0.03, 0], 5, lambda p, t, a: mix(bright, amber, t), glow=0.25, side=(1, 0, 0), flat=0.5)
    return g


def spark():
    """A lightning coil: four glowing rings that shrink towards a crackling ball."""
    g = Part(0)
    dark, iron, gold = metal(rgb(0x545a78)), metal(IRON), metal(BRASS)
    hot, blue = rgb(0xd8f6ff), rgb(0x48b4ff)
    loft(g, [(-0.14, 0.0, 0.05, 0.062), (-0.11, 0.004, 0.068, 0.084), (0.2, 0.012, 0.07, 0.082), (0.26, 0.03, 0.05, 0.058)], 10, lambda u, z, c: dark(u), square=0.65)
    spin(g, [(0.03, 0.24), (0.028, 0.66)], 6, lambda u, z, a: iron(u), (0, 0.05, 0))
    for k in range(4):
        r, z = 0.088 - k * 0.0095, 0.32 + k * 0.098
        spin(g, [(r - 0.042, z - 0.024), (r, z - 0.013), (r, z + 0.013), (r - 0.042, z + 0.024)], 9, lambda u, zz, a, z=z: blue if abs(zz - z) < 0.02 else hot, (0, 0.05, 0), glow=0.3)
    g.ball((0, 0.05, 0.706), (0.088, 0.088, 0.088), 8, 4, lambda p, t, a: mix(blue, (1, 1, 1), smooth(-0.04, 0.03, p.y)), glow=0.5)
    spin(g, [(0.0, -0.144), (0.034, -0.138), (0.042, -0.11)], 8, lambda u, z, a: gold(u), (0, 0.01, 0))
    for s in (-1, 1):   # a window on the charge inside
        for w, h, c, x, glow in ((0.085, 0.036, BRASS, 0.0715, 0.05), (0.07, 0.024, rgb(0x7fdcff), 0.0735, 0.45)):
            g.poly([(s * x, 0.02 + b * h, 0.05 + a * w) for a, b in ((-1, -0.4), (-0.8, -1), (0.8, -1), (1, -0.4), (1, 0.4), (0.8, 1), (-0.8, 1), (-1, 0.4))], (s, 0, 0), lambda p, c=c: mix(c, (1, 1, 1), smooth(0.02, 0.06, p.y) * 0.5), glow)
    grip(g, OAK, -0.05, -0.243, 0.046, 0.052, z=-0.02, lean=0.03)
    guard(g, 0.03, 0.12, -0.06, -0.125)
    return g


def drill():
    """A round orange motor with a big spiral drill for a nose."""
    g = Part(0)
    shell, gold = lit(rgb(0xee7434), 0.45, 0.4), metal(BRASS)
    loft(g, [(-0.16, 0.012, 0.055, 0.06), (-0.12, 0.004, 0.084, 0.09), (0.02, 0.0, 0.0935, 0.1), (0.2, 0.012, 0.09, 0.094), (0.26, 0.025, 0.07, 0.078)], 10, lambda u, z, c: shell(u), square=0.75, open_='f')
    # a cream stripe round the middle
    loft(g, [(0.075, 0.003, 0.0955, 0.1025), (0.13, 0.006, 0.0945, 0.1005)], 10, lambda u, z, c: lit(CREAM, 0.35, 0.2)(u), square=0.75, open_='bf')
    spin(g, [(0.07, 0.24), (0.095, 0.252), (0.0975, 0.285), (0.085, 0.302)], 12, lambda u, z, a: gold(u), (0, 0.03, 0))
    steel, groove = metal(rgb(0xe8eef6)), rgb(0x505876)
    rows, seg, tip, base = 8, 10, 0.712, 0.295
    # the screw: every ring is turned a little further, and one side of it stands out as the cutting edge
    grid = []
    for i in range(rows):
        t = i / (rows - 1)
        ring = []
        for k in range(1 if i == rows - 1 else seg):
            a = k / seg * TAU + t * 3.6
            edge = 0.5 + 0.5 * math.cos((k / seg) * TAU * 2)
            r = 0.088 * (1 - t) ** 0.9 * (0.7 + 0.32 * edge)
            u = math.sin(a)
            ring.append(g._vert((math.cos(a) * r, 0.03 + u * r, base + (tip - base) * t), mix(groove, steel(u), smooth(0.1, 0.75, edge)), 0, None))
        grid.append(ring)
    for i in range(rows - 1):
        a, b = grid[i], grid[i + 1]
        z = base + (tip - base) * (i + 0.5) / (rows - 1)
        g._faces([list(dict.fromkeys([a[k], a[(k + 1) % seg], b[(k + 1) % len(b)], b[k % len(b)]])) for k in range(seg)], (0, 0.03, z - 0.05))
    # vents and a pull knob at the back
    for s in (-1, 1):
        for k in range(3):
            z = -0.09 + k * 0.045
            g.poly([(s * 0.0955, -0.035, z), (s * 0.0955, -0.035, z + 0.018), (s * 0.0955, 0.035, z + 0.028), (s * 0.0955, 0.035, z + 0.01)], (s, 0, 0), rgb(0x6a2a1c))
    g.tube([(0, 0.09, -0.07), (0, 0.128, -0.05), (0, 0.137, 0.02), (0, 0.128, 0.16), (0, 0.09, 0.18)], [0.02] * 5, 5, lambda p, t, a: mix(DARK, IRON, max(0, -math.sin(a)) * 0.8), side=(1, 0, 0), flat=0.6)
    grip(g, mix(DARK, OAK, 0.2), -0.07, -0.285, 0.044, 0.058, z=0.02, lean=0.03)
    guard(g, 0.06, 0.15, -0.085, -0.15)
    return g


def comet():
    """A fat violet rocket tube with a golden star tail, and a comet peeping out of the pink mouth."""
    g = Part(0)
    violet, pink, gold = lit(rgb(0x7a48b4), 0.5, 0.35), lit(rgb(0xff78d2), 0.4, 0.5), metal(rgb(0xffd23c))
    y = 0.075
    spin(g, [(0.134, -0.16), (0.15, 0.1), (0.13, 0.6)], 12, lambda u, z, a: mix(violet(u), rgb(0x3c2478), smooth(0.35, -0.2, z) * 0.35), (0, y, 0))
    spin(g, [(0.128, 0.575), (0.158, 0.59), (0.166, 0.63), (0.158, 0.67), (0.135, 0.68), (0.118, 0.66), (0.11, 0.56)], 12, lambda u, z, a: rgb(0x4a2070) if z == 0.56 else pink(u), (0, y, 0), glow=0.08)
    g.ball((0, y, 0.565), (0.215, 0.215, 0.2), 9, 5, lambda p, t, a: mix(rgb(0xffb428), rgb(0xfffbd0), smooth(-0.02, 0.09, p.z)), glow=0.45)
    # the tail: a golden bell with star points
    spin(g, [(0.13, -0.13), (0.158, -0.17), (0.164, -0.21), (0.145, -0.25), (0.105, -0.236)], 12, lambda u, z, a: gold(u), (0, y, 0), glow=0.08)
    for k, (size, c) in enumerate(((0.11, rgb(0xff7a30)), (0.062, rgb(0xffe27a)))):   # embers inside
        bore(g, size, -0.232 - k * 0.002, 12 - k * 4, (0, y), c, -1, 0.3)
    for s in (-1, 1):
        star(g, (s * 0.146, y + 0.01, 0.12), (s, 0.05, 0), (0, 1, 0), 0.075, rgb(0xffdc48))
        star(g, (s * 0.137, y + 0.045, 0.36), (s, 0.35, 0), (0, 1, 0), 0.036, rgb(0xffb0e8))
        star(g, (s * 0.137, y - 0.04, 0.3), (s, -0.3, 0), (0, 1, 0), 0.028, rgb(0xfff0a0), points=4)
    star(g, (0, y + 0.147, 0.24), (0, 1, 0), (0, 0, 1), 0.06, rgb(0xffdc48))
    g.tube([(0, y + 0.12, -0.03), (0, y + 0.158, 0.0), (0, y + 0.12, 0.04)], [0.02, 0.024, 0.018], 5, lambda p, t, a: rgb(0xffd23c), side=(1, 0, 0), glow=0.05)
    grip(g, mix(DARK, rgb(0x7a48b4), 0.25), -0.03, -0.253, 0.048, 0.06, z=0.07, lean=0.02)
    return g


def popper():
    """A brass pop gun with a cork in its mouth."""
    g = Part(0)
    brass, oak = metal(rgb(0xe0a04c)), lit(rgb(0xb0703a), 0.5, 0.4)
    y = 0.05
    loft(g, [(-0.08, y, 0.06, 0.066), (-0.05, y, 0.078, 0.086), (0.09, y, 0.078, 0.084), (0.12, y, 0.056, 0.06)], 8, lambda u, z, c: oak(u), square=0.65, open_='f')
    spin(g, [(0.06, 0.1), (0.067, 0.36), (0.092, 0.47), (0.1, 0.5), (0.096, 0.528), (0.066, 0.53)], 8, lambda u, z, a: metal(rgb(0xffd478))(u) if z > 0.4 else brass(u), (0, y, 0))
    spin(g, [(0.066, 0.515), (0.078, 0.56), (0.066, 0.6), (0.0, 0.617)], 8, lambda u, z, a: mix(lit(rgb(0xe8442e), 0.4, 0.4)(u), rgb(0xffb08a), 0.3 if z > 0.61 else 0), (0, y, 0))
    grip(g, OAK, 0.0, -0.203, 0.047, 0.056, z=-0.025, lean=0.028, seg=6)
    g.tube([(0, -0.02, 0.03), (0, -0.08, 0.06), (0, -0.02, 0.11)], [0.011] * 3, 3, lambda p, t, a: BRASS, side=(1, 0, 0))
    return g


def popper_key():
    """The wind-up key, a brass butterfly turning around its own middle."""
    k = Part(0)
    gold, light, hole = rgb(0xf0b030), rgb(0xffec9c), rgb(0x8a5416)
    for s in (-1, 1):
        loop = lambda r, z: [(s * 0.083 + math.cos(i / 8 * TAU) * 0.062 * r, math.sin(i / 8 * TAU) * 0.055 * r, z) for i in range(8)]
        rows = [[k._vert(p, c, 0, None) for p in loop(r, z)] for r, z, c in ((0.6, -0.014, light), (1.0, -0.006, gold), (0.9, 0.014, mix(gold, SHADE, 0.3)))]
        for a, b in zip(rows[:-1], rows[1:]):
            k._faces([[a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i]] for i in range(8)], (s * 0.083, 0, 0.004))
        k.poly(loop(0.64, -0.008), (0, 0, -1), hole)
    k.tube([(0, 0, 0.05), (0, 0, -0.022)], [0.022, 0.026], 5, lambda p, t, a: mix(gold, light, t))
    return k


def pinwheel():
    """Five firework tubes in a ring, with a paper pinwheel in front."""
    g = Part(0)
    violet, gold = lit(rgb(0x7a48b4), 0.5, 0.35), metal(rgb(0xffd23c))
    cols = [rgb(0xff78d2), rgb(0x66f0b4), rgb(0xffe040), rgb(0xff78d2), rgb(0x66f0b4)]
    y = 0.012
    loft(g, [(-0.2, 0.0, 0.07, 0.078), (-0.165, 0.0, 0.098, 0.11), (0.12, 0.004, 0.1, 0.11), (0.22, 0.01, 0.085, 0.09)], 10, lambda u, z, c: violet(u), square=0.65, open_='f')
    spin(g, [(0.09, 0.2), (0.155, 0.262), (0.166, 0.29), (0.155, 0.33), (0.05, 0.335)], 10, lambda u, z, a: gold(u), (0, y, 0))
    spin(g, [(0.045, 0.32), (0.04, 0.66)], 5, lambda u, z, a: gold(u), (0, y, 0))
    for k, c in enumerate(cols):
        a = k / 5 * TAU
        at = (math.sin(a) * 0.105, y + math.cos(a) * 0.105, 0)
        spin(g, [(0.048, 0.32), (0.05, 0.58), (0.054, 0.6), (0.04, 0.608)], 7, lambda u, z, b, c=c: lit(c, 0.35, 0.5)(u), at)
        spin(g, [(0.041, 0.595), (0.032, 0.635), (0.0, 0.672)], 6, lambda u, z, b: mix(rgb(0xffffff), rgb(0xd8c8ec), smooth(0.65, 0.6, z)), at)
    # the paper sails
    for k, c in enumerate(cols):
        a = (k + 0.5) / 5 * TAU
        spot = lambda r, turn, z: Vector((math.sin(a + turn) * r, y + math.cos(a + turn) * r, z))
        mid, low, tip, back = Vector((0, y, 0.655)), spot(0.13, -0.62, 0.632), spot(0.166, 0.0, 0.64), spot(0.08, 0.3, 0.67)
        for tri, tone in (((mid, low, tip), c), ((mid, tip, back), mix(c, (1, 1, 1), 0.5))):
            n = (tri[1] - tri[0]).cross(tri[2] - tri[0])
            n = n if n.z > 0 else -n
            g.poly(tri, n, tone)
            g.poly([p - Vector((0, 0, 0.002)) for p in tri], -n, mix(c, SHADE, 0.28))
    star(g, (0, y, 0.668), (0, 0, 1), (0, 1, 0), 0.03, rgb(0xffe860), points=4, inner=0.75, puff=0.008, glow=0)
    grip(g, rgb(0x6a3c9c), -0.07, -0.243, 0.048, 0.058, z=-0.02, lean=0.03)
    guard(g, 0.03, 0.12, -0.09, -0.15)
    return g


def tripop():
    """Three shots of candy: puffy red and cream stripes, a gold rib and a gumdrop sight."""
    g = Part(0)
    red, cream, gold = lit(RED, 0.4, 0.45), lit(CREAM, 0.3, 0.6), metal(BRASS)
    for k in range(4):
        z = -0.032 + k * 0.1
        loft(g, [(z, 0.04, 0.07, 0.082), (z + 0.05, 0.04, 0.087, 0.1), (z + 0.1, 0.04, 0.07, 0.082)], 8, lambda u, z, c, p=(cream if k % 2 else red): p(u), square=0.6, open_=('f', 'bf', 'bf', 'b')[k])
    for k in range(3):
        z = 0.36 + k * 0.1
        spin(g, [(0.056, z), (0.074, z + 0.05), (0.056, z + 0.1)], 9, lambda u, z, a, p=(cream if k % 2 else red): p(u), (0, 0.05, 0))
    spin(g, [(0.056, 0.655), (0.084, 0.668), (0.0865, 0.69), (0.076, 0.71), (0.05, 0.7)], 9, lambda u, z, a: gold(u), (0, 0.05, 0))
    bore(g, 0.052, 0.7, 9, (0, 0.05), rgb(0x7a1c34))
    loft(g, [(-0.025, 0.143, 0.093, 0.024), (0.395, 0.143, 0.09, 0.022)], 8, lambda u, z, c: gold(u), square=0.6)
    g.lathe([(0.05, 0.165), (0.048, 0.195), (0.0, 0.223)], 8, lambda p, t, a: mix(rgb(0xffa81e), rgb(0xfff2a0), t), at=(0, 0, 0.02))
    grip(g, RED, -0.02, -0.205, 0.047, 0.056, z=-0.03, lean=0.045)
    g.box((0, -0.21, -0.075), (0.108, 0.04, 0.122), lambda p, n: BRASS if n.y < 0.5 else mix(BRASS, SUN, 0.4))
    guard(g, 0.02, 0.12, -0.05, -0.115)
    return g


def seltzer():
    """A clown's soda siphon: fizzy blue glass, a striped label and a silver head."""
    g = Part(0)
    deep, clear, silver = rgb(0x4ea8e4), rgb(0xd0f2ff), metal(SILVER)
    aqua = lambda p, t, a: mix(mix(deep, clear, smooth(-0.08, 0.5, p.y)), (1, 1, 1), 0.55 * smooth(0.75, 0.95, math.sin(a - 0.5)) + 0.4 * smooth(0.85, 1, math.sin(a + 2.4)))
    g.lathe([(0.0, -0.08), (0.086, -0.08), (0.101, -0.05), (0.1, 0.037)], 10, aqua, glow=0.12)
    for k in range(4):   # the label
        y, c = 0.037 + k * 0.045, CREAM if k % 2 else RED
        g.lathe([(0.105, y), (0.105, y + 0.045)], 10, lambda p, t, a, c=c: mix(c, SHADE, 0.3 * max(0, -math.cos(a - 0.6))), glow=0.05, away=(0, y + 0.02, 0))
    g.lathe([(0.1, 0.217), (0.1, 0.36), (0.084, 0.42), (0.05, 0.47), (0.045, 0.55)], 10, aqua, glow=0.12)
    for a, y, r in ((-1.2, 0.29, 0.02), (-1.75, 0.35, 0.013), (1.9, 0.3, 0.02), (1.3, 0.25, 0.013), (3.0, 0.32, 0.018)):
        n = Vector((math.sin(a), 0, math.cos(a)))
        side = Vector((n.z, 0, -n.x))
        g.poly([n * 0.1015 + Vector((0, y, 0)) + side * math.cos(k / 5 * TAU) * r + Vector((0, math.sin(k / 5 * TAU) * r, 0)) for k in range(5)], n, (1, 1, 1), 0.3)
    tone = lambda p, t, a: mix(mix(silver(0.7 * math.sin(a) + 0.35), (1, 1, 1), 0.15), mix(SILVER, SHADE, 0.4), smooth(0.0, -0.05, p.y - 0.6) * 0.6)
    g.lathe([(0.056, 0.54), (0.068, 0.56), (0.062, 0.67), (0.034, 0.705), (0.0, 0.71)], 8, tone, glow=0.05)
    g.lathe([(0.05, 0.53), (0.073, 0.545), (0.062, 0.568)], 8, lambda p, t, a: mix(BRASS, SUN, 0.5 * max(0, math.sin(a))))
    g.tube([(0, 0.62, 0.05), (0, 0.63, 0.16), (0, 0.612, 0.27)], [0.028, 0.024, 0.024], 6, lambda p, t, a: silver(-math.sin(a)), side=(1, 0, 0), glow=0.04)
    g.tube([(0, 0.614, 0.262), (0, 0.609, 0.29), (0, 0.604, 0.32)], [0.032, 0.038, 0.034], 6, lambda p, t, a: mix(RED, SUN, max(0, -math.sin(a)) * 0.4), side=(1, 0, 0))
    bore(g, 0.03, 0.318, 6, (0, 0.604))
    # the lever: up over the head and down along the front
    g.sweep([(0, 0.712, -0.12), (0, 0.708, 0.02), (0, 0.69, 0.085), (0, 0.52, 0.115)], (1, 0, 0), 0.036, 0.026, lambda p: mix(mix(SILVER, SHADE, 0.35), mix(SILVER, (1, 1, 1), 0.4), smooth(0.52, 0.72, p.y)))
    return g


GUNS = (acorn, bramble, ironbark, thunder, longreach, bubble, honey, spark, drill, comet, popper, pinwheel, tripop, seltzer)


def run():
    # piece names must be unique over all prop files, so every gun is called gun_<id>
    parts = {'root': (None, None, (0, 0, 0)), **{f'gun_{make.__name__}': (make(), 'root', (0, 0, 0)) for make in GUNS}, 'gun_popper_key_trim': (popper_key(), 'root', (0, 0, 0))}
    made = build('guns', parts, (30, 0, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'guns.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every gun is at the origin
    for k, o in enumerate(list(made.values())[1:]):
        o.location = (k % 5 * 0.6, k // 5 * 1.8, 0.5)
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
