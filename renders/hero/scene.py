#!/usr/bin/env python3
"""StorePublish hero: the phone in a bright photo studio, 72 frames, Blender Cycles on CPU.

    pip install bpy pillow numpy fonttools brotli skia-pathops OpenEXR
    python renders/hero/scene.py --frames 8,30,48,64 --out renders/hero/stills

Writes OUT/000.webp (008_5.webp for frame 8.5; picture on the page colour #f5f5f7) and OUT/uv/000.png, 16-bit RGBA, linear values:
    R = U, G = V (origin top left of the icon), B = (slot + 1) / 32, A = visible share of the icon's front face
(--uvext webp writes the same map in 8 bit)
Slots: 0-11 are the grid, left to right then top to bottom; 12-15 are the dock, left to right.
Every frame depends on its number alone (fixed seed, no simulation), so frames can be split over any number of machines.
"""
import argparse, io, math, os, re, struct, sys, tempfile, time, zlib

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.geometry import tessellate_polygon
from PIL import Image

# ================== the big word: change it here ==================
WORD = "STORE"
FONT = "fonts/hanken-grotesk-latin-wght-normal.woff2"   # .ttf .otf .woff .woff2: path next to this file, or an https URL
FONT_AXES = dict(wght=650)                              # variable-font settings; ignored for a static font
WORD_HEIGHT = .52                                       # letter height, share of the phone height (real size)
WORD_BEHIND = 1.05                                      # how far behind the phone it stands, m
# ==================================================================

HERE = os.path.dirname(os.path.abspath(__file__))
MM = 0.01                      # the phone is built 10x life size, so the studio is a real room
PW, PH, PD = 71.5, 149.6, 8.3  # phone, mm
FRAMES = 72
PAGE = (245, 245, 247)         # page colour the picture has to melt into


# ------------------------------------------------------------------ command line
def parse_args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument("--frames", default="0-71", help='"0-71", "0-71:3", "8,30,48" or in-between frames "8.5-21.5:1"')
    p.add_argument("--size", type=int, default=1200)
    p.add_argument("--samples", type=int, default=64)
    p.add_argument("--noise", type=float, default=0.02, help="adaptive sampling threshold, 0 = off")
    p.add_argument("--out", default=os.path.join(HERE, "stills"))
    p.add_argument("--ext", default="webp", choices=["webp", "png", "jpg"])
    p.add_argument("--quality", type=int, default=100, help="webp/jpg quality; 100 = lossless webp, the only way webp holds #f5f5f7 exactly")
    p.add_argument("--threads", type=int, default=0)
    p.add_argument("--uv", choices=["yes", "no", "only"], default="yes")
    p.add_argument("--uvext", choices=["png", "webp"], default="png", help="png = 16 bit, webp = 8 bit lossless, much lighter")
    p.add_argument("--dither", choices=["yes", "no"], default="no", help="fine grain against banding; doubles the size of a lossless file")
    p.add_argument("--resume", action="store_true", help="skip frames already on disk")
    p.add_argument("--crop", default="", help="x0,y0,x1,y1 in 0..1, top left origin: draft of one area")
    return p.parse_args(a)


def parse_frames(s):
    out = []
    for part in s.split(","):
        m = re.fullmatch(r"([\d.]+)(?:-([\d.]+))?(?::([\d.]+))?", part.strip())
        a, b, st = float(m[1]), float(m[2] or m[1]), float(m[3] or 1)
        out += [a + st * i for i in range(int((b - a) / st + 1e-6) + 1)]
    return [int(f) if f == int(f) else f for f in out]


def stem(f):
    """file name of a frame: 8 -> 008, 8.5 -> 008_5"""
    return f"{int(f):03d}" + ("" if f == int(f) else "_" + f"{f % 1:g}"[2:])


def put(im, path, **kw):
    """save under a temporary name first, so a file that exists is always complete"""
    im.save(path + ".part", os.path.splitext(path)[1][1:].replace("jpg", "jpeg"), **kw)
    os.replace(path + ".part", path)


ARGS = parse_args()
SIZE = ARGS.size
FW = FH = 1200                 # layout pixels, whatever the output size


# ------------------------------------------------------------------ small maths
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


NAVY, STEEL, ICE, INK = srgb("#022640"), srgb("#5786AB"), srgb("#DCEBF7"), srgb("#05070b")


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


SUB = 4
GRID = np.arange(-8 * SUB, (FRAMES + 8) * SUB + 1) / SUB


def track(keys, sigma=2.2):
    """Monotone cubic through (frame, value) keys, then a gaussian: no overshoot, no jerk."""
    x = np.array([k[0] for k in keys], float)
    y = np.array([k[1] for k in keys], float)
    h, d = np.diff(x), np.diff(y) / np.diff(x)
    m = np.zeros(len(x))
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0], m[-1] = d[0] if len(d) == 1 else 0, d[-1] if len(d) == 1 else 0
    g = np.clip(GRID, x[0], x[-1])
    i = np.clip(np.searchsorted(x, g, "right") - 1, 0, len(h) - 1)
    t = (g - x[i]) / h[i]
    v = ((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i]
         + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])
    if sigma:
        r = int(sigma * SUB * 4)
        k = np.exp(-.5 * (np.arange(-r, r + 1) / (sigma * SUB)) ** 2)
        v = np.convolve(np.pad(v, r, "edge"), k / k.sum(), "valid")
    return lambda f: float(np.interp(f, GRID, v))


