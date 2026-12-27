"""Grandpa Tick-Tock and Madame Mirage, and what their fights show: the sweeping hands, the chime rings and the mirror's shine.
The grumpy twins come from the same files, and so do Mirage's clones: they must never look different from her.
The pieces called `shadow` and `cap_shadow` are simple shapes that throw the shadow; Mirage throws none."""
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


def facing(part, at, profile, seg, paint, glow=0.12, squash=(1, 1), back=False, tint=None):
    """A lathe that looks to the front (or back) instead of up. profile: (radius, depth). paint(x, y, share) with y upwards from the middle."""
    start, s = len(part.v), -1 if back else 1
    part.lathe([(r, d) for r, d in profile], seg, lambda p, t, a: paint(p.x, -p.z * s, t), glow=glow, tint=tint, squash=squash, away=(0, -1, 0))
    return part.move(start, Matrix.Rotation(s * math.pi / 2, 3, 'X'), at)


def shape(part, at, points, out, paint, glow=0.16, tint=None, up=UP, puff=0.2):
    """A plump flat shape seen from `out`: a middle and the (x, y) points round it. paint(share from the middle)."""
    out = Vector(out).normalized()
    side = Vector(up).cross(out).normalized()
    top, at = out.cross(side), Vector(at)
    size = max(math.hypot(x, y) for x, y in points)
    ids = [part._vert(at + out * size * puff, paint(0), glow, tint)]
    ids += [part._vert(at + side * x + top * y, paint(math.hypot(x, y) / size), glow, tint) for x, y in points]
    n = len(points)
    part._faces([(ids[0], ids[1 + k], ids[1 + (k + 1) % n]) for k in range(n)], at - out)


def star(size, points=5, waist=0.5):
    return [(math.sin(k / points * math.pi) * r, math.cos(k / points * math.pi) * r) for k in range(points * 2) for r in [size * (waist if k % 2 else 1)]]


