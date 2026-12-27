"""The five playable heroes, the round shield and the arrow: assets/characters/hero-*.glb.

Skeleton and movements come from Kenney's Mini Characters (CC0, assets/characters/character-*.glb); every shape is new.
Shapes are described at game size (about 1.6 up to the hair, arms stretched out sideways, facing +z) and scaled to Kenney's size at the end.
Each hero is one mesh. `on(joint)` says which joint the next shapes follow, stiffly; round ends sit inside the neighbour, so no joint opens.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
import bpy
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, blender_mesh, INK, PLUM, WHITE, TAU

SIZE = 2.4   # game units per Kenney unit
CLIPS = ('idle', 'walk', 'sprint', 'jump', 'fall', 'sit')
ASSETS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'characters'))
LEG, ARM, HEAD = (0.2, 0.423, -0.069), (0.24, 0.69, -0.041), (0, 0.824, -0.006)   # where the joints turn
SHADE, SUN = rgb(0x34164a), rgb(0xfff0c4)
SKULL = (0, 1.2, 0)
GOLD = rgb(0xffc63c)


def soft(c, lo, hi, deep=0.5, high=0.3):
    """Painted light: shade at height lo, the plain colour in between, sun at hi."""
    low, top = mix(c, SHADE, deep), mix(c, SUN, high)
    def paint(p, *_):
        u = (p.y - lo) / (hi - lo)
        return mix(mix(low, c, smooth(-0.1, 0.55, u)), top, smooth(0.6, 1.05, u))
    return paint


rgb_paint = lambda c: lambda *_: c


def power(v, e):
    return math.copysign(abs(v) ** e, v)


def skull(a, f, size=(0.42, 0.4, 0.395), e=0.84):
    """A plump, slightly square head. a: around, 0 in front. f: 0 on top, pi under the chin."""
    side, up = power(math.sin(f), e), power(math.cos(f), e)
    full = 1 + 0.05 * smooth(0.1, -0.5, up) - 0.16 * smooth(-0.55, -1, up)   # full cheeks, small chin
    return Vector((SKULL[0] + power(math.sin(a), e) * side * size[0] * full, SKULL[1] + up * size[1], SKULL[2] + power(math.cos(a), e) * side * size[2] * full))


class Hero(Part):
    def __init__(self):
        super().__init__(0)
        self.joints, self.now = [], None

    def on(self, joint):
        """A joint name, or a function point -> {joint: share} for cloth that gives a little."""
        self.now = joint
        return self

    def _vert(self, p, color, glow, tint):
        self.joints.append(self.now(Vector(p)) if callable(self.now) else {self.now: 1.0})
        return super()._vert(p, color, glow, tint)

    def grid(self, rows, paint, away, glow=0.13, closed=True):
        """Skin over rows of points; a row of one point is a tip. paint(point, share down the rows, share along the row)."""
        ids = [[self._vert(p, paint(Vector(p), i / (len(rows) - 1), k / max(1, len(r))), glow, None) for k, p in enumerate(r)] for i, r in enumerate(rows)]
        faces = []
        for a, b in zip(ids, ids[1:]):
            n = max(len(a), len(b))
            faces += [list(dict.fromkeys([a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]])) for k in range(n if closed else n - 1)]
        # the whole skin faces one way, away from `away` for most of its area: right for rims that turn in, too
        faces, vote = [f for f in faces if len(f) > 2], 0
        for f in faces:
            a, b, c = (self.v[i] for i in f[:3])
            vote += (b - a).cross(c - a).dot((sum((self.v[i] for i in f), Vector()) / len(f) - Vector(away)).normalized())
        self.f += [tuple(f) if vote >= 0 else tuple(reversed(f)) for f in faces]
        return self

    def head(self, paint, seg=9, top=0.85, rows=6, wide=1.75, **shape):
        """The bare face, as far round as `wide` and up to `top`: hair or a helmet covers the rest. Returns its surface, to draw on."""
        fs = [math.pi - (math.pi - top) * i / rows for i in range(rows + 1)]
        pts = [[skull(wide * (2 * k / (seg - 1) - 1), f, **shape) for k in range(seg if i else 1)] for i, f in enumerate(fs)]
        self.grid(pts, paint, SKULL, closed=False)
        return Hero().on('head').grid(pts, paint, SKULL, closed=False).surface()

    def band(self, r, y0, y1, seg, paint, at=(0, 0, -0.045), squash=0.86, bulge=0.03, glow=0.13):
        """A plump ring round the body: belts, collars, hat bands."""
        return self.lathe([(r[0], y0), ((r[0] + r[1]) / 2 + bulge, (y0 + y1) / 2), (r[1], y1)], seg, paint, glow, at=at, squash=(1, squash), away=(at[0], (y0 + y1) / 2, at[2]))

    def shell(self, edge, seg, rows, paint, grow=0.045, ridge=None, start=0.0, thick=0.11, rim=True, **shape):
        """Hair or a helmet over the head: from the top down to edge(angle). ridge(angle, share down) puffs out locks."""
        base = shape.pop('size', (0.42, 0.4, 0.395))
        def at(a, f, t, more):
            g = more + (ridge(a, t) if ridge else 0)
            return skull(a, f, tuple(s + g for s in base), **shape)
        out = []
        for i in range(rows + 1):
            t = i / rows
            row = [at(k / seg * TAU, start + (edge(k / seg * TAU) - start) * t, t, grow) for k in range(seg if i or start else 1)]
            out.append(row)
        if rim:   # turned in, so no one looks under the hair
            out.append([at(k / seg * TAU, edge(k / seg * TAU) - 0.02, 1, grow - thick) for k in range(seg)])
        n = len(out) - 1
        return self.grid(out, lambda p, t, k: paint(p, min(1, t * n / rows), k * TAU), SKULL)

    def weld(self, start):
        """Smooth the shading across seams: points in the same place, added since `start`, share one direction."""
        normals, same = self.normals(), {}
        for i in range(start, len(self.v)):
            same.setdefault(tuple(round(c, 4) for c in self.v[i]), []).append(i)
        for group in same.values():
            for i in group if len(group) > 1 else []:
                self.n[i] = sum((normals[k] for k in group), Vector()).normalized()

    def limb(self, path, radii, seg, paint, glow=0.13, flat=1.0, side=None):
        return self.tube(path, radii, seg, paint, glow, side=side, flat=flat)

    def blob(self, at, size, seg, rings, paint, glow=0.13, e=0.7, turn=None, taper=None):
        """A soft-cornered box: bags, pouches, plates. paint(point from the middle)."""
        rows = []
        for i in range(rings + 1):
            f = i / rings * math.pi
            row = []
            for k in range(seg if 0 < i < rings else 1):
                a = (k + 0.5) / seg * TAU
                p = Vector((power(math.sin(a), e) * power(math.sin(f), e) * size[0] / 2, power(math.cos(f), e) * size[1] / 2, power(math.cos(a), e) * power(math.sin(f), e) * size[2] / 2))
                row.append(Vector(taper(p)) if taper else p)
            rows.append(row)
        turn = turn or Matrix.Identity(3)
        start = len(self.v)
        self.grid(rows, paint, (0, 0, 0), glow)
        return self.move(start, turn, at)

    def spike(self, at, to, r, seg, paint, glow=0.13):
        """A cone from a hidden round foot to a point: thorns and tufts of hair."""
        at, to = Vector(at), Vector(to)
        return self.tube([at, at.lerp(to, 0.45) + Vector((0, 0.02, 0)), to], [r, r * 0.72, 0], seg, paint, glow)

    def star(self, at, out, up, r, depth, color, glow=0.35, points=5, inner=0.5):
        out, up = Vector(out).normalized(), Vector(up)
        side = up.cross(out).normalized(); up = out.cross(side)
        at = Vector(at)
        ring = [at + (side * math.sin(k * math.pi / points) + up * math.cos(k * math.pi / points)) * (r if k % 2 == 0 else r * inner) for k in range(points * 2)]
        return self.grid([[at + out * depth], ring], lambda p, t, k: mix(mix(color, WHITE, 0.45), color, t), at - out, glow)

    # ---------- shared by all five ----------
    def eyes(self, skin, y=1.13, gap=0.17, k=1.0, ink=INK, warm=PLUM, glow=0.25, rim=None, third=None):
        """The monsters' beady sparkly eyes, with fewer triangles. rim: a coloured ring around them. third: (height, size) of one more, in the middle."""
        for s, y, k in [(-1, y, k), (1, y, k)] + ([(0, *third)] if third else []):
            if rim:
                self.patch(skin, (s * gap, y, 0), (0, 0, 1), (0, 1, 0), (0.1 * k, 0.128 * k), 14, 1, lambda u, v, f: rim, 0.35, lift=0.009, away=SKULL)
            self.patch(skin, (s * gap, y, 0), (0, 0, 1), (0, 1, 0), (0.078 * k, 0.105 * k), 14, 2, lambda u, v, f: mix(ink, warm, smooth(0.1, -0.95, v)), glow, lift=0.012, puff=0.022, away=SKULL)
            for dx, dy, r in ((0.026, 0.042, 0.03), (-0.028, -0.045, 0.015)):
                self.patch(skin, (s * gap + dx * k, y + dy * k, 0), (0, 0, 1), (0, 1, 0), (r * k, r * 1.08 * k), 9 if r > 0.02 else 6, 1, lambda u, v, f: WHITE, 0.9, lift=0.04, away=SKULL)

    def cheeks(self, skin, paint, blush, x=0.275, y=1.015, size=(0.07, 0.045)):
        for s in (-1, 1):
            self.patch(skin, (s * x, y, 0), (0, 0, 1), (0, 1, 0), size, 10, 1, lambda u, v, f: mix(blush, paint(Vector((0, y, 0))), smooth(0.35, 1, f)), lambda u, v, f: 0.3 - 0.17 * f, lift=0.008, away=SKULL)

    def smile(self, skin, y=1.02, w=0.055, drop=0.04, color=INK, width=0.024, tilt=0.0, lift=0.012):
        self.stroke(skin, [(-w, y - tilt), (-w * 0.55, y - drop * 0.8 - tilt * 0.5), (0, y - drop), (w * 0.55, y - drop * 0.8 + tilt * 0.5), (w, y + tilt)], width, color, 8, 0.6 if color != INK else 0, lift=lift, away=SKULL, taper=0.6)

    def arms(self, sleeve, hand, reach=0.62, thick=0.105, cuff=None, cuff_at=0.6, flare=0.0, bare=None):
        """sleeve, hand, bare: paints. reach: where the sleeve ends (0.73 is the wrist). cuff: colour of a band at cuff_at."""
        for s in (-1, 1):
            self.on('arm-left' if s > 0 else 'arm-right')
            x = lambda v: (s * v, ARM[1], ARM[2])
            if bare:   # the arm below a short sleeve
                self.limb([x(reach - 0.05), x(0.8)], [thick * 0.82, thick * 0.76], 7, bare)
            self.limb([x(0.13), x(0.22), x(0.34), x(reach), x(reach - 0.03)], [0, thick * 0.96, thick, thick * 0.96 + flare, 0.02], 7, sleeve)
            if cuff:
                self.limb([x(cuff_at - 0.05), x(cuff_at), x(cuff_at + 0.05)], [thick * 0.78, thick * 1.2, thick * 0.78], 7, cuff, 0.2)
            self.ball(x(0.825), (0.21, 0.2, 0.215), 8, 5, hand, 0.13)
            self.ball((s * 0.78, ARM[1] + 0.065, ARM[2] + 0.075), (0.1, 0.075, 0.075), 5, 3, hand, 0.13)   # thumb

    def legs(self, cloth, boot, sole, cuff=None, shaft=0.27, thick=0.125, foot=(0.27, 0.27, 0.46)):
        for s in (-1, 1):
            self.on('leg-left' if s > 0 else 'leg-right')
            x, z = s * 0.175, LEG[2]
            self.limb([(x, 0.53, z), (x, 0.46, z), (x, shaft - 0.03, z)], [0, thick, thick * 0.95], 8, cloth)
            self.limb([(x, 0.13, z + 0.02), (x, shaft, z), (x, shaft + 0.02, z)], [thick * 0.75, thick * 1.1, thick * 0.7], 8, boot)
            if cuff:
                self.limb([(x, shaft - 0.05, z), (x, shaft, z), (x, shaft + 0.045, z)], [thick * 1.12, thick * 1.32, thick * 0.9], 8, cuff)
            at = (s * 0.185, 0.115, 0.005)
            self.ball(at, foot, 10, 5, lambda p, t, a: sole if p.y < -0.075 else boot(p + Vector(at)), 0.13, bend=lambda p: (p.x, max(p.y, -0.115), p.z * (1.0 if p.z > 0 else 0.92)))

    def trunk(self, points, seg, paint, squash=0.84, at=(0, 0, -0.045)):
        """The body, spun from (radius, height)."""
        self.on('torso')
        return self.lathe(points, seg, lambda p, t, a: paint(p, t, a), 0.13, at=at, squash=(1, squash), away=(at[0], 0.6, at[2]))


