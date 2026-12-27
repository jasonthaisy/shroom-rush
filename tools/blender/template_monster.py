"""Starter for a new monster: Acornkin, a plump acorn with a swirly cap. Copy this file, rename it and change it piece by piece.
It is not part of the game. Run it with tools/blender/run.py; it writes a file only when WORK is given (see docs/blender-guide.md).

Game space: x = the model's left, y = up, z = the way it faces; feet on y = 0; about 1.3 high. One Part = one draw call.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)   # Blender keeps old modules in memory
from kit import Part, Vector, rgb, mix, smooth, curve, face, foot, rig, build, export, triangles, TAU

# Three tones per material: a warm or cool dark, the main colour, a light one.
NUT_DARK, NUT, NUT_LIGHT = rgb(0xc07a3c), rgb(0xf0bc72), rgb(0xffe2a8)
CAP_DARK, CAP, CAP_LIGHT = rgb(0x5e3420), rgb(0x9a6238), rgb(0xcf9656)
LEAF_DARK, LEAF = rgb(0x4c8a2c), rgb(0xa4dc62)
FACE_Y, GAP = 0.5, 0.175      # height of the eyes, and half the space between them
CAP_Y = 0.78                  # where the cap turns and squashes
unseen = lambda p, t, a: NUT  # the shadow shapes are never seen, but every shape needs a paint


def outline(points, count):
    """A smooth profile for lathe(): (radius, height) from the bottom up. Radius 0 closes an end."""
    return [(max(0, p.x), p.y) for p in curve([(r, y, 0) for r, y in points], count)]


def acornkin():
    # ---- body: painted light from below to above, and shade where the cap covers it ----
    def nut(y):
        c = mix(NUT_DARK, NUT, smooth(0.03, 0.34, y))
        c = mix(c, NUT_LIGHT, smooth(0.35, 0.6, y) * 0.5)
        return mix(c, rgb(0x9c5a4c), smooth(0.62, 0.8, y) * 0.7)
    skin = Part()             # tint 1 unless said otherwise: it turns dusky on the grumpy twin
    skin.lathe(outline([(0.0, 0.03), (0.2, 0.04), (0.38, 0.12), (0.475, 0.3), (0.48, 0.5), (0.43, 0.7), (0.36, 0.82)], 10), 28,
               lambda p, t, a: nut(p.y), glow=0.12, away=(0, 0.4, 0))
    look = face(skin, nut, FACE_Y, GAP, blush=rgb(0xff7a70))   # before anything else sticks out of the front

    # ---- cap: its own Part, because the game squashes and tilts it ----
    def swirl(p, t, a):
        streak = (round(a / TAU * 26) + round(t * 11)) % 2      # every other point is light: blended across the faces, this gives the cap its swirl
        c = mix(CAP_DARK, CAP, smooth(-0.05, 0.3, p.y) * 0.45 + streak * 0.55)
        shine = p.normalized().dot(Vector((0.35, 0.8, 0.48)).normalized())
        return mix(c, CAP_LIGHT, smooth(0.6, 1.0, shine) * 0.7)
    cap = Part()
    cap.lathe([(0.3, -0.02), (0.5, -0.06)] + outline([(0.555, -0.05), (0.59, 0.02), (0.565, 0.13), (0.47, 0.26), (0.3, 0.36), (0.1, 0.4), (0.0, 0.405)], 10), 26,
              swirl, glow=0.1, away=(0, 0.1, 0))
    cap.tube([(0, 0.37, 0), (0.01, 0.47, -0.01), (0.05, 0.55, -0.03)], [0.055, 0.04, 0.05], 7, lambda p, t, a: mix(CAP_DARK, CAP_LIGHT, t), glow=0.1)
    # a leaf: a tube thinned across its width
    cap.tube([(0.02, 0.47, 0.0), (0.13, 0.57, 0.02), (0.27, 0.6, 0.04), (0.4, 0.53, 0.05)], [0.0, 0.085, 0.085, 0.0], 6,
             lambda p, t, a: mix(LEAF_DARK, LEAF, 0.35 + 0.65 * abs(math.cos(a))), glow=0.12, side=(0, 0.2, 1), flat=0.25)

    # ---- the simple closed shapes that throw the shadow, their undersides hollowed ----
    shadow = Part().lathe([(0.0, 0.34), (0.4, 0.15), (0.48, 0.4), (0.4, 0.76), (0.0, 0.8)], 10, unseen, away=(0, 0.45, 0))
    plain = Part().lathe([(0.0, -0.02), (0.5, -0.06), (0.59, 0.02), (0.45, 0.28), (0.0, 0.41)], 12, unseen, away=(0, 0.1, 0))
    for part in (cap, plain):
        part.move(0, kit.Matrix.Identity(3), (0, CAP_Y, 0))   # drawn around the pivot, now put in its place

    # ---- feet hang on the root and hop by themselves; _R is the model's right, at -x ----
    feet = {n: (foot((x, 0.08, 0.12), (0.29, 0.21, 0.37), CAP_DARK, CAP_LIGHT), (x, 0.08, 0.12)) for n, x in (('foot_R', -0.22), ('foot_L', 0.22))}
    # every piece as name=(Part, pivot in game space)
    return rig(skin, look, shadow=(shadow, (0, 0, 0)), cap=(cap, (0, CAP_Y, 0)), cap_shadow=(plain, (0, CAP_Y, 0)), **feet)


# In a real script everything below is this one line, which writes assets/monsters/acornkin.glb (and import save_monster from kit):
# save_monster('acornkin', acornkin(), -30, slim=True)
made = build('template_monster', acornkin(), (-30, 0, 0), slim=True)   # -30: a free place in the scene
for n in ('eyes_shut', 'eyes_ko', 'mouth_ko', 'frown'):
    made[n].hide_set(True)
size = 'not written'
if globals().get('OUT'):   # set by run.py when WORK is given
    path = os.path.join(OUT, 'monsters', 'template_monster.glb')
    export(made, path)
    size = os.path.getsize(path)
print('template_monster', triangles(made), size, 'bytes')