def lin(a):
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def delin(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


# ------------------------------------------------------------------ the move
# rel  which side of the phone faces the camera, degrees (0 screen, 180 back); the phone turns, the camera stays
# r    camera distance, m
CAM_Z, LENS = 1.32, 72.0                # level camera, frame slid down: verticals stay vertical
HORIZON = 372                           # layout row of the horizon
FPX = LENS / 36 * FW
TR = dict(
    rel=track([(0, 203), (8, 219), (15, 285), (23, 341), (34, 348), (52, 353), (71, 357)], 2.0),
    r=track([(0, 5.95), (50, 5.95), (71, 6.45)], 3.0),
)


def phone_matrix(f):
    """phone space (x right, y up, z out of the screen, metres) -> world"""
    base = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()
    return Matrix.Translation((0, 0, PH / 2 * MM)) @ Matrix.Rotation(math.radians(-TR["rel"](f)), 4, "Z") @ base


def cam_pos(f):
    return Vector((0, -TR["r"](f), CAM_Z))


def project(p, f):
    """world point -> layout pixel"""
    d = Vector(p) - cam_pos(f)
    return FW / 2 + d.x / d.y * FPX, HORIZON - d.z / d.y * FPX


def unproject(u, v, dist, f):
    return cam_pos(f) + Vector(((u - FW / 2) / FPX, 1, (HORIZON - v) / FPX)) * dist


# ------------------------------------------------------------------ mesh tools
def link(ob, coll=None):
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def mesh_ob(name, verts, faces, mats=(), midx=None, uvs=None, sharp=35, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats:
        me.materials.append(m)
    if midx is not None:
        me.polygons.foreach_set("material_index", np.asarray(midx, np.int32))
    if uvs is not None:
        layer = me.uv_layers.new(name="UVMap")
        layer.data.foreach_set("uv", np.asarray([c for f in uvs for uv in f for c in uv], np.float32))
    finish(me, sharp)
    ob = link(bpy.data.objects.new(name, me))
    if parent:
        ob.parent = parent
    return ob


def finish(me, sharp=35):
    """smooth shading with hard edges above `sharp` degrees"""
    me.update()
    n = len(me.polygons)
    me.polygons.foreach_set("use_smooth", np.ones(n, bool))
    nor = np.zeros(n * 3, np.float32)
    me.polygons.foreach_get("normal", nor)
    nor = nor.reshape(-1, 3)
    pairs = {}
    for p in me.polygons:
        for k in p.edge_keys:
            pairs.setdefault(k, []).append(p.index)
    lim = math.cos(math.radians(sharp))
    flags = np.zeros(len(me.edges), bool)
    for i, e in enumerate(me.edges):
        ps = pairs.get(e.key, ())
        flags[i] = len(ps) == 2 and float(nor[ps[0]] @ nor[ps[1]]) < lim
    at = me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
    at.data.foreach_set("value", flags)
    me.update()


def rrect(w, h, r, n=2.45, seg=26):
    """rounded rectangle with continuous-curvature corners: points and inward normals, CCW"""
    pts = []
    for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        cx, cy = sx * (w / 2 - r), sy * (h / 2 - r)
        for i in range(seg + 1):
            t = math.pi / 2 * i / seg
            c, s = max(0, math.cos(t)) ** (2 / n), max(0, math.sin(t)) ** (2 / n)
            x, y = ((c, s), (-s, c), (-c, -s), (s, -c))[q]
            pts.append((cx + r * x, cy + r * y))
    pts = np.array(pts)
    keep = np.linalg.norm(pts - np.roll(pts, 1, 0), axis=1) > 1e-6
    return with_normals(pts[keep])


def circle(r, seg=96):
    a = np.arange(seg) / seg * 2 * math.pi
    p = np.stack([np.cos(a), np.sin(a)], 1)
    return p * r, -p


def with_normals(pts):
    nx, pv = np.roll(pts, -1, 0) - pts, pts - np.roll(pts, 1, 0)
    nx /= np.linalg.norm(nx, axis=1, keepdims=True)
    pv /= np.linalg.norm(pv, axis=1, keepdims=True)
    t = nx + pv
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return pts, np.stack([-t[:, 1], t[:, 0]], 1)


def arc(d0, z0, d1, z1, n=2.0, seg=10, start="z"):
    """quarter superellipse from (d0,z0) to (d1,z1); leaves along `start`"""
    out = []
    for i in range(seg + 1):
        t = math.pi / 2 * i / seg
        a, b = 1 - max(0, math.cos(t)) ** (2 / n), max(0, math.sin(t)) ** (2 / n)
        out.append((d0 + (d1 - d0) * a, z0 + (z1 - z0) * b) if start == "z" else (d0 + (d1 - d0) * b, z0 + (z1 - z0) * a))
    return out


def sweep(name, outline, profile, mats, pmat=None, closed=False, caps=(None, None), scale=MM, sharp=35, parent=None, flip=False, offset=(0, 0, 0)):
    """run `profile` [(inset, z)] round `outline`; caps = material index for first / last loop"""
    pts, nin = outline
    P, prof = len(pts), profile
    ox, oy, oz = offset
    verts, faces, midx, uvs = [], [], [], []
    ulen = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(pts, -1, 0) - pts, axis=1))])
    vlen = np.concatenate([[0], np.cumsum([math.dist(prof[i], prof[(i + 1) % len(prof)]) for i in range(len(prof))])])
    for d, z in prof:
        q = pts + nin * d
        verts += [((x + ox) * scale, (y + oy) * scale, (z + oz) * scale) for x, y in q]
    rows = len(prof) if closed else len(prof) - 1
    for r in range(rows):
        a, b = r * P, ((r + 1) % len(prof)) * P
        for i in range(P):
            j = (i + 1) % P
            f = [a + i, a + j, b + j, b + i]
            t = [(ulen[i], vlen[r]), (ulen[i + 1], vlen[r]), (ulen[i + 1], vlen[r + 1]), (ulen[i], vlen[r + 1])]
            faces.append(f)
            uvs.append(t)
            midx.append(pmat[r] if pmat else 0)
    for which, row in ((0, 0), (1, len(prof) - 1)):
        if caps[which] is not None:
            loop = [row * P + i for i in range(P)]
            loop = loop[::-1] if which == 0 else loop
            faces.append(loop)
            uvs.append([(verts[k][0], verts[k][1]) for k in loop])
            midx.append(caps[which])
    if flip:
        faces = [f[::-1] for f in faces]
        uvs = [u[::-1] for u in uvs]
    return mesh_ob(name, verts, faces, mats, midx, uvs, sharp, parent)


def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = mesh_ob(name, v, f, [mat])
    if bevel:
        md = ob.modifiers.new("b", "BEVEL")
        md.width, md.segments, md.limit_method = bevel, 2, "NONE"
    return ob


def boolean(ob, cutters, sharp=35):
    for c in cutters:
        md = ob.modifiers.new("cut", "BOOLEAN")
        md.operation, md.object, md.solver = "DIFFERENCE", c, "EXACT"
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = me
    finish(me, sharp)
    for c in cutters:
        bpy.data.objects.remove(c)
    return ob


# ------------------------------------------------------------------ SVG paths -> bezier curves
def svg_cubics(d):
    """list of contours, each a list of cubic segments (p0, c0, c1, p1)"""
    tok = re.findall(r"[MLHVQCAZ]|-?\d*\.?\d+", d)
    i, cur, start, segs, out, cmd = 0, np.zeros(2), np.zeros(2), [], [], ""

    def num():
        nonlocal i
        i += 1
        return float(tok[i - 1])

    def line(p):
        if np.linalg.norm(p - cur) > 1e-6:
            segs.append((cur, cur + (p - cur) / 3, cur + (p - cur) * 2 / 3, p))

    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]
            i += 1
        if cmd == "M":
            cur = start = np.array([num(), num()])
            cmd = "L"
        elif cmd in "LHV":
            p = np.array([num(), num()]) if cmd == "L" else np.array([num(), cur[1]]) if cmd == "H" else np.array([cur[0], num()])
            line(p)
            cur = p
        elif cmd == "C":
            a, b, p = (np.array([num(), num()]) for _ in range(3))
            segs.append((cur, a, b, p))
            cur = p
        elif cmd == "Q":
            c, p = (np.array([num(), num()]) for _ in range(2))
            segs.append((cur, cur + (c - cur) * 2 / 3, p + (c - p) * 2 / 3, p))
            cur = p
        elif cmd == "A":
            r, _, _, large, swp = num(), num(), num(), num(), num()
            p = np.array([num(), num()])
            half = (p - cur) / 2
            h = np.linalg.norm(half)
            r = max(r, h)
            side = 1 if (large != swp) else -1
            c = (cur + p) / 2 + side * math.sqrt(max(r * r - h * h, 0)) * np.array([-half[1], half[0]]) / h
            a0, a1 = math.atan2(*(cur - c)[::-1]), math.atan2(*(p - c)[::-1])
            if swp and a1 < a0:
                a1 += 2 * math.pi
            if not swp and a1 > a0:
                a1 -= 2 * math.pi
            n = max(1, math.ceil(abs(a1 - a0) / (math.pi / 2) - 1e-6))
            st = (a1 - a0) / n
            k = 4 / 3 * math.tan(st / 4)
            q = cur
            for s in range(n):
                u, w = a0 + st * s, a0 + st * (s + 1)
                e = c + r * np.array([math.cos(w), math.sin(w)])
                segs.append((q, q + k * r * np.array([-math.sin(u), math.cos(u)]), e - k * r * np.array([-math.sin(w), math.cos(w)]), e))
                q = e
            cur = p
        elif cmd == "Z":
            line(start)
            out.append(segs)
            segs, cur, cmd = [], start, ""
    return out + ([segs] if segs else [])          # a last open line counts too