# ---------- Quickfinger: a cowgirl with big pigtails ----------
def rogue():
    h = Hero()
    fair = lambda p, *_: mix(rgb(0xe89a78), rgb(0xffdcbe), smooth(0.82, 1.08, p.y))
    HAIR, LEATHER, VEST, CREAM, JEANS, BOOT = rgb(0xe06a30), rgb(0xb0763a), rgb(0x47395a), rgb(0xfff0dc), rgb(0x4678d8), rgb(0x9a58e0)

    h.on('head')
    skin = h.head(fair)
    h.eyes(skin); h.cheeks(skin, fair, rgb(0xff7f8c)); h.smile(skin)
    for s in (-1, 1):   # lashes
        h.stroke(skin, [(s * 0.225, 1.2), (s * 0.262, 1.222), (s * 0.29, 1.255)], 0.026, rgb(0x6a3aa8), 4, 0.25, lift=0.016, away=SKULL)
    # hair: a fringe swept to one side, short behind the ears because the pigtails carry the rest
    def edge(a):
        a = (a + math.pi) % TAU - math.pi
        front = 1.2 + 0.1 * smooth(0.1, 0.6, abs(a - 0.35)) + (0.17 if round(a / TAU * 18) % 2 else 0)
        return front + (2.45 - front) * smooth(0.75, 1.5, abs(a))
    strand = lambda p, t, a: mix(mix(soft(HAIR, 0.85, 1.45, 0.55, 0.3)(p), mix(HAIR, SHADE, 0.35), 0.5 * (round(a / TAU * 18) % 2)), mix(HAIR, SHADE, 0.6), 0.8 * smooth(1.36, 1.52, p.y))
    h.shell(edge, 18, 4, strand, 0.045, start=0.5)
    for s in (-1, 1):
        lock = curve([(s * 0.36, 1.2, -0.16), (s * 0.54, 1.16, -0.2), (s * 0.63, 0.98, -0.2), (s * 0.6, 0.78, -0.15), (s * 0.67, 0.6, -0.1)], 6)
        h.limb(lock, [0.06, 0.14, 0.17, 0.155, 0.1, 0], 8, lambda p, t, a: mix(soft(HAIR, 0.6, 1.25, 0.5, 0.35)(p), mix(HAIR, SHADE, 0.4), 0.45 * (round(a / TAU * 8) % 2)))
        h.blob((s * 0.44, 1.2, -0.18), (0.13, 0.17, 0.17), 6, 3, soft(BOOT, -0.09, 0.09), 0.2, e=0.9)
    # hat: curled brim, pinched crown, tipped back so the face shows
    n = len(h.v)
    brim = lambda p: (p.x, p.y + 0.55 * p.x * p.x - 0.1 * p.z * p.z, p.z * 0.95)
    under, over = soft(LEATHER, 0.1, -0.2, 0.1, 0), soft(LEATHER, -0.06, 0.28, 0.35, 0.45)
    h.lathe([(0.3, -0.02), (0.57, -0.005), (0.595, 0.02), (0.56, 0.04), (0.34, 0.03)], 18, lambda p, t, a: mix(LEATHER, SHADE, 0.55) if t < 0.3 else mix(LEATHER, SUN, 0.5) if t < 0.8 else mix(LEATHER, SHADE, 0.3), 0.13, bend=brim, away=(0, 0.01, 0))
    pinch = lambda p: (p.x * (1 - 0.32 * smooth(0.1, 0.32, p.y) * smooth(-0.1, 0.3, p.z)), p.y - 0.09 * smooth(0.16, 0.0, abs(p.x)) * smooth(0.28, 0.4, p.y) + 0.02 * p.z, p.z)
    h.lathe([(0.37, 0.0), (0.35, 0.22), (0.29, 0.38), (0.14, 0.42), (0, 0.41)], 12, lambda p, t, a: soft(LEATHER, -0.02, 0.44, 0.45, 0.45)(p), 0.13, bend=pinch, away=(0, 0.15, 0))
    h.band((0.385, 0.365), 0.015, 0.115, 12, lambda *_: rgb(0x6a3020), (0, 0, 0), 1, 0.012)
    h.star((0, 0.07, 0.39), (0, 0, 1), (0, 1, 0), 0.085, 0.03, GOLD)
    h.move(n, Matrix.Rotation(-0.15, 3, 'X'), (0, 1.5, -0.05))

    # plum waistcoat over a cream shirt, belt with a gold buckle
    def cloth(p, t, a):
        open_ = abs(p.x) < 0.02 + 0.13 * smooth(0.5, 0.78, p.y) and p.z > 0
        return soft(CREAM, 0.4, 0.85, 0.35, 0)(p) if open_ else soft(VEST, 0.36, 0.9, 0.4, 0.22)(p)
    h.trunk([(0, 0.35), (0.27, 0.37), (0.3, 0.45), (0.25, 0.6), (0.24, 0.73), (0.12, 0.84)], 12, cloth)
    h.band((0.29, 0.27), 0.41, 0.52, 12, soft(rgb(0x8a4c28), 0.4, 0.52))
    h.blob((0, 0.465, 0.23), (0.14, 0.11, 0.06), 6, 3, soft(GOLD, -0.05, 0.05, 0.35, 0.5), 0.3)
    # red scarf: a rolled collar, the point in front and two tails behind
    RED = rgb(0xe8364a)
    h.lathe([(0.16, 0.75), (0.262, 0.785), (0.2, 0.86), (0.1, 0.86)], 11, lambda p, t, a: soft(RED, 0.74, 0.88)(p), 0.15, at=(0, 0, -0.03), squash=(1, 0.95), away=(0, 0.8, -0.03))
    h.grid([[(-0.19, 0.79, 0.16), (-0.08, 0.8, 0.225), (0.08, 0.8, 0.225), (0.19, 0.79, 0.16)], [(-0.09, 0.69, 0.19), (-0.03, 0.69, 0.225), (0.03, 0.69, 0.225), (0.09, 0.69, 0.19)], [(0, 0.585, 0.205)]], soft(RED, 0.55, 0.85), (0, 0.7, 0), 0.15, closed=False)
    # satchel
    n = len(h.v)
    TAN = rgb(0xe2b060)
    h.blob((0, 0, 0), (0.36, 0.33, 0.2), 8, 5, soft(TAN, -0.17, 0.17), e=0.55)
    h.blob((0, 0.075, -0.03), (0.385, 0.19, 0.2), 8, 3, soft(mix(TAN, rgb(0x8a4c28), 0.45), -0.09, 0.1), e=0.55)
    h.blob((0, -0.02, -0.13), (0.09, 0.09, 0.04), 6, 3, soft(rgb(0x8ab4ff), -0.05, 0.05, 0.3, 0.6), 0.25)
    h.move(n, Matrix.Rotation(0.08, 3, 'X'), (0, 0.6, -0.33))

    h.arms(soft(VEST, 0.58, 0.81, 0.4, 0.25), lambda p, *_: mix(rgb(0xe89a78), rgb(0xffdcbe), smooth(-0.1, 0.06, p.y)), 0.52, 0.105, cuff=soft(GOLD, 0.58, 0.8, 0.3, 0.5), cuff_at=0.68,
           bare=lambda p, *_: mix(rgb(0xe89a78), rgb(0xffdcbe), smooth(0.6, 0.76, p.y)))
    h.legs(soft(JEANS, 0.2, 0.6, 0.45, 0), soft(BOOT, 0.0, 0.36), rgb(0xf4e8f4), cuff=soft(mix(JEANS, WHITE, 0.4), 0.2, 0.32, 0.3, 0.2))
    return h


