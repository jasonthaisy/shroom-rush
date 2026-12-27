"""Bramblecap, Snuffle, Snowdrop and Stump. The grumpy twins come from the same files.
The pieces called `shadow` (for the body), `cap_shadow` and so on are simple shapes that throw the shadow; they are never seen.
Their undersides are hollowed out: close to the ground a flat one lets light through."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, face, foot, rig, save_monster, TAU

LEAF_DARK, LEAF, LEAF_LIGHT = rgb(0x4c8a2c), rgb(0x7cc44a), rgb(0xb8ea78)
unseen = lambda p, t, a: LEAF   # for the shadow shapes


def outline(points, count):
    return [(max(0, p.x), p.y) for p in curve(points, count)]


def leaf(part, base, tip, sag, width):
    """A plump leaf from base to tip, bent downwards by sag at its end."""
    base, tip = Vector(base), Vector(tip)
    path = [base.lerp(tip, t) + Vector((0, sag * (t - t * t * 1.6), 0)) for t in (0, 0.18, 0.45, 0.75, 1)]
    side = Vector((0, 1, 0)).cross(tip - base)
    part.tube(path, [0, 0.36 * width, 0.5 * width, 0.36 * width, 0], 8, lambda p, t, a: mix(LEAF_DARK if t < 0.1 else LEAF, LEAF_LIGHT, 0.75 * smooth(-0.2, -1, math.sin(a)) + 0.3 * t),
              glow=0.1, side=side, flat=0.42)


def sprout(part, at, reach, height):
    """Two leaves on a short stem."""
    x, y, z = at
    part.tube([(x, y, z), (x + 0.01, y + height * 0.5, z), (x, y + height, z)], [0.036, 0.028, 0.026], 6, lambda p, t, a: mix(LEAF_DARK, LEAF, t * 0.7), glow=0.08)
    for s in (-1, 1):
        leaf(part, (x - s * 0.015, y + height - 0.02, z), (x + s * reach, y + height + 0.045, z + 0.02), 0.09, reach * 0.62)


def sprout_shadow(part, at, reach, height):
    x, y, z = at
    top = y + height
    part.tube([(x, y - 0.03, z), (x, y, z), (x, top + 0.02, z)], [0, 0.04, 0], 3, unseen)
    for s in (-1, 1):
        part.tube([(x, top - 0.02, z), (x + s * reach * 0.5, top + 0.05, z), (x + s * reach, top + 0.02, z + 0.02)], [0, reach * 0.33, 0], 4, unseen, side=(0, 0, 1), flat=0.42)


# ---------- Bramblecap ----------
def bramble():
    seg = 28
    cream, peach, shade = rgb(0xffeacc), rgb(0xeab88c), rgb(0x8f7c94)
    deep, main, light = rgb(0x176a70), rgb(0x35aea2), rgb(0x9cf0d8)
    horn, tip = rgb(0xe09a58), rgb(0xfff8e4)
    top = 0.74

    def skin_color(y):
        return mix(mix(peach, cream, smooth(0.04, 0.34, y)), shade, smooth(0.52, 0.72, y) * 0.8)
    skin = Part()
    skin.lathe(outline([(0.0, 0.03), (0.19, 0.035), (0.34, 0.085), (0.415, 0.2), (0.425, 0.34), (0.405, 0.48), (0.37, 0.6), (0.33, 0.72), (0.31, 0.8)], 10), seg,
               lambda p, t, a: skin_color(p.y), glow=0.12, squash=(1, 0.96), away=(0, 0.4, 0))
    look = face(skin, skin_color, 0.47, 0.16, 0.95, mouth='open')

    def cap_paint(p, t, a):
        r = math.hypot(p.x, p.z)
        if r < 0.5 and p.y < 0:   # gills
            return rgb(0xb89a8c) if round(a / TAU * seg) % 2 else mix(rgb(0xb89a8c), rgb(0xf6dfbd), smooth(0.25, 0.5, r))
        shine = p.normalized().dot(Vector((0.35, 0.8, 0.48)).normalized())
        return mix(mix(deep, main, smooth(-0.04, 0.27, p.y)), light, smooth(0.7, 1.0, shine) * 0.85 + smooth(0.32, 0.5, p.y) * 0.12)
    cap = Part()
    cap.lathe([(0.27, -0.012), (0.48, -0.045), (0.515, -0.05)] + outline([(0.545, -0.062), (0.576, -0.03), (0.582, 0.025), (0.562, 0.12), (0.505, 0.24), (0.41, 0.345), (0.285, 0.43), (0.14, 0.478), (0.0, 0.49)], 10),
              seg, cap_paint, glow=0.13, away=(0, 0.13, 0))
    dome = cap.surface()
    plain = Part().lathe([(0.0, -0.045), (0.525, -0.05), (0.582, 0.02), (0.505, 0.24), (0.285, 0.43), (0.0, 0.49)], 14, unseen, away=(0, 0.13, 0))

    def thorn(turn, tilt, size, sway):
        """A curved thorn growing out of a pale cushion."""
        n = Vector((math.sin(turn) * math.cos(tilt), math.sin(tilt), math.cos(turn) * math.cos(tilt)))
        hit, _, _, _ = dome.ray_cast(n * 2, -n)
        up = Vector((0, 1, 0)) if tilt < 1.4 else Vector((sway, 0, 0))
        path = [hit - n * 0.03 + n * size * t * 1.05 + up * size * 0.28 * t * t for t in (0, 0.3, 0.65, 1)]
        cap.patch(dome, (0, 0, 0), n, (0, 1, 0.01), (size * 0.46, size * 0.46), 12, 2, lambda u, v, f: mix(rgb(0xc8fae0), main, smooth(0.45, 1.05, f) * 0.75), glow=0.1, lift=0.005, puff=0.018)
        cap.tube(path, [size * 0.27, size * 0.215, size * 0.12, 0], 8 if size > 0.2 else 6, lambda p, t, a: mix(horn, tip, smooth(0.1, 0.75, t)), glow=0.1)
        if size > 0.2:
            plain.tube([hit - n * 0.08, path[0], path[3]], [0, size * 0.27, 0], 4, unseen)
    thorn(0, math.pi / 2 - 0.0001, 0.34, 0.2)
    for i in range(6):
        thorn((i + 0.5) / 6 * TAU, 0.64, 0.215, 0)
    for i in range(6):
        thorn(i / 6 * TAU, 0.2 if i % 3 else 0.98, 0.125, 0)
    for p in (cap, plain):
        for i, v in enumerate(p.v):
            p.v[i] = v + Vector((0, top, 0))
    shadow = Part().lathe([(0.0, 0.34), (0.38, 0.14), (0.425, 0.33), (0.37, 0.6), (0.31, 0.78), (0.0, 0.8)], 10, unseen, away=(0, 0.4, 0))
    feet = {n: (foot((x, 0.075, 0.12), (0.26, 0.19, 0.34), rgb(0xc98a70), rgb(0xf8d6ae)), (x, 0.075, 0.12)) for n, x in (('foot_R', -0.2), ('foot_L', 0.2))}
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, (0, top, 0)), cap_shadow=(plain, (0, top, 0)), **feet)


# ---------- Snuffle ----------
def piglet():
    deep, main, light = rgb(0xe0875e), rgb(0xffc49c), rgb(0xffe6cc)
    coral, coral_dark, coral_light = rgb(0xff9484), rgb(0xe0685c), rgb(0xffc0ae)
    caramel, caramel_dark = rgb(0xc87848), rgb(0xa4582e)
    mid = Vector((0, 0.55, -0.04))

    def skin_color(y):
        return mix(mix(deep, main, smooth(0.12, 0.42, y)), light, smooth(0.7, 1.0, y) * 0.45)
    skin = Part()
    # a round belly, a little wider below the middle
    skin.lathe([(r, y) for r, y in outline([(0.0, 0.13), (0.2, 0.15), (0.38, 0.25), (0.475, 0.4), (0.488, 0.54), (0.455, 0.7), (0.355, 0.85), (0.19, 0.95), (0.0, 0.98)], 14)], 28,
               lambda p, t, a: skin_color(p.y), glow=0.12, squash=(1, 1.02), at=(0, 0, -0.04), away=mid)
    body = skin.surface()
    look = face(skin, skin_color, 0.655, 0.19, 0.92, drop=0.235, cheek=(0.32, 0.5), mid=mid, blush=rgb(0xff7480))
    # the saddle patch on the back
    skin.patch(body, mid, (0, 0.86, -0.62), (0, 0.6, 0.8), (0.34, 0.3), 20, 4, lambda u, v, f: mix(caramel, caramel_dark, smooth(0.7, 1, f) * 0.7), glow=0.1, lift=0.014, puff=0.025, away=mid)
    # snout: a soft button with two nostrils
    start = len(skin.v)
    skin.lathe([(0.168, -0.1), (0.172, 0.02), (0.158, 0.066), (0.115, 0.09), (0.0, 0.098)], 18, lambda p, t, a: mix(mix(coral_dark, coral, smooth(-0.15, 0.05, -p.z)), coral_light, smooth(0.4, 0.8, t) * 0.8), glow=0.12, squash=(1, 0.76), away=(0, -0.05, 0))
    for s in (-1, 1):
        skin.ball((s * 0.06, 0.092, 0.0), (0.05, 0.03, 0.085), 8, 4, lambda p, t, a: rgb(0x8a3a34))
    skin.move(start, Matrix.Rotation(math.pi / 2, 3, 'X'), (0, 0.475, 0.47))
    sprout(skin, (0, 0.95, 0.08), 0.21, 0.2)

    def ear(s):
        """A soft pointed ear whose tip folds a little outwards."""
        e = Part()
        at = Vector((s * 0.3, 0.86, 0.14))
        path = [at + Vector((s * x, y, z)) for x, y, z in ((-0.03, -0.06, 0), (0.01, 0.04, 0), (0.06, 0.14, 0.004), (0.115, 0.23, 0.014), (0.16, 0.295, 0.03), (0.195, 0.34, 0.05))]
        wide = [0.12, 0.15, 0.142, 0.103, 0.055, 0]
        e.tube(path, wide, 12, lambda p, t, a: mix(main, light, t * 0.5), glow=0.12, side=(1, 0, 0), flat=0.4)
        # the pink inside, just proud of the ear's front
        inner = curve([p + Vector((0, 0, 0.4 * w - 0.008)) for p, w in zip(path, wide)], 10)[1:9]
        e.tube(inner, [0.095 * math.sin(math.pi * min(1, i / 7) ** 0.8) if 0 < i < 7 else 0 for i in range(8)], 6, lambda p, t, a: mix(coral, coral_light, t * 0.6), glow=0.14, side=(1, 0, 0), flat=0.2)
        plain = Part().tube([path[k] for k in (0, 1, 3, 5)], [0, 0.15, 0.103, 0], 6, unseen, side=(1, 0, 0), flat=0.4)
        return (e, at), (plain, at)

    def hoof(x, z):
        at = (x, 0.13, z)
        return Part().ball(at, (0.22, 0.3, 0.24), 12, 8, lambda p, t, a: mix(rgb(0x8e4632), mix(rgb(0xe09870), main, smooth(0, 0.12, p.y)), smooth(-0.06, -0.02, p.y)), glow=0.1, bend=lambda p: (p.x, max(p.y, -0.125), p.z)), at
    tail_at = Vector((0, 0.62, -0.54))
    curl = [(0, 0, 0.06), (0, 0.0, -0.02)] + [(math.sin(a) * 0.062, 0.02 + math.cos(a) * -0.062 + 0.062, -0.035 - a * 0.004) for a in [k * 0.75 for k in range(1, 10)]]
    tail = Part().tube([tail_at + Vector(p) for p in curl], [0.04, 0.038] + [0.036 - 0.002 * k for k in range(8)] + [0], 7, lambda p, t, a: mix(rgb(0xe09870), main, t), glow=0.12)
    shadow = Part().ball((0, 0.56, -0.04), (0.98, 0.82, 0.99), 12, 7, unseen)
    shadow.ball((0, 0.475, 0.46), (0.33, 0.25, 0.24), 6, 4, unseen)
    sprout_shadow(shadow, (0, 0.95, 0.08), 0.21, 0.2)
    (right, right_plain), (left, left_plain) = ear(-1), ear(1)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), ear_R=right, ear_L=left, ear_R_shadow=right_plain, ear_L_shadow=left_plain, tail=(tail, tail_at),
               foot_FR=hoof(-0.25, 0.22), foot_BR=hoof(-0.25, -0.28), foot_FL=hoof(0.25, 0.22), foot_BL=hoof(0.25, -0.28))


# ---------- Snowdrop ----------
def snowdrop():
    ice, snow, white = rgb(0x94bcea), rgb(0xd6e8fb), rgb(0xf6faff)
    red, red_dark, red_light = rgb(0xe0505c), rgb(0xa82c44), rgb(0xff8a8c)
    blue, blue_dark, blue_light = rgb(0x8cc4f4), rgb(0x5a90d4), rgb(0xcfeaff)

    def skin_color(y):
        if y < 0.58:   # the belly, in the shade of the scarf above
            return mix(mix(mix(ice, snow, smooth(0.0, 0.25, y)), white, smooth(0.2, 0.4, y)), ice, smooth(0.4, 0.5, y) * 0.7)
        return mix(ice, white, smooth(0.56, 0.84, y))
    skin = Part()
    skin.lathe(outline([(0.0, 0.03), (0.2, 0.035), (0.36, 0.1), (0.435, 0.24), (0.435, 0.36), (0.38, 0.49), (0.3, 0.56)], 8), 26, lambda p, t, a: skin_color(p.y), glow=0.03, squash=(1, 0.96), away=(0, 0.3, 0))
    belly = skin.surface()
    head = Part()
    head.lathe(outline([(0.25, 0.52), (0.35, 0.62), (0.407, 0.76), (0.41, 0.88), (0.365, 1.03), (0.25, 1.15), (0.12, 1.2), (0.0, 1.21)], 10), 26, lambda p, t, a: skin_color(max(0.6, p.y)), glow=0.03, squash=(1, 0.97), away=(0, 0.85, 0))
    front = head.surface()
    look = face(skin, lambda y: skin_color(max(0.6, y)), 0.88, 0.155, 0.92, mouth='open', mid=(0, 0.85, 0), skin=front)
    base = len(skin.v)
    skin.v += head.v; skin.c += head.c; skin.g += head.g; skin.t += head.t
    skin.f += [tuple(i + base for i in f) for f in head.f]
    # two ice buttons
    for y in (0.36, 0.22):
        skin.patch(belly, (0, y, 0), (0, 0, 1), (0, 1, 0), (0.036, 0.036), 10, 2, lambda u, v, f: mix(blue_light, blue_dark, f), glow=0.1, lift=0.006, puff=0.025, away=(0, 0.3, 0))
    # a thick knitted scarf with one end hanging down
    knit = lambda k: mix(red, red_light, 0.35) if k % 2 else red
    skin.lathe([(0.33, 0.635), (0.4, 0.625), (0.44, 0.565), (0.42, 0.5), (0.36, 0.475)], 26, lambda p, t, a: mix(knit(round(a / TAU * 26)), red_dark, smooth(0.55, 0.46, p.y) * 0.8), glow=0.1, away=(0, 0.55, 0))
    start = len(skin.v)
    for k in range(4):
        y, c = -0.05 - k * 0.085, (red, rgb(0xffe8dc))[k == 2]
        skin.box((0, y, 0.012 * (k == 0)), (0.17 + 0.008 * k, 0.09, 0.07), lambda p, n: mix(red_dark if c == red else rgb(0xe0b0a8), c, smooth(-0.07, 0.03, p.y)), bevel=0.02, glow=0.1)
    for k in range(3):
        skin.box((-0.062 + k * 0.062, -0.385, 0), (0.045, 0.06, 0.045), red_dark, bevel=0.0, glow=0.1)
    skin.move(start, Matrix.Rotation(0.2, 3, 'Z') @ Matrix.Rotation(-0.12, 3, 'X'), (0.17, 0.57, 0.4))
    skin.ball((0.165, 0.555, 0.4), (0.17, 0.15, 0.1), 8, 5, lambda p, t, a: mix(red_dark, red_light, smooth(-0.07, 0.08, p.y)), glow=0.1)
    # mittens with fluffy cuffs, thumbs up
    for s in (-1, 1):
        skin.ball((s * 0.5, 0.41, 0.11), (0.21, 0.22, 0.22), 10, 6, lambda p, t, a: mix(red_dark, mix(red, red_light, smooth(0.02, 0.1, p.y)), smooth(-0.1, 0.02, p.y)), glow=0.1)
        skin.ball((s * 0.47, 0.5, 0.18), (0.085, 0.13, 0.085), 6, 4, lambda p, t, a: mix(red, red_light, t), glow=0.1)
        skin.ball((s * 0.425, 0.43, 0.09), (0.1, 0.21, 0.21), 9, 5, lambda p, t, a: mix(blue_light, white, t), glow=0.06)
    # a woolly hat with a pompom
    at = Vector((0, 1.14, 0))
    cap = Part()
    knitted = lambda p, t, a: mix(blue_dark, blue if round(a / TAU * 20) % 2 else blue_light, smooth(-0.02, 0.12, p.y))
    cap.lathe([(0.2, 0.0), (0.2, 0.06), (0.16, 0.15), (0.095, 0.26), (0.045, 0.34)], 20, knitted, glow=0.08, at=at, away=at + Vector((0, 0.15, 0)))
    cap.lathe([(0.17, -0.004), (0.235, 0.0), (0.245, 0.045), (0.18, 0.072)], 20, lambda p, t, a: mix(ice, white, smooth(-0.01, 0.05, p.y)), glow=0.06, at=at, away=at + Vector((0, 0.03, 0)))
    cap.ball(at + Vector((0, 0.355, 0)), (0.16, 0.15, 0.16), 10, 7, lambda p, t, a: mix(ice, white, smooth(-0.07, 0.03, p.y)), glow=0.06, tint=0)
    feet = {n: (foot((x, 0.075, 0.12), (0.26, 0.19, 0.33), blue_dark, blue_light, seg=12, rings=6), (x, 0.075, 0.12)) for n, x in (('foot_R', -0.2), ('foot_L', 0.2))}
    shadow = Part().lathe([(0.0, 0.36), (0.41, 0.16), (0.435, 0.33), (0.43, 0.57), (0.41, 0.84), (0.33, 1.08), (0.0, 1.21)], 12, unseen, away=(0, 0.6, 0), squash=(1, 0.97))
    for s in (-1, 1):
        shadow.ball((s * 0.49, 0.42, 0.11), (0.24, 0.24, 0.22), 6, 4, unseen)
    plain = Part().lathe([(0.0, -0.02), (0.235, 0.0), (0.22, 0.07), (0.05, 0.32), (0.0, 0.33)], 9, unseen, at=at, away=at + Vector((0, 0.1, 0)))
    plain.ball(at + Vector((0, 0.355, 0)), (0.16, 0.15, 0.16), 6, 4, unseen)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, at), cap_shadow=(plain, at), **feet)


# ---------- Stump ----------
def stump():
    seg = 30
    bark, dark, light = rgb(0xa8703e), rgb(0x633a22), rgb(0xd09a5c)
    wood, wood_dark, wood_light = rgb(0xe8c488), rgb(0xbc8a50), rgb(0xffe6b4)
    groove = lambda a: 0.5 + 0.5 * math.cos(a * 10 + 0.8 * math.sin(a * 3))   # 0 in a groove of the bark, 1 on a ridge
    calm = lambda a: smooth(0.6, 1.0, abs((a + math.pi) % TAU - math.pi))    # the bark is smooth around the face

    def skin_color(y):
        return mix(mix(dark, bark, smooth(0.0, 0.5, y)), light, smooth(0.7, 1.25, y) * 0.6)

    def ridges(p):
        a, r = math.atan2(p.x, p.z), math.hypot(p.x, p.z)
        k = 1 - 0.07 * calm(a) * (1 - groove(a)) * smooth(0.2, 0.4, r)
        return (p.x * k, p.y, p.z * k)
    skin = Part()
    trunk = outline([(0.4, 0.13), (0.49, 0.18), (0.475, 0.3), (0.455, 0.45), (0.46, 0.68), (0.468, 0.92), (0.472, 1.13), (0.49, 1.24)], 9) + [(0.485, 1.285), (0.44, 1.3)]
    skin.lathe([(0.0, 0.13)] + trunk, seg, lambda p, t, a: mix(dark, skin_color(p.y), 1 - 0.8 * calm(a) * (1 - groove(a))) if p.y > 0.14 else dark, glow=0.1, bend=ridges, away=(0, 0.75, 0))
    look = face(skin, skin_color, 0.89, 0.19, 1.05, mid=(0, 0.85, 0), blush=rgb(0xff7c7c))
    bark_skin = skin.surface()
    for x, y, h in ((-0.31, 1.2, 0.13), (-0.13, 1.24, 0.09), (0.09, 1.22, 0.12), (0.3, 1.24, 0.1), (-0.24, 0.56, 0.16), (-0.02, 0.5, 0.2), (0.17, 0.6, 0.12), (0.3, 0.46, 0.14)):
        skin.stroke(bark_skin, [(x, y), (x + 0.012, y - h / 2), (x, y - h)], 0.03, mix(dark, bark, 0.25), 4, glow=0.05, tint=1, lift=0.0, away=(0, 0.7, 0), taper=0.3)
    # six stubby roots
    for i in range(6):
        a = (i + 0.5) / 6 * TAU
        d = Vector((math.sin(a), 0, math.cos(a)))
        skin.tube([d * r + Vector((0, y, 0)) for r, y in ((0.36, 0.5), (0.43, 0.34), (0.475, 0.19), (0.505, 0.1), (0.52, 0.045), (0.525, 0.01))], [0, 0.09, 0.125, 0.12, 0.08, 0], 8,
                  lambda p, t, k: mix(mix(dark, bark, 0.35), skin_color(p.y + 0.25), smooth(0.8, 0.1, t)), glow=0.08)
    # the cut top with its rings
    rings = [(0.455, 1.28), (0.452, 1.33), (0.425, 1.35), (0.34, 1.352), (0.32, 1.352), (0.21, 1.354), (0.19, 1.354), (0.0, 1.356)]
    skin.lathe(rings, 24, lambda p, t, a: (wood, wood_light, wood_light, wood, wood_dark, wood_light, wood_dark, wood_light)[round(t * 7)], glow=0.1, away=(0, 0.8, 0))
    # a knot on the back
    skin.patch(bark_skin, (0.08, 0.8, 0), (0, 0, -1), (0, 1, 0), (0.12, 0.15), 10, 3, lambda u, v, f: (wood_dark, wood, dark, bark)[round(f * 3)], glow=0.08, lift=0.02, puff=0.02, away=(0, 0.8, 0))

    def arm(s):
        """A stubby branch with a leafy hand."""
        at = Vector((s * 0.48, 0.86, 0))
        a = Part()
        a.tube([at + Vector((s * x, y, z)) for x, y, z in ((-0.06, 0.05, 0), (0.0, 0.035, 0), (0.06, -0.05, 0.01), (0.09, -0.2, 0.015), (0.095, -0.34, 0.03), (0.1, -0.42, 0.04))], [0, 0.085, 0.105, 0.098, 0.082, 0.07], 9,
               lambda p, t, k: mix(mix(dark, bark, 0.55 if round(k / TAU * 9) % 2 else 1), light, smooth(0.5, 0, t) * 0.4), glow=0.1)
        a.ball(at + Vector((s * 0.1, -0.455, 0.04)), (0.2, 0.16, 0.19), 9, 5, lambda p, t, k: mix(LEAF_DARK, LEAF_LIGHT, smooth(-0.1, 0.12, p.y)), glow=0.1)
        for z, out in ((0.02, 0.1), (0.12, 0.06)):
            leaf(a, at + Vector((s * 0.12, -0.44, z)), at + Vector((s * (0.12 + out), -0.47, z + 0.05)), 0.05, 0.13)
        plain = Part().tube([at + Vector((s * x, y, z)) for x, y, z in ((-0.06, 0.05, 0), (0.06, -0.05, 0.01), (0.1, -0.44, 0.04), (0.12, -0.54, 0.05))], [0, 0.105, 0.09, 0], 5, unseen)
        return (a, at), (plain, at)
    at = (0.18, 1.38, -0.08)
    cap = Part()
    sprout(cap, (0.18, 1.31, -0.08), 0.27, 0.27)
    feet = {n: (foot((x, 0.1, 0.12), (0.34, 0.26, 0.44), dark, light, 0.1), (x, 0.1, 0.12)) for n, x in (('foot_R', -0.3), ('foot_L', 0.3))}
    shadow = Part().lathe([(0.0, 0.4), (0.5, 0.15), (0.46, 0.4), (0.465, 0.9), (0.49, 1.26), (0.42, 1.35), (0.0, 1.356)], 12, unseen, away=(0, 0.75, 0))
    plain = Part()
    sprout_shadow(plain, (0.18, 1.31, -0.08), 0.27, 0.27)
    (right, right_plain), (left, left_plain) = arm(-1), arm(1)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, at), cap_shadow=(plain, at), arm_R=right, arm_L=left, arm_R_shadow=right_plain, arm_L_shadow=left_plain, **feet)


for i, make in enumerate((bramble, piglet, snowdrop, stump)):
    save_monster(make.__name__, make(), 4.4 + i * 2, slim=True)
