"""Cotton Candy Sheep, Clockmouse, Clown Snuffle, the Matryoshkas and Flutterbook. The grumpy twins come from the same files,
and all three doll sizes from matryoshka.glb: the game dyes their scarf and dress (DOLL_PAINT in funhouse-models.js).
The piece called `shadow` is a simple shape that throws the body's shadow; it is never seen."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, face, foot, rig, save_monster, INK, GOLD, GOLD_DARK, GOLD_LIGHT, TAU

WHITE = rgb(0xffffff)
unseen = lambda p, t, a: WHITE   # for the shadow shapes
SCARF, DRESS = 2, 3   # tint values of the parts the game dyes


def outline(points, count):
    return [(max(0, p.x), p.y) for p in curve(points, count)]


def cloud(part, at, puffs, dark, seg=10, rings=4, glow=0.1, tint=None):
    """Round puffs pressed together like candy floss: only their outer halves, darker in the folds. puffs: (offset, radius, colour)."""
    at, puffs = Vector(at), [(Vector(o), r, c) for o, r, c in puffs]
    for i, (o, r, c) in enumerate(puffs):
        n = (o if o.length > 1e-4 else Vector((0, 1, 0))).normalized()
        turn = Vector((0, 1, 0)).rotation_difference(n).to_matrix()

        def paint(p, t, a):
            gap = min([((o + p) - q).length - k for j, (q, k, _) in enumerate(puffs) if j != i] or [1])   # how far from the next puff
            return mix(mix(c, dark, 0.62), c, (0.15 + 0.85 * smooth(-0.02, 0.3 * r, gap)) * (0.55 + 0.45 * smooth(-0.9, 0.3, p.y / r)))
        prof = [(math.sin(k / rings * 1.75) * r, math.cos(k / rings * 1.75) * r) for k in range(rings + 1)]
        part.lathe([(0, r)] + prof[1:], seg, paint, glow, tint, at + o, away=at + o - n * r, bend=lambda p: turn @ p)
    return part


def join(part, other):
    base = len(part.v)
    part.v += other.v; part.c += other.c; part.g += other.g; part.t += other.t
    part.f += [tuple(i + base for i in f) for f in other.f]


# ---------- Cotton Candy Sheep ----------
def cottonsheep():
    pink, blue, white = rgb(0xffb0d8), rgb(0xa4dcff), rgb(0xfff4fa)
    cream, cream_light, peach, fold = rgb(0xffe0c8), rgb(0xfff2e2), rgb(0xf0b49c), rgb(0xb878c0)
    skin = Part()
    at = Vector((0, 0.66, -0.08))
    puffs = [((x * s, y - 0.66, z + 0.08), r, c if s > 0 else d) for x, y, z, r, c, d in (
        (0.4, 0.66, 0.24, 0.27, blue, white), (0.43, 0.63, -0.24, 0.285, white, blue), (0.24, 0.97, 0.08, 0.26, white, pink), (0.24, 0.96, -0.38, 0.255, pink, blue),
        (0.25, 0.4, 0.1, 0.24, pink, pink), (0.25, 0.42, -0.42, 0.24, blue, pink)) for s in (1, -1)] + [((0, 0.39, -0.1), 0.23, blue), ((0, 0.02, -0.52), 0.28, white), ((0, 0.02, 0.4), 0.3, pink)]
    cloud(skin, at, puffs, fold, 9, glow=0.08)
    skin.ball(at, (0.8, 0.7, 0.95), 10, 6, lambda p, t, a: mix(pink, fold, 0.5), glow=0.08)

    head = Part()
    skin_color = lambda y: mix(mix(peach, cream, smooth(0.5, 0.72, y)), cream_light, smooth(0.7, 0.92, y) * 0.6)
    mid = Vector((0, 0.74, 0.6))
    head.ball(mid, (0.63, 0.58, 0.58), 16, 9, lambda p, t, a: skin_color(p.y + 0.74), glow=0.1, bend=lambda p: (p.x * (1 + 0.06 * smooth(0.05, -0.2, p.y)), p.y, p.z))
    look = face(skin, skin_color, 0.755, 0.145, 0.9, drop=-0.005, cheek=(0.212, 0.665), mid=mid, skin=head.surface(), blush=rgb(0xff7c98))
    join(skin, head)
    # a fluffy fringe
    cloud(skin, (0, 0.93, 0.52), [((-0.13, 0.07, 0.08), 0.15, white), ((0.13, 0.09, 0.07), 0.15, blue), ((0.0, 0.08, 0.15), 0.13, pink), ((0.0, 0.1, -0.06), 0.16, white)], fold, 9, 3, 0.08)
    for s in (-1, 1):
        for z in (0.3, -0.33):   # legs
            skin.lathe([(0.066, -0.14), (0.074, 0.0), (0.088, 0.2)], 8, lambda p, t, a: mix(peach, cream, smooth(0.2, -0.08, p.y)), glow=0.08, at=(s * 0.25, 0.2, z))

    def ear(s):
        """A soft drooping ear, pink on its front."""
        e, at = Part(), Vector((s * 0.27, 0.86, 0.58))
        path = [at + Vector((s * x, y, z)) for x, y, z in ((-0.03, 0.01, 0), (0.05, 0.015, 0), (0.15, -0.02, 0.006), (0.235, -0.075, 0.012), (0.275, -0.12, 0.016))]
        e.tube(path, [0.04, 0.074, 0.088, 0.062, 0], 8, lambda p, t, a: mix(cream, peach, t * 0.5), glow=0.1, side=(0, 1, 0), flat=0.5)
        e.tube([p + Vector((0, 0, 0.034)) for p in path[1:]], [0, 0.052, 0.042, 0], 6, lambda p, t, a: rgb(0xff9ca0), glow=0.14, side=(0, 1, 0), flat=0.4)
        return e, at
    tail_at, cap_at = Vector((0, 0.72, -0.74)), Vector((0, 1.02, 0.0))
    tail = cloud(Part(), tail_at + Vector((0, 0, -0.05)), [((0.05, 0.05, -0.01), 0.115, pink), ((-0.055, 0.03, -0.01), 0.115, white), ((0, -0.045, -0.03), 0.115, blue)], fold, 9, 3, 0.08)
    # a tuft of candy floss, twisted into a tip
    cap = Part()
    swirl = lambda p, t, a: mix(mix(pink, white, 0.5 + 0.5 * math.sin(a * 2 + p.y * 24)), fold, smooth(0.1, -0.06, p.y) * 0.4)
    cap.lathe(outline([(0.17, -0.03), (0.22, 0.05), (0.18, 0.14), (0.1, 0.2), (0.045, 0.25), (0.0, 0.275)], 8), 14, swirl, glow=0.08, at=cap_at, away=cap_at + Vector((0, 0.08, 0)),
              bend=lambda p: (p.x * (1 + 0.1 * math.sin(math.atan2(p.x, p.z) * 2 + p.y * 24)) + 0.5 * max(0, p.y - 0.13) ** 1.4, p.y, p.z * (1 + 0.1 * math.sin(math.atan2(p.x, p.z) * 2 + p.y * 24))))
    feet = {n: (foot((x, 0.065, z + 0.02), (0.21, 0.16, 0.25), rgb(0x6a4450), rgb(0xa87880), 0.062, 10, 6), (x, 0.065, z)) for n, x, z in
            (('foot_FR', -0.25, 0.3), ('foot_BR', -0.25, -0.33), ('foot_FL', 0.25, 0.3), ('foot_BL', 0.25, -0.33))}
    shadow = Part().ball(at, (1.22, 0.98, 1.4), 12, 7, unseen)
    shadow.ball(mid, (0.58, 0.54, 0.54), 8, 5, unseen)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), ear_R=ear(-1), ear_L=ear(1), tail=(tail, tail_at), cap=(cap, cap_at), **feet)


# ---------- Clockmouse ----------
def clockmouse():
    deep, main, light = rgb(0x8a78bc), rgb(0xc8bae8), rgb(0xe8e0fa)
    rose, rose_dark, rose_light = rgb(0xff9cbc), rgb(0xe0688c), rgb(0xffccdc)
    mid = Vector((0, 0.44, 0))
    brass = lambda lo, hi: lambda p, t, a: mix(mix(GOLD_DARK, GOLD, smooth(lo, (lo + hi) / 2, p.y)), GOLD_LIGHT, smooth((lo + hi) / 2, hi, p.y) * 0.8)

    def skin_color(y):
        return mix(mix(deep, main, smooth(0.02, 0.36, y)), light, smooth(0.62, 0.9, y) * 0.5)
    skin = Part()
    skin.lathe(outline([(0.0, 0.03), (0.2, 0.035), (0.37, 0.1), (0.455, 0.25), (0.462, 0.41), (0.432, 0.58), (0.37, 0.75), (0.23, 0.87), (0.0, 0.915)], 12), 26,
               lambda p, t, a: skin_color(p.y), glow=0.1, squash=(1, 0.95), away=mid)
    body = skin.surface()
    look = face(skin, skin_color, 0.635, 0.18, 0.92, drop=0.035, cheek=(0.295, 0.525), mid=mid, blush=rgb(0xff7c9c))
    front, up = (0, 0, 1), (0, 1, 0)
    skin.ball((0, 0.58, 0.41), (0.12, 0.085, 0.085), 10, 6, lambda p, t, a: mix(rose_dark, rose, smooth(-0.03, 0.03, p.y)), glow=0.16)
    for s in (-1, 1):   # whiskers
        for y, tip in ((0.535, 0.57), (0.49, 0.475)):
            skin.tube([(s * 0.36, y, 0.2), (s * 0.45, (y + tip) / 2 + 0.008, 0.215), (s * 0.54, tip, 0.2)], [0.011, 0.009, 0], 3, lambda p, t, a: mix(INK, deep, 0.35))
    # the clock in its tummy: a brass rim, a cream dial, twelve marks and two hands
    dial, r = Vector((0, 0.25, 0)), 0.148
    skin.patch(body, dial, front, up, (r, r), 24, 3, lambda u, v, f: rgb(0xfff4dc) if f < 0.5 else mix(rgb(0xf4dcb4), GOLD_DARK, 0.3 * smooth(0.6, 1, f)), glow=0.12, lift=0.012, away=mid)
    at = lambda a, k, lift: body.ray_cast(dial + Vector((math.sin(a) * r * k, math.cos(a) * r * k, 1)), Vector((0, 0, -1)))[0] + Vector((0, 0, lift))
    skin.tube([at(k / 24 * TAU, 1, 0.014) for k in range(25)], [0.02] * 25, 5, lambda p, t, a: mix(GOLD_DARK, GOLD_LIGHT, smooth(-0.6, 0.9, math.sin(t * TAU + 1.2) * 0.6 + 0.3)), glow=0.2)
    for k in range(12):
        p, a = at(k / 12 * TAU, 0.8, 0.018), k / 12 * TAU
        out, side = Vector((math.sin(a), math.cos(a), 0)), Vector((math.cos(a), -math.sin(a), 0))
        long, wide = (0.017, 0.007) if k % 3 == 0 else (0.009, 0.005)
        skin.poly([p + out * long + side * wide, p + out * long - side * wide, p - out * long - side * wide, p - out * long + side * wide], front, rgb(0x5a3a6a))
    for a, long, wide in ((0.0, 0.1, 0.012), (2.0, 0.07, 0.015)):
        out, side = Vector((math.sin(a), math.cos(a), 0)), Vector((math.cos(a), -math.sin(a), 0))
        c = at(0, 0, 0.026)
        skin.poly([c + side * wide, c + out * long * 0.75 + side * wide * 1.2, at(a, long / r, 0.026), c + out * long * 0.75 - side * wide * 1.2, c - side * wide], front, rgb(0x5a2f6a))
    skin.ball(at(0, 0, 0.026), (0.04, 0.04, 0.03), 6, 3, lambda p, t, a: GOLD, glow=0.2)

    def ear(s):
        """A big round ear with a pink hollow."""
        e, at = Part(), Vector((s * 0.36, 0.84, -0.02))
        e.lathe([(0.0, -0.05), (0.14, -0.045), (0.225, -0.015), (0.25, 0.02), (0.232, 0.048), (0.195, 0.05), (0.18, 0.036), (0.1, 0.012), (0.0, 0.004)], 18,
                lambda p, t, a: mix(rose_dark, rose, 0.35 + 0.65 * smooth(0.0, 0.8, 1 - t) + 0.5 * smooth(0.0, 0.2, p.z)) if t > 0.7 else mix(main, light, smooth(0.1, -0.24, p.z)), glow=0.12)
        for i, v in enumerate(e.v):
            if v.y > 0.035 and math.hypot(v.x, v.z) < 0.19:
                e.c[i] = mix(rose_dark, deep, 0.3)
        e.move(0, Matrix.Rotation(s * 0.18, 3, 'Y') @ Matrix.Rotation(math.pi / 2, 3, 'X'), at + Vector((s * 0.055, 0.125, 0)))
        return e, at
    tail_at = Vector((0, 0.24, -0.42))
    tail = Part().tube(curve([tail_at + Vector(p) for p in ((0, 0, 0.04), (0, -0.05, -0.08), (0.02, -0.02, -0.19), (0.04, 0.1, -0.24), (0.02, 0.2, -0.2), (-0.02, 0.23, -0.13))], 10), [0.045, 0.043, 0.04, 0.037, 0.035, 0.033, 0.031, 0.03, 0.028, 0], 7,
                       lambda p, t, a: mix(rose_dark, rose_light, 0.3 + 0.5 * t), glow=0.12)
    # the wind-up key: a brass butterfly
    key_at = Vector((0, 0.62, -0.42))
    key = Part()
    key.lathe([(0.055, 0.02), (0.055, -0.03), (0.032, -0.05), (0.03, -0.2), (0.0, -0.21)], 8, lambda p, t, a: mix(GOLD_DARK, GOLD_LIGHT, 0.5 + 0.5 * math.cos(a)), glow=0.2)
    key.move(0, Matrix.Rotation(math.pi / 2, 3, 'X'), key_at)
    for s in (-1, 1):
        ring = [key_at + Vector((s * x, y, -0.2)) for x, y in ((0.0, 0.03), (0.08, 0.075), (0.18, 0.13), (0.29, 0.12), (0.335, 0.0), (0.29, -0.12), (0.18, -0.13), (0.08, -0.075), (0.0, -0.03))]
        key.tube(curve(ring, 12), [0.036] * 12, 6, lambda p, t, a: mix(GOLD_DARK, mix(GOLD, GOLD_LIGHT, 0.5 + 0.5 * math.sin(a)), 0.35 + 0.65 * smooth(0.45, 0.76, p.y)), glow=0.2, flat=1.25)
    key.ball(key_at + Vector((0, 0, -0.2)), (0.12, 0.13, 0.11), 7, 4, brass(-0.06, 0.06), glow=0.2)
    feet = {n: (foot((x, 0.075, 0.12), (0.24, 0.17, 0.32), rose_dark, rose_light, 0.066, 12, 6), (x, 0.075, 0.12)) for n, x in (('foot_R', -0.2), ('foot_L', 0.2))}
    shadow = Part().ball((0, 0.49, 0), (0.88, 0.74, 0.84), 14, 8, unseen)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), ear_R=ear(-1), ear_L=ear(1), tail=(tail, tail_at), key=(key, key_at), **feet)


# ---------- Clown Snuffle ----------
def clownsnuffle():
    """Snuffle (town_monsters_a.py) gone to the circus."""
    deep, main, light = rgb(0xe07c98), rgb(0xffc0cc), rgb(0xffe4e6)
    red, red_dark, red_light = rgb(0xec3444), rgb(0xa81838), rgb(0xff8088)
    blue, yellow, white, shade = rgb(0x4a8ae8), rgb(0xffd23c), rgb(0xfffaf4), rgb(0xb8a4d4)
    orange, rust = rgb(0xff9440), rgb(0xc04c20)
    mid = Vector((0, 0.55, -0.04))

    def skin_color(y):
        return mix(mix(deep, main, smooth(0.12, 0.42, y)), light, smooth(0.7, 1.0, y) * 0.45)
    skin = Part()
    profile = outline([(0.0, 0.13), (0.2, 0.15), (0.38, 0.25), (0.475, 0.4), (0.488, 0.54), (0.46, 0.7), (0.375, 0.85), (0.21, 0.955), (0.0, 0.985)], 12)
    skin.lathe(profile, 24, lambda p, t, a: skin_color(p.y), glow=0.12, squash=(1, 1.02), at=(0, 0, -0.04), away=mid)
    body = skin.surface()
    front, up = (0, 0, 1), (0, 1, 0)
    # white make-up round the mouth, and a diamond over one eye
    skin.patch(body, (0, 0.45, 0), front, up, (0.23, 0.13), 18, 3, lambda u, v, f: mix(white, main, smooth(0.8, 1, f) * 0.6), glow=0.08, lift=0.008, puff=0.012, away=mid)
    look = face(skin, skin_color, 0.715, 0.195, 0.92, mouth=None, drop=0.195, cheek=(0.325, 0.585), mid=mid, skin=skin.surface(), blush=rgb(0xff6484))
    skin.patch(body, (-0.195, 0.87, 0), front, up, (0.056, 0.06), 4, 1, lambda u, v, f: mix(rgb(0x90c0ff), blue, f), glow=0.14, lift=0.014, puff=0.012, away=mid)
    grin = Part()
    grin.stroke(skin.surface(), [(-0.18, 0.5), (-0.15, 0.435), (-0.08, 0.393), (0, 0.38), (0.08, 0.393), (0.15, 0.435), (0.18, 0.5)], 0.062, red, 13, glow=0.16, tint=1, lift=0.012, away=mid, taper=0.5)
    look['lips'] = (grin, 'body', (0, 0.715, 0.4))
    # the grumpy twin keeps the painted smile round its pout
    look['frown'][0].stroke(skin.surface(), [(-0.185, 0.49), (-0.155, 0.415), (-0.085, 0.363), (0, 0.348), (0.085, 0.363), (0.155, 0.415), (0.185, 0.49)], 0.05, red, 11, glow=0.16, tint=1, lift=0.01, away=mid, taper=0.5)
    # the big red nose
    skin.ball((0, 0.59, 0.505), (0.225, 0.215, 0.22), 13, 7, lambda p, t, a: mix(red_dark, mix(red, red_light, smooth(0.04, 0.12, p.y) * 0.5), smooth(-0.12, 0.03, p.y)), glow=0.22)
    skin.ball((-0.042, 0.645, 0.592), (0.066, 0.05, 0.035), 7, 4, lambda p, t, a: WHITE, glow=0.6, tint=0)
    # a pleated ruff, each fold with a coloured button
    folds = 8
    wave = lambda a: abs(math.cos(a * folds / 2))

    def pleat(p):
        a, r = math.atan2(p.x, p.z), math.hypot(p.x, p.z)
        k = wave(a) * smooth(0.36, 0.56, r)
        return (p.x * (1 + 0.12 * k), p.y * (0.72 + 0.4 * k), p.z * (1 + 0.12 * k))
    ruff = Vector((0, 0.2, -0.02))
    skin.lathe([(0.34, 0.1), (0.465, 0.125), (0.535, 0.07), (0.545, -0.03), (0.47, -0.095), (0.34, -0.08)], folds * 4, lambda p, t, a: mix(shade, white, (0.3 + 0.7 * smooth(0.1, 0.65, wave(a))) * smooth(-0.13, 0.03, p.y) + 0.1),
               glow=0.05, at=ruff, away=ruff, bend=pleat)
    around = skin.surface()
    for i in range(folds):
        a = i / folds * TAU
        n = Vector((math.sin(a), 0.25, math.cos(a)))
        skin.patch(around, ruff + Vector((n.x * 0.53, 0.045, n.z * 0.53)), n, up, (0.05, 0.05), 8, 1, lambda u, v, f: mix((red, blue, yellow)[i % 3], WHITE, 0.45 * (1 - f)), glow=0.14, lift=0.024, puff=0.02, away=ruff)
    for s in (-1, 1):   # curly hair
        cloud(skin, (s * 0.42, 0.78, -0.07), [((s * 0.04, 0.09, 0.02), 0.11, orange), ((s * 0.1, 0.0, 0.05), 0.105, orange), ((s * 0.08, 0.01, -0.08), 0.11, orange), ((s * 0.04, -0.09, -0.01), 0.105, orange)], rust, 8, 3, 0.12)

    def ear(s):
        e, at = Part(), Vector((s * 0.3, 0.86, 0.14))
        path = [at + Vector((s * x, y, z)) for x, y, z in ((-0.03, -0.06, 0), (0.01, 0.04, 0), (0.06, 0.14, 0.004), (0.115, 0.23, 0.014), (0.16, 0.295, 0.03), (0.195, 0.34, 0.05))]
        wide = [0.115, 0.14, 0.132, 0.095, 0.05, 0]
        e.tube(path, wide, 10, lambda p, t, a: mix(main, light, t * 0.5), glow=0.12, side=(1, 0, 0), flat=0.4)
        inner = [p + Vector((0, 0, 0.4 * w - 0.004)) for p, w in zip(path, wide)][1:5]
        e.tube(inner, [0, 0.085, 0.06, 0], 6, lambda p, t, a: mix(rgb(0xff7c98), rgb(0xffb4c0), t * 0.6), glow=0.14, side=(1, 0, 0), flat=0.25)
        return e, at

    def hoof(x, z):
        at = (x, 0.13, z)
        return Part().ball(at, (0.22, 0.3, 0.24), 9, 5, lambda p, t, a: mix(rgb(0x984058), mix(rgb(0xec94a8), main, smooth(0, 0.12, p.y)), smooth(-0.06, -0.02, p.y)), glow=0.1, bend=lambda p: (p.x, max(p.y, -0.125), p.z)), at
    tail_at = Vector((0, 0.62, -0.54))
    curl = [(0, 0, 0.06), (0, 0.0, -0.02)] + [(math.sin(a) * 0.062, 0.02 + math.cos(a) * -0.062 + 0.062, -0.035 - a * 0.004) for a in [k * 0.95 for k in range(1, 8)]]
    tail = Part().tube([tail_at + Vector(p) for p in curl], [0.04, 0.038] + [0.036 - 0.002 * k for k in range(6)] + [0], 6, lambda p, t, a: mix(rgb(0xec94a8), main, t), glow=0.12)
    # the party hat: candy stripes running round it, a frill and a pompom
    cap_at = Vector((0, 0.97, -0.06))
    cap = Part()
    rows = [(0.175, -0.02), (0.146, 0.075), (0.144, 0.08), (0.11, 0.185), (0.108, 0.19), (0.025, 0.42)]
    cap.lathe(rows, 14, lambda p, t, a: mix(red_dark, (red, yellow)[1 if round(t * 5) in (2, 3) else 0], smooth(-0.6, 0.3, math.cos(a - 0.5)) * 0.6 + 0.4), glow=0.14, at=cap_at, away=cap_at + Vector((0, 0.1, 0)))
    cap.lathe([(0.15, 0.045), (0.215, 0.035), (0.225, -0.005), (0.16, -0.035)], 18, lambda p, t, a: mix(shade, white, smooth(-0.04, 0.02, p.y) * (1 if round(a / TAU * 18) % 2 else 0.6)), glow=0.06, at=cap_at, away=cap_at,
              bend=lambda p: p * (1.06 if round(math.atan2(p.x, p.z) / TAU * 18) % 2 else 0.94))
    cap.ball(cap_at + Vector((0, 0.465, 0)), (0.165, 0.16, 0.165), 9, 5, lambda p, t, a: mix(rgb(0xe09018), mix(yellow, WHITE, smooth(0.02, 0.09, p.y) * 0.5), smooth(-0.08, 0.02, p.y)), glow=0.18)
    # the honk: rings of sound in a cone, 4 long and 30 degrees to each side, exactly as far as it reaches
    cone_at, sound, loud = Vector((0, 0.5, 0.45)), rgb(0xffc838), rgb(0xfff4b0)
    cone = Part(0)
    steps = [(0.0, 0.42)] + [(d, a) for c in (1.4, 2.7) for d, a in ((c - 0.22, 0.42), (c - 0.17, 0.75), (c + 0.17, 0.75), (c + 0.22, 0.42))] + [(3.86, 0.42), (3.92, 0.9), (4.0, 0.9)]
    seg = 24
    cone.lathe([(d * 2.3 / 4, d) for d, _ in steps], seg, lambda p, t, a: loud if steps[round(t * (len(steps) - 1))][1] > 0.5 else sound, glow=0.55, away=(0, 3, 0))
    for i in range(1, len(cone.v)):
        cone.see[i] = steps[(i - 1) // seg + 1][1]
    cone.see[0] = 0.42
    start, mouth = len(cone.v), [(2.3, 0.9), (2.16, 0.9), (2.1, 0.42), (1.5, 0.42), (1.44, 0.7), (1.26, 0.7), (1.2, 0.36), (0.0, 0.32)]
    cone.lathe([(r, 4.0) for r, _ in mouth], seg, lambda p, t, a: loud if mouth[round(t * (len(mouth) - 1))][1] > 0.5 else sound, glow=0.55, away=(0, 0, 0))
    for i in range(start, len(cone.v)):
        cone.see[i] = mouth[min((i - start) // seg, len(mouth) - 1)][1]
    cone.move(0, Matrix.Rotation(math.pi / 2, 3, 'X'), cone_at)

    shadow = Part().ball(mid, (0.94, 0.82, 0.94), 14, 8, unseen)
    shadow.lathe([(0.0, 0.09), (0.56, 0.03), (0.0, -0.08)], 12, unseen, at=ruff, away=ruff)
    for s in (-1, 1):
        shadow.ball((s * 0.51, 0.79, -0.06), (0.28, 0.28, 0.28), 6, 4, unseen)
    parts = rig(skin, look, shadow=(shadow, (0, 0, 0)), ear_R=ear(-1), ear_L=ear(1), tail=(tail, tail_at), cap=(cap, cap_at),
                foot_FR=hoof(-0.25, 0.22), foot_BR=hoof(-0.25, -0.28), foot_FL=hoof(0.25, 0.22), foot_BL=hoof(0.25, -0.28))
    parts['cone'] = (cone, 'root', cone_at)
    return parts


# ---------- Matryoshka ----------
def flower(part, skin, at, size, dark, light, heart, mid):
    """Five painted petals around a heart, with two leaves."""
    front, up = (0, 0, 1), (0, 1, 0)
    for a in (2.2, 4.1):
        d = Vector((math.sin(a), math.cos(a), 0))
        part.patch(skin, Vector(at) + d * size * 1.25, front, up, (size * 0.75, size * 0.36), 7, 1, lambda u, v, f: mix(rgb(0x3c9c4c), rgb(0xa0dc70), 0.5 + 0.5 * v), glow=0.1, lift=0.016, turn=math.pi / 2 - a, away=mid)
    for k in range(5):
        a = k / 5 * TAU
        part.patch(skin, Vector(at) + Vector((math.sin(a), math.cos(a), 0)) * size * 0.6, front, up, (size * 0.52, size * 0.52), 7, 1, lambda u, v, f: mix(light, dark, 0.75 * f + 0.25 * (k % 2)), glow=0.12, lift=0.02 + 0.001 * k, away=mid)
    part.patch(skin, at, front, up, (size * 0.36, size * 0.36), 7, 1, lambda u, v, f: heart, glow=0.14, lift=0.03, puff=0.006, away=mid)


def matryoshka():
    # scarf and dress are painted in greys: light where the dye shows in full
    dim, full = rgb(0x8878a4), rgb(0xffffff)
    skin_main, skin_dark, cream = rgb(0xffe2c8), rgb(0xe8a084), rgb(0xfff4dc)
    hair, hair_light = rgb(0x9c5428), rgb(0xe0984c)
    mid, top = Vector((0, 0.45, 0)), Vector((0, 1.0, 0))
    skin_color = lambda y: mix(skin_dark, skin_main, smooth(0.78, 0.92, y))
    skin = Part()
    dye = lambda y: mix(dim, full, smooth(0.02, 0.5, y) - 0.45 * smooth(0.6, 0.7, y))
    skin.lathe(outline([(0.0, 0.03), (0.25, 0.034), (0.39, 0.1), (0.46, 0.25), (0.472, 0.4), (0.44, 0.56), (0.38, 0.7)], 9), 26, lambda p, t, a: dye(p.y), glow=0.1, tint=DRESS, squash=(1, 0.96), away=mid)
    belly = skin.surface()
    # the gold seam she cracks along
    skin.lathe([(0.375, 0.69), (0.435, 0.695), (0.462, 0.728), (0.435, 0.765), (0.36, 0.775)], 26, lambda p, t, a: mix(mix(GOLD_DARK, GOLD, smooth(0.68, 0.73, p.y)), GOLD_LIGHT, smooth(0.73, 0.77, p.y) * 0.8), glow=0.2, squash=(1, 0.96), away=(0, 0.73, 0))
    head = Part()
    cheeks = outline([(0.35, 0.765), (0.392, 0.85), (0.408, 0.98), (0.39, 1.12), (0.32, 1.26)], 6)
    head.lathe(cheeks, 24, lambda p, t, a: mix(skin_color(p.y), skin_dark, smooth(1.1, 1.22, p.y) * 0.7), glow=0.11, squash=(1, 0.95), away=top)
    forehead = Part().lathe(cheeks + [(0.0, 1.4)], 24, unseen, squash=(1, 0.95), away=top).surface()   # closed, to paint on
    look = face(skin, skin_color, 0.985, 0.155, 0.88, drop=-0.01, mid=top, skin=forehead, blush=rgb(0xff7484))
    join(skin, head)
    for s in (-1, 1):   # parted hair
        skin.patch(forehead, (s * 0.15, 1.165, 0), (s * 0.35, 0, 1), (0, 1, 0), (0.185, 0.075), 12, 2, lambda u, v, f: mix(hair, hair_light, smooth(-0.9, 0.3, v) * 0.7), glow=0.1, lift=0.01, puff=0.025, turn=-s * 0.5, away=top)
    # the apron and its flowers
    skin.patch(belly, (0, 0.39, 0), (0, 0, 1), (0, 1, 0), (0.285, 0.275), 24, 4, lambda u, v, f: mix(mix(rgb(0xe8c8a8), cream, smooth(-1, 0.1, v)), GOLD, smooth(0.86, 0.96, f)), glow=0.1, lift=0.01, puff=0.012, away=mid)
    cloth = skin.surface()
    flower(skin, cloth, (0, 0.475, 0), 0.085, rgb(0xd02c40), rgb(0xff8c84), rgb(0xffdc60), mid)
    flower(skin, cloth, (-0.135, 0.33, 0), 0.058, rgb(0x2c6cd0), rgb(0x90ccff), rgb(0xfff0a0), mid)
    flower(skin, cloth, (0.135, 0.33, 0), 0.058, rgb(0xf09c1c), rgb(0xffe478), rgb(0xd8503c), mid)
    flower(skin, cloth, (0, 0.225, 0), 0.052, rgb(0xd02c40), rgb(0xff8c84), rgb(0xffdc60), mid)
    # behind: the scarf's corner, and a row of dots along the hem
    rows = []
    for k in range(6):
        t = k / 5
        half = 0.27 * (1 - t ** 1.3) + 0.012
        rows.append([skin._vert(belly.ray_cast(Vector((half * c / 2, 0.69 - 0.32 * t, -3)), Vector((0, 0, 1)))[0] - Vector((0, 0, 0.022)), mix(dim, full, (0.35 if abs(c) == 2 or k == 5 else 0.85)), 0.1, SCARF) for c in range(-2, 3)])
    skin._faces([(a[c], a[c + 1], b[c + 1], b[c]) for a, b in zip(rows, rows[1:]) for c in range(4)], mid)
    skin.patch(belly, (0, 0.57, 0), (0, 0, -1), (0, 1, 0), (0.04, 0.04), 9, 1, lambda u, v, f: rgb(0xfff4dc), glow=0.1, lift=0.032, away=mid)
    for a in (0.85, 1.35, 1.85, 2.35, 2.9):
        for s in (-1, 1):
            skin.patch(belly, (0, 0.2, 0), (s * math.sin(a), 0, math.cos(a)), (0, 1, 0), (0.026, 0.026), 6, 1, lambda u, v, f: cream, glow=0.1, lift=0.008, away=mid)
    # the scarf's knot under her chin
    grey = lambda lo, hi: lambda p, t, a: mix(dim, full, 0.25 + 0.75 * smooth(lo, hi, p.y))
    for s in (-1, 1):
        skin.tube([(s * 0.01, 0.75, 0.44), (s * 0.07, 0.725, 0.482), (s * 0.135, 0.665, 0.475), (s * 0.165, 0.605, 0.44)], [0.02, 0.05, 0.062, 0], 7, grey(0.6, 0.74), glow=0.1, tint=SCARF, side=(s * 0.4, 0.9, 0), flat=0.45)
    skin.ball((0, 0.752, 0.46), (0.15, 0.125, 0.11), 10, 6, grey(-0.06, 0.03), glow=0.12, tint=SCARF)

    # the headscarf: a hood, open around the face
    at = Vector((0, 1.06, -0.02))
    cap = Part(SCARF)
    rows = [(-0.2, 0.9), (-0.04, 0.99), (0.0, 1.02), (0.06, 1.0), (0.2, 1.0), (0.38, 1.0), (0.56, 1.0), (0.74, 1.0), (0.89, 1.0)]

    def hood(p):
        if p.x == 0 and p.z == 0:
            return (0, 0.475, -0.01)
        a, t = math.atan2(p.x, p.z), p.y
        r = next(k for v, k in rows if abs(v - t) < 1e-6)
        rim = -0.72 + 1.18 * smooth(math.cos(1.3), math.cos(0.5), math.cos(a))
        up = rim + (math.pi / 2 - rim) * max(-0.02, t)
        out = (math.cos(up) if up > 0 else 1 - 0.12 * smooth(0, -0.7, up)) * r   # it hangs down close to the neck
        return (math.sin(a) * out * 0.455, math.sin(up) * 0.47, math.cos(a) * out * 0.448)
    cap.lathe([(1, t) for t, _ in rows] + [(0, 1)], 28, lambda p, t, a: mix(dim, full, 0.35 + 0.65 * smooth(-0.3, 0.34, p.y)) if t > 0.3 else mix(dim, full, 0.15 if t < 0.05 else 0.8), glow=0.1, at=at, away=at, bend=hood)
    dome = cap.surface()
    for i, (a, h) in enumerate([(0.0, 0.95), (1.0, 0.75), (-1.0, 0.75), (1.9, 0.35), (-1.9, 0.35), (2.7, 0.75), (-2.7, 0.75), (3.14, 0.15), (0.55, 1.28), (-2.0, 1.2)]):
        n = Vector((math.sin(a) * math.cos(h), math.sin(h), math.cos(a) * math.cos(h)))
        cap.patch(dome, at, n, (0, 1, 0.01), (0.058, 0.058), 9, 1, lambda u, v, f: mix(WHITE, (rgb(0xfff0e0), rgb(0xffd84c))[i % 2], 0.3 + 0.7 * f), glow=0.1, tint=1, lift=0.012, puff=0.012, away=at)
    feet = {n: (foot((x, 0.07, 0.15), (0.25, 0.17, 0.32), rgb(0x5c2c20), rgb(0xa4603c), 0.062, 12, 6), (x, 0.07, 0.15)) for n, x in (('foot_R', -0.2), ('foot_L', 0.2))}
    shadow = Part().lathe([(0.0, 0.15), (0.38, 0.17), (0.455, 0.32), (0.42, 0.56), (0.35, 0.74), (0.395, 0.95), (0.3, 1.24), (0.0, 1.28)], 12, unseen, away=(0, 0.6, 0))
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, at), **feet)


# ---------- Flutterbook ----------
def slab(part, at, size, rows, paint, glow=0.1, tint=None, seg=32, square=7):
    """A cushion with a rounded square outline facing the front. rows: (share of the width, depth)."""
    start = len(part.v)

    def bend(p):
        r = math.hypot(p.x, p.z)
        if r < 1e-6:
            return p
        u, v = p.x / r, p.z / r
        k = (abs(u) ** square + abs(v) ** square) ** (-1 / square) * r / 2
        return (u * k * size[0], p.y, v * k * size[1])
    part.lathe(rows, seg, lambda p, t, a: paint(Vector((p.x, -p.z, p.y)), t), glow, tint, bend=bend)
    part.move(start, Matrix.Rotation(math.pi / 2, 3, 'X'), at)


def flutterbook():
    red, red_dark, red_light = rgb(0xd04438), rgb(0x86202c), rgb(0xf47c60)
    page, page_dark, line = rgb(0xfff4dc), rgb(0xd8b88c), rgb(0xb89880)
    mid = Vector((0, 0.85, 0))
    cover = lambda y: mix(mix(red_dark, red, smooth(0.3, 0.8, y)), red_light, smooth(0.9, 1.4, y) * 0.5)
    skin = Part()
    # a padded leather cover, darker at its edge
    slab(skin, mid, (0.88, 1.08), [(0.0, 0.1), (0.55, 0.098), (0.86, 0.088), (0.95, 0.07), (1.0, 0.03), (1.0, -0.02), (0.96, -0.05), (0.0, -0.05)],
         lambda p, t: mix(cover(p.y + 0.85), red_dark, 0.55 if t > 0.5 else 0.0))
    plate = skin.surface()
    look = face(skin, cover, 0.785, 0.17, 0.92, mid=mid, skin=plate, blush=rgb(0xff8c90))
    metal = lambda lo, hi: lambda p, t=0, a=0: mix(mix(GOLD_DARK, GOLD, smooth(lo, (lo + hi) / 2, p.y)), GOLD_LIGHT, smooth((lo + hi) / 2, hi, p.y) * 0.7)
    # a gold line around the cover
    slab(skin, mid, (0.88, 1.08), [(0.875, 0.086), (0.865, 0.1), (0.835, 0.102), (0.825, 0.09)], lambda p, t: metal(-0.6, 0.6)(p), 0.18)
    # the pages, seen from behind, with a story on the last one
    slab(skin, mid + Vector((0.015, 0, 0)), (0.78, 0.98), [(1.0, -0.04), (1.0, -0.075), (0.995, -0.08), (1.0, -0.085), (0.99, -0.13), (0.95, -0.142), (0.0, -0.146)],
         lambda p, t: mix(page_dark, page, (0.8, 0.6, 0.0, 0.6, 0.9, 1, 1)[round(t * 6)]), 0.08)
    back = (0, 0, -1)
    for k in range(5):
        y, w = 1.18 - k * 0.075, 0.5 - 0.16 * (k == 4)
        skin.poly([(0.3, y, -0.1475), (0.3 - w, y, -0.1475), (0.3 - w, y - 0.018, -0.1475), (0.3, y - 0.018, -0.1475)], back, line)
    # a mushroom drawn under the text
    skin.poly([(0.05 + x, 0.62 + y, -0.1478) for x, y in ((-0.045, 0.0), (0.045, 0.0), (0.055, -0.13), (-0.055, -0.13))], back, rgb(0xf0d0a4))
    skin.poly([(0.05 + math.cos(a) * 0.14, 0.62 + math.sin(a) * 0.13, -0.148) for a in [k / 9 * math.pi for k in range(10)]], back, rgb(0xb48ae0))
    for x, y in ((-0.05, 0.05), (0.045, 0.07)):
        skin.poly([(0.05 + x + math.cos(a) * 0.024, 0.62 + y + math.sin(a) * 0.024, -0.1484) for a in [k / 7 * TAU for k in range(7)]], back, WHITE)
    # the spine, with raised gold bands
    rows = [(0.0, 0.3), (0.08, 0.305)]
    for y in (0.42, 0.85, 1.28):
        rows += [(0.086, y - 0.055), (0.1, y - 0.045), (0.1, y + 0.045), (0.086, y + 0.055)]
    rows += [(0.08, 1.395), (0.0, 1.4)]
    band = {i for k in range(3) for i in (3 + k * 4, 4 + k * 4)}
    skin.lathe(rows, 10, lambda p, t, a: mix(GOLD_DARK, GOLD_LIGHT, 0.25 + 0.6 * smooth(-1, 1, math.cos(a - 0.4))) if round(t * (len(rows) - 1)) in band else mix(GOLD_DARK, GOLD, 0.35 + 0.65 * smooth(-0.6, 0.9, math.cos(a - 0.4))), glow=0.16, at=(-0.405, 0, -0.03), away=(-0.405, 0.85, -0.03))
    for y in (0.385, 1.315):   # brass corners
        slab(skin, Vector((0.375, y, 0.0)), (0.17, 0.17), [(0.0, 0.112), (0.8, 0.108), (1.0, 0.07), (1.0, -0.06)], lambda p, t: metal(-0.09, 0.08)(p), 0.18, seg=16, square=4)
    # the title: a gold badge with a star
    skin.patch(plate, (0, 1.12, 0), (0, 0, 1), (0, 1, 0), (0.185, 0.14), 22, 3, lambda u, v, f: mix(mix(GOLD, GOLD_LIGHT, smooth(-0.4, 0.8, v)), GOLD_DARK, smooth(0.7, 0.85, f) * 0.6), glow=0.18, lift=0.008, puff=0.02, away=mid)
    c = Vector((0, 1.12, 0.135))
    star = [skin._vert(c + Vector((0, 0, 0.012)), WHITE, 0.2, None)] + [skin._vert(c + Vector((math.sin(k / 10 * TAU), math.cos(k / 10 * TAU), 0)) * (0.05 if k % 2 else 0.1), rgb(0xfff2b8), 0.2, None) for k in range(10)]
    skin._faces([(star[0], star[1 + k], star[1 + (k + 1) % 10]) for k in range(10)], mid)

    # loose pages flapping on the spine behind, and the ribbon. The game swings this piece half a radian either way
    tail_at = Vector((-0.35, 0.85, -0.13))
    tail = Part()

    def sheet(turn, long, high, lean):
        steps = 6
        spots = [Vector()]
        for k in range(steps):
            a = turn - 0.75 * (k / steps) ** 1.5
            spots.append(spots[-1] + Vector((math.cos(a), 0, -math.sin(a))) * long / steps)
        for side in (-1, 1):
            grid = [[tail._vert(tail_at + p + Vector((0, y * high + lean * k / steps, 0)), mix(page_dark, page, 0.35 + 0.65 * smooth(0, 0.6, k / steps)), 0.12, None) for y in (-0.5, 0, 0.5)] for k, p in enumerate(spots)]
            faces = [(grid[k][j], grid[k + 1][j], grid[k + 1][j + 1], grid[k][j + 1]) for k in range(steps) for j in range(2)]
            tail.f += faces if side > 0 else [f[::-1] for f in faces]
            for row in range(4):   # lines of text
                y = high * (0.3 - 0.17 * row) + lean * 0.6
                for k in range(1, steps - (row == 3) - 1):
                    a, b = spots[k], spots[k + 1]
                    out = Vector((a.z - b.z, 0, b.x - a.x)).normalized() * side
                    tail.poly([tail_at + p + out * 0.004 + Vector((0, y + d, 0)) for p, d in ((a, 0.01), (b, 0.01), (b, -0.01), (a, -0.01))], out, line, 0.05)
    sheet(0.72, 0.6, 0.9, 0.03)
    sheet(1.12, 0.5, 0.86, 0.06)
    pink, pink_dark = rgb(0xff6c9c), rgb(0xb8306c)
    x = tail_at.x + 0.16
    tail.tube([(x, 0.42, -0.08), (x + 0.004, 0.28, -0.08), (x - 0.012, 0.14, -0.085), (x + 0.012, 0.02, -0.075), (x + 0.006, -0.1, -0.08)], [0.05, 0.052, 0.055, 0.06, 0], 4, lambda p, t, a: mix(pink_dark, pink, smooth(0.0, 0.3, t) if t < 0.5 else 1 - 0.3 * t), glow=0.14, side=(1, 0, 0), flat=0.14)
    shadow = Part().box((0, 0.85, -0.02), (0.84, 1.04, 0.16), red)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), tail=(tail, tail_at))


for i, make in enumerate((cottonsheep, clockmouse, clownsnuffle, matryoshka, flutterbook)):
    save_monster(make.__name__, make(), -10 + i * 2, slim=True)
