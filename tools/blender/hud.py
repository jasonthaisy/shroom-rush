"""The HUD's one-colour pictures: assets/hud/guns.png (every gun from the side) icons.png (the five Q abilities and the coin's mushroom)
and copy.png (the two small signs beside the room code).

The game uses them as masks and colours them in style.css. The order of the cells must match HUD_GUNS and HUD_ICONS in src/ui.js.
The guns are traced from the models in the scene, so run guns.py before this one (run.py does when it runs everything).
"""
import bpy, math, os, struct, zlib
import numpy as np


GUNS = 'acorn bramble ironbark thunder longreach bubble honey spark drill comet popper pinwheel tripop seltzer'.split()
FINE = 4   # points drawn per pixel and direction, for smooth edges
OUT_DIR = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'hud'))


class Cell:
    """A small black and white picture. y points down; shapes are convex unless they come as triangles."""
    def __init__(self, w, h):
        self.w, self.h, self.dots = w, h, np.zeros((h * FINE, w * FINE), bool)
        self.faint = np.zeros_like(self.dots)   # drawn at less than half the strength

    def triangle(self, a, b, c, ink=True):
        P = [(x * FINE, y * FINE) for x, y in (a, b, c)]
        area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0])
        if abs(area) < 1e-9:
            return
        x0, x1 = (max(0, math.floor(min(p[0] for p in P))), min(self.w * FINE, math.ceil(max(p[0] for p in P)) + 1))
        y0, y1 = (max(0, math.floor(min(p[1] for p in P))), min(self.h * FINE, math.ceil(max(p[1] for p in P)) + 1))
        if x0 >= x1 or y0 >= y1:
            return
        X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        inside = np.ones(X.shape, bool)
        for (ax, ay), (bx, by) in zip(P, P[1:] + P[:1]):
            inside &= ((bx - ax) * (Y - ay) - (by - ay) * (X - ax)) * (1 if area > 0 else -1) >= -1e-6
        self.dots[y0:y1, x0:x1][inside] = ink

    def poly(self, points, ink=True):
        for k in range(1, len(points) - 1):
            self.triangle(points[0], points[k], points[k + 1], ink)

    def disc(self, x, y, r, ink=True):
        self.poly([(x + math.cos(k / 48 * math.tau) * r, y + math.sin(k / 48 * math.tau) * r) for k in range(48)], ink)

    def line(self, a, b, width, ink=True):
        (ax, ay), (bx, by) = a, b
        l = math.hypot(bx - ax, by - ay)
        nx, ny = -(by - ay) / l * width / 2, (bx - ax) / l * width / 2
        self.poly([(ax + nx, ay + ny), (bx + nx, by + ny), (bx - nx, by - ny), (ax - nx, ay - ny)], ink)
        self.disc(ax, ay, width / 2, ink)
        self.disc(bx, by, width / 2, ink)

    def pixels(self):
        return np.round(np.where(self.dots, 1, self.faint * 0.42).reshape(self.h, FINE, self.w, FINE).mean((1, 3)) * 255).astype(np.uint8)


def gun(name):
    """Muzzle to the left, as large as fits, against the right edge."""
    o = bpy.data.objects.get('guns__gun_' + name)
    if not o:
        raise RuntimeError('no guns in the scene: run guns.py first')
    c = Cell(400, 160)
    at = [(v.co.y, -v.co.z) for v in o.data.vertices]
    x0, x1, y0, y1 = min(p[0] for p in at), max(p[0] for p in at), min(p[1] for p in at), max(p[1] for p in at)
    k = min((c.w - 4) / (x1 - x0), (c.h - 4) / (y1 - y0))
    at = [(c.w - 2 - (x1 - x) * k, c.h / 2 + (y - (y0 + y1) / 2) * k) for x, y in at]
    for p in o.data.polygons:
        c.poly([at[i] for i in p.vertices])
    return c


# The icons are 128 wide and high.

def charge():
    """Bulwark Charge: a shield rushing to the right."""
    c = Cell(128, 128)
    c.poly([(82 + x * 34, 64 + y * 46) for x, y in ((0, -1), (0.55, -0.82), (1, -0.76), (1, 0), (0.86, 0.42), (0.5, 0.78), (0, 1), (-0.5, 0.78), (-0.86, 0.42), (-1, 0), (-1, -0.76), (-0.55, -0.82))])
    c.line((82, 40), (82, 86), 7, False)
    c.line((64, 56), (100, 56), 7, False)
    for y, x in ((38, 20), (62, 10), (86, 24)):
        c.line((x, y), (38, y), 8)
    return c