# ---------- Thornguard: a knight who peeks out of his helmet ----------
def guard():
    h = Hero()
    STEEL, DEEP, BLUE, RUST = rgb(0xa9a9dc), rgb(0x7674b0), rgb(0x3f6ae0), rgb(0xd8683c)
    steel = lambda lo, hi: soft(STEEL, lo, hi, 0.5, 0.45)

    # the face, dusky where the helmet shades it
    h.on('head')
    warm = lambda p, *_: mix(rgb(0x8a5668), rgb(0xffd2ac), smooth(1.34, 1.2, p.y) * smooth(0.36, 0.22, abs(p.x)))
    skin = h.head(warm, 9, 1.0, 6, 1.3)
    h.eyes(skin, 1.14, 0.155, 1.0); h.cheeks(skin, warm, rgb(0xff8a8a), 0.27, 1.04, (0.05, 0.034))
    # helmet: a dome down to the brow and round the back, a jaw guard, gold round the opening, a comb over the top
    more = lambda g: tuple(v + g for v in (0.42, 0.4, 0.395))
    plate = lambda p, *_: steel(0.84, 1.66)(p)
    back = [0.95 + (TAU - 1.9) * k / 12 for k in range(13)]
    n, down = len(h.v), [1.27 * i / 4 for i in range(5)]
    h.grid([[skull(a, f, more(0.06)) for a in (back + [-0.48, 0, 0.48] if f else [0])] for f in down], plate, SKULL)
    h.grid([[skull(a, f, more(0.06 if f < 2.55 else 0)) for a in back] for f in (1.27, 1.7, 2.15, 2.5, 2.6)], plate, SKULL, closed=False)
    h.weld(n)
    size = more(0.07)
    span = [(-1.02 + 2.04 * k / 6) for k in range(7)]
    h.grid([[skull(a, f, size) for a in span] for f in (1.86, 2.1, 2.45)], steel(0.8, 1.2), SKULL, closed=False)
    loop = [skull(a, 1.27, size) for a in (-0.95, -0.5, 0, 0.5, 0.95)] + [skull(a, 1.86, size) for a in (0.95, 0.5, 0, -0.5, -0.95)]
    # walls from the opening back to the face, so no one looks past it into the helmet
    deep = [skull(a, f, more(-0.02)) for a, f in [(a, 1.27) for a in (-0.95, -0.5, 0, 0.5, 0.95)] + [(a, 1.86) for a in (0.95, 0.5, 0, -0.5, -0.95)]]
    middle = Vector((0, 1.17, 0.4))
    for i in range(len(loop)):
        k = (i + 1) % len(loop)
        h.grid([[loop[i], loop[k]], [deep[i], deep[k]]], rgb_paint(rgb(0x6a4668)), middle + (loop[i] - middle) * 9, 0.1, closed=False)
    rows = []
    for i, p in enumerate(loop):
        d = (loop[(i + 1) % len(loop)] - loop[i - 1]).normalized()
        out = Vector((p.x, 0, p.z)).normalized(); out = (out - d * out.dot(d)).normalized(); up = d.cross(out)
        rows.append([p + out * 0.018, p + up * 0.03, p - out * 0.03, p - up * 0.03])
    for a, b, p in zip(rows, rows[1:] + rows[:1], loop):
        h.grid([a, b], lambda q, *_: soft(GOLD, 0.95, 1.36, 0.35, 0.5)(q), p, 0.22)
    comb = [skull(0, f, more(0.06)) for f in down[:0:-1]] + [skull(math.pi, f, more(0.06)) for f in down[1:] + [1.7, 2.15]]
    h.limb(comb, [0.035] + [0.045] * 8 + [0.03], 4, soft(GOLD, 0.9, 1.7, 0.4, 0.45), 0.2, side=(1, 0, 0))
    for s in (-1, 1):   # hinges
        h.limb([(s * 0.44, 1.17, 0.02), (s * 0.52, 1.17, 0.02), (s * 0.535, 1.17, 0.02)], [0.085, 0.075, 0], 7, soft(GOLD, 1.08, 1.25, 0.4, 0.5), 0.2)
    # plume
    h.lathe([(0.1, 1.64), (0.115, 1.69), (0.07, 1.74)], 7, lambda p, t, a: soft(GOLD, 1.63, 1.75, 0.4, 0.5)(p), 0.2, at=(0, 0, -0.03), away=(0, 1.68, -0.03))
    h.limb(curve([(0, 1.7, -0.03), (0, 1.86, -0.1), (0, 1.9, -0.28), (0, 1.8, -0.48), (0, 1.58, -0.62)], 7), [0.05, 0.12, 0.155, 0.16, 0.145, 0.095, 0], 6,
           lambda p, t, a: mix(soft(BLUE, 1.5, 1.98, 0.5, 0.45)(p), mix(BLUE, SHADE, 0.4), 0.4 * (round(a / TAU * 6) % 2)), 0.18, side=(1, 0, 0), flat=0.9)

    # breastplate with a gold star, a rust-red tunic below it, a big collar
    h.trunk([(0, 0.36), (0.33, 0.33), (0.3, 0.46), (0.27, 0.6), (0.27, 0.74), (0.14, 0.84)], 12, lambda p, t, a: soft(RUST, 0.3, 0.6)(p) if p.y < 0.4 else steel(0.4, 0.86)(p))
    h.band((0.325, 0.3), 0.42, 0.53, 12, soft(rgb(0x8a4428), 0.41, 0.53))
    h.blob((0, 0.475, 0.25), (0.14, 0.11, 0.06), 6, 3, soft(GOLD, -0.05, 0.05, 0.35, 0.5), 0.3)
    h.star((0, 0.65, 0.185), (0, 0.1, 1), (0, 1, 0), 0.085, 0.03, GOLD)
    h.lathe([(0.3, 0.7), (0.385, 0.75), (0.39, 0.83), (0.392, 0.835), (0.385, 0.88), (0.3, 0.875)], 12, lambda p, t, a: soft(GOLD, 0.8, 0.89, 0.3, 0.4)(p) if t > 0.5 else steel(0.68, 0.9)(p), 0.15, at=(0, 0, -0.03), squash=(1, 0.92), away=(0, 0.8, -0.03))
    # a short cape; its hem follows the legs a little
    def hang(p):
        low = 0.4 * smooth(0.7, 0.42, p.y)
        left = smooth(-0.2, 0.2, p.x)
        return {'torso': 1 - low, 'leg-left': low * left, 'leg-right': low * (1 - left)}
    h.on(hang)
    fold = lambda x, k: 0.03 if k % 2 else 0
    def cape(back):
        return [[(x * w, y - (0.03 if k % 2 else 0) * (y < 0.5), z - fold(x, k) * (0.8 - y) * 3 + back) for k, x in enumerate((-1, -0.66, -0.33, 0, 0.33, 0.66, 1))] for y, w, z in ((0.8, 0.27, -0.33), (0.62, 0.33, -0.42), (0.475, 0.38, -0.485), (0.47, 0.382, -0.487), (0.43, 0.395, -0.505))]
    h.grid(cape(0), lambda p, t, k: mix(soft(BLUE, 0.35, 0.95, 0.45, 0.2)(p), GOLD, 0.95 if t > 0.7 else 0), (0, 0.6, 0), 0.16, closed=False)
    h.grid(cape(0.02), lambda p, *_: rgb(0x2a3a8c), (0, 0.6, -2), 0.12, closed=False)

    h.arms(soft(DEEP, 0.58, 0.81), soft(STEEL, -0.1, 0.1), 0.72, 0.1, cuff=soft(GOLD, 0.58, 0.8, 0.35, 0.5), cuff_at=0.68)
    for s in (-1, 1):   # shoulder plates with thorns
        h.on('arm-left' if s > 0 else 'arm-right')
        h.ball((s * 0.4, 0.71, ARM[2]), (0.3, 0.31, 0.34), 8, 5, lambda p, t, a: soft(STEEL, -0.15, 0.13, 0.5, 0.45)(p), 0.14)
        for y, z, up in ((0.08, 0.07, 0.6), (0.1, -0.07, 0.6)):
            foot = Vector((s * 0.47, 0.71 + y, ARM[2] + z))
            h.spike(foot, foot + Vector((s * 0.12, 0.15 * up + 0.02, z * 0.6)), 0.05, 5, soft(rgb(0xfff0c8), 0.7, 0.95, 0.35, 0.2), 0.2)
    h.legs(soft(RUST, 0.2, 0.55), soft(STEEL, 0.0, 0.34, 0.5, 0.35), rgb(0x54508a), cuff=soft(STEEL, 0.2, 0.34, 0.35, 0.6), foot=(0.28, 0.27, 0.46))
    return h