def heart(size, count=14):
    spots = []
    for k in range(count):
        a = (k + 0.5) / count * TAU
        spots.append((math.sin(a) ** 3 * size, (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16 * size))
    return spots


def curl(part, at, radius, start, turns, thick, paint, steps=16, seg=5):
    """A gold scroll in the plane of the frame. start: angle of its outer end; turns < 0 winds the other way."""
    path = []
    for k in range(steps):
        t = k / (steps - 1)
        a, r = start + turns * TAU * t, radius * (1 - 0.72 * t)
        path.append(Vector(at) + Vector((math.cos(a) * r, math.sin(a) * r, 0.02 * t)))
    part.tube(path, [thick * (1 - 0.35 * k / (steps - 1)) for k in range(steps - 1)] + [0], seg, paint, glow=0.2, side=FRONT)
    part.ball(path[-1], (thick * 2.6, thick * 2.6, thick * 2.6), 6, 4, paint, glow=0.2)


# ---------- Grandpa Tick-Tock ----------
def ticktock():
    dark, main, light = rgb(0x5a2a1c), rgb(0x9c5a32), rgb(0xd08c50)
    wood = lambda lo, hi: lambda y: mix(mix(dark, main, smooth(lo, (lo + hi) / 2, y)), light, smooth((lo + hi) / 2, hi, y) * 0.75)
    trunk, case = wood(0.0, 0.95), wood(0.8, 1.85)
    mid, dial = Vector((0, 0.5, 0)), Vector((0, 1.3, 0))
    skin = Part()

    def boxy(p):   # a rounded square outline
        r = math.hypot(p.x, p.z / 0.78)
        if r < 1e-6:
            return p
        k = (abs(p.x / r) ** 3 + abs(p.z / 0.78 / r) ** 3) ** (-1 / 3)
        return (p.x * k, p.y, p.z * k)
    # the belly case on its plinth
    rows = [(0.0, 0.1), (0.36, 0.1), (0.425, 0.13), (0.43, 0.185), (0.4, 0.215), (0.455, 0.32), (0.465, 0.52), (0.45, 0.7), (0.4, 0.84), (0.3, 0.95)]
    skin.lathe(rows, 28, lambda p, t, a: mix(dark, main, smooth(0.08, 0.2, p.y) * 0.9) if t < 0.4 else mix(trunk(p.y), dark, smooth(0.28, 0.2, p.y) * 0.6), glow=0.12, squash=(1, 0.78), away=mid, bend=boxy)
    hull = skin.surface()
    # panels on its sides and back
    for s in (-1, 1):
        skin.patch(hull, (0, 0.5, 0), (s, 0, 0), UP, (0.2, 0.26), 16, 2, lambda u, v, f: metal(-1, 1)(Vector((0, v, 0))), glow=0.16, lift=0.012, away=mid)
        skin.patch(hull, (0, 0.5, 0), (s, 0, 0), UP, (0.17, 0.23), 16, 2, lambda u, v, f: mix(dark, trunk(0.5 + v * 0.3), 0.55 + 0.3 * smooth(0.4, -0.8, v)), glow=0.1, lift=0.026, away=mid)
    skin.patch(hull, (0, 0.5, 0), BACK, UP, (0.29, 0.29), 20, 2, lambda u, v, f: metal(-1, 1)(Vector((0, v, 0))), glow=0.16, lift=0.012, away=mid)
    skin.patch(hull, (0, 0.5, 0), BACK, UP, (0.25, 0.25), 20, 2, lambda u, v, f: mix(dark, trunk(0.5 + v * 0.3), 0.55 + 0.3 * smooth(0.4, -0.8, v)), glow=0.1, lift=0.026, away=mid)
    shape(skin, (0, 0.5, -0.39), star(0.15), BACK, lambda f: mix(GOLD_LIGHT, GOLD, f))

    # the window: a night sky the pendulum swings through, in a gold ring
    window = Vector((0, 0.5, 0))
    night, dusk = rgb(0x2a2050), rgb(0x5a5ab0)
    facing(skin, window, [(0.32, 0.375), (0.2, 0.379), (0.0, 0.38)], 24, lambda x, y, t: mix(mix(dusk, night, smooth(-0.3, 0.15, y)), rgb(0x18102c), smooth(0.1, 0.32, y) * 0.7), glow=0.2)
    facing(skin, window, [(0.4, 0.34), (0.405, 0.4), (0.365, 0.445), (0.315, 0.43), (0.3, 0.375)], 28, lambda x, y, t: metal(-0.4, 0.4)(Vector((0, y if t < 0.6 else -y, 0))), glow=0.18)
    for x, y, r in ((-0.17, 0.09, 0.028), (0.15, 0.13, 0.022), (0.2, -0.05, 0.018), (-0.2, -0.08, 0.016)):
        shape(skin, window + Vector((x, y, 0.383)), star(r, 4, 0.4), FRONT, flat(rgb(0xfff0a8)), 0.5, puff=0.1)
    # a gold collar between belly and head
    skin.lathe([(0.3, 0.83), (0.4, 0.845), (0.425, 0.885), (0.39, 0.93), (0.28, 0.94)], 22, metal(0.83, 0.94), glow=0.18, squash=(1, 0.8), away=(0, 0.88, 0))

    # the big round head: a wooden drum with a gold rim round the dial
    facing(skin, dial, [(0.0, -0.45), (0.26, -0.425), (0.45, -0.33), (0.565, -0.16), (0.6, 0.04), (0.575, 0.22), (0.5, 0.36)], 30, lambda x, y, t: mix(case(y + 1.3), dark, smooth(0.86, 1, t) * 0.5), glow=0.12, squash=(1.01, 0.85))
    back = Part()
    facing(back, dial, [(0.0, -0.45), (0.26, -0.425), (0.45, -0.33), (0.565, -0.16)], 30, lambda x, y, t: WHITE, squash=(1.01, 0.85))
    back = back.surface()
    skin.patch(back, dial, BACK, UP, (0.25, 0.22), 18, 1, lambda u, v, f: metal(-1, 1)(Vector((0, v, 0))), glow=0.16, lift=0.012, away=dial)
    skin.patch(back, dial, BACK, UP, (0.215, 0.185), 18, 2, lambda u, v, f: mix(dark, case(1.3 + v * 0.4), 0.6 + 0.3 * smooth(0.4, -0.8, v)), glow=0.1, lift=0.026, away=dial)
    shape(skin, dial + Vector((0, -0.005, -0.47)), heart(0.1), BACK, lambda f: mix(rgb(0xff9478), rgb(0xe04840), f), 0.16)
    facing(skin, dial, [(0.475, 0.33), (0.512, 0.4), (0.5, 0.465), (0.455, 0.49), (0.42, 0.465), (0.41, 0.425)], 36, lambda x, y, t: metal(-0.5, 0.5)(Vector((0, y if t < 0.7 else -y, 0))), glow=0.18)
    paper = lambda r: mix(mix(rgb(0xfffaec), rgb(0xfff0d0), smooth(0.1, 0.34, r)), rgb(0xd8a878), smooth(0.35, 0.44, r) * 0.8)
    facing(skin, dial, [(0.418, 0.425), (0.37, 0.427), (0.3, 0.428), (0.0, 0.43)], 32, lambda x, y, t: mix(paper(math.hypot(x, y)), rgb(0xe8c090), smooth(0.24, 0.4, y) * 0.35), glow=0.1)
    ink = rgb(0x3a2a4a)
    for k in range(12):
        a = k / 12 * TAU
        r, w, h = (0.355, 0.026, 0.04) if k % 3 == 0 else (0.365, 0.012, 0.026)
        out, across = Vector((math.sin(a), math.cos(a), 0)), Vector((math.cos(a), -math.sin(a), 0))
        spot = dial + out * r + Vector((0, 0, 0.436))
        skin.poly([spot + out * h, spot + across * w, spot - out * h, spot - across * w] if k % 3 == 0 else [spot + out * h + across * w, spot - out * h + across * w, spot - out * h - across * w, spot + out * h - across * w],
                  FRONT, rgb(0xd8383c) if k % 3 == 0 else ink, 0.1, tint=0)
    # the face floats a little in front, so that the clock hands turn between it and the dial
    plate = Part().poly([(-1, 0.6, 0.472), (1, 0.6, 0.472), (1, 2, 0.472), (-1, 2, 0.472)], FRONT, WHITE).surface()
    look = face(Part(), lambda y: CREAM, 1.435, 0.15, 0.95, drop=0.11, cheek=(0.2, 1.3), mid=dial, skin=plate)
    paint_on = Part().poly([(-1, 0.6, 0.43), (1, 0.6, 0.43), (1, 2, 0.43), (-1, 2, 0.43)], FRONT, WHITE).surface()
    for s in (-1, 1):
        skin.patch(paint_on, (s * 0.236, 1.283, 0), FRONT, UP, (0.07, 0.048), 14, 2, lambda u, v, f: mix(rgb(0xff8fa8), paper(0.27), smooth(0.35, 1, f)), glow=lambda u, v, f: 0.3 - 0.2 * f, lift=0.004, away=dial)

    # the cuckoo's house, with a red roof
    house = Vector((0, 1.95, 0))
    plank = lambda p, n: mix(dark, main, 0.5 + 1.6 * p.y) if n.y < 0.5 else light
    skin.box(house, (0.44, 0.36, 0.32), plank, bevel=0.02, glow=0.12, skip=('-y', '+y'))
    for x in (-0.2, 0.2):
        skin.box((x, 1.95, 0.155), (0.06, 0.34, 0.05), lambda p, n: mix(main, light, 0.4 + 1.5 * p.y), glow=0.12, skip=('-y', '+y', '-z'))
    skin.poly([(-0.128, 1.845, 0.168), (0.128, 1.845, 0.168), (0.128, 2.075, 0.168), (-0.128, 2.075, 0.168)], FRONT, lambda p: mix(rgb(0x4a2c50), rgb(0x1c1028), smooth(1.85, 2.05, p.y)), 0.06)
    gable = [(-0.33, 2.075), (-0.2, 2.12), (-0.09, 2.21), (0.0, 2.285), (0.09, 2.21), (0.2, 2.12), (0.33, 2.075)]
    red, red_dark, red_light = rgb(0xdc3c3c), rgb(0x8c1c30), rgb(0xff8068)
    depths = (-0.25, -0.13, 0.0, 0.13, 0.25)
    for (x0, y0), (x1, y1) in zip(gable, gable[1:]):
        n = Vector((y0 - y1, x1 - x0, 0))
        for i, (z0, z1) in enumerate(zip(depths, depths[1:])):   # rows of tiles, each other one lighter
            c = mix(red, red_light, 0.35 if (i + (1 if x0 >= 0 else 0)) % 2 else 0.05)
            skin.poly([(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)], n, lambda p: mix(mix(red_dark, c, smooth(2.04, 2.16, p.y)), red_light, smooth(2.22, 2.29, p.y) * 0.6), 0.14)
    for z, out in ((0.25, FRONT), (-0.25, BACK)):   # the gable ends: a pale edge under the tiles, wood inside
        for (x0, y0), (x1, y1) in zip(gable, gable[1:]):
            skin.poly([(x0, y0, z), (x1, y1, z), (x1 * 0.86, y1 - 0.05, z), (x0 * 0.86, y0 - 0.05, z)], out, lambda p: mix(GOLD, GOLD_LIGHT, smooth(2.05, 2.25, p.y)), 0.16)
        shape(skin, (0, 2.12, z * 0.94), [(x * 0.98, y - 2.125) for x, y in gable], out, lambda f: mix(main, dark, 0.3 + 0.2 * f), 0.12, puff=0)
    skin.poly([(-0.33, 2.072, -0.25), (0.33, 2.072, -0.25), (0.33, 2.072, 0.25), (-0.33, 2.072, 0.25)], (0, -1, 0), dark, 0.1)
    shape(skin, (0, 2.165, 0.238), heart(0.042, 10), FRONT, lambda f: mix(red_light, red, f), 0.2)

    # the crown: a gold band round the top of the case, its points tipped with balls
    top, crown = Vector((0, 1.76, 0)), Part()
    n, bands = 16, []
    spot = lambda a, k, y: Vector((math.sin(a) * 0.475 * k, y + 0.045 * math.cos(a) ** 2, math.cos(a) * 0.335 * k))
    for lift in (0, 1):
        for k, low in ((1.0, 1), (0.9, 0)):
            bands.append([crown._vert(spot(i / n * TAU, k * (1 + 0.1 * lift), (1.575 if not lift else 1.93 if i % 2 == 0 and i else 1.735)), mix(GOLD_DARK, GOLD_LIGHT if low else GOLD, 0.25 + 0.6 * lift * (1 if i % 2 == 0 else 0.6)), 0.2, None) for i in range(n)])
    outer0, inner0, outer1, inner1 = bands
    for i in range(n):
        j = (i + 1) % n
        for quad, away in (((outer0[i], outer0[j], outer1[j], outer1[i]), Vector((0, 1.7, 0))), ((outer1[i], outer1[j], inner1[j], inner1[i]), Vector((0, 1.2, 0)))):
            crown._faces([quad], away)
        f = (inner0[i], inner0[j], inner1[j], inner1[i])
        a, b, c = (crown.v[q] for q in f[:3])
        inward = (Vector((0, 1.7, 0)) - a)
        crown.f.append(f if (b - a).cross(c - a).dot(inward) > 0 else tuple(reversed(f)))
        if i % 2 == 0 and i:   # none in front of the cuckoo's door
            crown.ball(crown.v[outer1[i]] + Vector((0, 0.02, 0)), (0.085, 0.085, 0.085), 6, 4, (lambda p, t, a: mix(red_dark, mix(red, red_light, 0.5), smooth(-0.04, 0.03, p.y))) if i % 4 == 0 else metal(-0.04, 0.04), glow=0.2)

    # what the game moves
    hour_at, min_at = dial + Vector((0, 0, 0.44)), dial + Vector((0, 0, 0.453))
    blade = lambda w, length, tip: [(0, -0.05), (w * 0.7, -0.035), (w * 0.55, length * 0.45), (tip, length * 0.66), (0, length), (-tip, length * 0.66), (-w * 0.55, length * 0.45), (-w * 0.7, -0.035)]

    def hand(at, points, turn, color):
        part = Part()
        c, s = math.cos(turn), math.sin(turn)
        points = [(x * c - y * s, x * s + y * c) for x, y in points]
        shape(part, at, points, FRONT, flat(color), 0.1, tint=0, puff=0.0)
        return part
    hour = hand(hour_at, blade(0.045, 0.2, 0.045), -2.1, rgb(0x4a3468))   # it starts at about four o'clock
    minute = hand(min_at, blade(0.034, 0.315, 0.032), 0, ink)
    minute.ball(min_at + Vector((0, 0, 0.012)), (0.085, 0.085, 0.07), 10, 4, metal(-0.04, 0.03), glow=0.24)   # the gold button in the middle, his nose
    pend_at = Vector((0, 0.74, 0.402))
    pend = Part()
    pend.box(pend_at + Vector((0, -0.13, 0)), (0.03, 0.28, 0.012), lambda p, n: mix(GOLD, GOLD_LIGHT, 0.5), glow=0.2, skip=('-z', '+y', '-y'))
    facing(pend, pend_at + Vector((0, -0.32, 0)), [(0.105, 0.0), (0.1, 0.014), (0.06, 0.024), (0.0, 0.028)], 16, lambda x, y, t: metal(-0.1, 0.1)(Vector((0, y, 0))), glow=0.24)
    shape(pend, pend_at + Vector((0, -0.32, 0.027)), star(0.055), FRONT, flat(rgb(0xe04840)), 0.2, puff=0.12)
    door_at = Vector((-0.13, 1.96, 0.18))
    door = Part().box(door_at + Vector((0.13, 0, 0)), (0.262, 0.236, 0.03), lambda p, n: mix(main, light, 0.45 + 2 * p.y), bevel=0.008, glow=0.14)
    shape(door, door_at + Vector((0.13, 0.015, 0.016)), heart(0.055, 12), FRONT, lambda f: mix(red_light, red, f), 0.2)
    door.ball(door_at + Vector((0.225, -0.02, 0.022)), (0.045, 0.045, 0.035), 6, 4, metal(-0.02, 0.02), glow=0.24)
    bird_at = Vector((0, 1.9, 0.12))
    bird = Part()
    yellow = lambda p, t, a: mix(rgb(0xe89018), rgb(0xffe050), smooth(-0.09, 0.03, p.y))
    c = bird_at + Vector((0, 0.06, 0))
    bird.ball(c, (0.21, 0.2, 0.2), 12, 7, yellow, glow=0.25)
    plume = bird.surface()
    for s in (-1, 1):
        bird.patch(plume, c, (s * 0.5, 0.3, 0.8), (0, 1, 0.01), (0.021, 0.026), 8, 1, lambda u, v, f: INK, lift=0.006, puff=0.005, tint=0, away=c)
        bird.tube([c + Vector((s * 0.085, 0.02, 0)), c + Vector((s * 0.14, 0.0, -0.02)), c + Vector((s * 0.17, 0.035, -0.05))], [0.045, 0.04, 0], 5, yellow, glow=0.22, side=UP, flat=0.5)
    bird.tube([c + Vector((0, 0.0, 0.08)), c + Vector((0, 0.0, 0.185))], [0.042, 0], 6, lambda p, t, a: mix(rgb(0xf06c1c), rgb(0xffa040), t), glow=0.25)
    bird.tube([c + Vector((0, 0.085, 0)), c + Vector((0, 0.135, -0.03))], [0.028, 0], 5, yellow, glow=0.22)
    # painted light on the window's glass
    glass = Part()
    glass.alpha = 0.16
    facing(glass, window, [(0.312, 0.435), (0.2, 0.452), (0.0, 0.458)], 20, lambda x, y, t: rgb(0xcfeeff), glow=0.25)
    pane = glass.surface()
    glass.alpha = 0.9
    for x, y, size, turn in ((-0.13, 0.14, (0.1, 0.035), 0.75), (-0.215, 0.03, (0.028, 0.02), 1.2), (0.16, -0.16, (0.06, 0.018), 0.75)):
        glass.patch(pane, window + Vector((x, y, 0)), FRONT, UP, size, 10, 2, lambda u, v, f: WHITE, glow=0.4, lift=0.005, turn=turn, away=window, alpha=lambda f: 0.75 * (1 - smooth(0.55, 1, f)))

    limbs = {}
    for s, name in ((-1, 'arm_R'), (1, 'arm_L')):
        at = Vector((s * 0.58, 0.85, 0.05))
        limb = Part()
        go = lambda x, y, z: at + Vector((s * x, y, z))
        limb.tube([go(-0.165, 0.02, -0.02), go(-0.09, 0.015, -0.01), go(-0.01, -0.03, 0)], [0.05, 0.065, 0.06], 8, lambda p, t, a: case(1.3 + (p.y - 0.85) * 3), glow=0.12, side=FRONT)
        limb.tube([go(-0.03, -0.025, 0), go(0.0, -0.045, 0)], [0.082, 0.082], 9, metal(0.75, 0.9), glow=0.2, side=FRONT)
        glove = lambda p, t, a: mix(rgb(0xb8a8d0), rgb(0xfffaf2), smooth(-0.1, 0.03, p.y))
        limb.ball(go(0.055, -0.095, 0.0), (0.2, 0.2, 0.2), 10, 6, glove, glow=0.08)
        limb.ball(go(-0.005, -0.13, 0.085), (0.09, 0.09, 0.09), 6, 4, glove, glow=0.08)   # thumb
        limbs[name] = (limb, at)
    feet = {n: (foot((x, 0.09, 0.19), (0.35, 0.2, 0.46), rgb(0x54241c), rgb(0xcc8a50), 0.084, 12, 6), (x, 0.09, 0.19)) for n, x in (('foot_R', -0.28), ('foot_L', 0.28))}
    shadow = Part().lathe([(0.0, 0.15), (0.4, 0.16), (0.46, 0.5), (0.38, 0.9), (0.0, 0.95)], 10, unseen, away=mid, squash=(1, 0.8))
    shadow.ball(dial, (1.18, 1.0, 0.86), 12, 6, unseen)
    shadow.box((0, 1.96, 0), (0.42, 0.34, 0.3), WHITE, skip=('-y',))
    for s in (-1, 1):
        shadow.ball((s * 0.55, 0.8, 0.04), (0.36, 0.2, 0.2), 6, 4, unseen)   # the arms
    ridge = [(-0.32, 2.07), (0.0, 2.28), (0.32, 2.07)]
    for z, out in ((0.24, FRONT), (-0.24, BACK)):
        shadow.poly([(x, y, z) for x, y in ridge], out, WHITE)
    for (x0, y0), (x1, y1) in zip(ridge, ridge[1:] + ridge[:1]):
        shadow.poly([(x0, y0, -0.24), (x1, y1, -0.24), (x1, y1, 0.24), (x0, y0, 0.24)], (y0 - y1, x1 - x0, 0), WHITE)
    points = Part()
    for i in range(2, n, 2):
        a = i / n * TAU
        points.lathe([(0.0, -0.18), (0.06, -0.16), (0.0, 0.2)], 4, unseen, at=spot(a, 1.05, 1.76), away=spot(a, 1.05, 1.76))
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(crown, top), cap_shadow=(points, top), hour=(hour, hour_at), min=(minute, min_at),
               pend=(pend, pend_at), door=(door, door_at), bird=(bird, bird_at), glass=(glass, (0, 0, 0)), **limbs, **feet)


