"""Puffcap and King Truffle: one builder, as in the original game. The grumpy twins come from the same files.
The pieces called `shadow` (for the body), `cap_shadow` and so on are simple shapes that throw the shadow; they are never seen.
Their undersides are hollowed out: close to the ground a flat one lets light through."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, rgb, mix, smooth, curve, face, foot, rig, save_monster, TAU

CREAM, PEACH, SHADE = rgb(0xfbe4c4), rgb(0xe8b48c), rgb(0xb07c94)
FACE_Y, GAP = 0.47, 0.17
unseen = lambda p, t, a: CREAM   # for the shadow shapes
CAP_Y = 0.74


def make(king=False):
    seg = 30 if king else 28

    # ---- stem: a plump little pear, shaded where the cap covers it ----
    def body_color(y):
        c = mix(PEACH, CREAM, smooth(0.04, 0.36, y))
        return mix(c, SHADE, smooth(0.52, 0.72, y) * 0.8)
    skin = Part()
    outline = curve([(0.0, 0.03), (0.2, 0.036), (0.35, 0.085), (0.432, 0.2), (0.45, 0.33), (0.43, 0.47), (0.395, 0.6), (0.36, 0.72), (0.34, 0.8)], 10)
    skin.lathe([(max(0, p.x), p.y) for p in outline], seg, lambda p, t, a: body_color(p.y), glow=0.12, squash=(1, 0.96), away=(0, 0.4, 0))
    look = face(skin, body_color, FACE_Y, GAP, mouth='open' if king else 'smile')

    # ---- cap: a big soft dome with a rolled lip ----
    if king:
        deep, main, light = rgb(0xc0661a), rgb(0xf0ac2c), rgb(0xffdf7a)
    else:
        deep, main, light = rgb(0x6f42c4), rgb(0xa878ee), rgb(0xdcbcff)
    gill, gill_dark = rgb(0xf6dfbd), rgb(0xc99c8e)

    def cap_paint(p, t, a):
        if math.hypot(p.x, p.z) < 0.6 and p.y < 0:   # underneath: gills
            return gill_dark if round(a / TAU * seg) % 2 else mix(gill_dark, gill, smooth(0.3, 0.6, math.hypot(p.x, p.z)))
        c = mix(deep, main, smooth(-0.04, 0.3, p.y))
        # a painted highlight, up and to the front
        shine = p.normalized().dot(kit.Vector((0.35, 0.8, 0.48)).normalized())
        return mix(c, light, smooth(0.72, 1.0, shine) * 0.85 + smooth(0.35, 0.56, p.y) * 0.15)
    cap = Part()
    prof = [(0.3, -0.015), (0.56, -0.052), (0.605, -0.058)] + [(max(0, p.x), p.y) for p in curve([(0.645, -0.07), (0.682, -0.035), (0.69, 0.03), (0.665, 0.13), (0.6, 0.265), (0.49, 0.39), (0.34, 0.49), (0.17, 0.548), (0.0, 0.565)], 11)]
    cap.lathe(prof, seg, cap_paint, glow=0.13, away=(0, 0.15, 0))
    dome = cap.surface()
    spots = [(0.62, 0.50, 0.125), (-0.95, 0.60, 0.105), (0.05, 1.18, 0.12), (3.45, 0.72, 0.13), (2.2, 0.55, 0.115), (-2.0, 0.42, 0.075), (-0.2, 0.36, 0.062), (1.35, 0.27, 0.06)]
    if king:
        spots.pop(2)   # the crown sits there
    edge = mix(main, rgb(0xffffff), 0.45)
    for turn, tilt, size in spots:
        n = (math.sin(turn) * math.cos(tilt), math.sin(tilt), math.cos(turn) * math.cos(tilt))
        cap.patch(dome, (0, 0.02, 0), n, (0, 1, 0.01), (size, size * 0.92), 12 if size > 0.08 else 9, 2 if size > 0.08 else 1,
                  lambda u, v, f: mix(rgb(0xfdf0dc), edge, smooth(0.6, 1.05, f) * 0.7 + smooth(0.4, -1, v) * 0.4), glow=0.08, lift=0.004, puff=0.03)
    if king:
        gold, amber, pale = rgb(0xffd23e), rgb(0xd98a14), rgb(0xfff2a0)
        paint = lambda lo, hi: lambda p, t, a: mix(amber, mix(gold, pale, smooth(0.6, 1, t)), smooth(lo, hi, p.y))
        cap.lathe([(0.2, 0.5), (0.262, 0.49), (0.275, 0.53), (0.268, 0.6), (0.235, 0.605), (0.215, 0.56)], 20, paint(0.46, 0.6), glow=0.35, away=(0, 0.55, 0.0))
        for i in range(5):
            a = i / 5 * TAU
            x, z = math.sin(a) * 0.245, math.cos(a) * 0.245
            cap.lathe([(0.075, 0.56), (0.05, 0.68), (0.022, 0.78), (0.0, 0.82)], 6, paint(0.5, 0.8), glow=0.35, at=(x, 0, z), away=(x, 0.65, z))
            cap.ball((x * 1.02, 0.82, z * 1.02), (0.07, 0.07, 0.07), 7, 4, lambda p, t, a: mix(gold, pale, t), glow=0.45)
            b = a + TAU / 10
            cap.ball((math.sin(b) * 0.27, 0.548, math.cos(b) * 0.27), (0.062, 0.062, 0.062), 6, 4, lambda p, t, a: mix(rgb(0xc01840), rgb(0xff6a88), t), glow=0.35, tint=0)
    # ---- the simple shapes that throw the shadow ----
    shadow = Part().lathe([(0.0, 0.34), (0.4, 0.14), (0.45, 0.33), (0.4, 0.6), (0.34, 0.78), (0.0, 0.8)], 10, unseen, away=(0, 0.4, 0))
    plain = Part().lathe([(0.0, -0.05), (0.62, -0.055), (0.69, 0.02), (0.6, 0.265), (0.34, 0.49), (0.0, 0.565)], 20 if king else 14, unseen, away=(0, 0.15, 0))
    if king:
        plain.lathe([(0.0, 0.45), (0.27, 0.5), (0.24, 0.61), (0.0, 0.62)], 10, unseen, away=(0, 0.55, 0))
        for i in range(5):
            a = i / 5 * TAU
            plain.lathe([(0.0, 0.52), (0.075, 0.56), (0.03, 0.82), (0.0, 0.85)], 4, unseen, at=(math.sin(a) * 0.245, 0, math.cos(a) * 0.245), away=(math.sin(a) * 0.245, 0.65, math.cos(a) * 0.245))
    for p in (cap, plain):
        for i in range(len(p.v)):
            p.v[i] = p.v[i] + kit.Vector((0, CAP_Y, 0))

    feet = {n: (foot((x, 0.08, 0.13), (0.29, 0.21, 0.37), rgb(0xc98a70), rgb(0xf8d6ae)), (x, 0.08, 0.13)) for n, x in (('foot_R', -0.22), ('foot_L', 0.22))}
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, (0, CAP_Y, 0)), cap_shadow=(plain, (0, CAP_Y, 0)), **feet)


for name, king, x in (('puffcap', False, 0), ('king', True, 2.2)):
    save_monster(name, make(king), x)
