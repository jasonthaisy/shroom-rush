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
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, blender_mesh, WHITE, TAU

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


ROUND = dict(size=(0.435, 0.405, 0.41), e=0.94)   # the head of a hero with a painted face


def scalp(points, out, root=None):
    """Places on the round head, `out` off the skin: (angle, height) each. root: the same for the first place, to sink a strand's beginning."""
    line, usual = [], out
    for i, (a, y) in enumerate(points):
        out = root if i == 0 and root is not None else usual
        f = math.acos(max(-1, min(1, power((y - SKULL[1]) / ROUND['size'][1], 1 / ROUND['e']))))
        line.append(skull(a, f, tuple(v + out for v in ROUND['size']), ROUND['e']))
    return line


def strands(hair, light):
    """Paint for lock(): dark at the root, a band of light, lighter at the tip."""
    deep = mix(hair, SHADE, 0.45)
    return lambda p, t, a: mix(mix(hair, deep, 0.75 * smooth(0.35, 0.0, t)), light, 0.6 * smooth(0.45, 0.62, t) * smooth(0.85, 0.66, t) * max(0, math.sin(a)) + 0.25 * smooth(0.7, 1, t))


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
    def trunk(self, points, seg, paint, squash=0.84, at=(0, 0, -0.045)):
        """The body, spun from (radius, height)."""
        self.on('torso')
        return self.lathe(points, seg, lambda p, t, a: paint(p, t, a), 0.13, at=at, squash=(1, squash), away=(at[0], 0.6, at[2]))

    # the faces are painted by src/hero-faces.js
    def round_head(self, paint, seg=13, top=0.8, rows=8, wide=1.8, **shape):
        """The bare face for a painted picture: _TINT marks the skin that carries it."""
        start = len(self.v)
        skin = self.head(paint, seg, top, rows, wide, **shape)
        self.t[start:] = [1.0] * (len(self.v) - start)
        return skin

    def round_arms(self, sleeve, hand, reach=0.6, cuff=None, bare=None, seg=9, k=1.0, bell=0.122):
        """Slim at the shoulder, wide at the cuff, with a mitten: four fingers in one and a thumb. k: how thick, bell: radius of the cuff."""
        for s in (-1, 1):
            self.on('arm-left' if s > 0 else 'arm-right')
            x = lambda v, up=0.0: (s * v, ARM[1] + up, ARM[2])
            self.limb([x(0.12), x(0.19), x(0.3), x(0.45), x(reach), x(reach - 0.03)], [0, 0.072 * k, 0.084 * k, 0.1 * k, bell, 0.03], seg, sleeve)
            self.limb([x(reach - 0.08), x(0.78)], [0.062, 0.058], 7, bare or hand)
            if cuff:
                self.limb([x(reach - 0.02), x(reach + 0.015), x(reach + 0.05)], [bell - 0.004, bell + 0.015, bell - 0.052], seg, cuff, 0.2)
            # the palm is narrow at the wrist and full at the knuckles
            self.ball(x(0.815), (0.235, 0.17, 0.215), 9, 5, hand, 0.13, bend=lambda p: (p.x, p.y * (1 + 0.9 * s * p.x), p.z * (1 + 1.1 * s * p.x)))
            self.tube([(s * 0.755, ARM[1] + 0.02, ARM[2] + 0.05), (s * 0.8, ARM[1] + 0.055, ARM[2] + 0.115), (s * 0.855, ARM[1] + 0.065, ARM[2] + 0.125)], [0.04, 0.042, 0.0], 6, lambda p, t, a: hand(Vector((0, 0.03, 0))), 0.13)

    def round_legs(self, cloth, boot, sole, cuff=None, shaft=0.27):
        """Short legs that run into big soft boots with a turned-up toe."""
        for s in (-1, 1):
            self.on('leg-left' if s > 0 else 'leg-right')
            x, z = s * 0.165, LEG[2]
            self.limb([(x * 0.8, 0.5, z), (x * 0.9, 0.42, z), (x, shaft - 0.02, z)], [0, 0.125, 0.1], 9, cloth)
            self.limb([(x, 0.1, z + 0.015), (x, 0.2, z + 0.005), (x, shaft, z), (x, shaft + 0.02, z)], [0.115, 0.108, 0.135, 0.08], 10, boot)
            if cuff:
                self.limb([(x, shaft - 0.035, z), (x, shaft + 0.01, z), (x, shaft + 0.05, z)], [0.13, 0.157, 0.1], 10, cuff)
            at = (s * 0.18, 0.118, 0.012)
            toe = lambda p: (p.x * (1 + 0.5 * p.z), max(p.y * (1 + 0.45 * p.z), -0.118) + 0.22 * max(0, p.z - 0.08) ** 1.5, p.z * (1.0 if p.z > 0 else 0.86))
            self.ball(at, (0.265, 0.25, 0.47), 11, 6, lambda p, t, a: sole if p.y < -0.08 else boot(p + Vector(at)), 0.13, bend=toe)

    def lock(self, path, width, paint, count=6, seg=6, flat=0.45, side=None, glow=0.13):
        """A plump strand of hair, pointed at its end. width: at its fullest."""
        return self.limb(curve(path, count), [width * r for r in [0.55] + [1, 0.98, 0.84, 0.56, 0.3, 0.15][:count - 2]] + [0], seg, paint, glow, flat=flat, side=side)