# ---------- Madame Mirage ----------
AX, AY, MIDDLE = 0.8, 1.0, Vector((0, 1.15, 0))


def mirage():
    pink, pink_dark, pink_light = rgb(0xff7fb0), rgb(0xc03c80), rgb(0xffc0dc)
    dark, main, light = rgb(0x5c3420), rgb(0xa8703c), rgb(0xd8a468)
    skin = Part()
    ring = lambda a, d: Vector((math.sin(a) * (AX + d), math.cos(a) * (AY + d), 0))

    # the glass: a pale sky with slanting light, bluer towards the frame
    deep, sky, pale = rgb(0x98a8ec), rgb(0xd4e0ff), rgb(0xf2f7ff)

    def silver(x, y, t=0):
        r = math.hypot(x / AX, y / AY)
        return mix(mix(rgb(0xbcc6ff), sky, smooth(-0.9, 0.5, y)), deep, smooth(0.72, 1.0, r) * (0.75 if y > 0 else 0.5))
    facing(skin, MIDDLE, [(0.99, 0.055), (0.92, 0.085), (0.82, 0.103), (0.7, 0.117), (0.56, 0.128), (0.4, 0.137), (0.2, 0.143), (0.0, 0.145)], 40, silver, glow=0.24, squash=(AX, AY))
    pane = skin.surface()
    slope = Vector((0.75, 0.66, 0)).normalized()
    along = Vector((-slope.y, slope.x, 0))
    for lo, hi, strong in ((0.2, 0.5, 0.55), (0.57, 0.64, 0.6), (-0.42, -0.27, 0.4)):   # light falling across the glass
        sides = []
        for u in (lo, hi):
            a, b, c = (along.x / AX) ** 2 + (along.y / AY) ** 2, 2 * u * (slope.x * along.x / AX ** 2 + slope.y * along.y / AY ** 2), u * u * ((slope.x / AX) ** 2 + (slope.y / AY) ** 2) - 0.95 ** 2
            root, row = math.sqrt(b * b - 4 * a * c), []
            for k in range(15):   # from edge to edge of the oval
                p = slope * u + along * ((-b - root) / (2 * a) + root / a * k / 14)
                hit = pane.ray_cast(MIDDLE + p + Vector((0, 0, 3)), Vector((0, 0, -1)))[0]
                row.append(skin._vert(hit + Vector((0, 0, 0.004)), mix(silver(p.x, p.y), pale, strong), 0.24, None))
            sides.append(row)
        skin._faces([(sides[0][k], sides[0][k + 1], sides[1][k + 1], sides[1][k]) for k in range(14)], (0, 1, -5))
    look = face(skin, lambda y: silver(0.35, y - 1.15), 1.12, 0.245, 1.25, drop=0.02, cheek=(0.4, 0.97), mid=MIDDLE, skin=pane)
    for points, w in (([(-0.6, 1.42), (-0.52, 1.66), (-0.36, 1.86)], 0.1), ([(-0.44, 1.4), (-0.39, 1.53), (-0.31, 1.64)], 0.055), ([(0.46, 0.5), (0.55, 0.62), (0.61, 0.76)], 0.05)):
        skin.stroke(pane, points, w, WHITE, 8, glow=0.3, tint=0, lift=0.006, away=MIDDLE, taper=0.25)

    # the wooden back, with a heart
    boards = lambda x, y, t: mix(mix(dark, main, smooth(-1.0, 0.3, y)), light, smooth(0.3, 1.0, y) * 0.5 + (0.12 if int((x + 2) * 5) % 2 else 0))
    facing(skin, MIDDLE, [(1.0, 0.1), (0.88, 0.145), (0.5, 0.158), (0.0, 0.16)], 36, boards, glow=0.1, squash=(AX, AY), back=True)
    shape(skin, MIDDLE + Vector((0, 0.06, -0.158)), heart(0.33, 32), BACK, lambda f: mix(rgb(0xffa8cc), pink, smooth(0.2, 1, f)), 0.12, puff=0.09)
    for y in (0.62, -0.58):
        shape(skin, MIDDLE + Vector((0, y, -0.158)), star(0.1), BACK, lambda f: mix(GOLD_LIGHT, GOLD, f), 0.16)

    # the frame: a rounded gold rim with a ring of beads
    n, rows = 44, []
    for d, z in ((-0.04, 0.05), (-0.042, 0.12), (-0.012, 0.145), (0.022, 0.115), (0.05, 0.02), (0.045, -0.08), (-0.02, -0.125)):
        row = []
        for k in range(n):
            a = k / n * TAU
            up = math.cos(a) * (-1 if d < 0 else 1)   # the inner edge catches light at the bottom
            tone = mix(mix(GOLD_DARK, GOLD, smooth(-1.1, 0.1, up)), GOLD_LIGHT, smooth(0.2, 1.0, up) * 0.6 + (0.35 if z > 0.14 else 0))
            row.append(skin._vert(MIDDLE + ring(a, d) + Vector((0, 0, z)), tone, 0.18, None))
        rows.append(row)
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for k in range(n):
            m = (k + 1) % n
            skin._faces([(a[k], a[m], b[m], b[k])], MIDDLE + ring((k + 0.5) / n * TAU, 0.0))
    for k in range(24):
        a, big = k / 24 * TAU, k % 2 == 0
        size, at = 0.22 if big else 0.18, MIDDLE + ring(a, 0.05) + Vector((0, 0, 0.05))
        if k in (4, 8, 16, 20):   # rose gems among the gold
            skin.ball(at + Vector((0, 0, 0.02)), (0.24, 0.24, 0.24), 9, 6, lambda p, t, a: mix(mix(pink_dark, pink, smooth(-0.1, 0.0, p.y)), pink_light, smooth(0.03, 0.1, p.y)), glow=0.2)
        else:
            skin.ball(at, (size, size, size), 8, 5, metal(-size / 2, size / 2), glow=0.2)
    # curly scrolls
    gild = lambda p, t, a: mix(GOLD_DARK, GOLD_LIGHT, 0.5 + 0.45 * math.sin(a + 0.6))
    for s in (-1, 1):
        flip = (lambda a: a) if s > 0 else (lambda a: math.pi - a)
        for x, y, r, start, turns in ((1.02, 0.62, 0.21, 3.7, -1.25), (1.1, 0.27, 0.16, 2.4, 1.25), (0.4, 1.16, 0.185, 3.9, -1.25), (0.8, -0.77, 0.175, 2.0, -1.25)):
            curl(skin, MIDDLE + Vector((s * x, y, 0.02)), r, flip(start), turns * s, 0.042, gild)
        skin.tube([(s * 0.3, 0.3, 0.0), (s * 0.31, 0.2, 0.02), (s * 0.3, 0.1, 0.03)], [0.07, 0.055, 0.065], 7, gild, glow=0.18)   # little legs

    # a big pink bow
    at, bow = Vector((0, 2.25, 0.02)), Part()
    silk = lambda p, t, a: mix(mix(pink_dark, pink, smooth(2.12, 2.3, p.y)), pink_light, smooth(2.34, 2.48, p.y) * 0.7)
    for s in (-1, 1):
        go = lambda x, y, z=0.0: at + Vector((s * x, y, z))
        bow.tube([go(0.02, 0.04, 0.02), go(0.12, 0.085, 0.02), go(0.26, 0.135, 0.01), go(0.36, 0.13, 0), go(0.41, 0.1, 0)], [0.045, 0.1, 0.15, 0.125, 0], 10, silk, glow=0.14, side=(0.35 * -s, 1, 0), flat=0.55)
        bow.tube([go(0.12, 0.085, 0.075), go(0.26, 0.13, 0.095), go(0.35, 0.125, 0.06)], [0.02, 0.055, 0.0], 7, flat(pink_dark), glow=0.1, side=(0.35 * -s, 1, 0), flat=0.25)   # the hollow of the loop
        bow.tube([go(0.02, 0.02, 0.05), go(0.1, -0.06, 0.1), go(0.17, -0.17, 0.14)], [0.04, 0.055, 0.075], 7, silk, glow=0.14, side=(1, 0.4 * s, 0), flat=0.3)
        bow.poly([go(0.105, -0.15, 0.145), go(0.235, -0.2, 0.145), go(0.15, -0.135, 0.16)], FRONT, pink_dark, 0.1)
    bow.ball(at + Vector((0, 0.045, 0.06)), (0.17, 0.18, 0.16), 10, 6, lambda p, t, a: mix(rgb(0xc82c6c), rgb(0xff6ca4), smooth(-0.08, 0.06, p.y)), glow=0.16)

    limbs = {}
    for s, name in ((-1, 'arm_R'), (1, 'arm_L')):   # white gloves with frilled cuffs
        shoulder, limb = Vector((s * (AX + 0.16), 0.78, 0.08)), Part()
        go = lambda x, y, z: shoulder + Vector((s * x, y, z))
        limb.tube([go(-0.13, 0.03, -0.04), go(-0.07, 0.02, -0.02), go(0.0, -0.01, 0)], [0.05, 0.062, 0.06], 7, lambda p, t, a: mix(pink_dark, pink, smooth(0.72, 0.84, p.y)), glow=0.14, side=FRONT)
        limb.tube([go(-0.03, 0.005, -0.01), go(0.0, -0.015, 0), go(0.02, -0.03, 0)], [0.07, 0.108, 0.07], 10, lambda p, t, a: mix(pink, pink_light, 0.8 if round(a / TAU * 10) % 2 else 0.2), glow=0.14, side=FRONT)
        glove = lambda p, t, a: mix(rgb(0xb4acdc), rgb(0xfffcff), smooth(-0.11, 0.03, p.y))
        limb.ball(go(0.075, -0.09, 0.0), (0.24, 0.24, 0.23), 12, 7, glove, glow=0.1)
        limb.ball(go(0.0, -0.12, 0.09), (0.1, 0.11, 0.1), 7, 4, glove, glow=0.1)
        limbs[name] = (limb, shoulder)
    feet = {n: (foot((x, 0.08, 0.06), (0.3, 0.17, 0.42), pink_dark, rgb(0xff94c0), 0.074, 14, 7), (x, 0.08, 0.06)) for n, x in (('foot_R', -0.3), ('foot_L', 0.3))}
    return rig(skin, look, cap=(bow, at), **limbs, **feet)


