"""Jellybun, the slimes, King Slime, Puffbee and Peekamole, and what the town monsters throw or leave on the ground.
The grumpy twins come from the same files. Jellybun's little one uses jelly.glb, and all three slime sizes slime.glb.
The pieces called `shadow` (for the body), `cap_shadow` and so on are simple shapes that throw the shadow; they are never seen.
Their undersides are hollowed out: close to the ground a flat one lets light through."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, curve, face, foot, rig, save_monster, build, export, triangles, TAU

LEAF_DARK, LEAF, LEAF_LIGHT = rgb(0x4c8a2c), rgb(0x7cc44a), rgb(0xb8ea78)
WHITE = rgb(0xffffff)
unseen = lambda p, t, a: WHITE   # for the shadow shapes


def outline(points, count):
    return [(max(0, p.x), p.y) for p in curve(points, count)]


def shine(part, skin, mid, toward, size, turn=0.0, color=WHITE, glow=0.5, strength=0.95):
    """A soft-edged reflection of the sky on a glossy skin."""
    part.patch(skin, mid, toward, (0, 1, 0.01), size, 14, 2, lambda u, v, f: color, glow=glow, lift=0.006, turn=turn, away=mid, alpha=lambda f: strength * (1 - smooth(0.62, 1, f)))


# ---------- Jellybun ----------
def jelly():
    deep, main, light = rgb(0xe0559c), rgb(0xff9ccc), rgb(0xffd6ea)
    mid = Vector((0, 0.44, 0))

    def skin_color(y):
        return mix(mix(deep, main, smooth(0.0, 0.36, y)), light, smooth(0.62, 0.9, y) * 0.55)
    skin = Part()
    skin.alpha = 0.92
    # a wobbly pudding, wider at the bottom
    skin.lathe(outline([(0.0, 0.015), (0.24, 0.02), (0.43, 0.09), (0.51, 0.25), (0.515, 0.42), (0.46, 0.61), (0.335, 0.775), (0.17, 0.855), (0.0, 0.87)], 10), 24,
               lambda p, t, a: skin_color(p.y), glow=0.14, squash=(1, 0.95), away=mid)
    body = skin.surface()
    look = face(skin, skin_color, 0.5, 0.18, 1.0, mid=mid, blush=rgb(0xff5c94))
    shine(skin, body, mid, (-0.52, 0.66, 0.6), (0.105, 0.06), 0.5)
    shine(skin, body, mid, (-0.75, 0.36, 0.62), (0.03, 0.03))
    skin.alpha = 1.0
    for s in (-1, 1):   # two little paws
        skin.ball((s * 0.15, 0.055, 0.44), (0.19, 0.12, 0.16), 9, 5, lambda p, t, a: mix(main, light, smooth(-0.05, 0.05, p.y)), glow=0.14, bend=lambda p: (p.x, max(p.y, -0.05), p.z))

    def ear(s):
        e = Part()
        at = Vector((s * 0.2, 0.78, -0.05))
        path = [at + Vector((s * x, y, z)) for x, y, z in ((0, -0.03, 0), (0.0, 0.08, 0), (0.005, 0.24, 0), (0.012, 0.4, -0.004), (0.02, 0.53, -0.012), (0.022, 0.6, -0.018), (0.022, 0.63, -0.02))]
        e.alpha = 0.86
        e.tube(path, [0.07, 0.088, 0.112, 0.118, 0.092, 0.05, 0], 10, lambda p, t, a: mix(mix(deep, main, smooth(0, 0.3, t)), light, smooth(0.5, 1, t) * 0.6), glow=0.14, side=(1, 0, 0), flat=0.72)
        e.alpha = 1.0
        inner = [p + Vector((0, 0, w * 0.72 - 0.014)) for p, w in zip(path[1:6], (0.088, 0.112, 0.118, 0.092, 0.05))]
        e.tube(inner, [0, 0.058, 0.066, 0.045, 0], 6, lambda p, t, a: mix(rgb(0xffa8cc), rgb(0xfff0f6), smooth(0, 0.6, t)), glow=0.2, side=(1, 0, 0), flat=0.35)
        plain = Part().tube([path[k] for k in (0, 1, 3, 4, 6)], [0, 0.095, 0.118, 0.092, 0], 6, unseen, side=(1, 0, 0), flat=0.72)
        return (e, at), (plain, at)
    at = Vector((0, 0.36, -0.52))
    fluff = lambda p, t, a: mix(rgb(0xf4a8cc), rgb(0xfff4fa), smooth(-0.09, 0.06, p.y))
    tail = Part()
    tail.ball(at, (0.23, 0.22, 0.21), 10, 7, fluff, glow=0.1)
    for x, y, z in ((-0.07, 0.035, -0.02), (0.07, 0.04, -0.015), (0.0, -0.06, -0.03), (0.0, 0.05, -0.06)):
        tail.ball(at + Vector((x, y, z)), (0.13, 0.13, 0.13), 7, 5, fluff, glow=0.1)
    shadow = Part().lathe([(0.0, 0.36), (0.46, 0.13), (0.515, 0.34), (0.46, 0.61), (0.3, 0.8), (0.0, 0.87)], 14, unseen, away=mid, squash=(1, 0.95))
    (right, right_plain), (left, left_plain) = ear(-1), ear(1)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), ear_R=right, ear_L=left, ear_R_shadow=right_plain, ear_L_shadow=left_plain, tail=(tail, at))


# ---------- Slimes ----------
def drips(count, depth, turn=0.0):
    """The hem of a slime: rounded drops that spread over the ground."""
    def bend(p):
        r = math.hypot(p.x, p.z)
        k = 1 + depth * math.cos(math.atan2(p.x, p.z) * count + turn) * smooth(0.36, 0.1, p.y) * smooth(0.2, 0.5, r)
        return (p.x * k, p.y, p.z * k)
    return bend


def blob(profile, seg, deep, main, light, hem, mid):
    """A see-through bell of slime, its light gathered low inside. Returns the part, its surface and its colour by height."""
    def skin_color(y):
        return mix(mix(mix(deep, main, smooth(0.0, 0.2, y)), light, smooth(0.16, 0.34, y) * smooth(0.6, 0.4, y) * 0.45), mix(main, light, 0.5), smooth(0.66, 0.88, y))
    skin = Part()
    skin.alpha = 0.8
    skin.lathe(profile, seg, lambda p, t, a: skin_color(p.y), glow=0.14, squash=(1, 0.94), away=mid, bend=hem)
    return skin, skin.surface(), skin_color


def bubble(skin, body, mid, toward, size, light):
    """A bubble just under the skin: a pale ring with a spark of light."""
    skin.patch(body, mid, toward, (0, 1, 0.01), (size, size), 12, 2, lambda u, v, f: light, glow=0.25, lift=0.004, away=mid, alpha=lambda f: (0.12, 0.25, 0.75)[round(f * 2)])
    n = Vector(toward).normalized()
    skin.patch(body, Vector(mid) + Vector((-0.35 * size, 0.35 * size, 0)), n, (0, 1, 0.01), (size * 0.3, size * 0.3), 6, 1, lambda u, v, f: WHITE, glow=0.6, lift=0.008, away=mid)


def slime():
    deep, main, light = rgb(0x349a4c), rgb(0x84e66c), rgb(0xdcffa4)
    mid = Vector((0, 0.42, 0))
    profile = [(0.0, 0.012), (0.44, 0.01)] + outline([(0.585, 0.022), (0.635, 0.085), (0.612, 0.17), (0.55, 0.27), (0.522, 0.4), (0.512, 0.54), (0.455, 0.7), (0.33, 0.83), (0.17, 0.895), (0.0, 0.91)], 11)
    skin, body, skin_color = blob(profile, 28, deep, main, light, drips(7, 0.05), mid)
    look = face(skin, skin_color, 0.52, 0.2, 1.06, mouth='open', mid=mid, blush=rgb(0xff7c80))
    shine(skin, body, mid, (-0.55, 0.68, 0.58), (0.125, 0.07), 0.5)
    shine(skin, body, mid, (-0.82, 0.34, 0.55), (0.036, 0.036))
    for toward, size in (((0.72, 0.5, 0.42), 0.055), ((0.9, 0.12, 0.3), 0.036), ((-0.6, 0.25, -0.75), 0.065), ((0.35, 0.42, -0.8), 0.045)):
        bubble(skin, body, mid, toward, size, light)
    # the drawn-out tip, ending in a drop
    at = Vector((0, 0.84, 0))
    cap = Part()
    cap.alpha = 0.84
    path = [at + Vector(p) for p in ((0, -0.05, 0), (0, 0.02, 0), (0, 0.1, 0), (0, 0.19, 0), (0.0, 0.27, 0), (0.0, 0.325, 0), (0.0, 0.38, 0), (0.0, 0.425, 0), (0.0, 0.445, 0))]
    cap.tube(path, [0.25, 0.19, 0.122, 0.074, 0.045, 0.058, 0.07, 0.045, 0], 11, lambda p, t, a: mix(mix(main, light, 0.35), light, smooth(0.5, 1, t)), glow=0.16)
    cap.alpha = 1.0
    cap.ball(at + Vector((-0.026, 0.395, 0.052)), (0.04, 0.04, 0.02), 5, 3, lambda p, t, a: WHITE, glow=0.6)
    shadow = Part().lathe([(0.0, 0.4), (0.63, 0.1), (0.54, 0.29), (0.512, 0.54), (0.35, 0.82), (0.0, 0.91)], 14, unseen, away=mid, squash=(1, 0.94))
    plain = Part().tube([path[k] for k in (0, 1, 3, 4, 6, 8)], [0, 0.19, 0.08, 0.045, 0.07, 0], 6, unseen)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, at), cap_shadow=(plain, at))


def kingslime():
    deep, main, light = rgb(0x14907c), rgb(0x54d8a4), rgb(0xc4ffdc)
    gold, amber, pale = rgb(0xffcb38), rgb(0xc87a14), rgb(0xfff0a0)
    mid = Vector((0, 0.42, 0))
    profile = [(0.0, 0.012), (0.46, 0.008)] + outline([(0.61, 0.018), (0.658, 0.08), (0.63, 0.17), (0.565, 0.265), (0.532, 0.38), (0.525, 0.53), (0.472, 0.69), (0.36, 0.81), (0.2, 0.89), (0.0, 0.915)], 16)
    skin, body, skin_color = blob(profile, 40, deep, main, light, drips(9, 0.04), mid)
    look = face(skin, skin_color, 0.52, 0.2, 1.08, mouth='open', mid=mid, blush=rgb(0xff7c90))
    shine(skin, body, mid, (-0.62, 0.55, 0.56), (0.12, 0.066), 0.6)
    shine(skin, body, mid, (-0.85, 0.24, 0.5), (0.034, 0.034))
    for toward, size in (((0.74, 0.42, 0.42), 0.06), ((0.9, 0.1, 0.3), 0.036), ((0.66, 0.6, 0.1), 0.03), ((-0.6, 0.25, -0.75), 0.07), ((0.35, 0.42, -0.8), 0.05), ((-0.1, 0.0, -0.95), 0.036)):
        bubble(skin, body, mid, toward, size, light)
    # drops running down from under the crown
    for i in range(7):
        a = (i + 0.5) / 7 * TAU
        drop = [body.ray_cast(mid + Vector((math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b))) * 2, -Vector((math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b))))[0] for b in (1.22, 1.08, 0.94 - 0.1 * (i % 2), 0.82 - 0.16 * (i % 2))]
        skin.alpha = 0.9
        skin.tube(drop, [0.05, 0.045, 0.052, 0], 6, lambda p, t, a: mix(main, light, 0.55 + 0.3 * t), glow=0.16, flat=0.5, side=(math.cos(a), 0, -math.sin(a)))
    # the crown
    at = Vector((0, 0.86, 0))
    cap = Part()
    metal = lambda lo, hi: lambda p, t, a: mix(amber, mix(gold, pale, smooth(0.6, 1, t)), smooth(lo, hi, p.y))
    cap.lathe([(0.2, -0.02), (0.243, -0.018), (0.254, 0.015), (0.24, 0.045), (0.238, 0.105), (0.248, 0.13), (0.222, 0.14), (0.205, 0.09), (0.19, 0.03)], 24, metal(-0.04, 0.1), glow=0.32, at=at, away=at + Vector((0, 0.05, 0)))
    cap.lathe([(0.2, 0.04), (0.12, 0.075), (0.0, 0.085)], 16, lambda p, t, a: mix(rgb(0x8a1c48), rgb(0xe0486c), t), glow=0.15, at=at, away=at - Vector((0, 0.3, 0)))   # velvet lining
    for i in range(6):
        a = i / 6 * TAU
        x, z = math.sin(a) * 0.218, math.cos(a) * 0.218
        base = at + Vector((x, 0, z))
        cap.lathe([(0.075, 0.1), (0.052, 0.19), (0.022, 0.27), (0.0, 0.3)], 6, metal(0.08, 0.28), glow=0.32, at=base, away=base + Vector((0, 0.18, 0)))
        cap.ball(at + Vector((x * 1.02, 0.3, z * 1.02)), (0.056, 0.056, 0.056), 7, 4, lambda p, t, a: mix(gold, pale, t), glow=0.42)
        b = a + TAU / 12
        dark, bright = ((rgb(0xc01840), rgb(0xff7a92)), (rgb(0x1c60c8), rgb(0x86d0ff)))[i % 2]
        cap.ball(at + Vector((math.sin(b) * 0.243, 0.074, math.cos(b) * 0.243)), (0.066, 0.066, 0.066), 7, 4, lambda p, t, a: mix(dark, bright, t), glow=0.35, tint=0)
    shadow = Part().lathe([(0.0, 0.4), (0.65, 0.1), (0.56, 0.28), (0.525, 0.53), (0.38, 0.8), (0.0, 0.915)], 20, unseen, away=mid, squash=(1, 0.94))
    plain = Part().lathe([(0.0, -0.05), (0.25, -0.01), (0.245, 0.13), (0.0, 0.14)], 12, unseen, at=at, away=at + Vector((0, 0.05, 0)))
    for i in range(6):
        a = i / 6 * TAU
        base = at + Vector((math.sin(a) * 0.218, 0, math.cos(a) * 0.218))
        plain.lathe([(0.0, 0.08), (0.075, 0.1), (0.03, 0.3), (0.0, 0.33)], 4, unseen, at=base, away=base + Vector((0, 0.18, 0)))
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, at), cap_shadow=(plain, at))


# ---------- Puffbee ----------
def puffbee():
    deep, main, light = rgb(0xe89a1c), rgb(0xffd23c), rgb(0xffee94)
    brown, brown_light = rgb(0x4a2c1c), rgb(0x7c5238)
    mid = Vector((0, 0.5, 0))

    def skin_color(y):
        return mix(mix(deep, main, smooth(0.1, 0.42, y)), light, smooth(0.62, 0.9, y) * 0.7)

    def stripes(p, t, a):
        # p is still lying on its side here: p.y runs from the tail to the face, -p.z is up
        up = 0.5 + p.z * -1
        for lo, hi in ((-0.34, -0.225), (-0.13, -0.005)):
            if lo < p.y < hi:
                return mix(brown, brown_light, smooth(0.45, 0.95, up))
        return skin_color(up)
    skin = Part()
    # a plump ball along z, each stripe a soft roll
    ring = lambda z, puff=1.0: (0.43 * math.sqrt(max(0, 1 - (z / 0.425) ** 2)) * puff, z)
    profile = [(0.0, -0.425), ring(-0.4), ring(-0.341, 1.02), ring(-0.339, 1.05), ring(-0.28, 1.1), ring(-0.226, 1.05), ring(-0.224, 1.02), ring(-0.177, 1.04), ring(-0.131, 1.01), ring(-0.129, 1.035), ring(-0.067, 1.075), ring(-0.006, 1.035), ring(-0.004, 1.01),
               ring(0.1, 1.01), ring(0.215), ring(0.315), ring(0.385), (0.0, 0.415)]
    skin.lathe(profile, 24, stripes, glow=0.12, away=(0, 0, 0))
    skin.move(0, Matrix.Rotation(math.pi / 2, 3, 'X'), mid)
    body = skin.surface()
    look = face(skin, skin_color, 0.55, 0.165, 0.95, mid=mid, blush=rgb(0xff7272))
    skin.tube([(0, 0.5, -0.38), (0, 0.5, -0.5), (0, 0.505, -0.6)], [0.062, 0.04, 0], 7, lambda p, t, a: mix(brown, brown_light, t), glow=0.08)
    for s in (-1, 1):
        # springy antennae and dangling feet
        skin.tube([(s * 0.12, 0.83, 0.14), (s * 0.155, 0.95, 0.15), (s * 0.215, 1.05, 0.17)], [0.022, 0.019, 0.017], 5, lambda p, t, a: brown, glow=0.08)
        skin.ball((s * 0.222, 1.085, 0.175), (0.115, 0.115, 0.115), 8, 5, lambda p, t, a: mix(brown, brown_light, smooth(-0.02, 0.055, p.y)), glow=0.1)
        skin.ball((s * 0.13, 0.095, 0.13), (0.12, 0.11, 0.16), 7, 4, lambda p, t, a: mix(brown, brown_light, t * 0.8), glow=0.08)

    def wing(s):
        """An upper and a lower lobe, like two petals of glass."""
        w = Part()
        at = Vector((s * 0.2, 0.84, -0.12))
        glass, rim = rgb(0xc4eeff), rgb(0xffffff)
        w.alpha = 0.72
        plain = Part()
        for path, wide in ((((0, 0, 0), (0.1, 0.03, -0.015), (0.25, 0.07, -0.028), (0.39, 0.095, -0.034), (0.48, 0.106, -0.033), (0.53, 0.11, -0.03)), (0.02, 0.085, 0.145, 0.138, 0.085, 0)),
                           (((0.02, -0.01, -0.05), (0.09, 0.0, -0.09), (0.18, 0.015, -0.155), (0.27, 0.02, -0.208), (0.33, 0.02, -0.24)), (0.02, 0.055, 0.09, 0.075, 0))):
            w.tube([at + Vector((s * x, y, z)) for x, y, z in path], wide, 10, lambda p, t, a: mix(glass, rim, 0.25 + 0.75 * max(smooth(0.6, 1, abs(math.cos(a))), smooth(0.7, 1, t))), glow=0.2, side=(0, 0, 1), flat=0.16)
            n = len(path)
            plain.tube([at + Vector((s * x, y, z)) for x, y, z in (path[0], path[n // 2 - 1], path[n - 3], path[n - 1])], [0, wide[n // 2 - 1], wide[n - 3], 0], 6, unseen, side=(0, 0, 1), flat=0.16)
        return (w, at), (plain, at)
    shadow = Part().ball(mid, (0.94, 0.94, 0.86), 14, 8, unseen)
    shadow.tube([(0, 0.5, -0.38), (0, 0.5, -0.44), (0, 0.505, -0.6)], [0, 0.055, 0], 4, unseen)
    for s in (-1, 1):
        shadow.tube([(s * 0.12, 0.8, 0.14), (s * 0.155, 0.95, 0.15), (s * 0.215, 1.05, 0.17)], [0, 0.024, 0], 3, unseen)
        shadow.ball((s * 0.222, 1.085, 0.175), (0.12, 0.12, 0.12), 5, 3, unseen)
        shadow.ball((s * 0.13, 0.095, 0.13), (0.12, 0.11, 0.16), 5, 3, unseen)
    (right, right_plain), (left, left_plain) = wing(-1), wing(1)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), wing_R=right, wing_L=left, wing_R_shadow=right_plain, wing_L_shadow=left_plain)


# ---------- Peekamole ----------
EARTH_DARK, EARTH, EARTH_LIGHT = rgb(0x46280f), rgb(0x7c4e28), rgb(0xae7640)


def daisy(part, at, size, petals=6):
    """A round daisy looking up and a little to the front."""
    start = len(part.v)
    for i in range(petals):
        a = i / petals * TAU
        d = Vector((math.sin(a), 0, math.cos(a)))
        part.tube([d * size * r + Vector((0, y * size, 0)) for r, y in ((0.2, 0), (0.62, 0.12), (1.0, 0.06))], [size * 0.1, size * 0.3, size * 0.13], 6, lambda p, t, k: mix(rgb(0xf2b8d4), rgb(0xfff8fc), smooth(0, 0.6, t)), glow=0.1, side=(d.z, 0, -d.x), flat=0.3)
        end = len(part.v)   # close the petal's round end
        part.f.append(tuple(range(end - 6, end)))
        a, b, c = (part.v[k] for k in part.f[-1][:3])
        if (b - a).cross(c - a).dot(d) < 0:
            part.f[-1] = tuple(reversed(part.f[-1]))
    part.ball((0, 0.1 * size, 0), (size * 0.72, size * 0.5, size * 0.72), 8, 4, lambda p, t, a: mix(rgb(0xf09a1c), rgb(0xffe25c), t), glow=0.2)
    part.move(start, Matrix.Rotation(0.42, 3, 'X'), at)


def sprig(part, base, height, size):
    """A stem with two leaves and a daisy on top."""
    x, y, z = base
    part.tube([(x, y, z), (x + 0.008, y + height * 0.5, z), (x, y + height, z)], [0.028, 0.022, 0.02], 5, lambda p, t, a: mix(LEAF_DARK, LEAF, t), glow=0.08)
    for s in (-1, 1):
        path = [Vector((x + s * r, y + h, z + 0.01)) for r, h in ((0.0, 0.02), (0.05, 0.075), (0.11, 0.095), (0.165, 0.075))]
        part.tube(path, [0, 0.042, 0.038, 0], 6, lambda p, t, a: mix(LEAF, LEAF_LIGHT, t), glow=0.1, side=(0, 0, 1), flat=0.4)
    daisy(part, (x, y + height, z), size)


def sprig_shadow(part, base, height, size):
    x, y, z = base
    part.tube([(x, y - 0.03, z), (x, y, z), (x, y + height, z)], [0, 0.03, 0], 3, unseen)
    for s in (-1, 1):
        part.tube([(x, y + 0.02, z), (x + s * 0.09, y + 0.09, z + 0.01), (x + s * 0.165, y + 0.075, z + 0.01)], [0, 0.045, 0], 3, unseen, side=(0, 0, 1))
    start = len(part.v)
    part.lathe([(0.0, -0.02), (size, 0.0), (0.0, 0.05)], 8, unseen, away=(0, 0, 0))
    part.move(start, Matrix.Rotation(0.42, 3, 'X'), (x, y + height, z))


def peekamole():
    deep, main, light = rgb(0x6c4028), rgb(0xac7850), rgb(0xcf9c70)
    cream, cream_dark, pink, pink_light = rgb(0xf8dcb8), rgb(0xd0a078), rgb(0xf08c8c), rgb(0xffc8bc)
    clay, clay_dark, clay_light = rgb(0xe07c4c), rgb(0xa84c2a), rgb(0xffb084)
    mid = Vector((0, 0.5, 0))

    def skin_color(y):
        return mix(mix(mix(deep, main, smooth(0.02, 0.4, y)), light, smooth(0.6, 0.8, y) * 0.4), deep, smooth(0.86, 0.96, y) * 0.6)   # darkest under the pot
    skin = Part()
    skin.lathe(outline([(0.0, 0.03), (0.21, 0.04), (0.38, 0.12), (0.47, 0.28), (0.475, 0.45), (0.43, 0.65), (0.35, 0.82), (0.26, 0.94), (0.2, 0.99)], 10), 24,
               lambda p, t, a: skin_color(p.y), glow=0.12, squash=(1, 0.94), away=mid)
    body = skin.surface()
    # a pale muzzle and tummy in one
    skin.patch(body, (0, 0.33, 0), (0, 0, 1), (0, 1, 0), (0.29, 0.22), 22, 4, lambda u, v, f: mix(mix(cream_dark, cream, smooth(-1, 0.1, v)), cream_dark, smooth(0.8, 1, f) * 0.6), glow=0.12, lift=0.006, puff=0.05, away=mid)
    muzzle = skin.surface()
    look = face(skin, skin_color, 0.685, 0.17, 0.92, drop=0.17, cheek=(0.3, 0.565), mid=mid, skin=muzzle, blush=rgb(0xff6e6e))
    skin.ball((0, 0.525, 0.475), (0.2, 0.145, 0.15), 12, 7, lambda p, t, a: mix(rgb(0xe8607c), rgb(0xffa8b8), smooth(-0.05, 0.06, p.y)), glow=0.16)
    skin.ball((-0.035, 0.565, 0.528), (0.05, 0.03, 0.03), 6, 4, lambda p, t, a: WHITE, glow=0.5)
    for s in (-1, 1):
        # broad digging paws with three blunt claws
        at = Vector((s * 0.43, 0.35, 0.27))
        skin.ball(at, (0.25, 0.22, 0.24), 10, 6, lambda p, t, a: mix(pink, pink_light, smooth(-0.08, 0.09, p.y)), glow=0.12)
        for k in (-1, 0, 1):
            root = at + Vector((k * 0.068, -0.02, 0.085 - 0.012 * abs(k)))
            skin.tube([root, root + Vector((k * 0.01, -0.012, 0.055)), root + Vector((k * 0.014, -0.05, 0.095))], [0.036, 0.031, 0], 5, lambda p, t, a: mix(rgb(0xe8c8a0), rgb(0xfffaf0), t), glow=0.1)
    skin.tube([(0, 0.2, -0.38), (0, 0.19, -0.49), (0, 0.24, -0.56)], [0.045, 0.04, 0], 6, lambda p, t, a: mix(pink, pink_light, t), glow=0.12)   # a stub of a tail
    # a flower pot for a hat
    at = Vector((0, 0.94, 0))
    pot = lambda p, t, a: mix(clay_dark, mix(clay, clay_light, smooth(0.14, 0.26, p.y)), smooth(-0.1, 0.1, p.y))
    cap = Part()
    cap.lathe([(0.2, -0.045), (0.31, -0.05), (0.335, -0.035), (0.34, 0.03), (0.322, 0.05), (0.285, 0.052), (0.27, 0.06), (0.25, 0.225), (0.232, 0.245), (0.2, 0.23)], 18, pot, glow=0.1, at=at, away=at + Vector((0, 0.1, 0)))
    cap.lathe([(0.21, 0.212), (0.12, 0.235), (0.0, 0.24)], 12, lambda p, t, a: mix(EARTH_DARK, EARTH, t), glow=0.06, at=at, away=at - Vector((0, 1, 0)))
    sprig(cap, at + Vector((0, 0.22, 0)), 0.235, 0.128)
    feet = {n: (foot((x, 0.07, 0.14), (0.27, 0.16, 0.34), pink, pink_light, 0.062, 12, 6), (x, 0.07, 0.14)) for n, x in (('foot_R', -0.24), ('foot_L', 0.24))}

    # the heap of earth while he tunnels: cracked, with clods, and his flower still peeking out
    mound = Part()

    def lumpy(p):
        a, r = math.atan2(p.x, p.z), math.hypot(p.x, p.z)
        k = 1 + 0.06 * math.sin(a * 5) + 0.05 * math.cos(a * 3 + 1)
        return (p.x * k, p.y * (1 + 0.1 * math.sin(a * 4 + r * 6)), p.z * k)
    mound.lathe([(0.6, 0.0), (0.53, 0.06), (0.46, 0.16), (0.37, 0.265), (0.24, 0.35), (0.1, 0.385), (0.0, 0.39)], 18, lambda p, t, a: mix(mix(EARTH_DARK, EARTH, smooth(0, 0.2, p.y)), EARTH_LIGHT, smooth(0.2, 0.4, p.y) * (1 if round(a / TAU * 18) % 3 else 0.2)), glow=0.08, bend=lumpy, away=(0, -0.2, 0))
    for i in range(8):
        a = i / 8 * TAU + 0.3 * (i % 2)
        r, size = 0.58 - 0.1 * (i % 3 == 0), 0.24 - 0.045 * (i % 3)
        mound.ball((math.sin(a) * r, 0.05, math.cos(a) * r), (size, size * 0.8, size), 7, 5, lambda p, t, k: mix(EARTH_DARK, EARTH_LIGHT, smooth(-0.06, 0.12, p.y) * 0.8), glow=0.06)
    sprig(mound, (0.0, 0.36, 0.0), 0.16, 0.128)
    shadow = Part().lathe([(0.0, 0.36), (0.42, 0.15), (0.475, 0.42), (0.42, 0.66), (0.27, 0.93), (0.0, 0.97)], 12, unseen, away=mid, squash=(1, 0.95))
    for s in (-1, 1):
        shadow.ball((s * 0.43, 0.34, 0.29), (0.26, 0.23, 0.28), 6, 4, unseen)
    plain = Part().lathe([(0.0, -0.05), (0.32, -0.045), (0.34, 0.03), (0.265, 0.07), (0.245, 0.24), (0.0, 0.245)], 11, unseen, at=at, away=at + Vector((0, 0.1, 0)))
    sprig_shadow(plain, at + Vector((0, 0.22, 0)), 0.235, 0.128)
    heap = Part().lathe([(0.0, 0.26), (0.62, 0.04), (0.47, 0.17), (0.25, 0.36), (0.0, 0.41)], 12, unseen, away=(0, 0.2, 0))
    sprig_shadow(heap, (0.0, 0.36, 0.0), 0.16, 0.128)
    parts = rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, at), cap_shadow=(plain, at), **feet)
    parts['mound'], parts['mound_shadow'] = (mound, 'root', (0, 0, 0)), (heap, 'root', (0, 0, 0))
    return parts


# ---------- thrown at you or left on the ground ----------
def snowball():
    ice, white = rgb(0x9cc4f0), rgb(0xffffff)
    ball = Part()
    ball.ball((0, 0, 0), (0.52, 0.52, 0.52), 14, 9, lambda p, t, a: mix(ice, white, smooth(-0.2, 0.08, p.y)), glow=0.3,
              bend=lambda p: p * (1 + 0.05 * math.sin(p.x * 21 + 1) * math.cos(p.y * 17) + 0.03 * math.sin(p.z * 23)))
    return ball


def thornball():
    """Bramblecap's thorn: a spiky green burr."""
    green, dark, tip = rgb(0x58b83c), rgb(0x2c7a34), rgb(0xf8ffc0)
    burr = Part()
    burr.ball((0, 0, 0), (0.25, 0.25, 0.25), 9, 6, lambda p, t, a: mix(dark, green, smooth(-0.1, 0.08, p.y)), glow=0.3)
    golden = math.pi * (3 - math.sqrt(5))
    for i in range(12):
        y = 1 - (i + 0.5) / 6
        r, a = math.sqrt(1 - y * y), i * golden
        d = Vector((math.cos(a) * r, y, math.sin(a) * r))
        burr.tube([d * 0.1, d * 0.16, d * 0.225], [0.048, 0.034, 0], 5, lambda p, t, k: mix(green, tip, smooth(0.2, 1, t)), glow=0.35)
    return burr