# ---------- Arrowleaf: an archer with a leafy mantle and a quiver ----------
def ranger():
    h = Hero()
    HAIR, LEAF, BARK, TAN, BOOT = rgb(0x463e62), rgb(0x36b26c), rgb(0x9a5630), rgb(0xe0b080), rgb(0xb8642e)
    brown = lambda p, *_: mix(rgb(0xa85a3a), rgb(0xdc935e), smooth(0.82, 1.1, p.y))
    h.on('head')
    skin = h.head(brown)
    h.eyes(skin); h.cheeks(skin, brown, rgb(0xf26a50)); h.smile(skin, tilt=0.012, w=0.06)
    for s in (-1, 1):
        h.stroke(skin, [(s * 0.09, 1.262), (s * 0.17, 1.285), (s * 0.25, 1.315)], 0.045, rgb(0x2a2438), 4, 0.1, lift=0.014, away=SKULL)
        h.ball((s * 0.455, 1.1, 0.0), (0.14, 0.2, 0.13), 7, 4, lambda p, t, a: mix(rgb(0xa85a3a), rgb(0xdc935e), smooth(-0.08, 0.06, p.y)), 0.13)
    lit = lambda p: soft(HAIR, 0.85, 1.72, 0.5, 0.3)(p)
    def edge(a):
        a = abs((a + math.pi) % TAU - math.pi)
        front, side, back = 1.0, 1.28, 1.66
        return front + (side - front) * smooth(0.6, 0.95, a) + (back - side) * smooth(1.75, 2.3, a) + 0.24 * lock(a)
    lock = lambda a: round(a / TAU * 20) % 2
    strands = lambda p, t, a: mix(lit(p), mix(HAIR, SHADE, 0.45), 0.55 * (1 - lock(a)) * t) if t > 0.55 else mix(lit(p), rgb(0x8a80c0), 0.55 * lock(a) * smooth(0.12, 0.0, abs(p.y - 1.5)))
    # two layers: the long one at the back first, then the shaggy top over it
    low = [1.75 + (TAU - 3.5) * k / 12 for k in range(13)]
    h.grid([[skull(a, f + (0.26 if k % 2 and i > 1 else 0), tuple(v + (g + (0.03 if k % 2 else 0) if 0 < k < 12 else -0.06) for v in (0.42, 0.4, 0.395))) for k, a in enumerate(low)] for i, (f, g) in enumerate(((1.35, 0.03), (1.8, 0.045), (2.24, 0.05), (2.22, -0.06)))],
           lambda p, t, k: mix(mix(HAIR, SHADE, 0.62), HAIR, smooth(1.2, 0.85, p.y) * (1.0 if round(k * 12) % 2 else 0.45)), SKULL, closed=False)
    h.shell(edge, 20, 5, strands, 0.06, ridge=lambda a, t: 0.035 * t * lock(a))
    for at, to, r in (((0.03, 1.42, 0.08), (0.2, 1.68, 0.27), 0.13), ((-0.06, 1.42, 0.0), (-0.26, 1.71, 0.03), 0.14), ((0.06, 1.4, -0.06), (0.2, 1.7, -0.3), 0.13)):
        h.spike(at, to, r, 6, lambda p, *_: lit(p))
    # a leaf behind the ear
    h.limb([(0.4, 1.24, -0.02), (0.5, 1.36, -0.06), (0.55, 1.5, -0.14), (0.52, 1.62, -0.24)], [0.015, 0.085, 0.08, 0], 6, lambda p, t, a: mix(rgb(0x2c8a4c), rgb(0xa8ec70), 0.5 + 0.5 * math.cos(a) ** 2), 0.2, flat=0.25, side=(0, 0.4, 1))

    # green tunic, braces, belt with two pouches
    h.trunk([(0, 0.36), (0.33, 0.34), (0.29, 0.46), (0.25, 0.6), (0.24, 0.73), (0.12, 0.84)], 12, lambda p, t, a: soft(LEAF, 0.34, 0.9, 0.5, 0.15)(p))
    h.band((0.315, 0.3), 0.415, 0.525, 12, soft(BARK, 0.4, 0.53))
    h.blob((0, 0.47, 0.245), (0.14, 0.11, 0.06), 6, 3, soft(GOLD, -0.05, 0.05, 0.35, 0.5), 0.3)
    for s in (-1, 1):
        h.limb([(s * 0.14, 0.5, 0.195), (s * 0.14, 0.62, 0.175), (s * 0.14, 0.75, 0.15)], [0.04, 0.04, 0.04], 4, soft(BARK, 0.45, 0.85), flat=0.5, side=(1, 0, 0))
        h.blob((s * 0.325, 0.42, -0.05), (0.13, 0.2, 0.2), 6, 4, soft(rgb(0x6a4030), -0.1, 0.1, 0.4, 0.35), e=0.6)
    # mantle of leaves
    rows = [[(math.sin(k / 16 * TAU) * r, y - (0.09 if k % 2 == 0 and low else 0), -0.035 + math.cos(k / 16 * TAU) * r * 0.9) for k in range(16)] for r, y, low in ((0.13, 0.86, 0), (0.27, 0.81, 0), (0.35, 0.7, 1), (0.25, 0.71, 1))]
    h.grid(rows, lambda p, t, k: mix(soft(rgb(0x5cc860), 0.6, 0.9, 0.55, 0.4)(p), rgb(0xc8f480), 0.35 if t > 0.6 and round(k * 16) % 2 == 0 else 0), (0, 0.76, -0.035), 0.15)
    # quiver, slung low so the head can turn
    n = len(h.v)
    h.limb([(0, -0.2, 0), (0, -0.19, 0), (0, 0.16, 0), (0, 0.2, 0), (0, 0.17, 0)], [0, 0.085, 0.115, 0.115, 0.02], 9, lambda p, t, a: rgb(0x3a2430) if t > 0.9 else GOLD if t > 0.6 else soft(BOOT, -0.2, 0.2)(p), 0.14)
    for x, z, y, c in ((-0.05, 0.02, 0.36, rgb(0xff6a4c)), (0.05, 0.03, 0.4, rgb(0xfff0d8)), (0.0, -0.055, 0.38, rgb(0x6ad0ff))):
        h.limb([(x, 0.1, z), (x, y, z)], [0.014, 0.014], 3, rgb_paint(rgb(0xe8c890)))
        h.limb([(x, y - 0.13, z), (x, y - 0.05, z), (x, y + 0.03, z)], [0.012, 0.05, 0.028], 4, rgb_paint(c), 0.22)
        h.grid([[(x, y + 0.045, z)], [Vector((x, y + 0.03, z)) + Vector(d) * 0.028 for d in ((1, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -1))]], rgb_paint(c), (x, y, z), 0.22)
    h.move(n, Matrix.Rotation(0.5, 3, 'Z') @ Matrix.Rotation(-0.4, 3, 'X'), (-0.02, 0.59, -0.375))

    h.arms(soft(LEAF, 0.58, 0.81, 0.45, 0.25), lambda p, *_: mix(rgb(0xa85a3a), rgb(0xdc935e), smooth(-0.1, 0.06, p.y)), 0.56, 0.105, cuff=soft(BARK, 0.58, 0.8, 0.4, 0.4), cuff_at=0.69, bare=lambda p, *_: mix(rgb(0xa85a3a), rgb(0xdc935e), smooth(0.6, 0.76, p.y)))
    h.legs(soft(TAN, 0.2, 0.6), soft(BOOT, 0.0, 0.36), rgb(0x3e3450), cuff=soft(TAN, 0.2, 0.32, 0.3, 0.45))
    return h