# ---------- Quickfinger: a cowgirl with big pigtails ----------
def rogue():
    h = Hero()
    skin_low, skin_top = rgb(0xf4b292), rgb(0xffdfc4)
    fair = lambda p, *_: mix(skin_low, skin_top, smooth(0.8, 1.02, p.y))
    HAIR, LEATHER, VEST, CREAM, JEANS, BOOT = rgb(0xe8702f), rgb(0xb0763a), rgb(0x4b3a66), rgb(0xfff0dc), rgb(0x4678d8), rgb(0x9a58e0)

    h.on('head')
    h.round_head(fair, **ROUND)
    # hair: a smooth cap down to the ears, with a swept fringe of fat strands in front
    deep = mix(HAIR, SHADE, 0.45)
    def edge(a):
        a = abs((a + math.pi) % TAU - math.pi)
        return 0.98 + 1.0 * smooth(0.55, 1.35, a) + 0.4 * smooth(1.5, 2.6, a) + 0.035 * math.cos(a * 9)
    shine = lambda p: smooth(0.07, 0.0, abs(p.y - 1.44 - 0.03 * math.sin(p.x * 14)))
    def cap(p, t, a):
        return mix(mix(soft(HAIR, 0.8, 1.5, 0.5, 0.2)(p), deep, 0.35 * (0.5 - 0.5 * math.cos(a * 9)) * t), rgb(0xffc07a), 0.35 * shine(p))
    h.shell(edge, 24, 5, cap, 0.045, start=0.55, **ROUND)
    strand = strands(HAIR, rgb(0xffb468))
    for points, width in (
            (((0.3, 1.5), (0.02, 1.43), (-0.26, 1.345), (-0.42, 1.27)), 0.1),
            (((0.25, 1.5), (-0.22, 1.44), (-0.58, 1.34), (-0.78, 1.17)), 0.105),
            (((0.35, 1.5), (0.22, 1.43), (0.1, 1.36), (0.0, 1.3)), 0.075),
            (((0.38, 1.5), (0.5, 1.44), (0.6, 1.35), (0.56, 1.255)), 0.095),
            (((0.42, 1.5), (0.72, 1.43), (0.88, 1.32), (0.92, 1.15)), 0.1)):
        h.lock(scalp(points, 0.045), width, strand, 6, 6, 0.42, side=(1, 0.3, 0))
    for s in (-1, 1):   # soft curls in front of the ears
        h.lock(scalp(((s * 1.02, 1.45), (s * 1.14, 1.24), (s * 1.12, 1.04), (s * 0.96, 0.92)), 0.035), 0.075, lambda p, t, a: strand(p, 0.3 + 0.7 * t, a), 6, 6, 0.6, side=(0, 0, 1))
    for s in (-1, 1):   # pigtails: full, with a flick outwards at the end
        tail = curve([(s * 0.37, 1.2, -0.15), (s * 0.52, 1.2, -0.19), (s * 0.635, 1.04, -0.2), (s * 0.61, 0.82, -0.17), (s * 0.63, 0.63, -0.13), (s * 0.74, 0.5, -0.09)], 9)
        def tress(p, t, a):
            stripes = 0.5 - 0.5 * math.cos(a * 3 + t * 3)
            return mix(mix(soft(HAIR, 0.55, 1.3, 0.45, 0.25)(p), deep, 0.4 * stripes), rgb(0xffb468), 0.45 * smooth(0.2, 0.34, t) * smooth(0.55, 0.4, t) * (1 - stripes))
        h.limb(tail, [0.05, 0.11, 0.158, 0.178, 0.172, 0.146, 0.106, 0.058, 0], 9, tress)
        h.ball((s * 0.45, 1.215, -0.175), (0.12, 0.19, 0.19), 7, 4, soft(BOOT, -0.09, 0.09), 0.2)
    # hat: curled brim, pinched crown, tipped back so the face shows
    n = len(h.v)
    brim = lambda p: (p.x, p.y + 0.55 * p.x * p.x - 0.1 * p.z * p.z, p.z * 0.95)
    h.lathe([(0.3, -0.02), (0.575, -0.005), (0.61, 0.018), (0.575, 0.042), (0.34, 0.03)], 22, lambda p, t, a: mix(LEATHER, SHADE, 0.55) if t < 0.3 else mix(LEATHER, SUN, 0.5) if t < 0.8 else mix(LEATHER, SHADE, 0.3), 0.13, bend=brim, away=(0, 0.01, 0))
    pinch = lambda p: (p.x * (1 - 0.3 * smooth(0.1, 0.32, p.y) * smooth(-0.1, 0.3, p.z)), p.y - 0.09 * smooth(0.16, 0.0, abs(p.x)) * smooth(0.28, 0.4, p.y) + 0.02 * p.z, p.z)
    h.lathe([(0.375, 0.0), (0.365, 0.14), (0.335, 0.28), (0.26, 0.385), (0.13, 0.42), (0, 0.415)], 14, lambda p, t, a: soft(LEATHER, -0.02, 0.44, 0.45, 0.45)(p), 0.13, bend=pinch, away=(0, 0.15, 0))
    h.band((0.392, 0.378), 0.015, 0.115, 14, lambda *_: rgb(0x6a3020), (0, 0, 0), 1, 0.012)
    h.star((0, 0.07, 0.4), (0, 0, 1), (0, 1, 0), 0.09, 0.03, GOLD)
    h.move(n, Matrix.Rotation(-0.15, 3, 'X'), (0, 1.5, -0.05))

    # a pear: slim shoulders, round hips. The plum waistcoat opens over a cream shirt and flares out below the belt
    def cloth(p, t, a):
        open_ = abs(p.x) < 0.015 + 0.12 * smooth(0.5, 0.78, p.y) and p.z > 0
        return soft(JEANS, 0.25, 0.6, 0.35, 0)(p) if p.y < 0.36 else soft(CREAM, 0.4, 0.85, 0.35, 0)(p) if open_ else soft(VEST, 0.36, 0.9, 0.4, 0.25)(p)
    h.trunk([(0, 0.31), (0.2, 0.33), (0.268, 0.4), (0.262, 0.51), (0.222, 0.62), (0.185, 0.72), (0.12, 0.8), (0, 0.84)], 14, cloth, 0.88)
    h.lathe([(0.27, 0.47), (0.33, 0.375), (0.29, 0.385)], 14, lambda p, t, a: mix(VEST, SUN, 0.28) if t == 0.5 else soft(VEST, 0.34, 0.7, 0.35, 0.1)(p), 0.13, at=(0, 0, -0.045), squash=(1, 0.88), away=(0, 0.45, -0.045))
    h.band((0.277, 0.262), 0.445, 0.535, 14, soft(rgb(0x8a4c28), 0.43, 0.54), squash=0.88, bulge=0.026)
    h.ball((0, 0.49, 0.212), (0.135, 0.115, 0.06), 8, 4, soft(GOLD, -0.05, 0.05, 0.35, 0.5), 0.3)
    # red scarf: a rolled collar and a rounded point in front
    RED = rgb(0xe8364a)
    h.lathe([(0.13, 0.735), (0.225, 0.755), (0.245, 0.8), (0.2, 0.855), (0.1, 0.86)], 14, lambda p, t, a: soft(RED, 0.72, 0.87, 0.4, 0.25)(p), 0.15, at=(0, 0, -0.03), squash=(1, 0.97), away=(0, 0.8, -0.03))
    h.grid([[(-0.17, 0.775, 0.15), (-0.09, 0.785, 0.212), (0, 0.785, 0.23), (0.09, 0.785, 0.212), (0.17, 0.775, 0.15)], [(-0.115, 0.69, 0.165), (-0.06, 0.685, 0.21), (0, 0.68, 0.228), (0.06, 0.685, 0.21), (0.115, 0.69, 0.165)],
            [(-0.05, 0.61, 0.195), (0, 0.595, 0.212), (0.05, 0.61, 0.195)][1:2]], soft(RED, 0.57, 0.85), (0, 0.7, 0), 0.15, closed=False)
    # satchel
    n = len(h.v)
    TAN = rgb(0xe2b060)
    h.blob((0, 0, 0), (0.34, 0.31, 0.2), 8, 5, soft(TAN, -0.17, 0.17), e=0.65)
    h.blob((0, 0.07, -0.03), (0.362, 0.185, 0.2), 8, 3, soft(mix(TAN, rgb(0x8a4c28), 0.45), -0.09, 0.1), e=0.65)
    h.blob((0, -0.02, -0.13), (0.09, 0.09, 0.04), 6, 3, soft(rgb(0x8ab4ff), -0.05, 0.05, 0.3, 0.6), 0.25)
    h.move(n, Matrix.Rotation(0.08, 3, 'X'), (0, 0.61, -0.32))

    h.round_arms(soft(VEST, 0.57, 0.82, 0.4, 0.28), lambda p, *_: mix(skin_low, skin_top, smooth(-0.09, 0.05, p.y)), 0.56, cuff=soft(GOLD, 0.56, 0.82, 0.3, 0.5), bare=lambda p, *_: mix(skin_low, skin_top, smooth(0.62, 0.74, p.y)))
    h.round_legs(soft(JEANS, 0.2, 0.6, 0.45, 0), soft(BOOT, 0.0, 0.36), rgb(0xf4e8f4), cuff=soft(mix(JEANS, WHITE, 0.4), 0.22, 0.34, 0.3, 0.2))
    return h


