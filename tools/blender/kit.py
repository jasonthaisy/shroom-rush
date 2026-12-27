"""Small modelling kit for Shroom Rush monsters and props. Runs inside Blender (see docs/graphics-upgrade.md).

Shapes are described in GAME space: x = the model's left, y = up, z = the way it faces, ground at y = 0.
Colour is painted into the vertices: `color` (sRGB 0-1), `glow` (light it gives off by itself, as a share of its colour)
and `tint` (1 = turns dusky on the grumpy twin, 0 = keeps its colour, for eyes and highlights).
"""
import bpy, math
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau


def rgb(h):
    return ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255)


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(p + (q - p) * t for p, q in zip(a, b))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def linear(c):
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def curve(points, count):
    """Even samples along a smooth line through the points."""
    P = [Vector(p) for p in points]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    fine = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(24):
            t = k / 24
            fine.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    fine.append(P[-2])
    run = [0.0]
    for a, b in zip(fine, fine[1:]):
        run.append(run[-1] + (b - a).length)
    out, j = [], 0
    for k in range(count):
        want = run[-1] * k / (count - 1)
        while j < len(run) - 2 and run[j + 1] < want:
            j += 1
        span = run[j + 1] - run[j] or 1
        out.append(fine[j].lerp(fine[j + 1], max(0, min(1, (want - run[j]) / span))))
    return out