# ---------- Starcaller: a three-eyed visitor in a robe ----------
def mage():
    h = Hero()
    VIOLET, HAIR, ROBE, NIGHT, BOOT = rgb(0x9a68f4), rgb(0x34284e), rgb(0xf6f0ff), rgb(0x4a3aa8), rgb(0x7a3ee0)
    tone = lambda p, *_: mix(rgb(0x5c34b8), VIOLET, smooth(0.82, 1.12, p.y))
    h.on('head')
    skin = h.head(tone)
    h.eyes(skin, 1.12, 0.17, 0.95, ink=rgb(0x20102c), warm=rgb(0xb05a20), rim=rgb(0xffc840), third=(1.335, 0.62))
    h.cheeks(skin, tone, rgb(0xff6ad0), y=1.005); h.smile(skin, 1.01, 0.045, 0.032)
    def edge(a):   # a sleek bob, parted in the middle
        a = abs((a + math.pi) % TAU - math.pi)
        front = 0.98 + 0.4 * smooth(0.05, 0.75, a)
        return front + (2.42 - front) * smooth(0.75, 1.3, a)
    # a band of light round the crown, like a halo of stars
    sheen = lambda p, t, a: mix(soft(HAIR, 0.85, 1.6, 0.3, 0.12)(p), rgb(0x8a78e8), 0.75 * smooth(0.13, 0.0, abs(p.y - 1.42)) * (0.6 + 0.4 * math.cos(a * 9)))
    h.shell(edge, 20, 6, sheen, 0.05, ridge=lambda a, t: 0.035 * smooth(0.55, 1, t) * smooth(1.2, 1.8, abs((a + math.pi) % TAU - math.pi)))
    for s in (-1, 1):
        h.limb(curve([(s * 0.24, 1.5, -0.03), (s * 0.36, 1.63, -0.04), (s * 0.53, 1.62, -0.03)], 4), [0.05, 0.035, 0.03, 0.03], 6, soft(VIOLET, 1.45, 1.7))
        h.ball((s * 0.57, 1.61, -0.03), (0.18, 0.18, 0.18), 9, 6, lambda p, t, a: mix(rgb(0x8a4cf0), rgb(0xf0c8ff), smooth(-0.06, 0.09, p.y + 0.3 * p.z)), 0.45)
        h.spike((s * 0.05, 1.56, 0.2), (s * 0.15, 1.62, 0.36), 0.055, 5, soft(HAIR, 1.5, 1.7, 0.3, 0.3))   # two curls
    h.star((0.24, 1.47, 0.245), (0.45, 0.55, 0.7), (0, 1, 0), 0.075, 0.03, GOLD, 0.45)   # a hairpin

    # white robe with a gold hem, a night-blue cape collar, stars front and back
    robe = lambda lo, hi: soft(ROBE, lo, hi, 0.4, 0)
    h.trunk([(0, 0.36), (0.32, 0.33), (0.385, 0.33), (0.375, 0.385), (0.373, 0.388), (0.3, 0.5), (0.245, 0.66), (0.13, 0.84)], 14, lambda p, t, a: soft(GOLD, 0.3, 0.42, 0.35, 0.4)(p) if p.y < 0.387 else robe(0.34, 0.8)(p))
    h.band((0.29, 0.275), 0.49, 0.56, 12, soft(GOLD, 0.48, 0.57, 0.4, 0.4), glow=0.2)
    rows = [[(math.sin(a) * r, y, -0.035 + math.cos(a) * r * 0.92) for a in [k / 14 * TAU for k in range(14)]] for r, y in ((0.14, 0.87), (0.27, 0.82), (0.352, 0.7), (0.354, 0.697), (0.37, 0.66), (0.25, 0.67))]
    h.grid(rows, lambda p, t, k: GOLD if t > 0.5 else soft(NIGHT, 0.62, 0.9, 0.4, 0.3)(p), (0, 0.75, -0.035), 0.18)
    h.star((0, 0.74, 0.262), (0, 0.55, 1), (0, 1, 0), 0.08, 0.03, GOLD, 0.45)
    h.star((0, 0.535, -0.31), (0, 0.18, -1), (0, 1, 0), 0.12, 0.03, GOLD, 0.45)

    h.arms(robe(0.58, 0.82), lambda p, *_: mix(rgb(0x5c34b8), VIOLET, smooth(-0.1, 0.06, p.y)), 0.7, 0.105, cuff=soft(GOLD, 0.56, 0.82, 0.35, 0.4), cuff_at=0.68, flare=0.03)
    h.legs(robe(0.1, 0.5), soft(BOOT, 0.0, 0.36), rgb(0x3c2480), cuff=soft(ROBE, 0.2, 0.32, 0.3, 0))
    return h