# ---------- Thornguard: a knight who peeks out of his helmet ----------
def guard():
    h = Hero()
    STEEL, DEEP, BLUE, RUST = rgb(0xa9a9dc), rgb(0x7674b0), rgb(0x3f6ae0), rgb(0xd8683c)
    steel = lambda lo, hi: soft(STEEL, lo, hi, 0.5, 0.45)
    WIDE, TOP, LOW = 0.97, 1.25, 2.28   # the opening of the helmet: angle to each side, from the brow to below the mouth

    # the face, dusky where the helmet shades it
    h.on('head')
    warm = lambda p, *_: mix(rgb(0x9a6470), mix(rgb(0xf0a88c), rgb(0xffdabc), smooth(0.86, 1.04, p.y)), smooth(1.38, 1.27, p.y) * smooth(0.42, 0.31, abs(p.x)))
    h.round_head(warm, 13, 1.0, 7, 1.3, **ROUND)
    # helmet: a dome down to the brow and round the back, a chin guard, gold round the opening, a comb over the top
    more = lambda g: tuple(v + g for v in ROUND['size'])
    on = lambda a, f, g: skull(a, f, more(g), ROUND['e'])
    shine = lambda p, *_: mix(steel(0.84, 1.66)(p), WHITE, 0.35 * smooth(0.12, 0.0, (p - Vector((0.24, 1.5, 0.2))).length))
    back = [WIDE + (TAU - 2 * WIDE) * k / 16 for k in range(17)]
    front = [-WIDE + 2 * WIDE * k / 6 for k in range(7)]
    n, down = len(h.v), [TOP * i / 5 for i in range(6)]
    h.grid([[on(a, f, 0.06) for a in (back + front[1:-1] if f else [0])] for f in down], shine, SKULL)
    h.grid([[on(a, f, 0.06 if f < 2.55 else 0) for a in back] for f in (TOP, 1.6, 1.95, 2.28, 2.5, 2.6)], shine, SKULL, closed=False)
    h.weld(n)
    h.grid([[on(a, f, g) for a in front] for f, g in ((LOW, 0.07), (2.45, 0.068), (2.62, 0.03))], steel(0.78, 1.05), SKULL, closed=False)
    ring = [(a, TOP) for a in front] + [(WIDE, f) for f in (1.6, 1.95)] + [(a, LOW) for a in front[::-1]] + [(-WIDE, f) for f in (1.95, 1.6)]
    loop, deep = [on(a, f, 0.07) for a, f in ring], [on(a, f, -0.02) for a, f in ring]
    # walls from the opening back to the face, so no one looks past it into the helmet
    middle = Vector((0, 1.13, 0.4))
    for i in range(len(loop)):
        k = (i + 1) % len(loop)
        h.grid([[loop[i], loop[k]], [deep[i], deep[k]]], rgb_paint(rgb(0x6a4668)), middle + (loop[i] - middle) * 9, 0.1, closed=False)
    rows = []
    for i, p in enumerate(loop):
        d = (loop[(i + 1) % len(loop)] - loop[i - 1]).normalized()
        out = Vector((p.x, 0, p.z)).normalized(); out = (out - d * out.dot(d)).normalized(); up = d.cross(out)
        rows.append([p + out * 0.022, p + up * 0.034, p - out * 0.03, p - up * 0.034])
    n = len(h.v)
    for a, b, p in zip(rows, rows[1:] + rows[:1], loop):
        h.grid([a, b], lambda q, *_: soft(GOLD, 0.88, 1.38, 0.35, 0.5)(q), p, 0.22)
    h.weld(n)
    comb = [on(0, f, 0.06) for f in down[:0:-1]] + [on(math.pi, f, 0.06) for f in down[1:] + [1.7, 2.15]]
    h.limb(comb, [0.035] + [0.047] * (len(comb) - 2) + [0.03], 5, soft(GOLD, 0.9, 1.7, 0.4, 0.45), 0.2, side=(1, 0, 0))
    for s in (-1, 1):   # hinges
        h.limb([(s * 0.44, 1.17, 0.0), (s * 0.53, 1.17, 0.0), (s * 0.55, 1.17, 0.0)], [0.095, 0.085, 0], 10, soft(GOLD, 1.08, 1.25, 0.4, 0.5), 0.2)
    # plume
    h.lathe([(0.1, 1.64), (0.12, 1.69), (0.07, 1.74)], 9, lambda p, t, a: soft(GOLD, 1.63, 1.75, 0.4, 0.5)(p), 0.2, at=(0, 0, -0.03), away=(0, 1.68, -0.03))
    h.limb(curve([(0, 1.7, -0.03), (0, 1.87, -0.09), (0, 1.92, -0.28), (0, 1.8, -0.49), (0, 1.55, -0.6), (0, 1.42, -0.7)], 9), [0.05, 0.11, 0.152, 0.17, 0.168, 0.148, 0.108, 0.055, 0], 8,
           lambda p, t, a: mix(soft(BLUE, 1.45, 1.98, 0.5, 0.45)(p), mix(BLUE, SHADE, 0.4), 0.4 * (0.5 - 0.5 * math.cos(a * 4))), 0.18, side=(1, 0, 0), flat=0.9)

    # broad: a barrel of a breastplate with a gold star, a rust-red skirt below it, a big collar
    h.trunk([(0, 0.33), (0.24, 0.34), (0.3, 0.42), (0.315, 0.53), (0.32, 0.64), (0.285, 0.75), (0.17, 0.83), (0, 0.86)], 14, lambda p, t, a: steel(0.42, 0.86)(p), 0.86)
    h.lathe([(0.29, 0.47), (0.365, 0.35), (0.32, 0.36)], 14, lambda p, t, a: mix(RUST, SUN, 0.3) if t == 0.5 else soft(RUST, 0.32, 0.6)(p), 0.13, at=(0, 0, -0.045), squash=(1, 0.88), away=(0, 0.45, -0.045))
    h.band((0.318, 0.322), 0.435, 0.535, 14, soft(rgb(0x8a4428), 0.42, 0.54), squash=0.87, bulge=0.026)
    h.ball((0, 0.485, 0.25), (0.145, 0.12, 0.065), 8, 4, soft(GOLD, -0.05, 0.05, 0.35, 0.5), 0.3)
    h.star((0, 0.655, 0.232), (0, 0.12, 1), (0, 1, 0), 0.088, 0.03, GOLD)
    h.lathe([(0.27, 0.71), (0.36, 0.745), (0.385, 0.81), (0.375, 0.86), (0.29, 0.865)], 14, lambda p, t, a: soft(GOLD, 0.8, 0.88, 0.3, 0.4)(p) if t > 0.6 else steel(0.69, 0.9)(p), 0.15, at=(0, 0, -0.03), squash=(1, 0.92), away=(0, 0.79, -0.03))
    # a short cape; its hem follows the legs a little
    def hang(p):
        low = 0.4 * smooth(0.7, 0.42, p.y)
        left = smooth(-0.2, 0.2, p.x)
        return {'torso': 1 - low, 'leg-left': low * left, 'leg-right': low * (1 - left)}
    h.on(hang)
    def cape(back):   # soft folds, wider towards the hem
        return [[(x * w, y + 0.03 * x * x * (y < 0.5), z + 0.045 * math.cos(k * math.pi) * (0.82 - y) + 0.05 * x * x + back) for k, x in enumerate([j / 4 - 1 for j in range(9)])]
                for y, w, z in ((0.8, 0.26, -0.34), (0.62, 0.34, -0.43), (0.475, 0.4, -0.5), (0.47, 0.402, -0.502), (0.42, 0.42, -0.525))]
    h.grid(cape(0), lambda p, t, k: mix(soft(BLUE, 0.35, 0.95, 0.45, 0.2)(p), GOLD, 0.95 if t > 0.7 else 0), (0, 0.6, 0), 0.16, closed=False)
    h.grid(cape(0.02), lambda p, *_: rgb(0x2a3a8c), (0, 0.6, -2), 0.12, closed=False)

    h.round_arms(soft(DEEP, 0.57, 0.82), lambda p, *_: soft(STEEL, -0.1, 0.09, 0.5, 0.45)(p), 0.6, cuff=soft(GOLD, 0.55, 0.83, 0.35, 0.5), bare=soft(STEEL, 0.6, 0.78), k=1.12, bell=0.128)
    for s in (-1, 1):   # big round shoulder plates with thorns
        h.on('arm-left' if s > 0 else 'arm-right')
        h.ball((s * 0.385, 0.715, ARM[2]), (0.31, 0.32, 0.36), 10, 6, lambda p, t, a: mix(soft(STEEL, -0.15, 0.13, 0.5, 0.5)(p), GOLD, 0.8 if p.y < -0.12 else 0), 0.14)
        for y, z, up in ((0.08, 0.07, 0.6), (0.1, -0.07, 0.6)):
            foot = Vector((s * 0.46, 0.725 + y, ARM[2] + z))
            h.spike(foot, foot + Vector((s * 0.12, 0.15 * up + 0.02, z * 0.6)), 0.052, 6, soft(rgb(0xfff0c8), 0.7, 0.95, 0.35, 0.2), 0.2)
    h.round_legs(soft(RUST, 0.2, 0.55), soft(STEEL, 0.0, 0.34, 0.5, 0.35), rgb(0x54508a), cuff=soft(GOLD, 0.22, 0.34, 0.35, 0.5))
    return h