# ---------- what the fights show (assets/props/bossfx.glb) ----------
PLUM_DARK = rgb(0x4a1838)


def tick_bar():
    """A sweeping hand, 0.5 wide and high, from 0 to 1 along z: the game stretches it. Its dark underside makes the gold stand out on any floor."""
    out = Part(0)
    amber, yellow, pale = rgb(0xe89c1c), rgb(0xffd23c), rgb(0xfff4b0)
    outline_ = [(0.0, 0.25, pale), (0.13, 0.25, yellow), (0.18, 0.25, yellow), (0.25, 0.18, amber), (0.25, -0.06, yellow), (0.25, -0.1, PLUM_DARK), (0.25, -0.18, PLUM_DARK), (0.18, -0.25, PLUM_DARK), (0.0, -0.25, PLUM_DARK)]
    glow = lambda c: 0.15 if c == PLUM_DARK else 0.6
    for s in (-1, 1):
        for (x0, y0, c0), (x1, y1, c1) in zip(outline_, outline_[1:]):
            normal = (s * (y0 - y1), x1 - x0, 0)
            ids = [out._vert((s * x, y, z), c, glow(c), None) for x, y, c, z in ((x0, y0, c0, 0), (x1, y1, c1, 0), (x1, y1, c1, 1), (x0, y0, c0, 1))]
            for i in ids:
                out.n[i] = Vector(normal).normalized()
            out._faces([ids], (0, 0, 0.5))
    return out


