"""Puffcap and King Truffle: one builder, as in the original game. The grumpy twins come from the same files."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, rgb, mix, smooth, curve, build, export, triangles, TAU

INK, PLUM, WHITE = rgb(0x120c12), rgb(0x5b3868), rgb(0xffffff)
CREAM, PEACH, SHADE = rgb(0xfbe4c4), rgb(0xe8b48c), rgb(0xb07c94)
BLUSH = rgb(0xff8fa8)
FACE_Y, GAP = 0.47, 0.17
CAP_Y = 0.74


def face(skin, body, king):
    """Beady sparkly eyes, rosy cheeks and a happy mouth, drawn onto the body."""
    mid = (0, 0.4, 0)
    front, up = (0, 0, 1), (0, 1, 0)
    opened, shut, ko, w, lips, frown = (Part() for _ in range(6))
    for s in (-1, 1):
        x = s * GAP
        # ink on top, a plum glow at the bottom of the eye, and two sparkles
        opened.patch(skin, (x, FACE_Y, 0), front, up, (0.088, 0.112), 18, 4,
                     lambda u, v, f: mix(INK, PLUM, smooth(0.1, -0.95, v) * smooth(1.05, 0.7, f)), tint=0, glow=0.25, lift=0.014, puff=0.03, away=mid)
        for dx, dy, r in ((0.03, 0.045, 0.031), (-0.032, -0.05, 0.015)):
            opened.patch(skin, (x + dx, FACE_Y + dy, 0), front, up, (r, r * 1.08), 12 if r > 0.02 else 8, 1, lambda u, v, f: WHITE, tint=0, glow=0.9, lift=0.046 if r > 0.02 else 0.043, away=mid)
        shut.stroke(skin, [(x - 0.085, FACE_Y - 0.03), (x - 0.055, FACE_Y + 0.022), (x, FACE_Y + 0.048), (x + 0.055, FACE_Y + 0.022), (x + 0.085, FACE_Y - 0.03)], 0.034, INK, 11, lift=0.016, away=mid)
        for v in (-1, 1):   # > on one side, < on the other
            ko.stroke(skin, [(x + s * 0.075, FACE_Y + v * 0.083), (x, FACE_Y + v * 0.043), (x - s * 0.07, FACE_Y + v * 0.004)], 0.037, INK, 6, lift=0.016, away=mid, taper=0.75)
        frown.stroke(skin, [(x - 0.095, FACE_Y + 0.137 - s * 0.05), (x, FACE_Y + 0.137), (x + 0.095, FACE_Y + 0.137 + s * 0.05)], 0.042, INK, 7, lift=0.05, away=mid)
        for part in (w, frown):
            part.stroke(skin, [(s * 0.002, FACE_Y - 0.112), (s * 0.018, FACE_Y - 0.138), (s * 0.04, FACE_Y - 0.143), (s * 0.062, FACE_Y - 0.13), (s * 0.074, FACE_Y - 0.108)], 0.023, INK, 8, lift=0.016, away=mid, taper=0.6)
        # soft cheeks: the pink fades into the skin
        def cheek(u, v, f):
            return mix(BLUSH, body(FACE_Y - 0.115), smooth(0.35, 1, f))
        opened_y = FACE_Y - 0.115
        skin_part.patch(skin, (s * 0.272, opened_y, 0), front, up, (0.078, 0.05), 16, 3, cheek, glow=lambda u, v, f: 0.34 - 0.22 * f, lift=0.009, away=mid)
    if king:
        # the king laughs with his mouth open
        def cavity(u, v, f):
            return mix(rgb(0x7a2436), rgb(0x4a1020), smooth(-0.2, 0.9, v))
        lips.patch(skin, (0, FACE_Y - 0.135, 0), front, up, (0.075, 0.055), 20, 2, cavity, tint=0, glow=0.2, lift=0.014, away=mid)
        lips.patch(skin, (0, FACE_Y - 0.158, 0), front, up, (0.045, 0.026), 14, 1, lambda u, v, f: mix(rgb(0xff9aa8), rgb(0xf27a8e), f), tint=0, glow=0.3, lift=0.022, away=mid)
    else:
        lips.stroke(skin, [(-0.054, FACE_Y - 0.108), (-0.045, FACE_Y - 0.13), (-0.025, FACE_Y - 0.146), (0, FACE_Y - 0.151), (0.025, FACE_Y - 0.146), (0.045, FACE_Y - 0.13), (0.054, FACE_Y - 0.108)], 0.025, INK, 13, lift=0.016, away=mid, taper=0.6)
    return opened, shut, ko, w, lips, frown


def make(king=False):
    global skin_part
    seg = 30 if king else 28

    # ---- stem: a plump little pear, shaded where the cap covers it ----
    def body_color(y):
        c = mix(PEACH, CREAM, smooth(0.04, 0.36, y))
        return mix(c, SHADE, smooth(0.52, 0.72, y) * 0.8)
    skin_part = Part()
    outline = curve([(0.0, 0.03), (0.2, 0.036), (0.35, 0.085), (0.432, 0.2), (0.45, 0.33), (0.43, 0.47), (0.395, 0.6), (0.36, 0.72), (0.34, 0.8)], 10)
    skin_part.lathe([(max(0, p.x), p.y) for p in outline], seg, lambda p, t, a: body_color(p.y), glow=0.12, squash=(1, 0.96), away=(0, 0.4, 0))
    skin = skin_part.surface()
    opened, shut, ko, w, lips, frown = face(skin, body_color, king)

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
    for i in range(len(cap.v)):
        cap.v[i] = cap.v[i] + kit.Vector((0, CAP_Y, 0))

    # ---- feet: two little beans, toes a bit lighter ----
    def foot(s):
        f = Part()
        def flat(p):
            return (p.x, max(p.y, -0.068), p.z)
        return f.ball((s * 0.22, 0.08, 0.13), (0.29, 0.21, 0.37), 14, 7,
                      lambda p, t, a: mix(rgb(0xc98a70), rgb(0xf8d6ae), smooth(-0.08, 0.07, p.y) * 0.8 + smooth(0, 0.18, p.z) * 0.2), glow=0.12, bend=flat)
    eye = (0, FACE_Y, 0.4)
    return {
        'root': (None, None, (0, 0, 0)),
        'body': (None, 'root', (0, 0, 0)),
        'skin': (skin_part, 'body', (0, 0, 0)),
        'cap': (cap, 'body', (0, CAP_Y, 0)),
        'eyes_open': (opened, 'body', eye),
        'eyes_shut': (shut, 'body', eye),
        'eyes_ko': (ko, 'body', eye),
        'mouth_ko': (w, 'body', eye),
        'lips': (lips, 'body', eye),
        'frown': (frown, 'body', (0, 0, 0)),
        'foot_R': (foot(-1), 'root', (-0.22, 0.08, 0.13)),
        'foot_L': (foot(1), 'root', (0.22, 0.08, 0.13)),
    }


def run():
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'monsters')
    for name, king, x in (('puffcap', False, 0), ('king', True, 2.2)):
        made = build(name, make(king), (x, 0, 0))
        for n in ('eyes_shut', 'eyes_ko', 'mouth_ko', 'frown'):
            made[n].hide_set(True)
        path = os.path.normpath(os.path.join(out, name + '.glb'))
        export(made, path)
        print(name, triangles(made), os.path.getsize(path), 'bytes')


run()