# ---------- Arrowleaf: an archer with a leafy mantle and a quiver ----------
def ranger():
    h = Hero()
    HAIR, LEAF, BARK, TAN, BOOT = rgb(0x4a4168), rgb(0x36b26c), rgb(0x9a5630), rgb(0xe0b080), rgb(0xb8642e)
    low, top = rgb(0xb4663f), rgb(0xe29a64)
    brown = lambda p, *_: mix(low, top, smooth(0.8, 1.04, p.y))
    h.on('head')
    h.round_head(brown, **ROUND)
    for s in (-1, 1):   # ears, a little pointed
        h.limb([(s * 0.4, 1.07, 0.0), (s * 0.475, 1.1, -0.005), (s * 0.52, 1.165, -0.03), (s * 0.545, 1.23, -0.06)], [0.05, 0.085, 0.06, 0], 7, lambda p, t, a: mix(low, top, smooth(0.98, 1.14, p.y)), 0.13, side=(0, 1, 0.3))
    # shaggy hair: a smooth cap that leaves the ears free, and fat strands swept over it
    LIGHT = rgb(0x9a8cd8)
    deep = mix(HAIR, SHADE, 0.5)
    def edge(a):
        a = abs((a + math.pi) % TAU - math.pi)
        return 1.0 + 0.32 * smooth(0.55, 1.1, a) + 0.95 * smooth(1.75, 2.35, a)
    h.shell(edge, 22, 5, lambda p, t, a: mix(soft(HAIR, 0.85, 1.65, 0.5, 0.25)(p), deep, 0.35 * (0.5 - 0.5 * math.cos(a * 9)) * t), 0.045, start=0.0, **ROUND)
    strand = strands(HAIR, LIGHT)
    for points, width in (
            (((0.12, 1.55), (0.06, 1.46), (-0.06, 1.37), (-0.2, 1.29)), 0.09),
            (((0.0, 1.55), (-0.24, 1.47), (-0.46, 1.37), (-0.62, 1.24)), 0.105),
            (((-0.3, 1.55), (-0.66, 1.46), (-0.88, 1.33), (-0.98, 1.15)), 0.1),
            (((0.2, 1.55), (0.3, 1.47), (0.32, 1.39), (0.22, 1.3)), 0.09),
            (((0.3, 1.55), (0.56, 1.46), (0.66, 1.36), (0.6, 1.24)), 0.1),
            (((0.5, 1.55), (0.86, 1.45), (1.0, 1.32), (1.0, 1.13)), 0.1)):
        h.lock(scalp(points, 0.05, -0.03), width, strand, 6, 6, 0.45, side=(1, 0.3, 0))
    shade = lambda p, t, a: mix(HAIR, deep, 0.25 + 0.5 * smooth(0.6, 0.0, t))
    for a, w in ((1.98, 0.095), (2.5, 0.11), (math.pi, 0.115), (-2.5, 0.11), (-1.98, 0.095)):   # the nape: tips that turn outwards
        points = scalp(((a, 1.26), (a, 1.08)), 0.05) + scalp(((a, 0.95),), 0.05) + scalp(((a * 0.99, 0.85),), 0.13)
        h.lock(points, w, shade, 5, 6, 0.55, side=(math.cos(a), 0, -math.sin(a)))
    for s in (-1, 1):   # in front of the ears
        h.lock(scalp(((s * 1.1, 1.42), (s * 1.27, 1.26), (s * 1.3, 1.12), (s * 1.22, 1.0)), 0.04, -0.02), 0.09, lambda p, t, a: strand(p, 0.25 + 0.6 * t, a), 5, 6, 0.5, side=(0, 0, 1))
    for path, r in ((((0.03, 1.46, 0.1), (0.1, 1.6, 0.17), (0.21, 1.69, 0.27)), 0.13), (((-0.06, 1.46, 0.06), (-0.15, 1.61, 0.08), (-0.3, 1.68, 0.12)), 0.135),
                    (((0.08, 1.46, -0.04), (0.17, 1.6, -0.08), (0.31, 1.66, -0.14)), 0.12), (((-0.02, 1.46, -0.08), (-0.05, 1.61, -0.17), (-0.13, 1.67, -0.31)), 0.135)):   # tufts on top
        h.limb(curve(path, 4), [r, r * 0.82, r * 0.5, 0], 7, lambda p, t, a: mix(soft(HAIR, 1.4, 1.72, 0.3, 0.2)(p), LIGHT, 0.3 * smooth(0.4, 1, t)))
    # a leaf behind the ear
    h.limb([(0.43, 1.26, -0.04), (0.51, 1.35, -0.08), (0.56, 1.46, -0.14), (0.565, 1.56, -0.2), (0.53, 1.66, -0.27)], [0.015, 0.07, 0.09, 0.065, 0], 6, lambda p, t, a: mix(rgb(0x2c8a4c), rgb(0xa8ec70), 0.5 + 0.5 * math.cos(a) ** 2), 0.2, flat=0.25, side=(0, 0.4, 1))

    # lean: a green tunic that flares below the belt, braces, two pouches
    h.trunk([(0, 0.31), (0.2, 0.33), (0.255, 0.41), (0.24, 0.52), (0.212, 0.63), (0.19, 0.73), (0.12, 0.81), (0, 0.84)], 14, lambda p, t, a: soft(TAN, 0.25, 0.6)(p) if p.y < 0.36 else soft(LEAF, 0.34, 0.9, 0.5, 0.15)(p), 0.88)
    h.lathe([(0.25, 0.48), (0.325, 0.355), (0.28, 0.365)], 14, lambda p, t, a: mix(LEAF, rgb(0xc8f480), 0.45) if t == 0.5 else soft(LEAF, 0.3, 0.7, 0.45, 0.1)(p), 0.13, at=(0, 0, -0.045), squash=(1, 0.88), away=(0, 0.45, -0.045))
    h.band((0.262, 0.248), 0.45, 0.54, 14, soft(BARK, 0.43, 0.545), squash=0.88, bulge=0.026)
    h.ball((0, 0.495, 0.197), (0.135, 0.115, 0.06), 8, 4, soft(GOLD, -0.05, 0.05, 0.35, 0.5), 0.3)
    for s in (-1, 1):
        h.limb([(s * 0.12, 0.52, 0.155), (s * 0.12, 0.63, 0.135), (s * 0.115, 0.75, 0.105)], [0.036, 0.036, 0.036], 5, soft(BARK, 0.45, 0.85), flat=0.5, side=(1, 0, 0))
        h.blob((s * 0.285, 0.44, -0.05), (0.12, 0.18, 0.18), 8, 4, soft(rgb(0x6a4030), -0.1, 0.1, 0.4, 0.35), e=0.7)
    # a mantle of rounded leaves
    rows = [[(math.sin(k / 20 * TAU) * r, y - (0.085 if k % 2 == 0 and tip else 0), -0.035 + math.cos(k / 20 * TAU) * r * 0.92) for k in range(20)] for r, y, tip in ((0.12, 0.865, 0), (0.235, 0.825, 0), (0.295, 0.75, 0), (0.325, 0.69, 1), (0.23, 0.7, 1))]
    h.grid(rows, lambda p, t, k: mix(soft(rgb(0x5cc860), 0.58, 0.9, 0.55, 0.4)(p), rgb(0xc8f480), 0.45 if t > 0.7 and round(k * 20) % 2 == 0 else 0), (0, 0.76, -0.035), 0.15)
    # quiver, slung low so the head can turn
    n = len(h.v)
    h.limb([(0, -0.21, 0), (0, -0.18, 0), (0, 0.14, 0), (0, 0.17, 0), (0, 0.205, 0), (0, 0.17, 0)], [0, 0.085, 0.108, 0.125, 0.12, 0.02], 10, lambda p, t, a: rgb(0x3a2430) if t > 0.9 else GOLD if t > 0.5 else soft(BOOT, -0.2, 0.2)(p), 0.14)
    for x, z, y, c in ((-0.05, 0.02, 0.36, rgb(0xff6a4c)), (0.05, 0.03, 0.4, rgb(0xfff0d8)), (0.0, -0.055, 0.38, rgb(0x6ad0ff))):
        h.limb([(x, 0.1, z), (x, y, z)], [0.014, 0.014], 3, rgb_paint(rgb(0xe8c890)))
        h.limb([(x, y - 0.14, z), (x, y - 0.05, z), (x, y + 0.01, z), (x, y + 0.045, z)], [0.012, 0.052, 0.04, 0], 5, rgb_paint(c), 0.22)
    h.move(n, Matrix.Rotation(0.5, 3, 'Z') @ Matrix.Rotation(-0.4, 3, 'X'), (-0.02, 0.59, -0.355))

    h.round_arms(soft(LEAF, 0.57, 0.82, 0.45, 0.28), lambda p, *_: mix(low, top, smooth(-0.09, 0.05, p.y)), 0.53, cuff=soft(rgb(0x8ae070), 0.56, 0.82, 0.4, 0.3), bare=soft(BARK, 0.6, 0.78, 0.4, 0.4), k=0.96, bell=0.116)
    h.round_legs(soft(TAN, 0.2, 0.6), soft(BOOT, 0.0, 0.36), rgb(0x3e3450), cuff=soft(TAN, 0.22, 0.34, 0.3, 0.45))
    return h