def tick_tip():
    """Its point, 0.8 wide and 0.7 long, around the end of the hand."""
    out = Part(0)
    pale, yellow = rgb(0xfff4b0), rgb(0xffc828)
    edge = [(0.0, -0.35), (0.34, -0.35), (0.4, -0.29), (0.31, -0.08), (0.15, 0.15), (0.0, 0.35)]
    edge += [(-x, z) for x, z in reversed(edge[1:-1])]
    for s in (1, -1):   # bright above, dark below, like the bar
        layers = ((1, -0.06, yellow, 0.6), (1, 0.06, yellow, 0.6), (0.8, 0.23, yellow, 0.6)) if s > 0 else ((1, 0.06, PLUM_DARK, 0.15), (0.8, 0.2, PLUM_DARK, 0.15))
        rows = [[out._vert((x * k, s * y, -0.06 + (z + 0.06) * k), c, g, None) for x, z in edge] for k, y, c, g in layers]
        peak = out._vert((0, s * 0.36, -0.06), pale if s > 0 else PLUM_DARK, 0.6 if s > 0 else 0.15, None)
        m = len(edge)
        for a, b in zip(rows, rows[1:]):
            out._faces([(a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]) for k in range(m)], (0, 0, -0.06))
        out._faces([(rows[-1][k], rows[-1][(k + 1) % m], peak) for k in range(m)], (0, 0, -0.06))
    return out