# ---------- Tinker: a friendly robot ----------
def tinker():
    h = Hero()
    STEEL, DEEP, COPPER, SCREEN, AMBER = rgb(0xa6a6de), rgb(0x6c6aa4), rgb(0xd8743c), rgb(0x262448), rgb(0xffcc3c)
    metal = lambda lo, hi: soft(STEEL, lo, hi, 0.5, 0.45)
    box = dict(size=(0.41, 0.375, 0.38), e=0.6)
    h.on('head')
    n = 16
    rows = [[skull((k + 0.5) / n * TAU, f, **box) for k in range(n if 0 < f < math.pi else 1)] for f in [math.pi * i / 8 for i in range(9)]]
    h.grid(rows, lambda p, *_: metal(0.82, 1.6)(p), SKULL)
    skin = Hero().on('head').grid(rows, rgb_paint(WHITE), SKULL).surface()
    # a dark screen with a steel frame; eyes, cheeks and smile are lights
    for (w, t), c, lift, glow in (((0.335, 0.24), rgb(0xd8d8ff), 0.022, 0.13), ((0.3, 0.207), SCREEN, 0.03, 0.1)):
        h.patch(skin, (0, 1.155, 0), (0, 0, 1), (0, 1, 0), (w, t), 18, 2, lambda u, v, f, c=c: mix(c, mix(c, rgb(0x6a6ac0), 0.5), smooth(0.2, 1, v) if c == SCREEN else 0), glow, lift=lift, away=SKULL)
    for s in (-1, 1):
        h.patch(skin, (s * 0.135, 1.17, 0), (0, 0, 1), (0, 1, 0), (0.062, 0.088), 14, 1, lambda u, v, f: mix(rgb(0xff9a2c), AMBER, smooth(-0.8, 0.4, v)), 0.75, lift=0.04, puff=0.01, away=SKULL)
        h.patch(skin, (s * 0.135 + 0.02, 1.205, 0), (0, 0, 1), (0, 1, 0), (0.024, 0.026), 8, 1, lambda u, v, f: WHITE, 0.9, lift=0.056, away=SKULL)
        h.patch(skin, (s * 0.215, 1.07, 0), (0, 0, 1), (0, 1, 0), (0.04, 0.026), 9, 1, lambda u, v, f: rgb(0xff6a8c), 0.5, lift=0.04, away=SKULL)
        # dials for ears
        h.limb([(s * 0.38, 1.17, 0), (s * 0.45, 1.17, 0), (s * 0.465, 1.17, 0)], [0.145, 0.14, 0.09], 10, soft(GOLD, 1.02, 1.31, 0.4, 0.45), 0.2)
        h.ball((s * 0.455, 1.17, 0), (0.13, 0.17, 0.17), 8, 4, soft(rgb(0xc4c4f4), -0.08, 0.08, 0.4, 0.5), 0.15)
    h.smile(skin, 1.09, 0.055, 0.042, AMBER, 0.03, lift=0.042)
    # aerial with a big lamp
    h.limb([(0, 1.54, -0.02), (0, 1.6, -0.02), (0, 1.61, -0.02)], [0.11, 0.085, 0.03], 8, soft(DEEP, 1.52, 1.63))
    h.limb([(0, 1.58, -0.02), (0, 1.8, -0.02)], [0.03, 0.026], 5, soft(DEEP, 1.5, 1.85))
    h.ball((0, 1.89, -0.02), (0.25, 0.25, 0.25), 11, 7, lambda p, t, a: mix(rgb(0xf09a20), rgb(0xfff0a0), smooth(-0.1, 0.12, p.y + 0.3 * p.z)), 0.4)
    for y in (1.32, 1.24, 1.16):   # cooling slits at the back
        h.grid([[(-0.15, y, -0.392), (0.15, y, -0.392)], [(-0.15, y - 0.035, -0.392), (0.15, y - 0.035, -0.392)]], rgb_paint(rgb(0x4a4880)), (0, y, 0), 0.1, closed=False)

    # a tubby body with a lamp on the chest and a tool belt
    h.trunk([(0, 0.35), (0.27, 0.36), (0.31, 0.45), (0.29, 0.6), (0.26, 0.74), (0.12, 0.84)], 12, lambda p, t, a: metal(0.36, 0.88)(p))
    h.lathe([(0.17, 0.77), (0.2, 0.81), (0.15, 0.86)], 10, lambda p, t, a: soft(DEEP, 0.76, 0.87)(p), 0.13, at=(0, 0, -0.03), away=(0, 0.81, -0.03))
    h.limb([(0, 0.65, 0.12), (0, 0.65, 0.215), (0, 0.65, 0.225)], [0.105, 0.1, 0.06], 9, soft(GOLD, 0.54, 0.76, 0.4, 0.45), 0.2)
    h.ball((0, 0.65, 0.215), (0.13, 0.13, 0.07), 8, 4, lambda p, t, a: mix(rgb(0x30b8e8), rgb(0xd8ffff), smooth(-0.04, 0.05, p.y)), 0.5)
    h.band((0.325, 0.31), 0.41, 0.52, 12, soft(rgb(0x9a5630), 0.4, 0.53))
    h.blob((0.29, 0.43, 0.09), (0.13, 0.16, 0.14), 6, 4, soft(rgb(0xb8703c), -0.08, 0.08), e=0.6)
    # boiler on the back, with a gauge and a spanner tucked behind it
    h.blob((0, 0.63, -0.35), (0.38, 0.36, 0.24), 9, 6, soft(COPPER, -0.18, 0.18, 0.5, 0.4), 0.14, e=0.65)
    h.limb([(0, 0.65, -0.42), (0, 0.65, -0.485), (0, 0.65, -0.49)], [0.115, 0.105, 0.075], 9, soft(GOLD, 0.53, 0.77, 0.4, 0.45), 0.2)
    h.limb([(0, 0.65, -0.484), (0, 0.65, -0.495)], [0.08, 0], 9, lambda p, t, a: rgb(0xb8f8ff) if t > 0.5 else rgb(0x48c8f0), 0.5)
    n = len(h.v)
    tool = soft(rgb(0xdcdcf8), -0.2, 0.3, 0.4, 0.4)
    h.limb([(0, -0.22, 0), (0, 0.16, 0)], [0.035, 0.035], 5, tool, flat=0.6, side=(1, 0, 0))
    for s in (-1, 1):
        h.limb([(0, 0.13, 0), (s * 0.075, 0.18, 0), (s * 0.07, 0.27, 0)], [0.05, 0.045, 0.018], 5, tool, flat=0.6)
    h.move(n, Matrix.Rotation(-0.75, 3, 'Z'), (0.2, 0.7, -0.33))

    h.arms(metal(0.58, 0.82), soft(rgb(0xc4c4f4), -0.1, 0.1, 0.45, 0.45), 0.66, 0.1, cuff=soft(GOLD, 0.57, 0.82, 0.35, 0.45), cuff_at=0.63, flare=0.012)
    h.legs(soft(DEEP, 0.2, 0.55), metal(0.0, 0.36), rgb(0x54528a), cuff=metal(0.2, 0.34), thick=0.12, foot=(0.29, 0.27, 0.46))
    for s in (-1, 1):
        h.on('leg-left' if s > 0 else 'leg-right')
        h.ball((s * 0.31, 0.13, -0.05), (0.07, 0.1, 0.1), 6, 3, soft(GOLD, -0.05, 0.05), 0.2)
    return h