def arrows():
    """Arrow Rain: three arrows coming down."""
    c = Cell(128, 128)
    for x, y in ((28, 92), (64, 116), (100, 98)):
        c.poly([(x, y), (x - 13, y - 24), (x + 13, y - 24)])
        c.line((x, y - 22), (x, y - 76), 7)
        for s in (-1, 1):
            for d in (64, 78):
                c.line((x, y - d), (x + s * 11, y - d - 11), 6)
    return c


def flake():
    """Frost Nova: a snowflake."""
    c = Cell(128, 128)
    for k in range(6):
        a = k * math.tau / 6
        at = lambda r, turn=0, start=(64, 64): (start[0] + math.sin(a + turn) * r, start[1] - math.cos(a + turn) * r)
        c.line((64, 64), at(54), 7.5)
        for s in (-1, 1):
            c.line(at(27), at(19, s * 0.87, at(27)), 6)
            c.line(at(40), at(13, s * 0.87, at(40)), 6)
    return c


def dash():
    """Shadow Dash: Quickfinger in their hat, running out of a faded copy of themselves (the decoy)."""
    def runner(x, grow=0.0):
        c = Cell(128, 128)
        line = lambda a, b, w: c.line((a[0] + x, a[1]), (b[0] + x, b[1]), w + grow * 2)
        line((22, 42), (74, 31), 8)                                                  # brim
        c.poly([(px + x, py) for px, py in ((31 - grow, 38), (33 - grow, 15 - grow), (43, 9 - grow), (57, 7 - grow), (63 + grow, 12 - grow), (66 + grow, 32))])   # crown
        c.disc(52 + x, 49, 17 + grow)                                                # head
        line((47, 70), (41, 88), 19)                                                 # body, leaning forward
        line((50, 72), (68, 82), 8)
        line((68, 82), (78, 73), 8)                                                  # arms
        line((41, 72), (24, 78), 8)
        line((24, 78), (15, 70), 8)
        line((44, 90), (62, 98), 10)
        line((62, 98), (59, 116), 10)                                                # legs
        line((38, 92), (26, 106), 10)
        line((26, 106), (9, 104), 10)
        return c
    c = runner(44)
    c.faint = runner(0).dots & ~runner(44, 4).dots   # a gap keeps the two apart
    return c


def turret():
    """Buddy Turret: a round head with one eye and a barrel, on three legs."""
    c = Cell(128, 128)
    c.line((54, 48), (114, 40), 17)
    c.poly([(108, 26), (121, 24), (124, 52), (111, 54)])
    c.disc(50, 50, 31)
    c.line((50, 10), (50, 24), 6)
    c.disc(50, 11, 6.5)
    c.disc(60, 47, 11.5, False)
    c.disc(62, 46, 5)
    c.line((26, 86), (74, 86), 9)
    for x in (22, 50, 78):
        c.line((50, 86), (x, 116), 8)
    return c


def mushroom():
    """The mark on a coin."""
    c = Cell(128, 128)
    c.poly([(64 - math.cos(k / 32 * math.pi) * 54, 66 - math.sin(k / 32 * math.pi) * 50) for k in range(33)] + [(64 + math.cos(k / 32 * math.pi) * 54, 66 + math.sin(k / 32 * math.pi) * 11) for k in range(1, 32)])
    c.poly([(45, 68), (83, 68), (83, 104), (79, 113), (70, 117), (58, 117), (49, 113), (45, 104)])
    return c


def sheets():
    """Copy: a sheet in front of another. Bold, since it is shown at a sixth of this size or less."""
    c = Cell(128, 128)
    def sheet(x, y, grow, ink):
        c.poly([(x - grow, y - grow), (x + 66 + grow, y - grow), (x + 66 + grow, y + 78 + grow), (x - grow, y + 78 + grow)], ink)
    sheet(48, 12, 0, True)
    sheet(48, 12, -12, False)
    sheet(14, 38, 9, False)
    sheet(14, 38, 0, True)
    return c


def tick():
    """Copied."""
    c = Cell(128, 128)
    c.line((20, 68), (50, 98), 17)
    c.line((50, 98), (108, 32), 17)
    return c


def save(name, cells, across):
    """A white picture whose alpha is the shape. Cells lie side by side (across) or one below the other."""
    alpha = np.concatenate([c.pixels() for c in cells], 1 if across else 0)
    h, w = alpha.shape
    rows = np.zeros((h, 1 + w * 2), np.uint8)
    rows[:, 1::2], rows[:, 2::2] = 255, alpha
    chunk = lambda kind, data: struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, name + '.png')
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 4, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows.tobytes(), 9)) + chunk(b'IEND', b''))
    print(name, w, 'x', h, os.path.getsize(path), 'bytes')


save('guns', [gun(n) for n in GUNS], False)
save('icons', [charge(), arrows(), flake(), dash(), turret(), mushroom()], True)
save('copy', [sheets(), tick()], True)