# ---------- Starcaller: a three-eyed visitor in a robe ----------
def mage():
    h = Hero()
    VIOLET, HAIR, ROBE, NIGHT, BOOT = rgb(0xa474f8), rgb(0x3a2c5a), rgb(0xf6f0ff), rgb(0x4a3aa8), rgb(0x7a3ee0)
    low = rgb(0x6c40c8)
    tone = lambda p, *_: mix(low, VIOLET, smooth(0.8, 1.06, p.y))
    h.on('head')
    h.round_head(tone, **ROUND)
    def edge(a):   # a sleek bob, parted in the middle
        a = abs((a + math.pi) % TAU - math.pi)
        front = 0.9 + 0.4 * smooth(0.05, 0.75, a)
        return front + (2.42 - front) * smooth(0.85, 1.4, a)
    # a band of light round the crown, like a halo of stars
    sheen = lambda p, t, a: mix(soft(HAIR, 0.85, 1.6, 0.3, 0.12)(p), rgb(0x8a78e8), 0.75 * smooth(0.1, 0.0, abs(p.y - 1.43)) * (0.65 + 0.35 * math.cos(a * 9)))
    h.shell(edge, 24, 7, sheen, 0.05, ridge=lambda a, t: 0.05 * math.sin(math.pi * smooth(0.45, 1.05, t)) * smooth(1.0, 1.7, abs((a + math.pi) % TAU - math.pi)), **ROUND)
    strand = strands(HAIR, rgb(0x9a86f4))
    for s in (-1, 1):   # curtains to both sides of the third eye, and long strands that frame the face
        h.lock(scalp(((s * 0.02, 1.54), (s * 0.34, 1.47), (s * 0.66, 1.36), (s * 0.84, 1.2)), 0.045, -0.05), 0.1, strand, 6, 6, 0.42, side=(1, 0.3 * s, 0))
        h.lock(scalp(((s * 0.3, 1.54), (s * 0.78, 1.44), (s * 1.02, 1.28), (s * 1.04, 1.06)), 0.05, -0.05), 0.105, strand, 6, 6, 0.42, side=(1, 0.3 * s, 0))
        h.lock(scalp(((s * 1.05, 1.42), (s * 1.24, 1.2), (s * 1.2, 1.0), (s * 0.95, 0.88)), 0.05, -0.02), 0.1, lambda p, t, a: strand(p, 0.3 + 0.7 * t, a), 7, 6, 0.6, side=(0, 0, 1))
        h.limb(curve([(s * 0.22, 1.5, -0.03), (s * 0.34, 1.64, -0.04), (s * 0.53, 1.62, -0.03)], 5), [0.055, 0.04, 0.032, 0.03, 0.03], 7, soft(VIOLET, 1.45, 1.7))
        h.ball((s * 0.57, 1.61, -0.03), (0.18, 0.18, 0.18), 10, 7, lambda p, t, a: mix(rgb(0x8a4cf0), rgb(0xf0c8ff), smooth(-0.06, 0.09, p.y + 0.3 * p.z)), 0.45)
    h.star((0.29, 1.475, 0.25), (0.5, 0.5, 0.7), (0, 1, 0), 0.08, 0.03, GOLD, 0.45)   # a hairpin

    # a bell: a white robe that swings out to a gold hem, a night-blue cape collar, stars front and back
    robe = lambda lo, hi: soft(ROBE, lo, hi, 0.4, 0)
    h.trunk([(0, 0.35), (0.34, 0.31), (0.41, 0.3), (0.405, 0.365), (0.402, 0.37), (0.335, 0.45), (0.262, 0.56), (0.205, 0.68), (0.13, 0.82), (0, 0.85)], 18, lambda p, t, a: soft(GOLD, 0.28, 0.41, 0.35, 0.4)(p) if p.y < 0.368 else mix(robe(0.34, 0.8)(p), rgb(0xb8a4ec), 0.3 * (0.5 - 0.5 * math.cos(a * 9)) * smooth(0.62, 0.4, p.y)), 0.88)
    h.band((0.262, 0.245), 0.53, 0.6, 14, soft(GOLD, 0.52, 0.61, 0.4, 0.4), glow=0.2, squash=0.88, bulge=0.024)
    rows = [[(math.sin(a) * r, y, -0.035 + math.cos(a) * r * 0.92) for a in [k / 18 * TAU for k in range(18)]] for r, y in ((0.13, 0.875), (0.26, 0.84), (0.36, 0.765), (0.395, 0.7), (0.41, 0.66), (0.25, 0.67))]
    h.grid(rows, lambda p, t, k: GOLD if t > 0.7 else soft(NIGHT, 0.62, 0.9, 0.4, 0.3)(p), (0, 0.75, -0.035), 0.18)
    h.star((0, 0.75, 0.292), (0, 0.6, 1), (0, 1, 0), 0.08, 0.03, GOLD, 0.45)
    h.star((0, 0.465, -0.325), (0, 0.65, -1), (0, 1, 0), 0.12, 0.03, GOLD, 0.45)

    # sleeves like little bells
    h.round_arms(robe(0.55, 0.84), lambda p, *_: mix(low, VIOLET, smooth(-0.09, 0.05, p.y)), 0.66, cuff=soft(GOLD, 0.53, 0.85, 0.35, 0.4), bell=0.142)
    h.round_legs(robe(0.1, 0.5), soft(BOOT, 0.0, 0.36), rgb(0x3c2480), cuff=soft(ROBE, 0.2, 0.32, 0.3, 0))
    return h