# ---------- shield and arrow: no bones, front towards +z ----------
def shield():
    h = Hero().on('')
    n = len(h.v)
    BLUE, STEEL = rgb(0x3f6ae0), rgb(0xb4b4e4)
    lit = lambda c: (lambda p, *_: mix(mix(c, SHADE, 0.4), mix(c, SUN, 0.3), smooth(0.4, -0.4, p.z)))   # lying down: -z becomes up
    h.lathe([(0, 0.125), (0.13, 0.11), (0.33, 0.06), (0.35, 0.1), (0.43, 0.085), (0.455, 0.02), (0.41, -0.03), (0, -0.0)], 14,
            lambda p, t, a: rgb(0xb87a48) if t > 0.95 else rgb(0x7a4a30) if t > 0.8 else lit(STEEL)(p) if t > 0.4 else lit(BLUE)(p), 0.14, away=(0, 0.0, 0))
    h.ball((0, 0.11, 0), (0.22, 0.12, 0.22), 9, 4, lambda p, t, a: lit(GOLD)(p * 3), 0.25)
    for k in range(5):   # thorns round the boss
        a = k / 5 * TAU + math.pi
        d = Vector((math.sin(a), 0, math.cos(a)))
        h.star(d * 0.225 + Vector((0, 0.085, 0)), (0, 1, 0), -d, 0.075, 0.03, GOLD, 0.25, 2, 0.45)
    h.limb([(-0.27, -0.01, 0), (-0.14, -0.075, 0), (0.14, -0.075, 0), (0.27, -0.01, 0)], [0.05] * 4, 4, soft(GOLD, -0.1, 0.0, 0.5, 0.2), side=(0, 0, 1), flat=0.4)   # the strap
    return h.move(n, Matrix.Rotation(math.pi / 2, 3, 'X'))


