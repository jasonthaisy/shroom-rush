"""Small things on the ground, all in one file: assets/props/nature.glb: flowers, pebbles and crystal shards.

Every piece stands on the ground at its own origin, at game size. There are hundreds of them, so each is only a few
triangles. Petals and pebbles are painted in greys with tint = 1 and take their colour in the game.
src/scenery.js scatters them.
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, kit
importlib.reload(kit)
from kit import Part, Vector, Matrix, rgb, mix, smooth, build, export, triangles, TAU

UP = Vector((0, 1, 0))


def flower():
    """Five round petals tilted to the sky, a button in the middle, a stem and one leaf."""
    g = Part(0)
    tilt = Matrix.Rotation(0.6, 3, 'X')
    at = Vector((0, 0.3, 0))
    put = lambda p, c, tint=0: g._vert(at + tilt @ Vector(p), c, 0.05, tint)
    for k in range(5):
        a = k / 5 * TAU
        spot = lambda r, turn, y: (math.sin(a + turn) * r, y, math.cos(a + turn) * r)
        ids = [put(spot(r, turn, y), (tone,) * 3, 1) for r, turn, y, tone in ((0.03, 0, 0, 0.6), (0.12, 0.56, 0.035, 0.9), (0.185, 0.27, 0.025, 1), (0.185, -0.27, 0.025, 1), (0.12, -0.56, 0.035, 0.86))]
        g._faces([[ids[0], ids[n], ids[n + 1]] for n in (1, 2, 3)], at - UP * 2)
    ring = [put((math.sin(k / 5 * TAU) * 0.055, 0.03, math.cos(k / 5 * TAU) * 0.055), rgb(0xe89a28)) for k in range(5)]
    top = put((0, 0.07, 0), rgb(0xffe07a))
    g._faces([[ring[k], ring[(k + 1) % 5], top] for k in range(5)], at - UP * 2)
    green, dark = rgb(0x7fb548), rgb(0x3f6b30)
    foot = [g._vert((math.sin(k / 3 * TAU) * 0.02, 0, math.cos(k / 3 * TAU) * 0.02), dark, 0, 0) for k in range(3)]
    neck = g._vert(at, green, 0, 0)
    g._faces([[foot[k], foot[(k + 1) % 3], neck] for k in range(3)], (0, 0.1, 0))
    a, b, c, d = (g._vert(p, q, 0, 0) for p, q in (((0, 0.02, 0), dark), ((0.09, 0.12, 0.05), green), ((0.2, 0.13, 0.02), rgb(0xa5cf62)), ((0.1, 0.1, -0.05), green)))
    g._faces([[a, b, c], [a, c, d]], (0.1, -1, 0))
    for i in range(len(g.v)):   # light every flower like the ground it stands on
        g.n[i] = UP
    return g


def flower_back():
    """The undersides of the petals, for flowers that stand near eye level in the mansion. The town draws its flowers from both sides."""
    whole, g = flower(), Part(0)
    for f in whole.f[:15]:   # the petals come first
        g._faces([[g._vert(whole.v[i], tuple(c * 0.8 for c in whole.c[i]), 0.05, 1) for i in f]], whole.v[f[0]] + UP)
    for i in range(len(g.v)):
        g.n[i] = UP
    return g


def pebble(seed, size, seg):
    """A smooth, slightly lopsided stone, open underneath."""
    rnd = random.Random(seed)
    lump = [rnd.uniform(0.84, 1.14) for _ in range(seg)]
    g = Part(1)
    rings = []
    for r, y, tone in ((1.0, -0.02, 0.5), (0.86, 0.5, 0.86)):
        rings.append([g._vert((math.sin(k / seg * TAU) * r * size[0] * lump[k], y * size[1], math.cos(k / seg * TAU) * r * size[2] * lump[k]), (tone,) * 3, 0, 1) for k in range(seg)])
    top = g._vert((-0.1 * size[0], size[1], 0.08 * size[2]), (1, 1, 1), 0, 1)
    low, high = rings
    faces = [[low[k], low[(k + 1) % seg], high[(k + 1) % seg], high[k]] for k in range(seg)] + [[high[k], high[(k + 1) % seg], top] for k in range(seg)]
    g._faces(faces, (0, -0.3 * size[1], 0))
    return g


def shard():
    """A pointed crystal and a small one leaning on it."""
    g = Part(0)
    for x, z, w, h, lean, turn in ((0, 0, 0.13, 0.62, 0.1, 0.2), (0.13, 0.05, 0.08, 0.32, -0.5, 0.9)):
        m = Matrix.Rotation(turn, 3, 'Y') @ Matrix.Rotation(lean, 3, 'Z')
        at = Vector((x, 0, z))
        tip = at + m @ Vector((0, h, 0))
        side = [at + m @ Vector((math.sin(k / 4 * TAU) * w, h * 0.62, math.cos(k / 4 * TAU) * w)) for k in range(4)]
        foot = [at + m @ Vector((math.sin(k / 4 * TAU) * w * 0.7, -0.05, math.cos(k / 4 * TAU) * w * 0.7)) for k in range(4)]
        for k in range(4):
            n = (k + 1) % 4
            light = (0.55, 0.95, 0.75, 0.4)[k]
            low, high = mix(rgb(0x2f8fae), rgb(0x7fdcec), light), mix(rgb(0x6fd3e4), rgb(0xe4fdff), light)
            for tri in ([foot[k], foot[n], side[n]], [foot[k], side[n], side[k]], [side[k], side[n], tip]):
                mid = sum(tri, Vector()) / 3
                out = (tri[1] - tri[0]).cross(tri[2] - tri[0])
                out = out if out.dot(mid - at - Vector((0, mid.y, 0))) > 0 else -out
                g.poly(tri, out, lambda p: mix(low, high, smooth(0, h, p.y)), glow=0.1)
    return g


def run():
    pieces = {'flower_trim': flower(), 'flower_back_trim': flower_back(), 'pebble0_trim': pebble(3, (0.17, 0.13, 0.14), 7), 'pebble1_trim': pebble(8, (0.13, 0.1, 0.17), 6), 'shard_trim': shard()}
    parts = {'root': (None, None, (0, 0, 0))}
    parts.update({n: (p, 'root', (0, 0, 0)) for n, p in pieces.items()})
    made = build('nature', parts, (0, 100, 0), slim=True)
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'props', 'nature.glb'))
    export(made, path)
    # laid out side by side for a look in Blender; in the file every piece is at its own origin
    for k, n in enumerate(pieces):
        made[n].location.x = k * 0.8
    print(triangles(made), os.path.getsize(path), 'bytes')


run()