def flatten(contours, xf=lambda q: q, steps=12, clear=0.0):
    """cubic contours -> polylines with inward mitred normals; outer rings run CCW, holes CW
    clear: no curve point stays closer than this to a sharp corner, or the bevel there would fold over itself"""
    loops = []
    for segs in contours:
        pts = []
        for s0, c0, c1, s1 in segs:
            straight = np.linalg.norm(np.cross(np.append(c0 - s0, 0), np.append(s1 - s0, 0))) + np.linalg.norm(np.cross(np.append(c1 - s0, 0), np.append(s1 - s0, 0))) < 1e-6
            n = 1 if straight else steps
            for i in range(n):
                t = i / n
                pts.append((1 - t) ** 3 * s0 + 3 * t * (1 - t) ** 2 * c0 + 3 * t * t * (1 - t) * c1 + t ** 3 * s1)
        pts = np.array([xf(q) for q in pts], float)
        pts = pts[np.linalg.norm(pts - np.roll(pts, 1, 0), axis=1) > 1e-7]
        if clear:
            a, b = pts - np.roll(pts, 1, 0), np.roll(pts, -1, 0) - pts
            turn = np.sum(a * b, 1) / (np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1))
            sharp = turn < math.cos(math.radians(25))
            if sharp.any():
                near = np.linalg.norm(pts[:, None] - pts[sharp][None], axis=2).min(1) < clear
                pts = pts[sharp | ~near]
        loops.append(pts)
    areas = [float(np.sum(l[:, 0] * np.roll(l[:, 1], -1) - l[:, 1] * np.roll(l[:, 0], -1))) / 2 for l in loops]
    if areas[int(np.argmax(np.abs(areas)))] < 0:
        loops = [l[::-1] for l in loops]
    out = []
    for l in loops:
        e1, e0 = np.roll(l, -1, 0) - l, l - np.roll(l, 1, 0)
        n1 = np.stack([-e1[:, 1], e1[:, 0]], 1) / np.linalg.norm(e1, axis=1, keepdims=True)
        n0 = np.stack([-e0[:, 1], e0[:, 0]], 1) / np.linalg.norm(e0, axis=1, keepdims=True)
        out.append((l, (n0 + n1) / np.maximum(1 + np.sum(n0 * n1, 1, keepdims=True), .35)))
    return out


def solid(name, loops, parts, mats):
    """parts: (profile [(inset, z)], material, cap) with cap +1 = lid on the last row, -1 = same lid facing the other way, 0 = none"""
    V, F, MI = [], [], []
    for prof, mi, cap in parts:
        last = []
        for pts, nin in loops:
            P, k = len(pts), len(V)
            for d, z in prof:
                V += [(x, y, z) for x, y in pts + nin * d]
            for r in range(len(prof) - 1):
                F += [(k + r * P + i, k + r * P + (i + 1) % P, k + (r + 1) * P + (i + 1) % P, k + (r + 1) * P + i) for i in range(P)]
                MI += [mi] * P
            last += [k + (len(prof) - 1) * P + i for i in range(P)]
        if cap:
            rings, at = [], 0
            for pts, _ in loops:
                rings.append([Vector((*V[last[at + i]][:2], 0)) for i in range(len(pts))])
                at += len(pts)
            for t in tessellate_polygon(rings):
                a, b, c = (last[i] for i in t)
                up = (V[b][0] - V[a][0]) * (V[c][1] - V[a][1]) - (V[b][1] - V[a][1]) * (V[c][0] - V[a][0]) > 0
                F.append((a, b, c) if up == (cap > 0) else (a, c, b))
                MI.append(mi)
    return mesh_ob(name, V, F, mats, MI, sharp=32)


# ------------------------------------------------------------------ materials
class Mat:
    """tiny node-graph builder: m("Type", input=value_or_socket) -> node"""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        if self.m.node_tree is None:
            self.m.use_nodes = True
        self.nt = self.m.node_tree
        self.nt.nodes.clear()

    def __call__(self, typ, props=None, **inp):
        n = self.nt.nodes.new("ShaderNode" + typ)
        for k, v in (props or {}).items():
            setattr(n, k, v)
        for k, v in inp.items():
            s = n.inputs[int(k[1:])] if re.fullmatch(r"i\d+", k) else n.inputs[k.replace("_", " ")]
            self.put(s, v)
        return n

    def put(self, s, v):
        if hasattr(v, "is_output") or isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, s)
        elif isinstance(v, bpy.types.Node):
            self.nt.links.new(v.outputs[0], s)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and s.type == "RGBA":
            s.default_value = (*v, 1)
        else:
            s.default_value = v

    def f(self, op, *a, clamp=False):
        n = self.nt.nodes.new("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        for s, v in zip(n.inputs, a):
            self.put(s, v)
        return n.outputs[0]

    def mix(self, fac, a, b):
        n = self.nt.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"
        for s, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            self.put(s, v)
        return n.outputs[2]

    def ramp(self, x, a, b, c=0.0, d=1.0, soft=True):
        n = self.nt.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP" if soft else "LINEAR"
        for s, v in zip(n.inputs, (x, a, b, c, d)):
            self.put(s, v)
        return n.outputs[0]

    def noise(self, vec, scale, detail=3, rough=.5):
        return self("TexNoise", Vector=vec, Scale=scale, Detail=detail, Roughness=rough).outputs[0]

    def scaled(self, vec, s):
        return self("VectorMath", {"operation": "MULTIPLY"}, i0=vec, i1=s).outputs[0]

    def out(self, sh, sample="NONE"):
        """sample: whether light sampling aims at this surface; large glowing faces are found without it"""
        self.put(self("OutputMaterial").inputs[0], sh)
        self.m.cycles.emission_sampling = sample
        return self.m


def simple(name, color, rough, metal=0.0, spec=.5, **kw):
    m = Mat(name)
    return m.out(m("BsdfPrincipled", Base_Color=color, Roughness=rough, Metallic=metal, Specular_IOR_Level=spec, **kw))


def img(name, arr):
    """float RGB(A) array, top row first, linear -> blender image"""
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, w, h, float_buffer=True, alpha=False)
    im.colorspace_settings.name = "Non-Color"
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = arr[::-1, :, :3]
    im.pixels.foreach_set(px.ravel())
    im.update()
    im.pack()
    return im


def m_titan():
    m = Mat("titan")
    uv = m("UVMap", {"uv_map": "UVMap"}).outputs[0]
    o = m("SeparateXYZ", Vector=m("TexCoord").outputs["Object"])
    brush = m.noise(m.scaled(uv, (.035, 34, 1)), 1.0, 4, .6)
    haze = m.noise(m.scaled(uv, (.03, .15, 1)), 1.0, 3)
    rough = m.f("ADD", m.ramp(brush, .25, .75, .18, .225), m.f("MULTIPLY", haze, .06))
    met = m("BsdfPrincipled", Base_Color=m.mix(brush, (.43, .445, .465), (.47, .485, .505)), Metallic=1.0, Roughness=rough, Anisotropic=.62,
            Tangent=m("Tangent", {"direction_type": "UV_MAP", "uv_map": "UVMap"}).outputs[0],
            Normal=m("Bump", Strength=.02, Distance=.0002, Height=brush).outputs[0])
    poly = m("BsdfPrincipled", Base_Color=(.105, .115, .13), Roughness=.42)
    x, y = m.f("ABSOLUTE", o.outputs[0]), o.outputs[1]
    w = .55 * MM

    def band(v, at):
        return m.f("LESS_THAN", m.f("ABSOLUTE", m.f("SUBTRACT", v, at * MM)), w)
    side = m.f("GREATER_THAN", x, 34 * MM)
    ends = m.f("GREATER_THAN", m.f("ABSOLUTE", y), 73 * MM)
    a = m.f("MULTIPLY", side, m.f("ADD", band(y, 57), band(y, -57)))
    b = m.f("MULTIPLY", ends, band(o.outputs[0], -19))
    return m.out(m("MixShader", i0=m.f("ADD", a, b, clamp=True), i1=met, i2=poly))


def m_back(name, rough, col, coat=0.0):
    m = Mat(name)
    p = m("TexCoord").outputs["Object"]
    fine = m.noise(p, 900, 2)
    return m.out(m("BsdfPrincipled", Base_Color=col, Roughness=m.f("ADD", rough, m.f("MULTIPLY", fine, .05)), IOR=1.52, Coat_Weight=coat, Coat_Roughness=.03,
                   Normal=m("Bump", Strength=.04, Distance=.0002, Height=fine).outputs[0]))


def m_coat(name, near, far, base=.05, edge=.5):
    """anti-reflection coated glass: clear, with a tinted reflection that shifts with angle"""
    m = Mat(name)
    fac = m("LayerWeight", Blend=.5).outputs["Facing"]
    tint = m.mix(m.ramp(fac, .05, .6), near, far)
    refl = m.f("ADD", base, m.f("MULTIPLY", m.f("POWER", fac, 3.0), edge))
    return m.out(m("MixShader", i0=refl, i1=m("BsdfTransparent"), i2=m("BsdfGlossy", Color=tint, Roughness=.015)))