def arrow():
    h = Hero().on('')
    WOOD, HEAD_, FEATHER = rgb(0xe8b070), rgb(0xdce4ff), rgb(0x7ae05c)
    h.limb([(0, 0, -0.42), (0, 0, 0.3)], [0.045, 0.045], 5, lambda p, t, a: mix(mix(WOOD, SHADE, 0.3), WOOD, 0.5 + 0.5 * math.sin(a)), 0.2)
    h.limb([(0, 0, 0.24), (0, 0, 0.29), (0, 0, 0.547)], [0.06, 0.13, 0], 4, lambda p, t, a: mix(rgb(0x8a90c8), HEAD_, t), 0.3, flat=0.6)
    for k in range(3):   # leaves for feathers, seen from both sides
        a = k / 3 * TAU + 0.5
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = [d * 0.02 + Vector((0, 0, -0.2)), d * 0.14 + Vector((0, 0, -0.36)), d * 0.13 + Vector((0, 0, -0.53)), d * 0.02 + Vector((0, 0, -0.44))]
        side = Vector((-d.y, d.x, 0))
        for s in (-1, 1):
            h.poly([p + side * 0.004 * s for p in pts], side * s, lambda p: mix(rgb(0x4ab85c), FEATHER, smooth(-0.25, -0.45, p.z)), 0.4)
    return h


# ---------- into Blender and out to the game ----------
def skeleton(kenney, name, scene):
    """Import one of Kenney's models and keep its bones and the movements the game uses. Everything else it brought is removed."""
    kinds = (bpy.data.objects, bpy.data.meshes, bpy.data.actions, bpy.data.materials, bpy.data.images, bpy.data.collections)
    had = [set(k) for k in kinds]
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, kenney + '.glb'), disable_bone_shape=True)
    new = [[x for x in k if x not in h] for k, h in zip(kinds, had)]
    rig = next(o for o in new[0] if o.type == 'ARMATURE')
    for track in list(rig.animation_data.nla_tracks):
        if track.name not in CLIPS:
            rig.animation_data.nla_tracks.remove(track)
    for o in new[0]:
        if o is not rig:
            bpy.data.objects.remove(o)
    acts = [a for a in new[2] if a.name in CLIPS]
    for kind, things in list(zip(kinds, new))[1:]:
        for x in things:
            if x not in acts:
                kind.remove(x)
    rig.name = rig.data.name = name
    return rig, acts


def clear(name):
    box = bpy.data.collections.get(name)
    if box:
        for o in list(box.objects):
            data, kind = o.data, bpy.data.meshes if o.type == 'MESH' else bpy.data.armatures
            bpy.data.objects.remove(o)
            if not data.users:
                kind.remove(data)
        bpy.data.collections.remove(box)
    box = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(box)
    return box


def save(name, part, kenney, x):
    """Build one file. kenney: the model whose skeleton to use, or None for a thing without bones."""
    kit.check(name, 'body', part)   # Blender crashes on malformed faces: never skip this
    scene = bpy.context.scene
    box, fps, acts, rig = clear(name), scene.render.fps, [], None
    scene.render.fps = 30   # the rate Kenney's movements were made at, so that every step arrives unchanged
    try:
        mesh = blender_mesh(name + '__body', part, 1 / SIZE)
        body = bpy.data.objects.new(name + '__body', mesh)
        box.objects.link(body)
        if kenney:
            rig, acts = skeleton(kenney, name, scene)
            for c in list(rig.users_collection):
                c.objects.unlink(rig)
            box.objects.link(rig)
            body.parent = rig
            groups = {}
            for i, joints in enumerate(part.joints):
                for joint, share in joints.items():
                    if share > 0:
                        groups.setdefault(joint, body.vertex_groups.new(name=joint) if joint not in groups else None).add([i], share, 'REPLACE')
            body.modifiers.new('bones', 'ARMATURE').object = rig
        for o in bpy.context.selected_objects:
            o.select_set(False)
        for o in box.objects:
            o.select_set(True)
        path = os.path.join(ASSETS, name + '.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_tangents=False, export_texcoords=False,
            export_vertex_color='ACTIVE', export_attributes=True, export_materials='PLACEHOLDER', export_skins=bool(rig), export_animations=bool(rig),
            export_animation_mode='ACTIONS', export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False, export_cameras=False, export_lights=False, export_extras=False)
    finally:
        scene.render.fps = fps
        if rig:   # the next hero's movements need the same names
            rig.animation_data_clear()
            for bone in rig.pose.bones:
                bone.matrix_basis = Matrix.Identity(4)
        for a in acts:
            bpy.data.actions.remove(a)
    (rig or body).location = (x, 7, 0)
    print(name, sum(len(f) - 2 for f in part.f), 'triangles', len(part.v), 'points', os.path.getsize(path), 'bytes')


HEROES = {'guard': (guard, 'character-knight'), 'ranger': (ranger, 'character-male-f'), 'mage': (mage, 'character-alien'), 'rogue': (rogue, 'character-female-f'),
          'tinker': (tinker, 'character-robot'), 'shield': (shield, None), 'arrow': (arrow, None)}
if __name__ in ('__main__', '<run_path>'):
    for i, (id, (make, kenney)) in enumerate(HEROES.items()):
        save('hero-' + id, make(), kenney, i * 0.9)