def tick_ring():
    """A chime ring, drawn at radius 10. Only the distance from there counts: the game moves the middle line (see chimeRing in hazards.js)."""
    out, n, rows = Part(0), 48, []
    for d, c, see in ((-0.5, PLUM_DARK, 0.9), (-0.44, PLUM_DARK, 0.9), (-0.435, rgb(0xffbc28), 0.9), (0.0, rgb(0xffd04c), 0.9), (0.225, rgb(0xfff2a0), 0.96), (0.23, PLUM_DARK, 0.9), (0.3, PLUM_DARK, 0.9)):
        row = []
        for k in range(n):
            a = k / n * TAU
            row.append(out._vert((math.sin(a) * (10 + d), 0, math.cos(a) * (10 + d)), c, 0, None))
            out.see[row[-1]] = see
            out.n[row[-1]] = Vector(UP)
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        out._faces([(a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]) for k in range(n)], (0, -100, 0))
    return out


def soft(points, middle, edge):
    """A flat glow in the picture plane, `middle` solid in the middle and `edge` at its rim."""
    out = Part(0)
    ids = []
    for k, (x, y) in enumerate([(0, 0)] + points):
        ids.append(out._vert((x, y, 0), WHITE, 0, None))
        out.see[ids[-1]] = edge if k else middle
    n = len(points)
    out._faces([(ids[0], ids[1 + k], ids[1 + (k + 1) % n]) for k in range(n)], (0, 0, -1))
    return out


