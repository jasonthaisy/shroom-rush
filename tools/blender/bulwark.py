"""Thornguard's wide shield for the Bulwark Charge: a middle and two wings that fold out, and the preview of its path. assets/props/bulwark.glb.
Front towards +z, the ground at y = 0. The wings turn around their inner edge (see src/bulwark.js). The hitbox is 4.4 wide: keep the width."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, rgb, mix, smooth, build, export, triangles, TAU

SHADE, SUN = rgb(0x34164a), rgb(0xfff0c4)
GOLD, STEEL, BLUE, THORN, WOOD = rgb(0xffc63c), rgb(0xb4b4e4), rgb(0x3f6ae0), rgb(0xfff0c8), rgb(0x8a5636)
lit = lambda c, y, deep=0.45, high=0.35: mix(mix(mix(c, SHADE, deep), c, smooth(0.1, 0.75, y)), mix(c, SUN, high), smooth(0.8, 1.4, y))
bow = lambda x: -0.07 * x * x                      # the ends bend back a little
CUT = (-1, -0.84, -0.82, -0.42, 0, 0.42, 0.82, 0.84, 1)


def plate(x0, x1, top, low):
    """A puffed plate between two edges: steel border, blue field, gold rim, wood behind."""
    g = Part(0)
    def at(u, v, back=False):
        x = (x0 + x1) / 2 + u * (x1 - x0) / 2
        y = low(x) + (top(x) - low(x)) * (v + 1) / 2
        z = bow(x) + (-0.05 if back else 0.02 + 0.1 * (1 - u ** 4) * (1 - v ** 4))
        return Vector((x, y, z))
    for back in (False, True):
        cuts = tuple(j / 4 + d for j in range(-4, 5) for d in ((0.0,) if abs(j) == 4 else (-0.012, 0.012))) if back else CUT   # planks
        rows = []
        for v in ((-1, 0, 1) if back else CUT):
            row = []
            for u in cuts:
                p, edge = at(u, v, back), max(abs(u), abs(v))
                c = mix(WOOD, rgb(0xd09058), (0.15, 0.6, 0.3, 0.7)[int((u + 1) * 2 - 1e-6) % 4]) if back else STEEL if edge > 0.83 else BLUE
                shine = 0 if back else 0.5 * smooth(0.22, 0.0, abs((u * 0.7 + v) - 0.55)) * (edge < 0.83)
                row.append(g._vert(p, mix(lit(c, p.y), mix(BLUE, SUN, 0.75), shine * 0.7), 0.14, None))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            g._faces([[a[k], a[k + 1], b[k + 1], b[k]] for k in range(len(a) - 1)], (0, 0.7, 5 if back else -5))
    for v in (-0.45, 0.5):   # iron bands over the planks, with studs: the side the player sees
        g.tube([at(u, v, True) + Vector((0, 0, -0.012)) for u in (-0.97, 0, 0.97)], [0.05] * 3, 5, lambda p, t, a: lit(STEEL, p.y + 0.15), 0.12, side=(0, 1, 0), flat=0.5)
        for u in (-0.72, 0, 0.72):
            g.ball(at(u, v, True) + Vector((0, 0, -0.045)), (0.09, 0.09, 0.06), 6, 3, lambda p, t, a: lit(GOLD, 0.9 + p.y * 4), 0.24)
    ring = [at(u / 4, 1) for u in range(-4, 5)] + [at(1, v / 2) for v in (1, 0, -1)] + [at(u / 4, -1) for u in range(4, -5, -1)] + [at(-1, v / 2) for v in (-1, 0, 1, 2)]
    g.tube([p + Vector((0, 0, -0.02)) for p in ring], [0.062] * len(ring), 6, lambda p, t, a: lit(GOLD, p.y, 0.4, 0.5), 0.24)
    return g, at


def star(g, at, r, points=5, depth=0.09):
    at = Vector(at)
    for k in range(points * 2):
        p = [at + Vector((math.sin(a / points * math.pi) * q, math.cos(a / points * math.pi) * q, 0)) for a, q in ((k, r if k % 2 == 0 else r * 0.48), (k + 1, r if k % 2 else r * 0.48))]
        tip = at + Vector((0, 0, depth))
        out = (p[0] + p[1]) / 2 - at
        g.poly([p[0], p[1], tip], Vector((out.x, out.y, r * 1.4)), lambda q: mix(GOLD, SUN, 0.5 * (k % 2)), 0.3)


def thorn(g, x, y, lean, size=1.0):
    foot = Vector((x, y - 0.03, bow(x)))
    g.tube([foot, foot + Vector((lean * 0.4, 0.12, 0.02)) * size, foot + Vector((lean, 0.27, 0.03)) * size], [0.085 * size, 0.055 * size, 0], 6, lambda p, t, a: mix(mix(THORN, SHADE, 0.35), THORN, smooth(0, 0.5, t)), 0.2)


def middle():
    top, low = lambda x: 1.42 - 0.32 * abs(x / 0.72) ** 1.7, lambda x: 0.1 + 0.1 * (x / 0.72) ** 2
    g, at = plate(-0.72, 0.72, top, low)
    g.ball((0, 0.76, 0.12), (0.62, 0.62, 0.2), 14, 5, lambda p, t, a: lit(STEEL, 0.76 + p.y * 1.6, 0.4, 0.5), 0.16)
    star(g, (0, 0.76, 0.2), 0.25)
    for x in (-0.36, 0, 0.36):
        thorn(g, x, top(x) + 0.03, x * 0.35, 1.15 if x == 0 else 0.95)
    for s in (-1, 1):   # handles
        g.tube([(s * 0.26, 0.98, -0.04), (s * 0.26, 0.9, -0.16), (s * 0.26, 0.66, -0.16), (s * 0.26, 0.58, -0.04)], [0.04] * 4, 5, lambda p, t, a: lit(GOLD, p.y, 0.5, 0.2), 0.12)
    return g


def wing(s):
    def top(x):
        t = (abs(x) - 0.78) / 1.42
        return 1.12 + 0.1 * math.sin(t * math.pi) - 0.3 * t * t
    low = lambda x: 0.2 + 0.2 * ((abs(x) - 0.78) / 1.42) ** 2
    a, b = sorted((s * 0.78, s * 2.2))
    g, at = plate(a, b, top, low)
    for x, k in ((1.1, 0.95), (1.5, 1.0), (1.9, 0.85)):
        thorn(g, s * x, top(x) + 0.03, s * 0.1, k)
    star(g, (s * 1.48, 0.7, bow(1.48) + 0.115), 0.17, 4, 0.07)
    return g


def flatter(g, k=0.86):
    """So that he looks over it and the player sees the crowd behind it."""
    for p in g.v:
        p.y *= k
    return g


def see(g, points, out, alphas):
    """A white see-through face; the game gives it its colour. alphas: how solid each corner is."""
    n = len(g.v)
    g.poly(points, out, rgb(0xffffff))
    g.see.update({n + i: a for i, a in enumerate(alphas)})


def lane_tile():
    """One unit of the path preview, along z: a faint floor as wide as the shield and two edges that fade upwards, so they show beside the shield."""
    g, w = Part(0), 2.2
    see(g, [(-w, 0, 0), (w, 0, 0), (w, 0, 1), (-w, 0, 1)], (0, 1, 0), [0.28] * 4)
    for s in (-1, 1):
        see(g, [(s * (w - 0.05), 0.01, 0), (s * (w + 0.05), 0.01, 0), (s * (w + 0.05), 0.01, 1), (s * (w - 0.05), 0.01, 1)], (0, 1, 0), [0.98] * 4)
        see(g, [(s * w, 0, 0), (s * w, 0, 1), (s * w, 0.8, 1), (s * w, 0.8, 0)], (s, 0, 0), [0.9, 0.9, 0, 0])
    return g


def lane_arrow():
    """The arrow that runs along the path, its point towards +z."""
    g = Part(0)
    for s in (-1, 1):
        see(g, [(0, 0, 0.3), (s * 1.1, 0, -0.16), (s * 1.1, 0, -0.52), (0, 0, -0.06)], (0, 1, 0), [0.95, 0.8, 0.8, 0.95])
    return g


parts = {'root': (None, None, (0, 0, 0)), 'bulwark_mid': (flatter(middle()), 'root', (0, 0, 0)),
         'bulwark_wing_L': (flatter(wing(1)), 'root', (0.75, 0, -0.04)), 'bulwark_wing_R': (flatter(wing(-1)), 'root', (-0.75, 0, -0.04)),
         'lane_tile': (lane_tile(), 'root', (0, 0, 0)), 'lane_arrow': (lane_arrow(), 'root', (0, 0, 0))}
made = build('bulwark', parts, (-40, 0, 0), slim=True)   # all at the middle in the file, the path preview too
path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'bulwark.glb'))
export(made, path)
print(triangles(made), os.path.getsize(path), 'bytes')