def snowwall():
    """Three heaped snowballs with ice at the foot, 3.3 wide."""
    ice, snow, white = rgb(0x8cb8ec), rgb(0xdcebfc), rgb(0xffffff)
    wall = Part()
    paint = lambda p, t, a: mix(mix(ice, snow, smooth(-0.8, -0.1, p.y)), white, smooth(0.1, 0.6, p.y))
    for x, y, w, h, d in ((-1, 0.68, 1.3, 1.56, 0.7), (1, 0.67, 1.3, 1.56, 0.7), (0, 0.72, 1.34, 1.6, 0.76)):
        wall.ball((x, y, 0), (w, h, d), 16, 10, paint, glow=0.08, bend=lambda p: (p.x, max(p.y, -0.69), p.z * (1 + 0.06 * math.sin(p.x * 9 + p.y * 7))))
    for x, z, h, lean in ((-1.42, 0.22, 0.46, -0.16), (-0.52, 0.34, 0.6, 0.06), (0.5, 0.36, 0.5, 0.1), (1.44, 0.2, 0.42, 0.16), (-0.5, -0.34, 0.5, -0.1), (0.54, -0.34, 0.56, 0.1)):
        wall.tube([(x, 0, z), (x + lean * 0.4, h * 0.45, z * 1.05), (x + lean, h, z * 1.1)], [0.13, 0.12, 0], 5, lambda p, t, a: mix(rgb(0x6cb0f0), rgb(0xe8faff), t), glow=0.2)
    return wall