def mirror_sheen():
    """The light over the whole glass."""
    return soft([(math.sin(k / 36 * TAU) * 0.76, math.cos(k / 36 * TAU) * 0.97) for k in range(36)], 1.0, 0.96)


def mirror_streak():
    """A slanting bar of light and a thin one beside it."""
    out = Part(0)
    for x, w, h in ((0.0, 0.085, 0.76), (0.15, 0.028, 0.6)):
        for s in (-1, 1):
            ids = [out._vert(p, WHITE, 0, None) for p in ((x, -h, 0), (x + s * w, -h * 0.72, 0), (x + s * w, h * 0.72, 0), (x, h, 0))]
            out.see.update({ids[0]: 0.98, ids[1]: 0.9, ids[2]: 0.9, ids[3]: 0.98})
            out._faces([ids], (0, 0, -1))
    return out


def mirror_spark():
    """A four-pointed sparkle."""
    return soft(star(0.33, 4, 0.34), 1.0, 0.95)


for i, make in enumerate((ticktock, mirage)):
    save_monster(make.__name__, make(), -12 + i * 3, slim=True)

pieces = (tick_bar, tick_tip, tick_ring, mirror_sheen, mirror_streak, mirror_spark)
made = build('bossfx', {'root': (None, None, (0, 0, 0)), **{make.__name__: (make(), 'root', (0, 0, 0)) for make in pieces}}, (-12, 6, 0), slim=True)
path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'bossfx.glb'))
export(made, path)
for i, make in enumerate(pieces):   # side by side in Blender, all at the middle in the file
    made[make.__name__].location.x = i * 1.5 + (14 if i > 2 else 0) + (6 if i == 2 else 0)
print('bossfx', triangles(made), os.path.getsize(path), 'bytes')
