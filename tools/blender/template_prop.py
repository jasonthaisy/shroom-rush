"""Starter for a new still prop: a toadstool birdhouse on a post. Copy this file, rename it and change it piece by piece.
It is not part of the game. Run it with tools/blender/run.py; it writes a file only when WORK is given (see docs/blender-guide.md).

Game space: ground centre at the origin, x = left, y = up, z = front; about 2.4 high. One file holds many pieces; piece names
are unique over all files in assets/props. The game joins still props per map block, so pieces cost triangles, not draw calls.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)   # Blender keeps old modules in memory
from kit import Part, Vector, rgb, mix, smooth, curve, build, export, triangles, grey, stone, WOOD, WOOD_DARK, WOOD_LIGHT, GOLD, GOLD_LIGHT, TAU

CREAM, CREAM_DARK = rgb(0xfff0d2), rgb(0xc99a78)


def birdhouse():
    """Returns the body, which throws the shadow, and the trim, which does not. Part(0): only what says tint=1 takes the game's colour."""
    g, t = Part(0), Part(0)
    # post: a tube along a slightly crooked path, darker towards the ground
    g.tube([(0, 0.0, 0), (0.03, 0.5, 0.01), (-0.02, 1.0, 0), (0, 1.36, 0)], [0.15, 0.11, 0.105, 0.13], 8, lambda p, s, a: mix(WOOD_DARK, WOOD_LIGHT, smooth(0, 1.3, p.y) * 0.8))
    g.ball((0, 0.05, 0), (0.62, 0.3, 0.58), 9, 4, lambda p, s, a: stone(0.3)(p, Vector((0, 0, 1))), bend=lambda p: (p.x, max(p.y, -0.05), p.z))
    # the house: a plump mushroom stem, shaded under the roof
    wall = lambda y: mix(mix(CREAM_DARK, CREAM, smooth(1.3, 1.6, y)), rgb(0xb98a86), smooth(1.74, 1.96, y) * 0.5)
    g.lathe([(max(0, p.x), p.y) for p in curve([(0.0, 1.27, 0), (0.24, 1.3, 0), (0.36, 1.46, 0), (0.355, 1.68, 0), (0.3, 1.95, 0)], 7)], 14, lambda p, s, a: wall(p.y), glow=0.1, away=(0, 1.6, 0))
    front = g.surface()       # patches are laid onto a surface: take it before the roof covers the front
    # roof in greys with tint=1: prop(..., color) dyes it
    def roof(p, s, a):
        shine = p.normalized().dot(Vector((0.4, 0.78, 0.48)).normalized())
        return grey(0.6 + 0.28 * smooth(-0.05, 0.4, p.y) + 0.12 * smooth(0.7, 1, shine))
    g.lathe([(0.27, 0.05), (0.55, -0.05)] + [(max(0, p.x), p.y) for p in curve([(0.6, -0.04, 0), (0.63, 0.03, 0), (0.56, 0.2, 0), (0.38, 0.4, 0), (0.16, 0.5, 0), (0.0, 0.52, 0)], 7)], 16,
            roof, glow=0.12, tint=1, at=(0, 1.88, 0), away=(0, 2.0, 0))

    # trim: everything small
    dome = g.surface()
    for turn, tilt, size in ((0.45, 0.65, 0.13), (-0.7, 0.5, 0.1), (1.7, 0.6, 0.12), (3.1, 0.55, 0.13), (-2.0, 0.65, 0.11)):
        n = Vector((math.sin(turn) * math.cos(tilt), math.sin(tilt), math.cos(turn) * math.cos(tilt)))
        t.patch(dome, (0, 1.9, 0), n, (0, 1, 0.01), (size, size * 0.9), 9, 2, lambda u, v, f: mix(rgb(0xfff6e4), rgb(0xe0bcb0), smooth(0.6, 1, f)), glow=0.1, lift=0.006, puff=0.03, away=(0, 1.9, 0))
    ring = lambda r: lambda u, v, f: mix(WOOD_LIGHT, WOOD, smooth(0.5, -0.8, v))
    t.patch(front, (0, 1.62, 0), (0, 0, 1), (0, 1, 0), (0.17, 0.17), 12, 1, ring(0.17), lift=0.012, away=(0, 1.6, 0))
    t.patch(front, (0, 1.62, 0), (0, 0, 1), (0, 1, 0), (0.125, 0.125), 12, 1, lambda u, v, f: mix(rgb(0xffa83c), rgb(0xfff0a0), smooth(-0.8, 0.8, v)), glow=0.7, lift=0.024, away=(0, 1.6, 0))   # lamps may glow
    for size in ((0.24, 0.03, 0.03), (0.03, 0.24, 0.03)):
        t.box((0, 1.62, 0.372), size, WOOD, skip=('-z',))
    t.tube([(0, 1.43, 0.3), (0, 1.44, 0.52)], [0.025, 0.025], 5, lambda p, s, a: WOOD)          # perch
    t.ball((0, 1.44, 0.53), (0.08, 0.08, 0.08), 6, 3, lambda p, s, a: mix(GOLD, GOLD_LIGHT, s), glow=0.2)
    for k in range(5):        # grass around the foot, darker at the root
        a = k / 5 * TAU + 0.4
        x, z, out = math.sin(a) * 0.3, math.cos(a) * 0.3, Vector((math.sin(a), 0.25, math.cos(a)))
        for lean in (-0.07, 0.06):
            t.poly([(x - z * 0.16, 0, z + x * 0.16), (x + z * 0.16, 0, z - x * 0.16), (x * 1.35 + z * lean * 3, 0.3 + lean, z * 1.35 - x * lean * 3)], out, lambda p: mix(rgb(0x3f7a34), rgb(0xa8dc68), smooth(0, 0.3, p.y)))
    return g, t


# In a real script the pieces have the names the game asks for, and everything below becomes:
# parts = {'root': (None, None, (0, 0, 0)), 'birdhouse': (body, 'root', (0, 0, 0)), 'birdhouse_trim': (trim, 'root', (0, 0, 0))}
# made = build('birdhouse', parts, (-33, 0, 0), slim=True)
# path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'birdhouse.glb'))
# export(made, path)
# print(triangles(made), os.path.getsize(path), 'bytes')
body, trim = birdhouse()
parts = {'root': (None, None, (0, 0, 0)), 'template_prop': (body, 'root', (0, 0, 0)), 'template_prop_trim': (trim, 'root', (0, 0, 0))}
made = build('template_props', parts, (-33, 0, 0), slim=True)   # -33: a free place in the scene
size = 'not written'
if globals().get('OUT'):   # set by run.py when WORK is given
    path = os.path.join(OUT, 'props', 'template_prop.glb')
    export(made, path)
    size = os.path.getsize(path)
print('template_prop', triangles(made), size, 'bytes')
