"""Gumball Golem, Pie Jester, Jack-in-the-Box and Tin Tock, and everything the mansion monsters throw.
The grumpy twins come from the same files. Shots fly towards +z.
The pieces called `shadow` (for the body), `cap_shadow` and so on are simple shapes that throw the shadow; they are never seen."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, face, foot, rig, save_monster, build, export, triangles, INK, GOLD, GOLD_DARK, GOLD_LIGHT, TAU

WHITE, CREAM = rgb(0xffffff), rgb(0xfff4dc)
FRONT, BACK, UP = (0, 0, 1), (0, 0, -1), (0, 1, 0)
unseen = lambda p, t, a: WHITE   # for the shadow shapes
flat = lambda color: lambda *_: color
TO_FRONT = Matrix.Rotation(math.pi / 2, 3, 'X')   # what stood upright now faces the front


def outline(points, count):
    return [(max(0, p.x), p.y) for p in curve(points, count)]


def metal(lo, hi):
    """Gold, dark at height lo and shining at hi."""
    return lambda p, t=0, a=0: mix(mix(GOLD_DARK, GOLD, smooth(lo, (lo + hi) / 2, p.y)), GOLD_LIGHT, smooth((lo + hi) / 2, hi, p.y) * 0.8)


def join(part, other):
    base = len(part.v)
    part.v += other.v; part.c += other.c; part.g += other.g; part.t += other.t
    part.n.update({i + base: n for i, n in other.n.items()})
    part.f += [tuple(i + base for i in f) for f in other.f]


def star(part, at, size, out, paint, glow=0.16, tint=None, up=UP):
    """A plump five-pointed star. paint(share from the middle)."""
    out = Vector(out).normalized()
    side = Vector(up).cross(out).normalized()
    top, at = out.cross(side), Vector(at)
    ids = [part._vert(at + out * size * 0.2, paint(0), glow, tint)]
    for k in range(10):
        r = size * (0.5 if k % 2 else 1)
        ids.append(part._vert(at + (side * math.sin(k / 10 * TAU) + top * math.cos(k / 10 * TAU)) * r, paint(r / size), glow, tint))
    part._faces([(ids[0], ids[1 + k], ids[1 + (k + 1) % 10]) for k in range(10)], at - out)


def pie(part, at, size, seg=16, full=True):
    """A cream pie with a cherry, 1 across at size 1."""
    crust, crust_dark, crust_light, cream, shade = rgb(0xe8a04c), rgb(0xa85c20), rgb(0xffd890), rgb(0xfffaf0), rgb(0xe8c0b4)
    at = Vector(at)
    ripple = lambda p: p * (1 + 0.05 * math.cos(math.atan2(p.x, p.z) * seg / 2) * smooth(0.4, 0.5, math.hypot(p.x, p.z) / size)) if p.length > 1e-6 else p
    rows = [(0.0, -0.16), (0.36, -0.16), (0.47, 0.1), (0.51, 0.17), (0.43, 0.2)] if full else [(0.34, -0.16), (0.5, 0.17), (0.43, 0.2)]
    part.lathe([(r * size, y * size) for r, y in rows], seg, lambda p, t, a: mix(mix(crust_dark, crust, smooth(-0.18 * size, 0.08 * size, p.y)), crust_light, smooth(0.12 * size, 0.2 * size, p.y) * 0.8), glow=0.16, at=at, away=at, bend=ripple)
    # whipped cream, twisted to a tip
    twist = lambda p: p * (1 + 0.06 * math.cos(math.atan2(p.x, p.z) * 4 + p.y / size * 9)) if p.length > 1e-6 else p
    part.lathe([(r * size, y * size) for r, y in ((0.45, 0.16), (0.4, 0.33), (0.22, 0.45), (0.0, 0.5))], seg, lambda p, t, a: mix(shade, cream, 0.35 * smooth(0.14 * size, 0.3 * size, p.y) + 0.65 * smooth(-0.9, 0.2, math.cos(a * 4 + p.y / size * 9)) + 0.2 * t), glow=0.2, at=at, away=at, bend=twist)
    part.ball(at + Vector((0, 0.55 * size, 0)), (0.27 * size, 0.25 * size, 0.27 * size), 8, 5, lambda p, t, a: mix(rgb(0xa81030), rgb(0xff5060), smooth(-0.06 * size, 0.1 * size, p.y)), glow=0.25)


def globe80(part, at, radius, paint, glow=0.2, tint=None):
    """A round ball for few triangles (80). paint(point from the middle); tint may be a function too."""
    g = (1 + math.sqrt(5)) / 2
    points = [Vector(p).normalized() for p in ((-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1))]
    faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    half, small = {}, []

    def middle(a, b):
        key = frozenset((a, b))
        if key not in half:
            points.append((points[a] + points[b]).normalized())
            half[key] = len(points) - 1
        return half[key]
    for a, b, c in faces:
        ab, bc, ca = middle(a, b), middle(b, c), middle(c, a)
        small += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
    ids = [part._vert(Vector(at) + p * radius, paint(p * radius), glow, tint(p) if callable(tint) else tint) for p in points]
    part._faces([tuple(ids[i] for i in f) for f in small], at)


# ---------- Gumball Golem ----------
SWEETS = [(rgb(d), rgb(c), rgb(l)) for d, c, l in ((0xa02030, 0xec4a40, 0xffa090), (0x2450a8, 0x3f86e4, 0x9cd0ff), (0xc87c18, 0xf8bc34, 0xffec98), (0x207c3c, 0x46bc54, 0xb0f09c), (0xb03c88, 0xf074c0, 0xffc4e8), (0x6c34b0, 0xaa6cec, 0xdcbcff))]


def gumball():
    deep, main, light = rgb(0x981c34), rgb(0xe4463c), rgb(0xff8c6c)
    mid, globe = Vector((0, 0.34, 0)), Vector((0, 0.98, 0))
    skin_color = lambda y: mix(mix(deep, main, smooth(0.04, 0.32, y)), light, smooth(0.42, 0.6, y) * 0.55)
    skin = Part()
    skin.lathe(outline([(0.0, 0.07), (0.27, 0.08), (0.44, 0.155), (0.535, 0.28), (0.558, 0.41), (0.528, 0.54), (0.48, 0.6)], 8), 24, lambda p, t, a: skin_color(p.y), glow=0.12, away=mid)
    body = skin.surface()
    look = face(skin, skin_color, 0.415, 0.2, 0.92, drop=-0.012, cheek=(0.32, 0.325), mid=mid, blush=rgb(0xffa0a0))
    # behind: the chute, with a sweet waiting in it (in front it looks like a second mouth)
    skin.patch(body, (0, 0.28, 0), BACK, UP, (0.17, 0.12), 16, 1, lambda u, v, f: metal(-1, 1)(Vector((0, v, 0))), glow=0.16, lift=0.016, puff=0.012, away=mid)
    skin.patch(body, (0, 0.28, 0), BACK, UP, (0.13, 0.085), 16, 1, lambda u, v, f: rgb(0x4c1428), lift=0.031, away=mid)
    skin.ball((0.03, 0.255, -0.555), (0.13, 0.13, 0.11), 8, 4, lambda p, t, a: mix(*SWEETS[1][1:], smooth(0, 0.06, p.y)), glow=0.2)
    # the rim, and the dish the sweets lie in
    skin.lathe([(0.46, 0.575), (0.535, 0.565), (0.578, 0.6), (0.556, 0.65), (0.46, 0.66)], 24, metal(0.56, 0.66), glow=0.18, away=(0, 0.61, 0))
    skin.lathe([(0.47, 0.655), (0.27, 0.735), (0.0, 0.76)], 14, lambda p, t, a: mix(GOLD_DARK, GOLD, 0.2 + 0.5 * t), glow=0.12, away=(0, 0, 0))

    balls = Part()
    spots = [(math.sin(k / 7 * TAU) * 0.3, -0.12 + 0.03 * (k % 2), math.cos(k / 7 * TAU) * 0.3) for k in range(7)] + [(math.sin(k / 4 * TAU + 0.3) * 0.19, 0.09 + 0.03 * (k % 2), math.cos(k / 4 * TAU + 0.3) * 0.19) for k in range(4)] + [(0.02, 0.255, 0.01)]
    for (x, y, z), k in zip(spots, (0, 2, 1, 4, 3, 5, 1, 3, 5, 0, 2, 4)):
        dark, color, bright = SWEETS[k]
        globe80(balls, globe + Vector((x, y, z)), 0.128, lambda p: mix(mix(dark, color, smooth(-0.1, 0.02, p.y)), bright, smooth(0.05, 0.12, p.y) * 0.8), glow=0.2)

    glass = Part()
    glass.alpha = 0.3
    pane = rgb(0xdcf2ff)
    glass.lathe(outline([(0.435, -0.34), (0.482, -0.2), (0.488, 0.0), (0.44, 0.21), (0.33, 0.36), (0.22, 0.43)], 7), 20, lambda p, t, a: pane, glow=0.18, at=globe, away=globe)
    shell = glass.surface()
    glass.alpha = 0.9
    for toward, size, turn in (((-0.62, 0.5, 0.6), (0.12, 0.065), 0.75), ((-0.86, 0.12, 0.5), (0.032, 0.05), 0.1), ((0.6, 0.62, -0.5), (0.1, 0.055), -0.7)):   # the sky in the glass
        glass.patch(shell, globe, toward, (0, 1, 0.01), size, 12, 2, flat(WHITE), glow=0.5, lift=0.006, turn=turn, away=globe, alpha=lambda f: 0.85 * (1 - smooth(0.6, 1, f)))
    at = Vector((0, 1.4, 0))
    cap = Part()
    cap.lathe([(0.0, -0.05), (0.2, -0.05), (0.262, -0.035), (0.275, 0.01), (0.25, 0.045), (0.17, 0.085), (0.05, 0.12)], 18, metal(-0.05, 0.1), glow=0.18, at=at, away=at)
    cap.ball(at + Vector((0, 0.175, 0)), (0.18, 0.165, 0.18), 10, 5, lambda p, t, a: mix(mix(deep, main, smooth(-0.08, 0.0, p.y)), light, smooth(0.02, 0.08, p.y)), glow=0.18)
    feet = {n: (foot((x, 0.1, 0.13), (0.3, 0.2, 0.4), rgb(0x565468), rgb(0xa6a4b8), 0.092, 10, 6), (x, 0.1, 0.13)) for n, x in (('foot_R', -0.3), ('foot_L', 0.3))}
    shadow = Part().ball((0, 0.4, 0), (1.06, 0.5, 1.06), 12, 5, unseen)
    shadow.ball(globe, (0.9, 0.84, 0.9), 10, 6, unseen)
    lid = Part().lathe([(0.0, -0.05), (0.26, 0.0), (0.06, 0.12), (0.0, 0.24)], 9, unseen, at=at, away=at)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap_shadow=(lid, at), balls=(balls, globe), glass=(glass, (0, 0, 0)), cap=(cap, at), **feet)


# ---------- Pie Jester ----------
RED, BLUE = (rgb(0x9c1c34), rgb(0xe4483e), rgb(0xff9478)), (rgb(0x20489c), rgb(0x3f82e0), rgb(0x90c8ff))


def cloth(hue, lo, hi):
    return lambda p, t=0, a=0: mix(mix(hue[0], hue[1], smooth(lo, (lo + hi) / 2, p.y)), hue[2], smooth((lo + hi) / 2, hi, p.y) * 0.6)


def piejester():
    skin_dark, skin_main, skin_light, shade = rgb(0xdca488), rgb(0xffe8d0), rgb(0xfff8ee), rgb(0xb8a4d4)
    mid, top = Vector((0, 0.32, 0)), Vector((0, 0.84, 0))
    skin = Part()
    skin.lathe(outline([(0.0, 0.03), (0.22, 0.035), (0.38, 0.11), (0.432, 0.27), (0.415, 0.42), (0.33, 0.58)], 7), 20, lambda p, t, a: cloth(RED, 0.0, 0.7)(p), glow=0.12, squash=(1, 0.97), away=mid)
    belly = skin.surface()
    for a, y in ((0.62, 0.235), (1.4, 0.3), (2.2, 0.3), (3.0, 0.3)):   # harlequin diamonds
        for s in (-1, 1):
            skin.patch(belly, (0, y, 0), (s * math.sin(a), 0, math.cos(a)), UP, (0.105, 0.15), 4, 3, lambda u, v, f: cloth(BLUE, -1.2, 1.2)(Vector((0, v, 0))), glow=0.12, lift=0.014, away=mid)
    skin_color = lambda y: mix(mix(skin_dark, skin_main, smooth(0.5, 0.74, y)), skin_light, smooth(0.8, 1.0, y) * 0.6)
    head = Part()
    head.lathe(outline([(0.0, 0.47), (0.27, 0.5), (0.4, 0.66), (0.424, 0.82), (0.385, 1.0), (0.27, 1.14), (0.0, 1.2)], 9), 22, lambda p, t, a: skin_color(p.y), glow=0.1, squash=(1, 0.96), away=top)
    look = face(skin, skin_color, 0.825, 0.165, 0.92, mouth='open', drop=-0.01, cheek=(0.265, 0.735), mid=top, skin=head.surface(), blush=rgb(0xff7c90))
    join(skin, head)
    # a pleated ruff
    folds, ruff = 8, Vector((0, 0.585, 0))
    wave = lambda a: abs(math.cos(a * folds / 2))

    def pleat(p):
        k = wave(math.atan2(p.x, p.z)) * smooth(0.28, 0.46, math.hypot(p.x, p.z))
        return (p.x * (1 + 0.12 * k), p.y * (0.65 + 0.5 * k), p.z * (1 + 0.12 * k))
    skin.lathe([(0.3, 0.075), (0.42, 0.08), (0.455, 0.01), (0.4, -0.07), (0.28, -0.06)], folds * 4, lambda p, t, a: mix(shade, rgb(0xfffaf4), (0.3 + 0.7 * smooth(0.1, 0.65, wave(a))) * smooth(-0.11, 0.02, p.y) + 0.1), glow=0.06, tint=0, at=ruff, away=ruff, bend=pleat)   # stays white on the grumpy twin
    # sleeves, paws, and a spare pie held out front
    for s in (-1, 1):
        hue = BLUE if s < 0 else RED
        skin.tube([(s * 0.33, 0.47, 0.02), (s * 0.45, 0.4, 0.16), (s * 0.38, 0.385, 0.34), (s * 0.25, 0.41, 0.44)], [0.06, 0.085, 0.08, 0.06], 7, lambda p, t, a: cloth(hue, 0.3, 0.5)(p), glow=0.12)
        skin.ball((s * 0.185, 0.425, 0.475), (0.16, 0.14, 0.15), 8, 5, lambda p, t, a: mix(skin_dark, skin_light, smooth(-0.07, 0.03, p.y)), glow=0.1)
    pie(skin, (0, 0.44, 0.52), 0.31, 12, full=False)

    # the hat: two floppy horns, red and blue, on a gold band
    at = Vector((0, 1.12, 0))
    cap, bells = Part(), {}
    cap.lathe([(0.27, -0.1), (0.345, -0.1), (0.375, -0.068), (0.352, -0.03), (0.27, -0.025)], 20, metal(-0.1, -0.02), glow=0.2, at=at, away=at + Vector((0, -0.06, 0)))
    for s, hue, name in ((-1, RED, 'bell_R'), (1, BLUE, 'bell_L')):
        dome = []   # half of the skullcap
        for i in range(5):
            b = i / 4 * math.pi / 2
            dome.append([cap._vert(at + Vector((s * math.sin(k / 8 * math.pi) * math.cos(b) * 0.335, -0.04 + math.sin(b) * 0.2, math.cos(k / 8 * math.pi) * math.cos(b) * 0.335)), mix(hue[0], hue[1], 0.4 + 0.6 * i / 4), 0.12, None) for k in range(9 if i < 4 else 1)])
        cap._faces([list(dict.fromkeys((a[k], a[k + 1], b[(k + 1) % len(b)], b[k % len(b)]))) for a, b in zip(dome, dome[1:]) for k in range(8)], at - Vector((0, 0.3, 0)))
        path = curve([at + Vector((s * x, y, 0)) for x, y in ((0.13, 0.0), (0.175, 0.15), (0.29, 0.3), (0.43, 0.38), (0.55, 0.38), (0.615, 0.33))], 7)
        cap.tube(path, [0.21, 0.195, 0.16, 0.12, 0.08, 0.052, 0.03], 10, lambda p, t, a: cloth(hue, 1.02, 1.56)(p), glow=0.12, side=FRONT)
        tip = path[-1]
        bell = Part().lathe([(0.0, 0.03), (0.056, 0.012), (0.08, -0.04), (0.094, -0.056), (0.078, -0.075), (0.052, -0.118), (0.0, -0.132)], 9, metal(-0.12, 0.02), glow=0.24, at=tip, away=tip + Vector((0, -0.05, 0)))
        bell.ball(tip + Vector((0, -0.125, 0)), (0.05, 0.04, 0.05), 5, 3, flat(rgb(0x7a4410)), glow=0.1)
        bells[name] = (bell, tip)
    seam = [at + Vector((0, -0.04 + math.sin(b) * 0.215, math.cos(b) * 0.345)) for b in [k / 8 * math.pi for k in range(9)]]
    cap.tube(seam, [0.02] * 9, 4, flat(GOLD), glow=0.2, side=(1, 0, 0))
    feet = {n: (foot((x, 0.075, 0.12), (0.25, 0.17, 0.33), BLUE[0], BLUE[2], 0.066, 12, 6), (x, 0.075, 0.12)) for n, x in (('foot_R', -0.2), ('foot_L', 0.2))}
    shadow = Part().lathe([(0.0, 0.15), (0.36, 0.17), (0.42, 0.3), (0.45, 0.58), (0.4, 0.84), (0.32, 1.05), (0.0, 1.12)], 12, unseen, away=mid)
    shadow.ball((0, 0.46, 0.48), (0.4, 0.2, 0.3), 7, 4, unseen)
    hat = Part().lathe([(0.0, -0.1), (0.34, -0.06), (0.24, 0.12), (0.0, 0.2)], 9, unseen, at=at, away=at)
    for s in (-1, 1):
        hat.tube([at + Vector((s * x, y, 0)) for x, y in ((0.13, 0.0), (0.27, 0.27), (0.45, 0.36), (0.61, 0.28))], [0.19, 0.16, 0.09, 0], 5, unseen, side=FRONT)
    parts = rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, at), cap_shadow=(hat, at), **feet)
    return {**parts, **{n: (bell, 'cap', tip) for n, (bell, tip) in bells.items()}}


# ---------- Jack-in-the-Box ----------
def boxy(square):
    """Turns a round shape into one with a rounded square outline."""
    def bend(p):
        r = math.hypot(p.x, p.z)
        if r < 1e-6:
            return p
        k = (abs(p.x / r) ** square + abs(p.z / r) ** square) ** (-1 / square)
        return (p.x * k, p.y, p.z * k)
    return bend


def ribbon(part, skin, points, ray, across, width, paint, glow=0.16, lift=0.016, away=(0, 0, 0)):
    """A flat band laid on a surface: each point is dropped along `ray`."""
    ray, across, rows = Vector(ray), Vector(across), []
    for p in points:
        row = []
        for w, h in ((-0.5, 0.0), (-0.44, 1.0), (0.44, 1.0), (0.5, 0.0)):
            hit = skin.ray_cast(Vector(p) + across * w * width - ray, ray)[0]
            row.append(part._vert(hit - ray * lift * h, paint(hit), glow, None))
        rows.append(row)
    part._faces([(a[k], a[k + 1], b[k + 1], b[k]) for a, b in zip(rows, rows[1:]) for k in range(3)], away)


def jackbox():
    deep, main, light = rgb(0x4c2494), rgb(0x9054dc), rgb(0xc094ff)
    yellow, amber, pale = rgb(0xffd23c), rgb(0xd88a1c), rgb(0xfff0a0)
    mid = Vector((0, 0.4, 0))
    skin_color = lambda y: mix(mix(deep, main, smooth(0.04, 0.4, y)), light, smooth(0.5, 0.76, y) * 0.45)
    skin = Part()
    # a plump box, open at the top and dark inside
    rows = [(0.0, 0.05), (0.37, 0.05), (0.435, 0.085), (0.46, 0.18), (0.467, 0.4), (0.458, 0.62), (0.445, 0.74), (0.4, 0.74), (0.385, 0.6), (0.0, 0.58)]
    skin.lathe(rows, 32, lambda p, t, a: skin_color(p.y) if t < 0.7 else mix(rgb(0x2c1458), deep, smooth(0.6, 0.74, p.y)), glow=0.12, away=mid, bend=boxy(7))
    box = Part().lathe(rows[:7] + [(0.0, 0.74)], 32, unseen, away=mid, bend=boxy(7)).surface()
    look = face(skin, skin_color, 0.42, 0.155, 0.95, cheek=(0.238, 0.31), mid=mid, skin=box, blush=rgb(0xff88b4))
    band = lambda p: mix(mix(amber, yellow, smooth(0.05, 0.35, p.y)), pale, smooth(0.5, 0.74, p.y) * 0.6)
    for z in (-1, 1):
        for x in (-0.352, 0.352):
            ribbon(skin, box, [(x, y, 0) for y in (0.075, 0.13, 0.25, 0.4, 0.56, 0.7)], (0, 0, -z), (1, 0, 0), 0.1, band, away=mid)
    gold_star = lambda f: mix(pale, yellow, f)
    star(skin, (0, 0.41, -0.468), 0.17, BACK, gold_star)
    star(skin, (-0.468, 0.41, 0), 0.17, (-1, 0, 0), gold_star)
    brass = Vector((0.462, 0.4, 0))   # the plate the crank sits in
    start = len(skin.v)
    skin.lathe([(0.125, 0.0), (0.12, 0.022), (0.06, 0.034), (0.0, 0.036)], 12, metal(-0.02, 0.04), glow=0.16, away=(0, -1, 0))
    skin.move(start, Matrix.Rotation(-math.pi / 2, 3, 'Z'), brass)

    crank_at = Vector((0.47, 0.4, 0))
    crank = Part()
    shine = lambda p, t, a: mix(GOLD_DARK, GOLD_LIGHT, 0.45 + 0.5 * math.cos(a - 0.6))
    crank.tube([crank_at + Vector(p) for p in ((0, 0, 0), (0.07, 0, 0), (0.1, 0.02, 0), (0.105, 0.06, 0), (0.105, 0.27, 0), (0.13, 0.3, 0))], [0.034, 0.034, 0.034, 0.03, 0.028, 0.02], 7, shine, glow=0.2, side=FRONT)
    crank.ball(crank_at + Vector((0.135, 0.3, 0)), (0.135, 0.135, 0.135), 10, 6, lambda p, t, a: mix(RED[0], mix(RED[1], RED[2], smooth(0.02, 0.06, p.y)), smooth(-0.06, 0, p.y)), glow=0.2)

    # the lid, hinged at the back. Its lining shows when it flies open
    lid_at, over = Vector((0, 0.75, -0.46)), Vector((0, 0.75, 0))
    lid = Part()
    lid.lathe([(0.0, -0.045), (0.42, -0.045), (0.45, -0.06), (0.482, -0.055), (0.494, -0.02), (0.494, 0.03), (0.47, 0.06), (0.3, 0.085), (0.0, 0.095)], 32,
              lambda p, t, a: mix(rgb(0xff8cc0), rgb(0xffc0dc), 1 - t * 4) if t < 0.2 else mix(deep, main, 0.35 + 0.65 * smooth(-0.06, 0.03, p.y)) if t < 0.7 else mix(main, light, 0.45), glow=0.12, at=over, away=over, bend=boxy(7))
    roof = lid.surface()
    ribbon(lid, roof, [(0, 1.0, z) for z in (-0.47, -0.3, 0, 0.3, 0.47)], (0, -1, 0), (1, 0, 0), 0.11, lambda p: mix(yellow, pale, 0.4), away=over)
    ribbon(lid, roof, [(0, y, 1.0) for y in (0.8, 0.77, 0.7)], BACK, (1, 0, 0), 0.11, band, away=over)
    star(lid, over + Vector((0, -0.046, 0)), 0.24, (0, -1, 0), gold_star, up=FRONT)
    lid.ball(over + Vector((0, 0.125, 0)), (0.15, 0.13, 0.15), 10, 6, lambda p, t, a: mix(RED[0], mix(RED[1], RED[2], smooth(0.02, 0.06, p.y)), smooth(-0.06, 0, p.y)), glow=0.2)

    # the spring: the game stretches it to between 0.23 and 1.12 of its height, and lifts the head just as far
    coil_at, turns, steps = Vector((0, 0.72, 0)), 5, 40
    spring = Part().tube([coil_at + Vector((math.sin(k / steps * turns * TAU) * 0.135, -0.08 + 0.85 * k / steps, math.cos(k / steps * turns * TAU) * 0.135)) for k in range(steps + 1)], [0.026] * (steps + 1), 4,
                         lambda p, t, a: mix(rgb(0x7c88a8), rgb(0xf4f8ff), 0.5 + 0.5 * math.sin(a)), glow=0.2, side=(1, 0, 0))

    at = Vector((0, 0.75, 0))
    head = Part()
    peach, peach_dark, peach_light = rgb(0xffe0c4), rgb(0xe89c80), rgb(0xfff4e6)
    c = at + Vector((0, 0.3, 0))
    pink = lambda y: mix(mix(peach_dark, peach, smooth(-0.3, 0.0, y - c.y)), peach_light, smooth(0.05, 0.28, y - c.y) * 0.6)
    head.ball(c, (0.68, 0.61, 0.62), 16, 9, lambda p, t, a: pink(p.y + c.y), glow=0.12)
    skull = head.surface()
    eyes = face(head, pink, c.y + 0.085, 0.125, 0.72, mouth=None, cheek=(0.215, c.y - 0.055), mid=c, skin=skull, blush=rgb(0xff7c90))['eyes_open'][0]
    join(head, eyes)
    head.stroke(skull, [(-0.13, c.y - 0.075), (-0.1, c.y - 0.135), (0, c.y - 0.175), (0.1, c.y - 0.135), (0.13, c.y - 0.075)], 0.042, rgb(0xd82c48), 9, glow=0.16, tint=1, away=c, taper=0.5)
    head.ball(c + Vector((0, -0.015, 0.325)), (0.16, 0.15, 0.15), 9, 5, lambda p, t, a: mix(rgb(0xa81838), mix(rgb(0xf03848), rgb(0xff9890), smooth(0.03, 0.07, p.y)), smooth(-0.07, 0.01, p.y)), glow=0.25)
    for s in (-1, 1):   # curly blue hair
        for x, y, z, r in ((0.33, 0.13, 0.03, 0.12), (0.39, 0.0, 0.0, 0.115), (0.32, 0.03, -0.13, 0.12)):
            head.ball(c + Vector((s * x, y, z)), (r * 2, r * 2, r * 2), 7, 4, lambda p, t, a: mix(BLUE[0], mix(BLUE[1], BLUE[2], smooth(0.02, 0.12, p.y) * 0.7), smooth(-0.1, 0.03, p.y)), glow=0.12)
    peak = c + Vector((0, 0.27, 0))   # a tiny striped hat
    head.lathe([(0.0, -0.02), (0.125, -0.02), (0.13, 0.0), (0.092, 0.085), (0.09, 0.09), (0.05, 0.18), (0.048, 0.185), (0.012, 0.27)], 11, lambda p, t, a: mix(amber, yellow, smooth(-0.8, 0.4, math.cos(a - 0.5))) if t < 0.5 or t > 0.8 else rgb(0xf0588c), glow=0.18, at=peak, away=peak)
    head.ball(peak + Vector((0, 0.28, 0)), (0.085, 0.085, 0.085), 7, 4, flat(WHITE), glow=0.1)
    feet = {n: (foot((x, 0.07, 0.2), (0.27, 0.17, 0.33), rgb(0x34186c), rgb(0x8450cc), 0.062, 12, 6), (x, 0.07, 0.2)) for n, x in (('foot_R', -0.28), ('foot_L', 0.28))}
    shadow = Part().lathe([(0.0, 0.15), (0.6, 0.15), (0.6, 0.72), (0.0, 0.72)], 4, unseen, away=mid)
    shadow.move(0, Matrix.Rotation(math.pi / 4, 3, 'Y'))
    flap = Part().box(over + Vector((0, 0.01, 0)), (0.94, 0.1, 0.94), WHITE)
    mask = Part().ball(c, (0.64, 0.58, 0.58), 8, 5, unseen)
    mask.lathe([(0.0, -0.03), (0.12, 0.0), (0.0, 0.28)], 6, unseen, at=peak, away=peak)
    for s in (-1, 1):
        mask.ball(c + Vector((s * 0.35, 0.05, -0.03)), (0.28, 0.4, 0.34), 6, 4, unseen)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), lid_shadow=(flap, lid_at), head_shadow=(mask, at), lid=(lid, lid_at), crank=(crank, crank_at), spring=(spring, coil_at), head=(head, at), **feet)


# ---------- Tin Tock ----------
def tintock():
    peach, peach_dark, peach_light = rgb(0xffdcc0), rgb(0xdc9474), rgb(0xfff0dc)
    hair, black, glove = rgb(0x6c3c24), rgb(0x2a2838), rgb(0xfffaf0)
    mid, top = Vector((0, 0.45, 0)), Vector((0, 1.0, 0))
    skin = Part()
    skin.lathe(outline([(0.0, 0.1), (0.27, 0.11), (0.375, 0.2), (0.38, 0.38), (0.35, 0.55), (0.28, 0.72), (0.15, 0.8)], 7), 18, lambda p, t, a: cloth(BLUE, 0.05, 0.9)(p), glow=0.12, squash=(1, 0.86), away=mid)
    coat = skin.surface()
    skin_color = lambda y: mix(mix(peach_dark, peach, smooth(0.64, 0.9, y)), peach_light, smooth(1.0, 1.2, y) * 0.5)
    head = Part()
    head.lathe(outline([(0.0, 0.62), (0.26, 0.66), (0.4, 0.82), (0.43, 0.98), (0.4, 1.14), (0.31, 1.29), (0.0, 1.38)], 9), 22, lambda p, t, a: mix(skin_color(p.y), hair, smooth(0.0, -0.12, math.cos(a)) * smooth(0.78, 0.86, p.y)), glow=0.11, squash=(1, 0.95), away=top)
    look = face(skin, skin_color, 1.02, 0.17, 0.95, cheek=(0.282, 0.915), mid=top, skin=head.surface(), blush=rgb(0xf4484c))
    join(skin, head)
    for s in (-1, 1):
        skin.stroke(coat, [(s * 0.2, 0.735), (s * 0.12, 0.65), (0, 0.55), (-s * 0.14, 0.43)], 0.08, glove, 7, glow=0.08, tint=None, lift=0.014, away=mid, taper=0.9)   # crossed belts
        # gold epaulettes
        skin.lathe([(0.0, 0.05), (0.09, 0.035), (0.125, -0.005), (0.128, -0.05), (0.09, -0.045)], 10, lambda p, t, a: GOLD_DARK if t > 0.9 or round(a / TAU * 10) % 2 and t > 0.6 else mix(GOLD, GOLD_LIGHT, smooth(-0.02, 0.05, p.y)), glow=0.2, at=(s * 0.34, 0.74, 0.02), away=(s * 0.34, 0.6, 0.02))
    # the drum on his belly
    drum, start = Vector((0, 0.4, 0.4)), len(skin.v)
    sheen = lambda a: smooth(-1.0, 0.7, -math.cos(a))   # up, once it lies on its side
    hoop = lambda p, t, a: mix(mix(GOLD_DARK, GOLD, smooth(0, 0.5, sheen(a))), GOLD_LIGHT, smooth(0.6, 1, sheen(a)) * 0.8)
    skin.lathe([(0.242, -0.14), (0.248, 0.12)], 18, lambda p, t, a: mix(RED[0], mix(RED[1], RED[2], 0.3 * sheen(a)), sheen(a)), glow=0.14, away=(0, 0, 0))
    for y in (-0.13, 0.13):
        skin.lathe([(0.235, y - 0.034), (0.272, y - 0.022), (0.272, y + 0.022), (0.232, y + 0.034)], 18, hoop, glow=0.2, away=(0, y, 0))
    skin.lathe([(0.24, 0.152), (0.18, 0.158), (0.0, 0.162)], 18, lambda p, t, a: mix(rgb(0xe8c8a0), CREAM, smooth(0, 0.4, t)), glow=0.1, away=(0, 0, 0))
    for k in range(10):   # its cords
        a, b = k / 10 * TAU, (k + 1) / 10 * TAU
        y = 0.1 if k % 2 else -0.1
        spot = lambda a, y: Vector((math.sin(a) * 0.258, y, math.cos(a) * 0.258))
        skin.poly([spot(a - 0.04, y), spot(a + 0.04, y), spot(b + 0.04, -y), spot(b - 0.04, -y)], (math.sin((a + b) / 2), 0, math.cos((a + b) / 2)), glove, 0.1)
    star(skin, (0, 0.163, 0), 0.13, UP, lambda f: mix(RED[2], RED[1], f), 0.14, up=BACK)
    skin.move(start, TO_FRONT, drum)

    # the tall drum-major hat
    at = Vector((0, 1.3, 0))
    hat = Part()
    felt = lambda p, t, a: mix(RED[0], mix(RED[1], RED[2], smooth(-0.2, 1, math.cos(a + 0.6)) * 0.35), smooth(-0.1, 0.4, p.y) * 0.7 + 0.3)
    hat.lathe([(0.315, -0.09), (0.275, 0.1), (0.278, 0.3), (0.3, 0.6)], 18, felt, glow=0.14, at=at, away=at)
    hat.lathe([(0.3, 0.63), (0.15, 0.66), (0.0, 0.67)], 14, lambda p, t, a: mix(RED[0], RED[1], 0.5 + 0.5 * t), glow=0.14, at=at, away=at)
    for r, y, h in ((0.318, -0.045, 0.05), (0.302, 0.6, 0.036)):
        hat.lathe([(r - 0.03, y - h), (r + 0.006, y - h * 0.8), (r + 0.006, y + h * 0.7), (r - 0.03, y + h)], 18, metal(y - h, y + h), glow=0.2, at=at, away=at + Vector((0, y, 0)))
    hat.ball(at + Vector((0, -0.055, 0.27)), (0.56, 0.07, 0.42), 14, 4, lambda p, t, a: mix(black, rgb(0x6c6884), smooth(0.0, 0.035, p.y) * 0.8), glow=0.1, bend=lambda p: (p.x, p.y - 0.22 * max(0, p.z) ** 1.5 - 0.35 * p.x * p.x, p.z))   # the peak
    wall = Part().lathe([(0.315, -0.09), (0.275, 0.1), (0.278, 0.3), (0.3, 0.6)], 20, unseen, at=at, away=at).surface()
    hat.stroke(wall, [(-0.24, 1.8), (-0.14, 1.64), (0, 1.585), (0.14, 1.64), (0.24, 1.8)], 0.045, GOLD_LIGHT, 9, glow=0.2, tint=None, lift=0.014, away=at, taper=0.9)   # a swag of braid
    star(hat, at + Vector((0, 0.275, 0.292)), 0.115, FRONT, lambda f: mix(GOLD_LIGHT, GOLD, f), 0.24)
    hat.lathe([(0.055, 0.64), (0.06, 0.7), (0.035, 0.73)], 8, metal(0.64, 0.74), glow=0.2, at=at, away=at + Vector((0, 0.68, 0)))
    feather = lambda p, t, a: mix(rgb(0xb8b4e0), glove, smooth(0.7, 0.95, p.y) * (1 if round(a / TAU * 10) % 2 else 0.7))
    hat.lathe(outline([(0.03, 0.71), (0.08, 0.79), (0.12, 0.93), (0.1, 1.05), (0.0, 1.13)], 6), 10, feather, glow=0.2, at=at, away=at + Vector((0, 0.9, 0)), bend=lambda p: (p.x * (1.08 if round(math.atan2(p.x, p.z) / TAU * 10) % 2 else 0.9), p.y, p.z * (1.08 if round(math.atan2(p.x, p.z) / TAU * 10) % 2 else 0.9)))

    def arm(s):
        """A sleeve with a gold cuff, a white glove and a drumstick."""
        limb, at = Part(), Vector((s * 0.42, 0.72, 0.04))
        spot = lambda x, y, z: at + Vector((s * x, y, z))
        limb.tube([spot(-0.03, 0.01, 0), spot(0.03, -0.08, 0), spot(0.07, -0.21, 0.0), spot(0.08, -0.33, 0.01)], [0.075, 0.1, 0.1, 0.085], 9, lambda p, t, a: cloth(BLUE, 0.3, 0.8)(p), glow=0.12, side=FRONT)
        limb.lathe([(0.08, -0.035), (0.106, -0.025), (0.108, 0.022), (0.08, 0.035)], 9, metal(-0.04, 0.04), glow=0.2, at=spot(0.08, -0.335, 0.01), away=spot(0.08, -0.335, 0.01))
        limb.ball(spot(0.08, -0.43, 0.02), (0.19, 0.18, 0.2), 8, 5, lambda p, t, a: mix(rgb(0xb4acd0), glove, smooth(-0.09, 0.02, p.y)), glow=0.08)
        limb.tube([spot(0.08, -0.56, -0.05), spot(0.08, -0.38, 0.24)], [0.022, 0.017], 4, lambda p, t, a: rgb(0xd8a058), glow=0.12)
        limb.ball(spot(0.08, -0.37, 0.255), (0.07, 0.07, 0.07), 5, 3, flat(CREAM), glow=0.12)
        plain = Part().tube([spot(0, 0.0, 0), spot(0.07, -0.21, 0), spot(0.08, -0.42, 0.02), spot(0.08, -0.52, 0.02)], [0.06, 0.095, 0.085, 0], 5, unseen, side=FRONT)
        return limb, at, plain
    feet = {n: (foot((x, 0.1, 0.13), (0.3, 0.21, 0.39), rgb(0x1c1a28), rgb(0x5c586c), 0.092, 12, 6), (x, 0.1, 0.13)) for n, x in (('foot_R', -0.2), ('foot_L', 0.2))}
    shadow = Part().lathe([(0.0, 0.15), (0.34, 0.17), (0.35, 0.4), (0.26, 0.66), (0.4, 0.84), (0.42, 1.0), (0.3, 1.26), (0.0, 1.3)], 12, unseen, away=mid)
    start = len(shadow.v)
    shadow.lathe([(0.0, -0.12), (0.26, -0.12), (0.26, 0.14), (0.0, 0.14)], 10, unseen, away=(0, 0, 0))
    shadow.move(start, TO_FRONT, drum)
    tall = Part().lathe([(0.0, -0.1), (0.31, -0.08), (0.27, 0.12), (0.3, 0.63), (0.0, 0.67)], 10, unseen, at=at, away=at + Vector((0, 0.2, 0)))
    tall.lathe([(0.0, 0.62), (0.1, 0.94), (0.0, 1.11)], 6, unseen, at=at, away=at + Vector((0, 0.9, 0)))
    (right, right_at, right_plain), (left, left_at, left_plain) = arm(-1), arm(1)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(hat, at), cap_shadow=(tall, at), arm_R=(right, right_at), arm_L=(left, left_at),
               arm_R_shadow=(right_plain, right_at), arm_L_shadow=(left_plain, left_at), **feet)


# ---------- shots ----------
def shot_gumball():
    """0.3 in radius. Painted in greys: the game gives it one of six colours."""
    ball, light = Part(), Vector((-0.4, 0.8, 0.45)).normalized()
    globe80(ball, (0, 0, 0), 0.3, lambda p: mix(mix(rgb(0x8c7c98), rgb(0xf4f0f4), smooth(-0.24, 0.08, p.y)), WHITE, smooth(0.8, 0.95, p.normalized().dot(light))), 0.26, lambda p: 0 if p.dot(light) > 0.9 else 1)
    return ball


def dart(paper, dark, edge, glow, rim):
    """A folded paper plane, 0.7 long, with wings whose colour stands out against any wall. Its hull is a closed wedge,
    so that it shows from straight ahead too."""
    out = Part(0)
    nose, keel, crease = Vector((0, 0.0, 0.35)), Vector((0, -0.1, -0.33)), Vector((0, 0.0, -0.35))
    for s in (-1, 1):
        inner, tip = Vector((s * 0.15, 0.055, -0.35)), Vector((s * 0.265, 0.095, -0.35))
        up = (inner - nose).cross(crease - nose)
        up = up if up.y > 0 else -up
        out.poly([nose, inner, crease], up, paper, glow)
        out.poly([nose, inner, keel], (s, -0.9, 0.1), mix(paper, dark, 0.15), glow)
        out.poly([crease, inner, keel], BACK, mix(paper, dark, 0.6), glow)
        for side in (1, -1):
            out.poly([nose, tip, inner], up * side, edge, rim)
    return out


def shot_plane():
    return dart(rgb(0xfffaec), rgb(0xd8bc94), rgb(0x3c7ce0), 0.42, 0.45)


def shot_planeHoming():
    return dart(rgb(0xff6078), rgb(0xb01c48), rgb(0xffe45c), 0.6, 0.7)


def shot_pie():
    out = Part(0)
    pie(out, (0, 0, 0), 0.42, 16)
    return out


def shot_peck():
    """The cuckoo bird: a yellow ball with an open orange beak."""
    out = Part(0)
    out.ball((0, 0, 0), (0.34, 0.34, 0.34), 8, 5, lambda p, t, a: mix(rgb(0xe89018), rgb(0xffe858), smooth(-0.13, 0.06, p.y)), glow=0.4)
    out.tube([(0, 0, 0.12), (0, 0, 0.35)], [0.085, 0], 6, lambda p, t, a: mix(rgb(0xf06c1c), rgb(0xffb050), t), glow=0.4)
    skin = out.surface()
    for s in (-1, 1):
        out.patch(skin, (0, 0, 0), (s * 0.55, 0.42, 0.75), (0, 1, 0.01), (0.03, 0.04), 5, 1, lambda u, v, f: INK, lift=0.016, away=(0, 0, 0))
    return out


def shot_shard():
    """A long splinter of mirror glass."""
    out = Part(0)
    n = 5
    ring = lambda r, z, turn: [Vector((math.cos((k + turn) / n * TAU) * r * (1 if k % 2 else 0.78), math.sin((k + turn) / n * TAU) * r, z)) for k in range(n)]
    a, b, tip, end = ring(0.145, 0.05, 0), ring(0.11, -0.17, 0), Vector((0, 0, 0.38)), Vector((0.02, 0, -0.38))
    tones = (rgb(0xffffff), rgb(0x7cc4f4), rgb(0xd8f2ff), rgb(0x9cd8ff), rgb(0xf0faff))
    for k in range(n):
        m = (k + 1) % n
        for j, pts in enumerate(([a[k], a[m], tip], [a[k], a[m], b[m], b[k]], [b[k], b[m], end])):
            mid = sum(pts, Vector()) / len(pts)
            normal = (pts[1] - pts[0]).cross(pts[2] - pts[0])
            out.poly(pts, normal if normal.dot(Vector((mid.x, mid.y, 0))) > 0 else -normal, tones[(k + j * 2) % n], 0.5)
    return out


def shot_cork():
    """The pop gun's cork, 0.32 long, thicker behind, with a red band."""
    out = Part(0)
    cork, dark, light, red = rgb(0xe8b06c), rgb(0xa86c34), rgb(0xffdca4), rgb(0xf0443c)
    rows = [(0.0, -0.16), (0.13, -0.155), (0.102, 0.15), (0.0, 0.16)]
    out.lathe(rows, 8, lambda p, t, a: mix(dark, mix(cork, light, 0.5 if 0.5 < t else 0), smooth(-1.1, 0.4, -math.cos(a))), glow=0.32)
    out.lathe([(0.129, -0.075), (0.122, -0.005)], 8, lambda p, t, a: red, glow=0.4, away=(0, -0.04, 0))
    return out.move(0, TO_FRONT)


for i, make in enumerate((gumball, piejester, jackbox, tintock)):
    save_monster(make.__name__, make(), -20 + i * 2, slim=True)

pieces = (shot_gumball, shot_plane, shot_planeHoming, shot_pie, shot_peck, shot_shard, shot_cork)
made = build('shots', {'root': (None, None, (0, 0, 0)), **{make.__name__: (make(), 'root', (0, 0, 0)) for make in pieces}}, (-20, 3, 0), slim=True)
path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'shots.glb'))
export(made, path)
for i, make in enumerate(pieces):   # side by side in Blender, all at the middle in the file
    made[make.__name__].location.x = i * 1.2
print('shots', triangles(made), os.path.getsize(path), 'bytes')