def puddle():
    """Sticky goo, 1 in radius and nearly white: the game gives it a colour. Its rim is the edge that slows you."""
    goo = Part()
    wave = lambda p: (p.x * (1 + 0.022 * math.cos(math.atan2(p.x, p.z) * 9) * smooth(0.6, 1, math.hypot(p.x, p.z))), p.y, p.z * (1 + 0.022 * math.cos(math.atan2(p.x, p.z) * 9) * smooth(0.6, 1, math.hypot(p.x, p.z))))
    grey = lambda v: (v, v, v)
    goo.lathe([(1.0, 0.0), (0.975, 0.022), (0.92, 0.03), (0.83, 0.02), (0.0, 0.014)], 36, lambda p, t, a: grey((0.8, 1.0, 1.0, 0.74, 0.84)[round(t * 4)]), bend=wave, away=(0, -1, 0))
    top = goo.surface()
    for i, (x, z, r) in enumerate(((0.34, 0.3, 0.13), (-0.42, 0.42, 0.09), (-0.3, -0.38, 0.15), (0.5, -0.32, 0.08), (0.02, -0.06, 0.07), (0.1, 0.68, 0.07), (-0.68, -0.02, 0.07))):
        goo.patch(top, (x, 0, z), (0, 1, 0), (0, 0, 1), (r, r), 10, 2, lambda u, v, f: grey((1.0, 1.0, 0.72)[round(f * 2)]), glow=0.0, lift=0.004, puff=r * 0.35, away=(0, -1, 0))
        goo.patch(top, (x - r * 0.3, 0, z - r * 0.3), (0, 1, 0), (0, 0, 1), (r * 0.26, r * 0.2), 6, 1, lambda u, v, f: grey(1), glow=0.55, lift=0.006 + r * 0.33, away=(0, -1, 0))
    for a in (3.6, 0.7):   # light along the rim
        arc = [Vector((math.sin(a + k * 0.11) * 0.945, 0.032, math.cos(a + k * 0.11) * 0.945)) for k in range(7)]
        goo.tube(arc, [0, 0.016, 0.022, 0.024, 0.022, 0.016, 0], 4, lambda p, t, a: grey(1), glow=0.55, flat=0.4, side=(math.sin(a + 0.33), 0, math.cos(a + 0.33)))
    return goo