class Part:
    """One mesh: becomes one draw call in the game."""

    def __init__(self, tint=1.0):
        self.tint = tint   # what a shape gets when it does not say
        self.v, self.f, self.c, self.g, self.t = [], [], [], [], []
        self.n = {}   # vertex -> fixed normal, for flat and bevelled shapes; the rest are smoothed

    def _vert(self, p, color, glow, tint):
        self.v.append(Vector(p)); self.c.append(color); self.g.append(glow); self.t.append(self.tint if tint is None else tint)
        return len(self.v) - 1

    def _faces(self, faces, away):
        """Add faces, turned so they look away from the point `away`."""
        for f in faces:
            a, b, c = (self.v[i] for i in f[:3])
            mid = sum((self.v[i] for i in f), Vector()) / len(f)
            self.f.append(tuple(f) if (b - a).cross(c - a).dot(mid - Vector(away)) >= 0 else tuple(reversed(f)))

    def move(self, start, turn, shift=(0, 0, 0)):
        """Turn, then shift, everything added since vertex `start`."""
        for i in range(start, len(self.v)):
            self.v[i] = turn @ self.v[i] + Vector(shift)
            if i in self.n:
                self.n[i] = turn @ self.n[i]
        return self

    # ---- hard-edged shapes ----
    def poly(self, points, out, paint, glow=0.0, tint=None, round_=None):
        """A flat face looking towards `out`. paint(point) -> colour."""
        out = Vector(out).normalized()
        ids = [self._vert(p, paint(Vector(p)) if callable(paint) else paint, glow, tint) for p in points]
        for i in ids:
            self.n[i] = out
        self._faces([[ids[0], ids[k], ids[k + 1]] for k in range(1, len(ids) - 1)], sum(map(Vector, points), Vector()) / len(points) - out)
        return self

    def box(self, at, size, paint, bevel=0.0, glow=0.0, tint=None, turn=None, skip=(), top=1.0):
        """A box with soft edges when bevel > 0. paint(point from the middle, face direction). top: width of the top against the bottom."""
        at, half = Vector(at), Vector(size) / 2
        turn = turn or Matrix.Identity(3)
        corner = {}
        for axis in range(3):
            for sign in (-1, 1):
                face = Vector([sign if a == axis else 0 for a in range(3)])
                name = '+-'[sign < 0] + 'xyz'[axis]
                for i in range(4):
                    sg = [0, 0, 0]
                    sg[axis], sg[(axis + 1) % 3], sg[(axis + 2) % 3] = sign, 1 if i in (1, 2) else -1, 1 if i in (2, 3) else -1
                    p = Vector([sg[a] * (half[a] - (0 if a == axis else bevel)) for a in range(3)])
                    if top != 1 and p.y > 0:
                        p.x *= top; p.z *= top
                    if name in skip and not bevel:
                        continue
                    k = self._vert(turn @ p + at, paint(p, face) if callable(paint) else paint, glow, tint)
                    self.n[k] = (turn @ face).normalized()
                    corner[axis, tuple(sg)] = k
                if name in skip:
                    continue
                q = [corner[axis, t] for t in [tuple(sign if a == axis else (1 if (i in (1, 2) if a == (axis + 1) % 3 else i in (2, 3)) else -1) for a in range(3)) for i in range(4)]]
                self._faces([q], at)
        if bevel:
            for a in range(3):          # edges running along axis a
                b, c = (a + 1) % 3, (a + 2) % 3
                for sb in (-1, 1):
                    for sc in (-1, 1):
                        sg = lambda sa: tuple(sa if x == a else sb if x == b else sc for x in range(3))
                        if any('+-'[v < 0] + 'xyz'[x] in skip for x, v in ((b, sb), (c, sc))):
                            continue
                        self._faces([[corner[b, sg(-1)], corner[b, sg(1)], corner[c, sg(1)], corner[c, sg(-1)]]], at)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        if any('+-'[v < 0] + 'xyz'[x] in skip for x, v in enumerate((sx, sy, sz))):
                            continue
                        self._faces([[corner[x, (sx, sy, sz)] for x in range(3)]], at)
        return self

    def sweep(self, path, side, width, height, paint, glow=0.0, tint=None, caps=True):
        """A square beam bent along a path. `side` is the direction its width points in."""
        path, side = [Vector(p) for p in path], Vector(side).normalized()
        frames = []
        for i, p in enumerate(path):
            d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            up = side.cross(d).normalized()
            frames.append((p, up, d))
        ring = lambda p, up: [p + side * a * width / 2 + up * b * height / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for (p, u, d), (q, w, _) in zip(frames, frames[1:]):
            A, B = ring(p, u), ring(q, w)
            mid = (p + q) / 2
            for k in range(4):
                m = (k + 1) % 4
                pts = [A[k], A[m], B[m], B[k]]
                self.poly(pts, sum(pts, Vector()) / 4 - mid, paint, glow, tint)
        if caps:
            self.poly(ring(frames[0][0], frames[0][1]), -frames[0][2], paint, glow, tint)
            self.poly(ring(frames[-1][0], frames[-1][1]), frames[-1][2], paint, glow, tint)
        return self

    def normals(self):
        out = [Vector() for _ in self.v]
        for f in self.f:
            a = self.v[f[0]]
            for i in range(1, len(f) - 1):
                n = (self.v[f[i]] - a).cross(self.v[f[i + 1]] - a)
                for k in (f[0], f[i], f[i + 1]):
                    out[k] += n
        return [self.n.get(i) or (n.normalized() if n.length > 1e-12 else Vector((0, 1, 0))) for i, n in enumerate(out)]

    def lathe(self, profile, seg, paint, glow=0.0, tint=None, at=(0, 0, 0), squash=(1, 1), away=None, bend=None):
        """Spin a profile of (radius, y). paint(point, share along the profile, angle) -> colour. Angle 0 faces the front."""
        at = Vector(at)
        rings = []
        for i, (r, y) in enumerate(profile):
            t = i / (len(profile) - 1)
            ring = []
            for k in range(1 if r < 1e-5 else seg):
                a = k / seg * TAU
                p = Vector((math.sin(a) * r * squash[0], y, math.cos(a) * r * squash[1]))
                if bend:
                    p = Vector(bend(p))
                ring.append(self._vert(p + at, paint(p, t, a), glow, tint))
            rings.append(ring)
        faces = []
        for a, b in zip(rings, rings[1:]):
            for k in range(seg):
                n = (k + 1) % seg
                q = [a[k % len(a)], a[n % len(a)], b[n % len(b)], b[k % len(b)]]
                q = list(dict.fromkeys(q))
                if len(q) > 2:
                    faces.append(q)
        # the whole skin faces one way: outwards for most of its area, so hollows and waists come out right
        away = Vector(away) if away is not None else at + Vector((0, sum(y for _, y in profile) / len(profile), 0))
        vote = 0
        for f in faces:
            a, b, c = (self.v[i] for i in f[:3])
            vote += (b - a).cross(c - a).dot((sum((self.v[i] for i in f), Vector()) / len(f) - away).normalized())
        self.f += [tuple(f) if vote >= 0 else tuple(reversed(f)) for f in faces]
        return self

    def ball(self, at, size, seg, rings, paint, glow=0.0, tint=None, bend=None):
        sx, sy, sz = size
        prof = [(math.sin(i / rings * math.pi) * 0.5, -math.cos(i / rings * math.pi) * 0.5 * sy) for i in range(rings + 1)]
        prof[0], prof[-1] = (0, -sy / 2), (0, sy / 2)
        return self.lathe(prof, seg, paint, glow, tint, at, (sx, sz), bend=bend)

    def surface(self):
        return BVHTree.FromPolygons(self.v, self.f)

    def patch(self, skin, center, normal, up, size, seg, rings, paint, glow=0.0, tint=None, lift=0.012, puff=0.0, turn=0.0, away=(0, 0, 0)):
        """A disc laid onto another surface: eyes, cheeks, spots. paint(u, v, share from the middle) with u, v in -1..1."""
        n = Vector(normal).normalized()
        side = Vector(up).cross(n).normalized()
        top = n.cross(side)
        side, top = side * math.cos(turn) + top * math.sin(turn), top * math.cos(turn) - side * math.sin(turn)
        rows = []
        for i in range(rings + 1):
            f = i / rings
            row = []
            for k in range(1 if i == 0 else seg):
                a = k / seg * TAU
                u, v = math.cos(a) * f, math.sin(a) * f
                from_ = Vector(center) + side * u * size[0] + top * v * size[1] + n * 1.0
                hit, hn, _, _ = skin.ray_cast(from_, -n)
                if hit is None:
                    raise ValueError('patch misses the surface')
                gl = glow(u, v, f) if callable(glow) else glow
                row.append(self._vert(hit + n * (lift + puff * math.sqrt(max(0, 1 - f * f))), paint(u, v, f), gl, tint))
            rows.append(row)
        faces = []
        for a, b in zip(rows, rows[1:]):
            for k in range(seg):
                m = (k + 1) % seg
                q = list(dict.fromkeys([a[k % len(a)], a[m % len(a)], b[m], b[k]]))
                faces.append(q)
        self._faces(faces, away)
        return self

    def stroke(self, skin, points, width, color, count=9, glow=0.0, tint=0.0, lift=0.012, away=(0, 0, 0), taper=0.45):
        """A brush line on the front of a surface, thinner at its ends. Points are (x, y)."""
        line = curve([(x, y, 0) for x, y in points], count)
        rows = []
        for i, p in enumerate(line):
            d = (line[min(i + 1, count - 1)] - line[max(i - 1, 0)]).normalized()
            across = Vector((-d.y, d.x, 0))
            t = i / (count - 1)
            w = width / 2 * (taper + (1 - taper) * math.sqrt(max(0, 1 - (2 * t - 1) ** 2)))
            end = 0.5 * w if i in (0, count - 1) else w
            row = []
            for s, h in ((-end, 0.0), (0, width * 0.22), (end, 0.0)):
                q = p + across * s - (d * w * 0.5 if i == 0 and s == 0 else Vector()) + (d * w * 0.5 if i == count - 1 and s == 0 else Vector())
                hit, _, _, _ = skin.ray_cast(Vector((q.x, q.y, 3)), Vector((0, 0, -1)))
                row.append(self._vert(hit + Vector((0, 0, lift + h)), color, glow, tint))
            rows.append(row)
        faces = []
        for a, b in zip(rows, rows[1:]):
            faces += [[a[0], a[1], b[1], b[0]], [a[1], a[2], b[2], b[1]]]
        self._faces(faces, away)
        return self


# ---------- shared paint for props ----------
WOOD, WOOD_DARK, WOOD_LIGHT = rgb(0x8a5a34), rgb(0x52301e), rgb(0xc48a52)
STONE, STONE_DARK, STONE_LIGHT = rgb(0xa79f98), rgb(0x6d6470), rgb(0xd6cec0)
GOLD, GOLD_DARK, GOLD_LIGHT = rgb(0xf2bc3e), rgb(0xa8661c), rgb(0xffe794)
IRON, IRON_LIGHT = rgb(0x4a4756), rgb(0x8d8a9c)
grey = lambda v: (v, v, v)


def shade(dark, main, light, h):
    """Painted light on a box: light on top, darker towards the ground."""
    def paint(p, n):
        if n.y > 0.5:
            return light
        return mix(dark, main, smooth(-h / 2, h / 2, p.y) * 0.85 + 0.15)
    return paint


wood = lambda h: shade(WOOD_DARK, WOOD, WOOD_LIGHT, h)
stone = lambda h: shade(STONE_DARK, STONE, STONE_LIGHT, h)
gold = lambda h: shade(GOLD_DARK, GOLD, GOLD_LIGHT, h)


# ---------- into Blender and out to the game ----------
def preview_material():
    m = bpy.data.materials.get('shroom_paint')
    if m:
        return m
    m = bpy.data.materials.new('shroom_paint')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    paint = nodes.new('ShaderNodeVertexColor'); paint.layer_name = 'Color'
    glow = nodes.new('ShaderNodeAttribute'); glow.attribute_name = '_GLOW'
    links.new(paint.outputs[0], bsdf.inputs['Base Color'])
    links.new(glow.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1
    bsdf.inputs['Roughness'].default_value = 0.8
    return m


def check(model, name, part):
    """Blender itself crashes on malformed faces, so stop here with an error instead."""
    seen = set()
    for k, f in enumerate(part.f):
        key = frozenset(f)
        wrong = ('index out of range' if min(f) < 0 or max(f) >= len(part.v) else 'repeats a corner' if len(key) != len(f)
                 else 'has fewer than 3 corners' if len(f) < 3 else 'uses the same corners as another face' if key in seen else None)
        if wrong:
            raise ValueError(f'{model}, {name}: face {k} {tuple(f)} {wrong}')
        seen.add(key)


def build(model, parts, place=(0, 0, 0), slim=False):
    """slim leaves out glow and tint where a mesh has none, for a smaller file. parts: name -> (Part or None, parent name or None, pivot in game space). Objects are called <model>__<name>."""
    for name, (part, _, _) in parts.items():   # before anything old is removed
        if part:
            check(model, name, part)
    scene = bpy.context.scene
    old = bpy.data.collections.get(model)
    if old:
        for o in list(old.objects):
            data = o.data
            bpy.data.objects.remove(o)
            if data and not data.users:
                bpy.data.meshes.remove(data)
        bpy.data.collections.remove(old)
    box = bpy.data.collections.new(model)
    scene.collection.children.link(box)
    made, pivots = {}, {}
    blender = lambda p: Vector((p[0], -p[2], p[1]))
    for name, (part, parent, pivot) in parts.items():
        full, pivot = f'{model}__{name}', Vector(pivot)
        mesh = None
        if part:
            mesh = bpy.data.meshes.new(full)
            mesh.from_pydata([blender(v - pivot) for v in part.v], [], part.f)
            if mesh.validate():
                print(f'{full}: Blender had to repair this mesh')
            col = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
            glow = None if slim and not any(part.g) else mesh.attributes.new('_GLOW', 'FLOAT_VECTOR', 'POINT')
            tint = None if slim and not any(part.t) else mesh.attributes.new('_TINT', 'FLOAT', 'POINT')
            for i, (c, g, t) in enumerate(zip(part.c, part.g, part.t)):
                c = linear(c)
                col.data[i].color = (*c, 1)
                if glow:
                    glow.data[i].vector = tuple(v * g for v in c)
                if tint:
                    tint.data[i].value = t
            mesh.color_attributes.active_color = mesh.color_attributes['Color']
            mesh.shade_smooth()
            mesh.materials.append(preview_material())
            mesh.normals_split_custom_set_from_vertices([blender(n) for n in part.normals()])
        o = bpy.data.objects.new(full, mesh)
        box.objects.link(o)
        if parent:
            o.parent = made[parent]
            o.location = blender(pivot - pivots[parent])
        else:
            o.location = blender(pivot) + Vector(place)
        made[name], pivots[name] = o, pivot
    return made


def export(made, path):
    root = next(iter(made.values()))
    at = root.location.copy()
    root.location = (0, 0, 0)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    hidden = [o for o in made.values() if o.hide_get()]
    for o in made.values():
        o.hide_set(False)
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
        export_tangents=False, export_texcoords=False, export_vertex_color='ACTIVE', export_attributes=True, export_materials='PLACEHOLDER',
        export_animations=False, export_skins=False, export_cameras=False, export_lights=False, export_extras=False)
    for o in hidden:
        o.hide_set(True)
    root.location = at


def triangles(made):
    out = {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in made.items() if o.data}
    return out, sum(out.values())