DW, DH = (PW - 6.7) * MM, (PH - 6.7) * MM   # lit display, m


def m_screen():
    m = Mat("screen")
    o = m("SeparateXYZ", Vector=m("TexCoord").outputs["Object"])
    uv = m("CombineXYZ", X=m.f("ADD", m.f("DIVIDE", o.outputs[0], DW), .5), Y=m.f("ADD", m.f("DIVIDE", o.outputs[1], DH), .5)).outputs[0]
    pic = m("TexImage", {"image": img("wallpaper", wallpaper()), "extension": "EXTEND", "interpolation": "Cubic"}, Vector=uv).outputs[0]
    return m.out(m("BsdfPrincipled", Base_Color=(.0015, .002, .003), Roughness=.03, IOR=1.5, Specular_IOR_Level=.28, Emission_Color=pic, Emission_Strength=1.0))


# ------------------------------------------------------------------ pictures
def wallpaper(w=1296, h=2858):
    """folded silk of light, navy to ice, plus dock, clock and camera pill"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = x / w, y / w                       # y runs 0..2.2
    u, v = x * .80 + y * .60, y * .80 - x * .60
    img_ = np.zeros((h, w, 3), np.float32) + np.array(NAVY, np.float32) * .30
    img_ += np.array(NAVY, np.float32) * (.9 * np.exp(-((v - .75) / .55) ** 2))[..., None]
    folds = [(.30, .20, 2.3, .4, .30, .16, 1), (.55, .16, 2.9, 1.9, .22, .30, 0), (.74, .19, 2.1, 3.2, .34, .55, 1),
             (.97, .15, 2.7, 4.4, .24, .85, 0), (1.17, .17, 2.4, 5.6, .30, .50, 1), (1.42, .13, 3.0, .9, .26, .24, 0)]
    for c, amp, k, ph, wid, gain, up in folds:
        edge = c + amp * np.sin(k * u + ph) + .035 * np.sin(5.3 * u + ph * 2)
        d = (v - edge) * (1 if up else -1)
        body = np.exp(-np.maximum(d, 0) / (wid * .42)) * (1 / (1 + np.exp(np.clip(-d / .0035, -60, 60))))
        sheen = .55 + .45 * np.sin(k * 1.7 * u + ph * 1.3 + d * 9)
        t = np.clip(body * (.35 + .65 * sheen), 0, 1)[..., None] * gain
        crest = np.exp(-(d / .010) ** 2)[..., None] * gain * .55
        col = np.array(STEEL, np.float32) * 1.15 * (1 - t) + np.array(ICE, np.float32) * t
        occl = 1 - .55 * np.exp(-np.maximum(-d, 0) / .05) * (d < 0)       # each fold shades the one behind
        img_ = img_ * occl[..., None] * (1 - .55 * t) + col * t + np.array(ICE, np.float32) * crest * .6
    s = w / 64.8                                                   # px per mm
    px, py = np.meshgrid((np.arange(w) + .5) / s - 32.4, 71.45 - (np.arange(h) + .5) / s)

    def rr(cx, cy, ww, hh, r):
        qx, qy = np.abs(px - cx) - (ww / 2 - r), np.abs(py - cy) - (hh / 2 - r)
        sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
        return np.clip(.5 - sd * s, 0, 1)[..., None], sd
    dock, sd = rr(0, DOCK_Y, 60.0, 17.6, 6.4)
    soft = np.asarray(Image.fromarray((np.clip(img_, 0, 1) * 255).astype(np.uint8)).resize((w // 40, h // 40), Image.BOX).resize((w, h), Image.BICUBIC), np.float32) / 255
    img_ = img_ * (1 - dock) + dock * (soft * .55 + np.array((.030, .055, .085), np.float32))
    img_ += (np.exp(-(sd / .09) ** 2)[..., None]) * np.array((.05, .075, .10), np.float32)
    white = np.array((.80, .86, .92), np.float32)
    from PIL import ImageDraw, ImageFont
    lay = Image.new("L", (w * 2, h * 2), 0)
    dr = ImageDraw.Draw(lay)

    def rect(cx, cy, ww, hh, r, fill=255, line=0):
        b = [(cx - ww / 2 + 32.4) * s * 2, (71.45 - cy - hh / 2) * s * 2, (cx + ww / 2 + 32.4) * s * 2, (71.45 - cy + hh / 2) * s * 2]
        dr.rounded_rectangle(b, r * s * 2, fill=fill if not line else None, outline=fill if line else None, width=int(line * s * 2))
    for i in range(4):                                             # signal
        rect(18.2 + i * .82, 65.35 + .13 * i, .55, .85 + .28 * i, .15)
    rect(25.4, 65.6, 3.9, 1.9, .6, 150, .16)                          # battery
    rect(25.15, 65.6, 2.9, 1.25, .32)
    rect(0, -69.3, 21.5, .75, .37)                                 # home bar
    f = open_font(dict(wght=600))                                  # clock, in the face of the big word
    f.flavor = None
    ttf = io.BytesIO()
    f.save(ttf)
    probe = ImageFont.truetype(io.BytesIO(ttf.getvalue()), 1000).getbbox("4", anchor="ls")
    face = ImageFont.truetype(io.BytesIO(ttf.getvalue()), 2.25 * s * 2 * 1000 / -probe[1])       # digits 2.25 mm tall
    dr.text(((-23.4 + 32.4) * s * 2, (71.45 - 65.65 + 2.25 / 2) * s * 2), "9:41", 255, face, anchor="ms")
    lay = np.asarray(lay.resize((w, h), Image.LANCZOS), np.float32)[..., None] / 255
    img_ = img_ * (1 - lay * .92) + white * lay * .92
    pill, _ = rr(0, 65.55, 19.0, 5.6, 2.8)
    img_ *= 1 - pill
    r = np.hypot(px - 6.7, py - 65.55)
    img_ += (np.clip((1.45 - r) * s, 0, 1) * np.clip(r / 1.45, 0, 1) ** 2)[..., None] * np.array((.004, .007, .016), np.float32)
    return np.minimum(img_ * 1.25, .95).astype(np.float32)


# ------------------------------------------------------------------ icons on the home screen
ICON = 12.0
GX = [-21.6, -7.2, 7.2, 21.6]
DOCK_Y = -58.6
SLOTS = [(GX[i % 4], 50.0 - 17.2 * (i // 4)) for i in range(12)] + [(x, DOCK_Y) for x in GX]
FACE = float(lin(np.array(0xd9 / 255)))        # plain front, #d9d9d9; the real icon is laid over it later

# take-off frame, resting place (layout pixel, metres from the lens), yaw, pitch, roll; no block leans more than 25 degrees
FLY = [(23.0, 190, 205, 4.20, 8, -7, -7), (26.5, 352, 112, 5.10, 12, 6, 6), (25.0, 848, 118, 5.05, -13, 7, -6), (22.0, 1012, 212, 4.15, -16, -8, 7),
       (28.5, 92, 405, 3.50, 8, -4, 6), (32.0, 322, 322, 4.75, 11, -8, -9), (30.5, 882, 328, 4.75, -12, -7, 8), (27.5, 1110, 415, 3.45, -19, 8, -7),
       (35.0, 232, 478, 4.05, 15, -9, 8), (35.6, 388, 470, 5.05, 9, -6, -5), (36.0, 806, 470, 5.05, -10, 9, 6), (34.0, 976, 488, 4.00, -16, -8, -8),
       (37.0, 98, 958, 3.10, 9, -7, -8), (31.5, 318, 1016, 3.05, 12, -10, 7), (36.4, 886, 1010, 3.10, -13, -9, -7), (33.0, 1102, 962, 3.05, -18, 8, 8)]
FLIGHT = 14.0


def icon_state(i, f):
    """place, turn, scale and screen glow of block i"""
    t0, u, v, d, yw, pt, rl = FLY[i]
    sx, sy = SLOTS[i]
    m = phone_matrix(f)
    home = m @ Vector((sx * MM, sy * MM, (PD / 2 + .03) * MM))
    e = float(smooth(0, 1, (f - t0) / FLIGHT))
    ph = i * 2.399
    side = -1 if u < FW / 2 else 1
    away = max(0.0, f - 49.5 - 1.6 * (.5 + .5 * math.sin(ph * 1.9)))
    goal = unproject(u, v, d, 50)
    goal += Vector((side * (.00034 * d * away ** 2.2), 0, .03 * math.sin(f * .10 + ph)))
    front = home + (m.to_3x3() @ Vector((0, 0, 1))) * .9 + Vector((side * .06, 0, .05))      # lift straight off the glass first
    pos = home * (1 - e) ** 2 + front * (2 * e * (1 - e)) + goal * e * e
    sway = float(smooth(.4, 1, e))
    gq = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_quaternion() @ Quaternion((0, 1, 0), math.radians(yw + 2.5 * sway * math.sin(f * .085 + ph))) \
        @ Quaternion((1, 0, 0), math.radians(pt + 2 * sway * math.sin(f * .07 + ph * 1.7))) @ Quaternion((0, 0, 1), math.radians(rl))
    q = m.to_quaternion().slerp(gq, float(smooth(.08, 1, e)))
    k = 1 + .42 * float(smooth(0, 1, e))
    return pos, q, (k, k, k * max(.004, float(smooth(0, .16, e)))), 1 - float(smooth(.0, .30, e))


def icon_uv(m):
    o = m("SeparateXYZ", Vector=m("TexCoord").outputs["Object"])
    return m.f("ADD", m.f("DIVIDE", o.outputs[0], ICON * MM), .5), m.f("SUBTRACT", .5, m.f("DIVIDE", o.outputs[1], ICON * MM))


def build_icons(coll):
    m = Mat("icon_front")
    glow = m("ObjectInfo").outputs["Alpha"]
    grey = (FACE,) * 3
    fine = m.noise(m("TexCoord").outputs["Object"], 700, 2)
    front = m.out(m("BsdfPrincipled", Base_Color=m.mix(m.f("SUBTRACT", 1.0, glow), (0, 0, 0), grey), Roughness=.55, Specular_IOR_Level=.25, Emission_Color=grey, Emission_Strength=glow,
                    Normal=m("Bump", Strength=.03, Distance=.0002, Height=fine).outputs[0]))
    body = simple("icon_body", (.78, .79, .81), .30, spec=.5)
    t = 3.0
    rim = arc(.7, -t, 0, -t + .7, 2.0, 6, "d") + [(0, -.75)]
    lip = arc(0, -.55, .55, 0, 2.0, 8) + [(.9, 0)]
    prof = rim + lip
    pm = [0] * len(rim) + [1] * (len(lip) - 1)
    out = []
    for i in range(16):
        ob = sweep(f"icon_{i:02d}", rrect(ICON, ICON, 4.1, 2.5, 20), prof, [body, front], pmat=pm, caps=(0, 1))
        ob.rotation_mode = "QUATERNION"
        ob.pass_index = i
        coll.objects.link(ob)
        out.append(ob)
    return out


# ------------------------------------------------------------------ phone
def carve(shape, seam, gap):
    """an SVG shape with a groove of width `gap` taken out of it along the edge `seam`"""
    import pathops

    def path(d):
        o, segs = pathops.Path(), svg_cubics(d)
        pen = o.getPen()
        for ct in segs:
            pen.moveTo(tuple(map(float, ct[0][0])))
            for q in ct:
                pen.curveTo(*(tuple(map(float, c)) for c in q[1:]))
            pen.closePath() if d.rstrip().endswith("Z") else pen.endPath()
        return o
    cut = path(seam)
    cut.stroke(gap * 2, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    left = pathops.op(path(shape), cut, pathops.PathOp.DIFFERENCE)
    from fontTools.pens.svgPathPen import SVGPathPen
    pen = SVGPathPen(None, ntos=lambda v: f"{v:.3f}")
    left.draw(pen)
    return svg_cubics(re.sub(r"(?<=\d)-", " -", pen.getCommands()))


def build_phone(coll):
    root = bpy.data.objects.new("phone", None)
    link(root)
    ti, back = m_titan(), m_back("back_glass", .31, (.0008, .0085, .0330))
    gloss = m_back("plateau_glass", .10, (.0007, .0050, .0170))
    black = simple("bezel", (.0012, .0016, .0022), .03, spec=.5)
    dark = simple("cavity", (.002, .002, .003), .6)
    made = []

    def add(ob, sm=True):
        ob.parent = root
        coll.objects.link(ob)
        made.append(ob)
        return ob
    out = rrect(PW, PH, 15.2, 2.45, 34)
    # the side is one soft curve, nearly flat in the middle: a lamp shows up on it as a thin running line
    zs = 3.95 * np.sin(np.linspace(-1, 1, 41) * math.pi / 2)
    side = [(1.55 * (1 - max(0, 1 - abs(z / 3.95) ** 2.7) ** (1 / 2.7)), float(z)) for z in zs]
    prof = side + [(1.70, 3.95), (1.76, 3.88), (1.76, 3.0), (3.6, 3.0),
            (3.6, -3.0), (1.76, -3.0), (1.76, -3.88), (1.70, -3.95)]
    frame = sweep("frame", out, prof, [ti], closed=True)

    # slots for the keys, port and speaker, each with a small chamfered lip
    def basis(u, v, w):
        return Matrix((u, v, w)).transposed().to_4x4()
    SIDE = {"R": basis((0, 0, -1), (0, 1, 0), (1, 0, 0)), "L": basis((0, 0, 1), (0, 1, 0), (-1, 0, 0)), "B": basis((1, 0, 0), (0, 0, 1), (0, -1, 0))}
    OFF = {"R": Vector((PW / 2, 0, 0)), "L": Vector((-PW / 2, 0, 0)), "B": Vector((0, -PH / 2, 0))}

    def place(ob, side, along):
        ob.matrix_basis = Matrix.Translation((OFF[side] + (Vector((along, 0, 0)) if side == "B" else Vector((0, along, 0)))) * MM) @ SIDE[side]
        return ob
    keys = [("R", 25, 17.5, 0), ("R", -21, 16.5, 1), ("L", 45, 7.2, 0), ("L", 30, 11.5, 0), ("L", 15.5, 11.5, 0)]
    cut = []
    lip = [(0, -1.35), (0, -.11), (-.11, 0), (-.11, 1.2)]
    for side, at, ln, _ in keys:
        cut.append(place(sweep("c", rrect(2.76, ln + .26, 1.37, 2, 10), lip, [dark], caps=(0, 0)), side, at))
    cut.append(place(sweep("c", rrect(9.0, 3.1, 1.54, 2, 10), [(0, -1.7), (0, -.15), (-.15, 0), (-.15, 1)], [dark], caps=(0, 0)), "B", 0))
    for sgn in (-1, 1):
        for i in range(5):
            cut.append(place(sweep("c", circle(.72, 20), [(0, -1.5), (0, -.08), (-.08, 0), (-.08, 1)], [dark], caps=(0, 0)), "B", sgn * (10.4 + 2.5 * i)))
    bpy.context.view_layer.update()
    add(boolean(frame, cut, 32))
    for side, at, ln, flush in keys:
        top = .02 if flush else .42
        p = [(0, -1.2), (0, top - .30)] + arc(0, top - .30, .34, top, 2.0, 6)[1:] + [(.6, top)]
        add(place(sweep("key", rrect(2.5, ln, 1.24, 2, 10), p, [gloss if flush else ti], caps=(None, 0)), side, at))
    # front: one sheet of glass with a softly rolled edge, black border, lit display
    add(sweep("front", out, [(1.90, 3.1), (1.90, 3.66)] + arc(1.90, 3.66, 2.95, 4.15, 2.0, 9)[1:] + [(3.15, 4.15), (3.35, 4.15)], [black, m_screen()], caps=(None, 1)))
    # back glass
    add(sweep("back", out, [(1.90, -3.1), (1.90, -3.55)] + arc(1.90, -3.55, 3.3, -4.15, 2.0, 10)[1:] + [(3.8, -4.15), (4.4, -4.15)], [back], caps=(None, 0), flip=True))
    add(sweep("core", out, [(1.80, -3.2), (1.80, 3.2)], [dark]))

    # camera plateau
    pc = (12.9, 52.4, 0)
    pr = rrect(36.6, 37.6, 11.5, 2.45, 24)
    zt = -5.75
    add(sweep("plateau", pr, arc(-.8, -4.14, 0, -4.8, 2.0, 7, "d") + arc(0, -4.95, .8, zt, 2.0, 9) + [(1.3, zt), (1.7, zt)], [gloss], flip=True, offset=pc))
    lenses = [(8.7, 9.0), (8.7, -9.0), (-8.9, 0.0)]
    RL = 7.6
    loops = [[Vector((x, y, 0)) for x, y in pr[0] + pr[1] * 1.7]]
    for x, y in lenses:
        loops.append([Vector((x + a, y + b, 0)) for a, b in circle(RL - .1, 64)[0][::-1]])
    loops.append([Vector((-8.9 + a, 12.9 + b, 0)) for a, b in circle(3.05, 40)[0][::-1]])
    loops.append([Vector((-8.9 + a, -12.9 + b, 0)) for a, b in circle(2.75, 40)[0][::-1]])
    loops.append([Vector((-.9 + a, 13.6 + b, 0)) for a, b in circle(.42, 16)[0][::-1]])
    flat = [p for l in loops for p in l]
    tri = [t if (flat[t[1]] - flat[t[0]]).cross(flat[t[2]] - flat[t[0]]).z < 0 else t[::-1] for t in tessellate_polygon(loops)]
    add(mesh_ob("plateau_top", [((p.x + pc[0]) * MM, (p.y + pc[1]) * MM, zt * MM) for p in flat], tri, [gloss]))
    ring = simple("lens_ring", (.42, .44, .47), .17, 1.0)
    ring2 = simple("lens_ring_in", (.20, .215, .235), .24, 1.0)
    barrel = simple("barrel", (.004, .0045, .0055), .34, spec=.35)
    pupil = simple("pupil", (.0004, .0004, .0008), .10, spec=.3)
    c1, c2 = m_coat("coat_outer", (.30, .42, 1.0), (.75, .45, 1.0), .045, .55), m_coat("coat_mid", (.42, .16, 1.0), (.15, .55, .95), .16, .5)
    c3 = m_coat("coat_deep", (.12, .50, .85), (.60, .22, .95), .22, .5)

    def turned(name, c, pts, mats, pmat=None, cap=None, seg=128):
        """lathe: pts are (radius, height above the plateau)"""
        r0 = max(p[0] for p in pts)
        return add(sweep(name, circle(r0, seg), [(r0 - r, zt - h) for r, h in pts], mats, pmat, caps=(None, cap), flip=True, offset=(pc[0] + c[0], pc[1] + c[1], 0)))

    def dome(name, c, r, h0, rise, mat):
        n = 14
        return turned(name, c, [(r * math.cos(math.pi / 2 * i / n), h0 + rise * math.sin(math.pi / 2 * i / n)) for i in range(n)] + [(r * .02, h0 + rise)], [mat], cap=0)
    for c in lenses:
        rim = [(7.75, -.35), (7.75, .02), (RL, .10), (RL, 1.45), (RL - .10, 1.72), (RL - .32, 1.88), (RL - .55, 1.92), (6.78, 1.92), (6.66, 1.86), (6.52, 1.60), (6.50, 1.30)]
        turned("lens_ring", c, rim, [ring])
        steps, r, h = [(6.50, 1.32)], 6.45, 1.05
        while r > 4.5:
            steps += [(r, h), (r - .10, h - .02), (r - .12, h - .22), (r - .30, h - .24)]
            r, h = r - .34, h - .26
        steps += [(4.35, h), (4.30, h - .1)]
        turned("barrel", c, steps, [barrel])
        turned("inner_ring", c, [(4.42, h + .02), (4.36, h + .12), (4.12, h + .12), (4.02, h - .02), (3.90, h - .30)], [ring2])
        turned("floor", c, [(4.3, h - .28), (2.3, h - .40), (2.2, h - .62)], [barrel])
        turned("pupil", c, [(2.4, h - .60), (.05, h - .64)], [pupil], cap=0, seg=48)
        dome("glass_deep", c, 2.35, h - .52, .34, c3)
        dome("glass_mid", c, 4.0, h - .20, .52, c2)
        dome("glass_front", c, 6.56, 1.62, .16, c1)
    fl, se = (-8.9, 12.9), (-8.9, -12.9)
    lamp = simple("flash", (.78, .70, .50), .28, Coat_Weight=1.0, Coat_Roughness=.02)
    pts = [(2.75, .02)]
    for i in range(9):
        rr_ = 2.7 - i * .28
        pts += [(rr_, .02), (rr_ - .20, .11), (rr_ - .22, .02)]
    turned("flash_ring", fl, [(3.10, -.2), (3.10, .10), (3.00, .18), (2.86, .18), (2.78, .08), (2.76, -.2)], [ring], seg=72)
    turned("flash", fl, pts + [(.1, .10)], [lamp], cap=0, seg=72)
    turned("sensor", se, [(2.78, -.3), (2.78, .0), (2.70, .05), (2.4, .05), (.1, .05)], [black], cap=0, seg=72)
    turned("mic", (-.9, 13.6), [(.46, -.02), (.40, -.35), (.05, -.36)], [dark], cap=0, seg=24)

    # SP mark, inlaid metal
    k = .080
    A = ("M434,149 L270,149 A76,76 0 0 0 270,301 L338,301 Q362,301 360,325 L355,352 Q372,330 411,330 L411,318 Q411,249 340,249 L270,249 "
         "A25,25 0 0 1 270,199 L388,199 Q398,199 404,191 Z")
    B = ("M386,221 L455,221 A80,80 0 0 1 455,381 L400,381 L388,415 L327,454 L355,352 Q372,330 411,330 L452,330 A29.5,29.5 0 0 0 452,271 L398,271 Q380,254 362,250 Z")
    # both pieces in one bright silver; a fine gap is cut where S runs over P (top) and P runs over S (bottom)
    bright = simple("mark", (.88, .91, .94), .17, .85)
    top = .15
    for d, seam in ((A, "M355,352 Q372,330 411,330"), (B, "M411,318 Q411,249 340,249")):
        loops = flatten(carve(d, seam, 6.5), lambda q: ((q[0] - 365) * k * MM, -(q[1] - 301.5) * k * MM), 16)
        prof = [(0, -.3 * MM), (0, (top - .05) * MM), (.015 * MM, (top - .015) * MM), (.05 * MM, top * MM), (.10 * MM, top * MM)]
        ob = solid("mark", loops, [(prof, 0, 1)], [bright])
        ob.matrix_basis = Matrix.Translation((0, 0, -4.15 * MM)) @ Matrix.Rotation(math.pi, 4, "Y")
        add(ob)
    return root


def open_font(axes):
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    path = FONT if os.path.isabs(FONT) else os.path.join(HERE, FONT)
    if FONT.startswith("http"):
        import urllib.request
        path = os.path.join(tempfile.gettempdir(), "hero_" + re.sub(r"\W+", "_", FONT)[-80:])
        if not os.path.exists(path):
            urllib.request.urlretrieve(FONT, path)
    f = TTFont(path)
    if "fvar" in f:
        f = instantiateVariableFont(f, {a.axisTag: min(max(axes.get(a.axisTag, a.defaultValue), a.minValue), a.maxValue) for a in f["fvar"].axes})
    return f


def load_font():
    """outlines of the capitals used, as SVG paths, plus cap height"""
    import pathops
    from fontTools.pens.svgPathPen import SVGPathPen
    f = open_font(FONT_AXES)
    gs, cm, out = f.getGlyphSet(), f.getBestCmap(), {}
    for ch in sorted(set(WORD)):
        shape = pathops.Path()
        gs[cm[ord(ch)]].draw(shape.getPen(glyphSet=gs))
        shape.simplify()                       # variable fonts draw some letters from overlapping strokes; weld them
        pen = SVGPathPen(None, ntos=lambda v: f"{v:.3f}")
        shape.draw(pen)
        out[ch] = svg_cubics(re.sub(r"(?<=\d)-", " -", pen.getCommands()))
    ys = [q[1] for sg in out["E"] for c in sg for q in c]
    return out, max(ys) - min(ys)


# ink-to-ink gaps in thousandths of the cap height, set by eye pair by pair
KERN = {"ST": 95, "TO": 62, "OR": 122, "RE": 112}


def build_word(mat):
    """solid painted blocks standing on the floor"""
    glyphs, capu = load_font()
    h = WORD_HEIGHT * PH * MM
    k = h / capu
    pen, put = 0.0, []
    for i, ch in enumerate(WORD):
        xs = [q[0] for ct in glyphs[ch] for sg in ct for q in sg]
        pen += KERN.get(WORD[i - 1] + ch, 110) * capu / 1000 if i else 0
        put.append((ch, pen - min(xs)))
        pen += max(xs) - min(xs)
    deep, b = .20, .006
    edge = [(b, -deep)] + arc(b, -deep, 0, -deep + b, 2, 5, "d")[1:] + arc(0, -b, b, 0, 2, 5) + [(b * 2.2, 0)]
    for ch, dx in put:
        loops = flatten(glyphs[ch], lambda q: ((q[0] + dx - pen / 2) * k, q[1] * k), 20, b * 2.6)
        low = min(float(p[:, 1].min()) for p, _ in loops)
        ob = solid(f"word_{ch}", loops, [(edge, 0, 1), ([(b, -deep)], 0, -1)], [mat])
        ob.matrix_world = Matrix.Translation((0, WORD_BEHIND, -low)) @ Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()
    return pen * k


# ------------------------------------------------------------------ studio
def aim(pos, target, roll=0.0):
    """matrix whose -Z looks from pos to target"""
    d = (Vector(target) - Vector(pos)).normalized()
    return Matrix.Translation(pos) @ d.to_track_quat("-Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, "Z")


def area(name, M, w, h, L, color=(1, 1, 1), coll=None):
    """area light with a given radiance, so a bigger box is not a brighter one"""
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape, ld.size, ld.size_y, ld.color = "RECTANGLE", w, h, color
    ld.energy = L * w * h * math.pi
    ob = link(bpy.data.objects.new(name, ld))
    ob.matrix_world = M
    ob.visible_camera = False
    if coll:
        ob.light_linking.receiver_collection = coll
    return ob


def build_studio(hero):
    paper = simple("paper", (.60, .60, .61), .9, spec=.0)
    fl = mesh_ob("floor", [(-14, -10, 0), (14, -10, 0), (14, 16, 0), (-14, 16, 0)], [(0, 1, 2, 3)], [paper])
    fl.is_shadow_catcher = True
    build_word(simple("word_paint", tuple(float(c) * 1.10 for c in lin(np.array((0xe4, 0xe5, 0xe9)) / 255)), .62, spec=.18))
    area("key", aim((-6.6, -8.2, 9.4), (0, .6, .5)), 6.6, 5.2, 13.5, (1.0, .955, .895))
    area("bounce", aim((4.6, -1.6, 2.0), (0, .3, .7)), 2.6, 3.2, 1.7, (.94, .97, 1.0))
    # two tall reflectors that only the phone sees: they draw the long clean lines down the metal
    area("line_L", aim((-2.5, -2.0, 1.2), (0, 0, .8)), .38, 3.4, 2.2, (1, .98, .95), hero)
    area("line_R", aim((2.7, -1.2, 1.2), (0, 0, .8)), .26, 3.4, 1.5, (.95, .975, 1), hero)
    # a low soft light far left that only the back glass sees: a broad sheen slides across it while the phone turns
    only = bpy.data.collections.new("back_only")
    for ob in hero.all_objects:
        if ob.type == "MESH" and any(s.material and s.material.name == "back_glass" for s in ob.material_slots):
            only.objects.link(ob)
    area("sheen", aim((-3.7, -1.0, 2.05), (0, 0, 1.0)), 1.3, 1.5, 7.0, (.93, .96, 1.0), only)
    # the room itself: even white for the light it gives, white behind and dark behind the camera for what shows in glass and metal
    w = bpy.data.worlds.new("room")
    bpy.context.scene.world = w
    if w.node_tree is None:
        w.use_nodes = True
    m = Mat.__new__(Mat)
    m.nt = w.node_tree
    m.nt.nodes.clear()
    d = m("SeparateXYZ", Vector=m("TexCoord").outputs["Generated"])
    back = m.ramp(d.outputs[1], -.25, .75, .07, .95)
    top = m.ramp(d.outputs[2], .35, .95, 0, .75)
    seen = m.f("MAXIMUM", back, top)
    k = m.mix(m("LightPath").outputs["Is Glossy Ray"], (.40, .40, .406), m("CombineColor", Red=seen, Green=seen, Blue=m.f("MULTIPLY", seen, 1.02)).outputs[0])
    m.put(m("OutputWorld").inputs[0], m("Background", Color=k, Strength=1.0))


# ------------------------------------------------------------------ scene and render
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.frame_start, sc.frame_end = 0, FRAMES - 1
    sc.view_settings.view_transform = "Standard"
    c = sc.cycles
    c.device, c.seed, c.use_animated_seed = "CPU", 7, True
    c.denoiser, c.denoising_input_passes, c.denoising_prefilter, c.denoising_quality = "OPENIMAGEDENOISE", "RGB_ALBEDO_NORMAL", "ACCURATE", "HIGH"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 6, 3, 4, 2, 16
    c.sample_clamp_indirect = 6.0
    c.caustics_reflective = c.caustics_refractive = False
    c.blur_glossy = .3
    r = sc.render
    r.film_transparent = True
    r.use_persistent_data = False
    r.use_compositing = r.use_sequencer = False
    if ARGS.threads:
        r.threads_mode, r.threads = "FIXED", ARGS.threads
    hero = bpy.data.collections.new("hero")
    sc.collection.children.link(hero)
    S = dict(sc=sc, phone=build_phone(hero), icons=build_icons(hero))
    build_studio(hero)
    bpy.context.view_layer.cycles.use_pass_shadow_catcher = True
    bpy.context.view_layer.update_render_passes()
    cd = bpy.data.cameras.new("cam")
    cd.sensor_fit, cd.sensor_width, cd.lens, cd.clip_start, cd.clip_end = "HORIZONTAL", 36, LENS, .05, 100
    cd.shift_y = (HORIZON - FH / 2) / FW
    S["cam"] = sc.camera = link(bpy.data.objects.new("cam", cd))
    S["cam"].rotation_euler = (math.pi / 2, 0, 0)
    # twin materials for the UV pass: icon fronts write their coordinates, all else is a hole
    m = Mat("uv_front")
    u, v = icon_uv(m)
    b = m.f("DIVIDE", m.f("ADD", m("ObjectInfo").outputs["Object Index"], 1.0), 32.0)
    S["uv_front"] = m.out(m("Emission", Color=m("CombineColor", Red=u, Green=v, Blue=b).outputs[0], Strength=1.0))
    m = Mat("hole")
    S["hole"] = m.out(m("Holdout"))
    return S


def apply(S, f):
    S["sc"].frame_set(int(f), subframe=f - int(f))
    S["cam"].location = cam_pos(f)
    S["phone"].matrix_world = phone_matrix(f)
    for i, ob in enumerate(S["icons"]):
        p, q, s, glow = icon_state(i, f)
        ob.location, ob.rotation_quaternion, ob.scale, ob.color = p, q, s, (1, 1, 1, glow)
    bpy.context.view_layer.update()


def shoot(sc, px, multi, depth="32"):
    r, im = sc.render, sc.render.image_settings
    r.resolution_x = r.resolution_y = px
    r.resolution_percentage = 100
    if hasattr(im, "media_type"):
        im.media_type = "MULTI_LAYER_IMAGE" if multi else "IMAGE"
    im.file_format = "OPEN_EXR_MULTILAYER" if multi else "OPEN_EXR"
    im.color_mode, im.color_depth = "RGBA", depth
    tmp = os.path.join(tempfile.gettempdir(), f"hero_{os.getpid()}.exr")
    r.filepath = tmp
    bpy.ops.render.render(write_still=True)
    import OpenEXR
    with OpenEXR.File(tmp, separate_channels=True) as fh:
        ch = {k: np.array(v.pixels, np.float32) for part in fh.parts for k, v in part.channels.items()}     # Blender writes one part per pass
    os.remove(tmp)
    return ch


def side_fade(f):
    """1 inside the picture, 0 at its left and right border: late in the move the blocks drift out there, and on the page they
    must melt away instead of being cut by an edge nobody can see. The rows of the big word are left alone."""
    g = (np.arange(SIZE) + .5) / SIZE
    x = smooth(.0, .085, np.minimum(g, 1 - g))
    y = g * FH
    rows = np.maximum(1 - smooth(514, 542, y), smooth(822, 842, y))
    return (1 - (1 - x)[None] * rows[:, None] * float(smooth(49, 55, f))).astype(np.float32)[..., None]


def picture(S, f):
    """phone and blocks over the page colour, with only the shadow taken from the floor"""
    sc, c = S["sc"], S["sc"].cycles
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.adaptive_min_samples = ARGS.samples, ARGS.noise > 0, max(ARGS.noise, 0), min(16, ARGS.samples)
    c.use_denoising, c.pixel_filter_type, c.filter_width = True, "BLACKMAN_HARRIS", 1.5
    if ARGS.crop:
        x0, y0, x1, y1 = map(float, ARGS.crop.split(","))
        sc.render.use_border, sc.render.use_crop_to_border = True, False
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, 1 - y1, 1 - y0
    ch = shoot(sc, SIZE, True, "16")

    def layer(key, names):
        hit = {k.rsplit(".", 1)[1]: v for k, v in ch.items() if k.split(".")[-2] == key}      # exact name: "Noisy ..." twins sit beside each layer
        return np.stack([hit[n] for n in names], -1)
    rgba, shade = layer("Combined", "RGBA"), layer("Shadow Catcher", "RGB")
    if ARGS.crop:
        shade = np.where(shade.sum(-1, keepdims=True) == 0, 1, shade)
    n = SIZE
    g = (np.arange(n) + .5) / n
    edge = smooth(.0, .10, np.minimum(g, 1 - g)).astype(np.float32)
    keep = (edge[None] * edge[:, None])[..., None]                    # no shadow may reach the border of the picture
    shade = 1 - np.clip(1 - np.clip(shade, 0, 1) ** 1.35, 0, 1) * keep     # slightly firmer shadow: it is all that draws the word
    a = np.clip(rgba[..., 3:], 0, 1)
    page = lin(np.array(PAGE, np.float32) / 255)
    fade = side_fade(f)
    y = delin(page + (np.maximum(rgba[..., :3], 0) + (1 - a) * page * shade - page) * fade) * 255
    touched = ((a > 1e-4) & (fade > .002)) | (shade < .9985)
    rng = np.random.default_rng(int(f * 4))
    y = np.where(touched, y + (rng.random(y.shape, np.float32) - .5) * (ARGS.dither == "yes"), np.array(PAGE, np.float32))
    return Image.fromarray(np.clip(np.round(y), 0, 255).astype(np.uint8))


def write_png16(path, a):
    """16-bit RGBA PNG; a is uint16 (h, w, 4)"""
    h, w = a.shape[:2]
    raw = a.astype(">u2").view(np.uint8).reshape(h, w * 8)
    sub = raw.copy()
    sub[:, 8:] -= raw[:, :-8]
    body = np.concatenate([np.ones((h, 1), np.uint8), sub], 1).tobytes()

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    with open(path, "wb") as fh:
        fh.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 16, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(body, 9)) + chunk(b"IEND", b""))


def uv_map(S, f, k=4):
    """k x k clean point samples per pixel; each pixel keeps the block that covers most of it, so ids never mix"""
    sc, c = S["sc"], S["sc"].cycles
    keep = {}
    for ob in sc.objects:
        if ob.type == "MESH":
            keep[ob] = [s.material for s in ob.material_slots]
            for j, s in enumerate(ob.material_slots):
                s.material = S["uv_front"] if ob in S["icons"] and j == 1 else S["hole"]
    lights = [o for o in sc.objects if o.type == "LIGHT"]
    floor = sc.objects["floor"]
    for o in lights:
        o.hide_render = True
    floor.is_shadow_catcher, floor.hide_render = False, True
    bpy.context.view_layer.cycles.use_pass_shadow_catcher = False
    bpy.context.view_layer.update_render_passes()
    c.samples, c.use_adaptive_sampling, c.use_denoising = 1, False, False
    c.pixel_filter_type, c.filter_width = "BOX", .01
    # only look where the blocks are
    uv = []
    for ob in S["icons"]:
        for x in (-6, 6):
            for y in (-6, 6):
                uv.append(project(ob.matrix_world @ Vector((x * MM, y * MM, 0)), f))
    uv = np.clip(np.array(uv) / FW, 0, 1)
    x0, y0, x1, y1 = [math.floor(v * SIZE) / SIZE for v in uv.min(0)] + [math.ceil(v * SIZE) / SIZE for v in uv.max(0)]
    out = np.zeros((SIZE, SIZE, 4), np.uint16)
    r = sc.render
    if x1 > x0 and y1 > y0:
        r.use_border, r.use_crop_to_border = True, False
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
        ch = shoot(sc, SIZE * k, False)
        a = np.stack([ch[n] for n in "RGBA"], -1).reshape(SIZE, k, SIZE, k, 4).transpose(0, 2, 1, 3, 4).reshape(SIZE, SIZE, k * k, 4)
        ids = np.where(a[..., 3] > .5, np.round(a[..., 2] * 32), 0).astype(np.int8)
        hits = np.stack([(ids == n).sum(-1) for n in range(1, 17)], -1)
        best, count = hits.argmax(-1) + 1, hits.max(-1)
        mine = (ids == best[..., None])[..., None]
        mean = (a[..., :2] * mine).sum(2) / np.maximum(count, 1)[..., None]
        on = count > 0
        for j, v in enumerate((mean[..., 0], mean[..., 1], best / 32, count / (k * k))):
            out[..., j] = np.where(on, np.round(np.clip(v * side_fade(f)[..., 0] if j == 3 else v, 0, 1) * 65535), 0)
    r.use_border = False
    for ob, ms in keep.items():
        for s, m in zip(ob.material_slots, ms):
            s.material = m
    for o in lights:
        o.hide_render = False
    floor.is_shadow_catcher, floor.hide_render = True, False
    bpy.context.view_layer.cycles.use_pass_shadow_catcher = True
    bpy.context.view_layer.update_render_passes()
    return out


def main():
    os.makedirs(os.path.join(ARGS.out, "uv") if ARGS.uv != "no" else ARGS.out, exist_ok=True)
    t0 = time.time()
    S = setup()
    print(f"scene ready in {time.time() - t0:.1f}s", flush=True)
    for f in parse_frames(ARGS.frames):
        p, q = os.path.join(ARGS.out, f"{stem(f)}.{ARGS.ext}"), os.path.join(ARGS.out, "uv", f"{stem(f)}.{ARGS.uvext}")
        if ARGS.resume and (ARGS.uv == "only" or os.path.exists(p)) and (ARGS.uv == "no" or os.path.exists(q)):
            continue
        apply(S, f)
        t = time.time()
        if ARGS.uv != "only":
            put(picture(S, f), p, quality=ARGS.quality, **({"method": 6, "lossless": ARGS.quality >= 100} if ARGS.ext == "webp" else {}))
        t1 = time.time()
        if ARGS.uv != "no":
            a = uv_map(S, f)
            if ARGS.uvext == "png":
                write_png16(q, a)
            elif a.any():                       # frames without a block in sight get no file
                put(Image.fromarray(np.round(a / 257).astype(np.uint8), "RGBA"), q, lossless=True, exact=True, quality=100, method=6)
        print(f"frame {stem(f)}  picture {t1 - t:6.1f}s  uv {time.time() - t1:5.1f}s  {p}", flush=True)


if __name__ == "__main__":
    main()