# ---------- Tinker: a friendly robot ----------
def tinker():
    h = Hero()
    STEEL, DEEP, COPPER, SCREEN = rgb(0xa6a6de), rgb(0x6c6aa4), rgb(0xd8743c), rgb(0x262448)
    metal = lambda lo, hi: soft(STEEL, lo, hi, 0.5, 0.45)
    box = dict(size=(0.43, 0.39, 0.4), e=0.76)   # a soft-cornered pot of a head
    h.on('head')
    n = 20
    rows = [[skull((k + 0.5) / n * TAU, f, **box) for k in range(n if 0 < f < math.pi else 1)] for f in [math.pi * i / 10 for i in range(11)]]
    h.grid(rows, lambda p, *_: mix(metal(0.82, 1.6)(p), WHITE, 0.4 * smooth(0.13, 0.0, (p - Vector((0.24, 1.5, 0.2))).length)), SKULL)
    skin = Hero().on('head').grid(rows, rgb_paint(WHITE), SKULL).surface()
    # a dark screen with a bright frame. The screen carries the painted lights: eyes, cheeks and mouth
    h.patch(skin, (0, 1.14, 0), (0, 0, 1), (0, 1, 0), (0.35, 0.248), 22, 2, lambda u, v, f: rgb(0xd8d8ff), 0.13, lift=0.024, away=SKULL)
    start = len(h.v)
    h.patch(skin, (0, 1.14, 0), (0, 0, 1), (0, 1, 0), (0.318, 0.217), 22, 3, lambda u, v, f: mix(SCREEN, rgb(0x5a58a8), 0.5 * smooth(0.2, 1, v) + 0.2 * smooth(0.7, 1, f)), 0.1, lift=0.034, away=SKULL)
    h.t[start:] = [1.0] * (len(h.v) - start)
    for s in (-1, 1):   # dials for ears
        h.limb([(s * 0.39, 1.17, 0), (s * 0.465, 1.17, 0), (s * 0.485, 1.17, 0)], [0.15, 0.145, 0.09], 12, soft(GOLD, 1.02, 1.31, 0.4, 0.45), 0.2)
        h.ball((s * 0.47, 1.17, 0), (0.14, 0.18, 0.18), 10, 5, soft(rgb(0xc4c4f4), -0.08, 0.08, 0.4, 0.5), 0.15)
    # aerial with a big lamp
    h.limb([(0, 1.54, -0.02), (0, 1.6, -0.02), (0, 1.625, -0.02)], [0.12, 0.09, 0.03], 10, soft(DEEP, 1.52, 1.63))
    h.limb([(0, 1.58, -0.02), (0, 1.8, -0.02)], [0.03, 0.026], 6, soft(DEEP, 1.5, 1.85))
    h.ball((0, 1.89, -0.02), (0.25, 0.25, 0.25), 12, 8, lambda p, t, a: mix(rgb(0xf09a20), rgb(0xfff0a0), smooth(-0.1, 0.12, p.y + 0.3 * p.z)), 0.4)
    for y in (1.32, 1.24, 1.16):   # cooling slits at the back
        h.grid([[(-0.13, y, -0.412), (0.13, y, -0.412)], [(-0.13, y - 0.035, -0.412), (0.13, y - 0.035, -0.412)]], rgb_paint(rgb(0x4a4880)), (0, y, 0), 0.1, closed=False)

    # round as a kettle, with a lamp on the chest and a tool belt
    h.trunk([(0, 0.31), (0.2, 0.33), (0.3, 0.42), (0.325, 0.52), (0.3, 0.64), (0.225, 0.75), (0.13, 0.82), (0, 0.85)], 16, lambda p, t, a: metal(0.34, 0.88)(p), 0.9)
    h.lathe([(0.15, 0.755), (0.205, 0.785), (0.2, 0.83), (0.13, 0.865)], 12, lambda p, t, a: soft(DEEP, 0.75, 0.87)(p), 0.13, at=(0, 0, -0.03), away=(0, 0.81, -0.03))
    h.limb([(0, 0.65, 0.14), (0, 0.655, 0.245), (0, 0.655, 0.255)], [0.108, 0.1, 0.06], 12, soft(GOLD, 0.54, 0.76, 0.4, 0.45), 0.2)
    h.ball((0, 0.655, 0.245), (0.135, 0.135, 0.075), 10, 5, lambda p, t, a: mix(rgb(0x30b8e8), rgb(0xd8ffff), smooth(-0.04, 0.05, p.y)), 0.5)
    h.band((0.318, 0.33), 0.42, 0.515, 16, soft(rgb(0x9a5630), 0.4, 0.53), squash=0.9, bulge=0.026)
    h.blob((0.31, 0.44, 0.09), (0.13, 0.16, 0.14), 8, 4, soft(rgb(0xb8703c), -0.08, 0.08), e=0.7)
    # boiler on the back, with a gauge and a spanner tucked behind it
    h.blob((0, 0.63, -0.355), (0.38, 0.37, 0.25), 12, 6, soft(COPPER, -0.18, 0.18, 0.5, 0.4), 0.14, e=0.8)
    h.limb([(0, 0.65, -0.43), (0, 0.65, -0.495), (0, 0.65, -0.5)], [0.115, 0.105, 0.075], 11, soft(GOLD, 0.53, 0.77, 0.4, 0.45), 0.2)
    h.limb([(0, 0.65, -0.494), (0, 0.65, -0.505)], [0.08, 0], 11, lambda p, t, a: rgb(0xb8f8ff) if t > 0.5 else rgb(0x48c8f0), 0.5)
    n = len(h.v)
    tool = soft(rgb(0xdcdcf8), -0.2, 0.3, 0.4, 0.4)
    h.limb([(0, -0.22, 0), (0, 0.16, 0)], [0.035, 0.035], 6, tool, flat=0.6, side=(1, 0, 0))
    for s in (-1, 1):
        h.limb([(0, 0.13, 0), (s * 0.075, 0.18, 0), (s * 0.07, 0.27, 0)], [0.05, 0.045, 0.018], 6, tool, flat=0.6)
    h.move(n, Matrix.Rotation(-0.75, 3, 'Z'), (0.2, 0.7, -0.33))

    h.round_arms(metal(0.57, 0.82), lambda p, *_: soft(rgb(0xc4c4f4), -0.1, 0.09, 0.45, 0.45)(p), 0.6, cuff=soft(GOLD, 0.56, 0.83, 0.35, 0.45), bare=soft(DEEP, 0.6, 0.78), bell=0.124)
    h.round_legs(soft(DEEP, 0.2, 0.55), metal(0.0, 0.36), rgb(0x54528a), cuff=metal(0.22, 0.34))
    for s in (-1, 1):
        h.on('leg-left' if s > 0 else 'leg-right')
        h.ball((s * 0.3, 0.13, -0.05), (0.07, 0.1, 0.1), 7, 4, soft(GOLD, -0.05, 0.05), 0.2)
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