def blast():
    """The mark of a buried bomb, 1 in radius: a bright rim and wedges pointing at the middle. The game gives it a colour."""
    mark = Part()
    grey = lambda v: (v, v, v)
    hot = rgb(0xffee70)
    mark.alpha = 0.95
    mark.lathe([(0.99, 0.004), (0.0, 0.006)], 36, lambda p, t, a: grey(0.9), away=(0, -1, 0))
    mark.alpha = 0.999
    mark.lathe([(1.0, 0.0), (0.985, 0.022), (0.93, 0.022), (0.915, 0.006)], 36, lambda p, t, a: hot, glow=0.34, away=(0, -1, 0))
    for i in range(8):
        a = i / 8 * TAU
        turn = Matrix.Rotation(a, 3, 'Y')
        mark.poly([turn @ Vector(p) for p in ((-0.17, 0.014, 0.82), (0.17, 0.014, 0.82), (0.0, 0.014, 0.46))], (0, 1, 0), lambda p: hot, glow=0.28)
    mark.lathe([(0.26, 0.012), (0.24, 0.03), (0.0, 0.05)], 16, lambda p, t, a: mix(grey(0.9), hot, t), glow=0.4, away=(0, -1, 0))
    return mark


def warnmark():
    """One dash of the red ring under a stomp; 28 of them make the ring. Longest across x."""
    red, bright = rgb(0xb81808), rgb(0xff4422)
    dash = Part()
    n = 10
    ring = lambda w, d, y: [(math.copysign(abs(math.cos(k / n * TAU)) ** 0.5, math.cos(k / n * TAU)) * w, y, math.copysign(abs(math.sin(k / n * TAU)) ** 0.7, math.sin(k / n * TAU)) * d) for k in range(n)]
    low, high = [[dash._vert(p, c, 0.3, None) for p in ring(*size)] for size, c in (((0.4, 0.17, -0.04), red), ((0.375, 0.145, 0.045), bright))]
    dash._faces([(low[k], low[(k + 1) % n], high[(k + 1) % n], high[k]) for k in range(n)] + [tuple(high)], (0, -1, 0))
    return dash


for i, make in enumerate((jelly, slime, kingslime, puffbee, peekamole)):
    save_monster(make.__name__, make(), 12.4 + i * 2, slim=True)

pieces = (snowball, thornball, snowwall, puddle, blast, warnmark)
made = build('hazards', {'root': (None, None, (0, 0, 0)), **{make.__name__: (make(), 'root', (0, 0, 0)) for make in pieces}}, (24, 0, 0), slim=True)
path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'hazards.glb'))
export(made, path)
for i, make in enumerate(pieces):   # side by side in Blender, all at the middle in the file
    made[make.__name__].location.x = i * 2.5
print('hazards', triangles(made), os.path.getsize(path), 'bytes')
