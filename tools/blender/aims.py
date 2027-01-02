"""The marks on the ground while an ability is aimed (src/aim.js): Starcaller's reach, the ring under Quickfinger's copy and the turret, and the dashes
that lead there. assets/props/aims.glb. All white and see-through: the game gives them their colour. The ground is at y = 0."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, rgb, build, export, triangles, TAU

UP = (0, 1, 0)


def see(g, points, out, alphas):
    """A white see-through face. alphas: how solid each corner is."""
    n = len(g.v)
    g.poly(points, out, rgb(0xffffff))
    g.see.update({n + i: a for i, a in enumerate(alphas)})


def aim_reach():
    """One of 48 pieces of the circle, 1 long along z (the game stretches it), x points away from the middle: a dash with a veil of frost
    over it, a soft glow and two icicles on the inside."""
    g = Part(0)
    see(g, [(-1.5, 0, 0), (0, 0, 0), (0, 0, 1), (-1.5, 0, 1)], UP, [0, 0.34, 0.34, 0])
    see(g, [(-0.13, 0.012, 0.1), (0.13, 0.012, 0.16), (0.13, 0.012, 0.84), (-0.13, 0.012, 0.9)], UP, [0.95] * 4)
    see(g, [(0, 0, 0.1), (0, 0, 0.9), (0, 0.75, 0.9), (0, 0.75, 0.1)], (1, 0, 0), [0.62, 0.62, 0, 0])
    for z, long in ((0.32, 0.5), (0.66, 0.85)):
        see(g, [(-0.18, 0.012, z - 0.085), (-0.18, 0.012, z + 0.085), (-0.18 - long, 0.012, z)], UP, [0.9, 0.9, 0.35])
    return g


def aim_ring():
    """A dashed ring of radius 1 around a faint floor."""
    g = Part(0)
    at = lambda a, r, y: (math.sin(a) * r, y, math.cos(a) * r)
    for k in range(10):
        a, b = k / 10 * TAU, (k + 1) / 10 * TAU
        see(g, [(0, 0, 0), at(a, 0.86, 0), at(b, 0.86, 0)], UP, [0.1, 0.36, 0.36])
        cuts = [a + (b - a) * t for t in (0.14, 0.5, 0.86)]
        for c, d in zip(cuts, cuts[1:]):
            see(g, [at(c, 0.88, 0.012), at(c, 1, 0.012), at(d, 1, 0.012), at(d, 0.88, 0.012)], UP, [0.95] * 4)
    return g


def aim_dash():
    """One step of the trail, its point towards +z, fading at the tail."""
    g = Part(0)
    for s in (-1, 1):
        see(g, [(0, 0, 0.34), (s * 0.15, 0, 0.16), (s * 0.06, 0, -0.34), (0, 0, -0.34)], UP, [0.9, 0.9, 0.1, 0.1])
    return g


made = build('aims', {'root': (None, None, (0, 0, 0)), **{make.__name__: (make(), 'root', (0, 0, 0)) for make in (aim_reach, aim_ring, aim_dash)}}, (-40, 8, 0), slim=True)
path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'aims.glb'))
export(made, path)
for k, name in enumerate(('aim_reach', 'aim_ring', 'aim_dash')):   # side by side in Blender, all at the middle in the file
    made[name].location = (k * 2.5, 0, 0)
print(triangles(made), os.path.getsize(path), 'bytes')
