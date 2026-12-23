#!/usr/bin/env python3
"""StorePublish hero: one continuous 226-frame shot, rendered with Blender Cycles (CPU).

    pip install bpy pillow numpy fonttools brotli
    python renders/hero/scene.py --frames 8,45,82 --orient land --size 1600x900 --samples 128 --out renders/hero/stills

--frames   "0-225", "0-225:3" or "8,45,82" (mix with commas)
--orient   land (1600x900) or port (720x1280): same room, separate camera move
Every frame is a pure function of its number: no simulation, no carried state, fixed seed. Any
split of the range over any number of machines gives the same pictures.
Icons: drop 512x512 PNGs in renders/hero/icons/00.png .. 12.png.
"""
import argparse, math, os, re, sys, tempfile, time

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.geometry import tessellate_polygon
from PIL import Image

# ================== giant words: change the typeface here ==================
FONT = "fonts/archivo-latin-wdth-normal.woff2"   # .ttf .otf .woff .woff2: path next to this file, or an https URL
FONT_AXES = dict(wght=690, wdth=125)             # variable-font settings; ignored for a static font
# ===========================================================================

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
MM = 0.01                      # the phone is built 10x life size, so the showroom is a real room
PW, PH, PD = 71.5, 149.6, 8.3  # phone, mm
FRAMES = 226
TUNNEL = Vector((200.0, 0, 0))  # the tunnel stands far away; the screen is a portal onto it


# ------------------------------------------------------------------ command line
def parse_args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument("--frames", default="8")
    p.add_argument("--orient", choices=["land", "port"], default="land")
    p.add_argument("--size", default="")
    p.add_argument("--samples", type=int, default=128)
    p.add_argument("--noise", type=float, default=0.02, help="adaptive sampling threshold, 0 = off")
    p.add_argument("--out", default=os.path.join(HERE, "stills"))
    p.add_argument("--ext", default="webp", choices=["webp", "png", "jpg"])
    p.add_argument("--quality", type=int, default=88)
    p.add_argument("--prefix", default="")
    p.add_argument("--threads", type=int, default=0)
    p.add_argument("--no-blur", action="store_true", help="turn motion blur off")
    p.add_argument("--save-blend", default="")
    p.add_argument("--crop", default="", help="x0,y0,x1,y1 in 0..1, top left origin: render only this part")
    return p.parse_args(a)


def parse_frames(s):
    out = []
    for part in s.split(","):
        m = re.fullmatch(r"(\d+)(?:-(\d+))?(?::(\d+))?", part.strip())
        a, b, st = int(m[1]), int(m[2] or m[1]), int(m[3] or 1)
        out += range(a, b + 1, st)
    return out


ARGS = parse_args()
LAND = ARGS.orient == "land"
RW, RH = map(int, (ARGS.size or ("1600x900" if LAND else "720x1280")).split("x"))
FW, FH = (1600, 900) if LAND else (720, 1280)   # layout pixels, whatever the output size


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


# ------------------------------------------------------------------ tone curve (shared by the
# grade and by its inverse, so photos and icons come out of the render in their own colours)
T0 = .58


def tone(rgb):
    peak = np.maximum(rgb.max(-1, keepdims=True), 1e-6)
    d = 1 - T0
    new = np.where(peak < T0, peak, 1 - d * d / (peak + d - T0))
    g = 1 - 1 / (.12 * (peak - new) + 1)
    return rgb * new / peak * (1 - g) + new * g


def untone(rgb, cap=.90):
    peak = np.maximum(rgb.max(-1, keepdims=True), 1e-6)
    p = np.minimum(peak, cap)
    d = 1 - T0
    old = np.where(p < T0, p, d * d / (1 - p) - d + T0)
    return rgb * old / peak


def lin(a):
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def delin(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


# ------------------------------------------------------------------ the move
# az    camera angle round the phone (0 looks at STORE, 90 BUILD, 180 SETUP, 270 LIVE)
# rel   which side of the phone faces the camera (0 screen, 180 back, 270 edge)
# r, z  camera distance and height, m;  lat  sideways offset once inside the tunnel
# a?    anchor point on the phone (mm, phone space);  u, v  where that point sits in the frame, px
# lens  mm on a 36 mm wide gate;  f?  focus point (mm, phone space);  stop  f-number
XCROSS = 151.5
if LAND:
    KEYS = dict(
        az=[(0, -2.0), (18, 1.5), (32, 87.5), (57, 92.0), (70, 177.5), (93, 182.0), (106, 267), (118, 269.5), (128, 270), (225, 270)],
        rel=[(0, 14), (18, 21), (32, 163), (45, 168), (57, 176), (70, 243), (82, 252), (93, 262), (106, 344), (118, 351), (131, 360), (225, 360)],
        r=[(0, 8.55), (8, 8.25), (18, 7.7), (32, 3.15), (45, 2.95), (57, 2.7), (70, 2.0), (82, 1.86), (93, 1.95), (106, 5.6), (118, 5.9), (131, 5.0),
           (142, 2.45), (XCROSS, .0415), (157, -1.75), (163.5, -3.7), (170.5, -6.0), (177.5, -7.9), (184.5, -10.2), (191.5, -12.1), (199, -14.5), (206.5, -16.4), (213, -18.4), (225, -23.5)],
        z=[(0, .64), (18, .62), (32, .50), (57, .56), (70, 1.02), (93, 1.10), (106, .84), (118, .80), (131, .78), (150, .82), (163, 1.12), (225, 1.12)],
        ax=[(0, 0), (18, 0), (32, 0), (57, 0), (70, -20), (93, -20), (106, 0), (225, 0)],
        ay=[(0, -74.8), (18, -74.8), (32, 74.8), (57, 74.8), (70, 34), (93, 24), (106, -30), (118, -30), (131, 3), (225, 3)],
        u=[(0, 800), (18, 800), (32, 1000), (45, 1010), (57, 1020), (70, 468), (82, 465), (93, 470), (106, 790), (118, 800), (225, 800)],
        v=[(0, 575), (18, 580), (32, 262), (45, 255), (57, 240), (70, 440), (93, 440), (106, 640), (118, 642), (131, 455), (225, 450)],
        lens=[(0, 50), (118, 50), (131, 47), (150, 36), (225, 35)],
        lat=[(0, 0), (148, 0), (163.5, .72), (177.5, -.72), (191.5, .72), (206.5, -.72), (214, -.15), (225, 0)],
        fx=[(0, 0), (18, 0), (32, 14), (57, 14), (70, -36), (93, -36), (106, 0), (225, 0)],
        fy=[(0, 0), (18, 0), (32, 45), (57, 45), (70, 30), (93, 30), (106, 10), (225, 0)],
        fz=[(0, 4), (18, 4), (32, -6), (57, -6), (70, 0), (93, 0), (106, 4), (225, 4)],
        stop=[(0, 2.8), (18, 2.8), (32, 2.6), (57, 2.6), (70, 3.4), (93, 3.4), (106, 1.8), (124, 1.8), (140, 4), (152, 9), (225, 9)],
    )
else:
    KEYS = dict(
        az=[(0, -2.0), (18, 1.5), (32, 87.5), (57, 92.0), (70, 177.5), (93, 182.0), (106, 267), (118, 269.5), (128, 270), (225, 270)],
        rel=[(0, 14), (18, 21), (32, 163), (45, 168), (57, 176), (70, 243), (82, 252), (93, 262), (106, 344), (118, 351), (131, 360), (225, 360)],
        r=[(0, 4.75), (8, 4.55), (18, 4.2), (32, 2.75), (45, 2.6), (57, 2.45), (70, 2.0), (82, 1.9), (93, 1.95), (106, 4.7), (118, 4.9), (131, 4.3),
           (142, 2.3), (XCROSS, .0415), (157, -1.75), (163.5, -3.7), (170.5, -6.0), (177.5, -7.9), (184.5, -10.2), (191.5, -12.1), (199, -14.5), (206.5, -16.4), (213, -18.4), (225, -23.5)],
        z=[(0, .64), (18, .62), (32, .50), (57, .56), (70, 1.02), (93, 1.10), (106, .84), (118, .80), (131, .78), (150, .82), (163, 1.12), (225, 1.12)],
        ax=[(0, 0), (70, -20), (93, -20), (106, 0), (225, 0)],
        ay=[(0, -74.8), (18, -74.8), (32, 74.8), (57, 74.8), (70, 34), (93, 24), (106, -74.8), (118, -74.8), (131, 3), (225, 3)],
        u=[(0, 360), (32, 380), (57, 380), (70, 330), (93, 330), (106, 360), (225, 360)],
        v=[(0, 822), (18, 828), (32, 300), (45, 292), (57, 280), (70, 560), (93, 560), (106, 835), (118, 830), (131, 600), (150, 560), (225, 540)],
        lens=[(0, 74), (118, 74), (131, 64), (150, 46), (163, 36), (225, 36)],
        lat=[(0, 0), (148, 0), (163.5, .95), (177.5, -.95), (191.5, .95), (206.5, -.95), (214, -.2), (225, 0)],
        fx=[(0, 0), (18, 0), (32, 14), (57, 14), (70, -36), (93, -36), (106, 0), (225, 0)],
        fy=[(0, 0), (18, 0), (32, 45), (57, 45), (70, 30), (93, 30), (106, 10), (225, 0)],
        fz=[(0, 4), (18, 4), (32, -6), (57, -6), (70, 0), (93, 0), (106, 4), (225, 4)],
        stop=[(0, 3.6), (18, 3.6), (32, 3.4), (57, 3.4), (70, 4), (93, 4), (106, 3), (124, 3), (140, 5), (152, 9), (225, 9)],
    )
TR = {k: track(v, 1.6 if k in ("r", "lat") else 2.2) for k, v in KEYS.items()}
TR.update(
    open=track([(0, 0), (131, 0), (146, 1.35), (225, 1.35)], 1.0),       # screen turning into the tunnel mouth
    room=track([(0, 1), (100, 1), (118, 2.3), (225, 2.3)], 3),            # house lights
    out=track([(0, 0), (101, 0), (118, 1), (225, 1)], 1.5),               # icons leaving the screen
    white=track([(0, 0), (209, 0), (214, .05), (220, .5), (224.5, 1), (225, 1)], .9),
)


# lamps fade out while nothing they touch is in view; a dark lamp costs no render time
SHOW = dict(
    STORE=track([(0, 1), (30, 1), (44, 0), (225, 0)], 1.5), BUILD=track([(0, 0), (6, 0), (18, 1), (70, 1), (84, 0), (225, 0)], 1.5),
    SETUP=track([(0, 0), (44, 0), (56, 1), (106, 1), (120, 0), (225, 0)], 1.5), LIVE=track([(0, 0), (80, 0), (92, 1), (152, 1), (156, 0), (225, 0)], 1),
    tunnel=track([(0, 0), (126, 0), (132, 1), (225, 1)], 1), rig=track([(0, 1), (152, 1), (156, 0), (225, 0)], 1))


def rotz(v, a):
    c, s = math.cos(a), math.sin(a)
    return Vector((v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]))


def phone_yaw(f):
    return math.radians(TR["az"](f) - TR["rel"](f) + (360 if TR["rel"](f) > 180 else 0) * 0)


def phone_matrix(f):
    """phone space (x right, y up, z out of the screen, metres) -> world"""
    base = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()
    return Matrix.Translation((0, 0, PH / 2 * MM)) @ Matrix.Rotation(phone_yaw(f), 4, "Z") @ base


def solve_aim(pos, point, u, v, fpx):
    """yaw and pitch, no roll, that put `point` at layout pixel (u, v)"""
    d = (Vector(point) - Vector(pos)).normalized()
    uu, vv = (u - FW / 2) / fpx, (FH / 2 - v) / fpx
    k = math.sqrt(1 + uu * uu + vv * vv)
    p = math.asin(max(-1, min(1, d.z * k / math.sqrt(1 + vv * vv)))) - math.atan(vv)
    fwd = math.cos(p) - vv * math.sin(p)
    return math.atan2(d.y, d.x) - math.atan2(fwd, uu), p


def camera(f):
    t = {k: fn(f) for k, fn in TR.items()}
    a = math.radians(t["az"])
    pos = Vector((t["r"] * math.sin(a), -t["r"] * math.cos(a), t["z"]))
    pos += Vector((math.cos(a), math.sin(a), 0)) * -t["lat"]
    fpx = t["lens"] / 36 * FW
    m = phone_matrix(f)
    straight = float(smooth(122, 131, f))
    pitch_t = math.atan((t["v"] - FH / 2) / fpx)
    if straight < 1:
        yaw, pitch = solve_aim(pos, m @ Vector((t["ax"] * MM, t["ay"] * MM, 0)), t["u"], t["v"], fpx)
        yaw = (yaw - a + math.pi) % (2 * math.pi) - math.pi + a
        yaw, pitch = yaw + (a - yaw) * straight, pitch + (0 * pitch_t - pitch) * straight
    else:
        yaw, pitch = a, 0.0
    q = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(math.pi / 2 + pitch, 3, "X")
    foc = m @ Vector((t["fx"] * MM, t["fy"] * MM, t["fz"] * MM))
    view = q @ Vector((0, 0, -1))
    d = max(.35, (foc - pos).dot(view))
    d = d + (3.4 - d) * float(smooth(136, 152, f))
    # portrait: slide the gate instead of tilting once the camera flies straight, verticals stay vertical
    shift = float(smooth(122, 150, f)) * (t["v"] - FH / 2) / FW
    return dict(pos=pos, rot=q, yaw=yaw, pitch=pitch, lens=t["lens"], fpx=fpx, focus=d, stop=t["stop"], shift=shift)


def ray(cam, u, v):
    d = Vector(((u - FW / 2) / cam["fpx"], (FH / 2 - v) / cam["fpx"] + 0, -1))
    return cam["rot"] @ d


def on_plane(cam, u, v, axis, value):
    d = ray(cam, u, v)
    return cam["pos"] + d * ((value - cam["pos"][axis]) / d[axis])


def in_tunnel(f):
    return TR["r"](f) < .0415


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
    """list of closed contours, each a list of cubic segments (p0, c0, c1, p1)"""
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
    return out


def flatten(contours, xf=lambda q: q, steps=12):
    """cubic contours -> polylines with inward mitred normals; outer rings run CCW, holes CW"""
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


LIVE_VALUES = []   # (socket or light, base value, function of frame)
HIDDEN = []        # (object, function of frame -> not rendered)


def anim(owner, base, fn):
    LIVE_VALUES.append((owner, base, fn))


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


def load_rgb(path, size=None):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    bg.alpha_composite(im)
    im = bg.convert("RGB")
    if size:
        im = im.resize(size, Image.LANCZOS)
    return lin(np.asarray(im, np.float32) / 255)


def m_floor():
    m = Mat("floor")
    p = m("NewGeometry").outputs["Position"]
    big, mid = m.noise(p, .55, 4, .55), m.noise(p, 3.1, 5, .62)
    wet = m.f("ADD", m.f("MULTIPLY", big, .62), m.f("MULTIPLY", mid, .38))
    fine = m.noise(p, 46, 2)
    rough = m.f("ADD", m.ramp(wet, .40, .62, .055, .25), m.f("MULTIPLY", fine, .03))
    chips = m("TexVoronoi", {"feature": "F1"}, Vector=p, Scale=38.0)
    c = m("SeparateColor", Color=chips.outputs["Color"]).outputs[0]
    spark = m.f("MULTIPLY", m.ramp(c, .72, 1.0), m.ramp(chips.outputs["Distance"], .42, .18))
    base = m.mix(m.f("MULTIPLY", spark, .55), tuple(x * .8 for x in INK), (.030, .040, .052))
    bump = m("Bump", Strength=.10, Distance=.004, Height=m.noise(p, 2.2, 3)).outputs[0]
    return m.out(m("BsdfPrincipled", Base_Color=base, Roughness=rough, IOR=1.46, Normal=bump))


def m_slat():
    m = Mat("slat")
    p = m("NewGeometry").outputs["Position"]
    rnd = m("ObjectInfo").outputs["Random"]
    grain = m.noise(m.scaled(p, (30, 30, 1.6)), 2.0, 5, .65)
    col = m.mix(grain, (.024, .030, .040), (.066, .078, .098))
    return m.out(m("BsdfPrincipled", Base_Color=col, Roughness=m.ramp(grain, .3, .8, .36, .52), Specular_IOR_Level=.4,
                   Normal=m("Bump", Strength=.25, Distance=.002, Height=grain).outputs[0]))


def m_acrylic(gain, fn=lambda f: 1.0):
    """opal acrylic sign face: even, a touch dimmer on the rounded lip and seen in the wet floor"""
    m = Mat("acrylic")
    g = m("NewGeometry")
    tc = m("TexCoord").outputs["Object"]
    nz = m("SeparateXYZ", Vector=m("TexCoord").outputs["Normal"]).outputs[2]
    y = m("SeparateXYZ", Vector=tc).outputs[1]
    face = m.f("MULTIPLY", m.ramp(nz, .15, 1.0, .22, 1.0), m.ramp(y, -.7, .7, .72, 1.10, False))
    glossy = m("LightPath").outputs["Is Glossy Ray"]
    lamp = m("Value").outputs[0]
    anim(lamp, gain, fn)
    st = m.f("MULTIPLY", m.f("MULTIPLY", face, lamp), m.ramp(glossy, 0, 1, 1, .22, False))
    return m.out(m("BsdfPrincipled", Base_Color=(.55, .58, .62), Roughness=.16, Emission_Color=(.88, .945, 1.0), Emission_Strength=st))


def m_emit(name, col, st, glossy=1.0, fn=None, sample="NONE", eye=False, low=None):
    m = Mat(name)
    v = m("Value")
    v.outputs[0].default_value = st
    if fn:
        anim(v.outputs[0], st, fn)
    s = v.outputs[0]
    if glossy != 1:
        s = m.f("MULTIPLY", s, m.ramp(m("LightPath").outputs["Is Glossy Ray"], 0, 1, 1, glossy, False))
    if low is not None:       # the run along the floor glows less: captions sit down there
        s = m.f("MULTIPLY", s, m.ramp(m("SeparateXYZ", Vector=m("NewGeometry").outputs["Position"]).outputs[2], .10, .75, low, 1.0))
    if eye:
        s = m.f("MULTIPLY", s, m.f("SUBTRACT", 1.0, m("LightPath").outputs["Is Diffuse Ray"]))
    return m.out(m("Emission", Color=col, Strength=s), sample)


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
    x, y = o.outputs[0], o.outputs[1]
    uv = m("CombineXYZ", X=m.f("ADD", m.f("DIVIDE", x, DW), .5), Y=m.f("ADD", m.f("DIVIDE", y, DH), .5)).outputs[0]
    pic = m("TexImage", {"image": img("wallpaper", wallpaper()), "extension": "EXTEND", "interpolation": "Cubic"}, Vector=uv).outputs[0]
    glass = m("BsdfPrincipled", Base_Color=(.0015, .002, .003), Roughness=.028, IOR=1.5, Emission_Color=pic, Emission_Strength=1.0)
    op = m("Value").outputs[0]
    anim(op, 1, TR["open"])
    q = m.f("POWER", m.f("ADD", m.f("POWER", m.f("ABSOLUTE", m.f("DIVIDE", x, DW / 2)), 4.0), m.f("POWER", m.f("ABSOLUTE", m.f("DIVIDE", y, DH / 2)), 4.0)), .25)
    e = m.f("SUBTRACT", q, op)
    hole = m.ramp(e, -.004, 0.0, 1, 0)
    rim = m.f("MULTIPLY", m.f("EXPONENT", m.f("MULTIPLY", m.f("POWER", m.f("DIVIDE", e, .016), 2.0), -1.0)), m.ramp(op, .0, .05, 0, 7.0))
    ring = m("Emission", Color=(.86, .94, 1), Strength=rim)
    pos = m("VectorMath", {"operation": "ADD"}, i0=m("NewGeometry").outputs["Position"], i1=tuple(TUNNEL)).outputs[0]
    port = m("BsdfRayPortal", Color=(1, 1, 1), Position=pos)
    return m.out(m("AddShader", i0=m("MixShader", i0=hole, i1=glass, i2=port), i1=ring))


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
    from PIL import ImageDraw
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
    seg = {"9": "abcdfg", "4": "bcfg", "1": "bc"}                     # clock, drawn as strokes
    cx = -26.2
    for ch in "9:41":
        if ch == ":":
            rect(cx + .05, 65.05, .34, .34, .17)
            rect(cx + .05, 66.15, .34, .34, .17)
            cx += .75
            continue
        if ch == "1":
            cx -= .35
        for g in seg[ch]:
            gx, gy, gw, gh = dict(a=(.6, 66.75, 1.35, .34), b=(1.12, 66.2, .34, 1.4), c=(1.12, 65.1, .34, 1.4), d=(.6, 64.55, 1.35, .34),
                                  f=(.1, 66.2, .34, 1.4), g=(.6, 65.65, 1.35, .34))[g]
            rect(cx + gx, gy, gw, gh, .17)
        cx += 1.75
    lay = np.asarray(lay.resize((w, h), Image.LANCZOS), np.float32)[..., None] / 255
    img_ = img_ * (1 - lay * .92) + white * lay * .92
    pill, _ = rr(0, 65.55, 19.0, 5.6, 2.8)
    img_ *= 1 - pill
    r = np.hypot(px - 6.7, py - 65.55)
    img_ += (np.clip((1.45 - r) * s, 0, 1) * np.clip(r / 1.45, 0, 1) ** 2)[..., None] * np.array((.004, .007, .016), np.float32)
    return untone(img_.astype(np.float32), .88)


# ------------------------------------------------------------------ icons on the home screen
ICON = 12.0
GX = [-21.6, -7.2, 7.2, 21.6]
DOCK_Y = -58.6
SLOTS = [(GX[i % 4], 50.0 - 17.2 * (i // 4)) for i in range(12)] + [(x, DOCK_Y) for x in GX]
PICK = list(range(12)) + [12, 3, 6, 9]       # 13 pictures for 16 places

# where each block floats at frame 118: layout pixel, distance from the lens, yaw, pitch, roll
if LAND:
    FLOAT = [(470, 300, 6.9, 24, -10, -9), (585, 455, 5.2, 30, 8, 8), (1035, 330, 6.8, -28, -12, 10), (1165, 300, 7.6, -20, 10, -12),
             (365, 560, 5.0, 34, -14, 12), (1010, 560, 4.9, -32, 10, -9), (1200, 500, 5.6, -36, -8, 14), (250, 330, 7.4, 26, 12, 14),
             (520, 690, 4.7, 22, 18, -14), (1110, 730, 4.6, -24, 18, 12), (1375, 390, 5.0, -30, 14, -16), (640, 330, 8.0, 14, -6, 12),
             (215, 760, 3.5, 30, 16, -10), (1370, 760, 3.2, -34, 12, 14), (-10, 330, 2.3, 38, -10, 18), (1580, 640, 2.0, -30, -16, -20)]
else:
    FLOAT = [(120, 420, 5.8, 24, -10, -9), (165, 610, 4.6, 30, 8, 8), (590, 400, 5.9, -28, -12, 10), (640, 520, 6.6, -20, 10, -12),
             (80, 735, 4.6, 34, -14, 12), (560, 640, 4.2, -32, 10, -9), (655, 740, 4.6, -36, -8, 14), (70, 520, 6.4, 26, 12, 14),
             (185, 745, 5.4, 22, 18, -14), (535, 760, 5.3, -24, 18, 12), (690, 330, 5.0, -30, 14, -16), (215, 330, 7.0, 14, -6, 12),
             (105, 300, 7.6, 30, 16, -10), (650, 285, 7.0, -34, 12, 14), (-10, 640, 2.0, 38, -10, 18), (735, 600, 1.9, -30, -16, -20)]


def icon_state(i, f):
    """world matrix parts, scale and self-glow of block i"""
    sx, sy = SLOTS[i]
    m = phone_matrix(f)
    home = m @ Vector((sx * MM, sy * MM, (PD / 2 + .03) * MM))
    hq = m.to_quaternion()
    delay = [.30, .12, .16, .34, .20, .05, .08, .26, .02, .0, .22, .28, .06, .10, .0, .04][i]
    e = float(smooth(delay, delay + .64, TR["out"](f)))
    u, v, d, yw, pt, rl = FLOAT[i]
    c = camera(118)
    dirn = ray(c, u, v)
    goal = c["pos"] + dirn * d
    s = f - 118
    ph = i * 2.399
    goal = rotz(goal, math.radians(.42) * s) if goal.x > -2.5 else goal
    goal.y *= 1 + .9 * float(smooth(126, 146, f))                # they part to let the camera through
    goal.z += .035 * math.sin(s * .11 + ph)
    lift = 4 * e * (1 - e)
    pos = home.lerp(goal, e) + Vector((-.55 * lift, 0, .10 * lift))
    face = c["rot"].to_quaternion()
    gq = face @ Quaternion((0, 1, 0), math.radians(yw + 9 * math.sin(s * .075 + ph))) @ Quaternion((1, 0, 0), math.radians(pt + 7 * math.sin(s * .062 + ph * 1.7))) \
        @ Quaternion((0, 0, 1), math.radians(rl + .25 * s * (1 if i % 2 else -1)))
    q = hq.slerp(gq, float(smooth(.05, 1, e)))
    k = 1 + .85 * float(smooth(0, .8, e))
    return pos, q, (k, k, k * max(.004, float(smooth(0, .22, e)))), 1 - .66 * float(smooth(.05, .8, e))


def m_icon(k):
    path = os.path.join(HERE, "icons", f"{k:02d}.png")
    a = load_rgb(path, (512, 512))
    edge = np.concatenate([a[6:14].reshape(-1, 3), a[-14:-6].reshape(-1, 3), a[:, 6:14].reshape(-1, 3), a[:, -14:-6].reshape(-1, 3)])
    side = np.median(edge, 0) * .72 + .012
    m = Mat(f"icon{k:02d}")
    tc = m("TexCoord")
    o = m("SeparateXYZ", Vector=tc.outputs["Object"])
    uv = m("CombineXYZ", X=m.f("ADD", m.f("DIVIDE", o.outputs[0], ICON * MM), .5), Y=m.f("ADD", m.f("DIVIDE", o.outputs[1], ICON * MM), .5)).outputs[0]
    pic = m("TexImage", {"image": img(f"icon{k:02d}", untone(a, .90)), "extension": "EXTEND", "interpolation": "Cubic"}, Vector=uv).outputs[0]
    front = m.ramp(o.outputs[2], -.62 * MM, -.42 * MM)            # print covers the face and its rounded lip
    glow = m("ObjectInfo").outputs["Alpha"]
    base = m.mix(front, tuple(float(c) for c in side), pic)
    lit = m.f("MULTIPLY", glow, front)
    base = m.mix(m.f("SUBTRACT", 1.0, glow), (0, 0, 0), base)
    return m.out(m("BsdfPrincipled", Base_Color=base, Roughness=.32, Coat_Weight=1.0, Coat_Roughness=.03, Coat_IOR=1.52, Emission_Color=pic, Emission_Strength=lit))


def build_icons(coll):
    mats = [m_icon(k) for k in range(13)]
    t = 3.6
    prof = arc(.9, -t, 0, -t + .9, 2.0, 6, "d") + [(0, -.95)] + arc(0, -.95, .95, 0, 2.0, 8)[1:] + [(1.6, 0)]
    out = []
    for i, k in enumerate(PICK):
        ob = sweep(f"icon_{i:02d}", rrect(ICON, ICON, 4.1, 2.5, 18), prof, [mats[k]], caps=(0, 0))
        ob.rotation_mode = "QUATERNION"
        coll.objects.link(ob)
        out.append(ob)
    return out


# ------------------------------------------------------------------ phone
def build_phone(coll):
    root = bpy.data.objects.new("phone", None)
    link(root)
    ti, back = m_titan(), m_back("back_glass", .31, (.0018, .0240, .084))
    gloss = m_back("plateau_glass", .10, (.0014, .0125, .038))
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
    silver = simple("mark_dark", (.27, .30, .34), .20, 1.0)
    white = simple("mark_white", (.88, .91, .94), .17, .85)
    for d, mt, top in ((A, silver, .13), (B, white, .15)):
        loops = flatten(svg_cubics(d), lambda q: ((q[0] - 365) * k * MM, -(q[1] - 301.5) * k * MM), 16)
        prof = [(0, -.3 * MM), (0, (top - .05) * MM), (.015 * MM, (top - .015) * MM), (.05 * MM, top * MM), (.12 * MM, top * MM)]
        ob = solid("mark", loops, [(prof, 0, 1)], [mt])
        ob.matrix_basis = Matrix.Translation((0, 0, -4.15 * MM)) @ Matrix.Rotation(math.pi, 4, "Y")
        add(ob)
    return root


# ------------------------------------------------------------------ showroom
WALL = {"STORE": (0, 1, 5.6), "BUILD": (90, 0, -7.4), "SETUP": (180, 1, -9.8), "LIVE": (270, 0, 6.0)}   # camera angle, axis, position
HERO = {"STORE": 8, "BUILD": 45, "SETUP": 82, "LIVE": 118}
if LAND:
    SIGN = {"STORE": (800, 150, 140), "BUILD": (655, 150, 116), "SETUP": (958, 168, 98), "LIVE": (800, 142, 166)}   # centre x, centre y, cap height (px)
    GATE = {"STORE": ((800, 700, -22), (800, 530, 50)), "LIVE": ((800, 760, -40), (800, 520, 30))}               # centre x, half width, top: nearest / farthest
else:
    SIGN = {"STORE": (360, 196, 96), "BUILD": (345, 172, 84), "SETUP": (420, 230, 66), "LIVE": (360, 196, 128)}
    GATE = {"STORE": ((360, 372, 62), (360, 340, 92)), "LIVE": ((360, 372, 62), (360, 326, 92))}
CEIL = 5.4
DIM = track([(0, 1), (130, 1), (143, .0), (225, .0)], 1.5)     # the LIVE sign goes out as the camera dives into the screen
GATE_L = (6.0, 2.6, 1.25, .62)      # radiance of the four frames, front to back


def load_font():
    """outlines of the capitals used, as SVG paths, plus cap height"""
    from fontTools.pens.svgPathPen import SVGPathPen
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
        f = instantiateVariableFont(f, {a.axisTag: min(max(FONT_AXES.get(a.axisTag, a.defaultValue), a.minValue), a.maxValue) for a in f["fvar"].axes})
    gs, cm, out = f.getGlyphSet(), f.getBestCmap(), {}
    for ch in sorted(set("STOREBUILDSETUPLIVE")):
        pen = SVGPathPen(gs)
        gs[cm[ord(ch)]].draw(pen)
        out[ch] = svg_cubics(re.sub(r"(?<=\d)-", " -", pen.getCommands()))
    ys = [q[1] for sg in out["E"] for c in sg for q in c]
    return out, max(ys) - min(ys)


# ink-to-ink gaps in thousandths of the cap height, set by eye pair by pair
KERN = {"ST": 140, "TO": 122, "OR": 195, "RE": 178, "BU": 201, "UI": 242, "IL": 242, "LD": 151, "SE": 195, "ET": 134, "TU": 160, "UP": 239, "LI": 163, "IV": 143, "VE": 143}


def basis_wall(deg):
    """x = camera right, y = up, z = towards the camera, for a wall seen from camera angle `deg`"""
    a = math.radians(deg)
    return Matrix(((math.cos(a), 0, math.sin(a)), (math.sin(a), 0, -math.cos(a)), (0, 1, 0))).to_4x4()


def build_sign(word, mats):
    deg, axis, at = WALL[word]
    cam = camera(HERO[word])
    s = 1 if at > 0 else -1
    face = at - s * .30
    u, v, cap = SIGN[word]
    c, t, b = (on_plane(cam, u, y, axis, face) for y in (v, v - cap / 2, v + cap / 2))
    glyphs, capu = load_font()
    k = (t.z - b.z) / capu
    pen, put = 0.0, []
    for i, ch in enumerate(word):
        xs = [q[0] for ct in glyphs[ch] for sg in ct for q in sg]
        pen += KERN.get(word[i - 1] + ch, 180) * capu / 1000 if i else 0
        put.append((ch, pen - min(xs)))
        pen += max(xs) - min(xs)
    W = pen
    M = Matrix.Translation(c) @ basis_wall(deg)
    e = t.z - b.z                    # trims keep their proportion to the letter
    d, rim = .10, .020 * e           # depth of the letter, width of the metal lip
    for ch, dx in put:
        loops = flatten(glyphs[ch], lambda q: ((q[0] + dx - W / 2) * k, (q[1] - capu / 2) * k))
        shell = [(.004, -d), (.001, -d + .001), (0, -d + .004), (0, -.005), (.0015, -.0015), (.005, 0), (rim, 0), (rim, -.02)]
        face_ = [(rim + .002, -.02), (rim + .002, .004), (rim + .0035, .0085), (rim + .007, .011), (rim + .012, .012)]
        halo = [(.022 * e, -d - .004)]
        ob = solid(f"sign_{word}_{ch}", loops, [(shell, 0, 0), (face_, 1, 1), ([(.004, -d), (.02 * e, -d)], 0, 0), (halo, 2, -1)], [mats["trim"], mats["face"], mats["halo"]])
        ob.matrix_world = M
        SIGNS.objects.link(ob)
    # one long soft lamp placed where the metal lip mirrors it into the lens
    d_ = (c - cam["pos"]).normalized()
    n_ = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    r_ = d_ - 2 * d_.dot(n_) * n_
    area("sign_key", aim(c + r_ * 4.2, c), W * k * 1.1, .5, 1.6, (.80, .91, 1.0), 180, SIGNS, fn=SHOW[word])
    return W * k


LEDC = (.78, .905, 1.0)
LED_LIGHT = {}     # material key -> radiance and dimmer of its bar lamps


def led_loop(name, w, h, r, mats, M, led="led"):
    """thin LED line in a dark aluminium channel; local z faces the viewer"""
    a = sweep(name + "_ch", rrect(w, h, r, 2.4, 22), [(-.012, -.045), (-.012, .024), (.028, .024), (.028, -.045)], [mats["channel"]], closed=True, scale=1, sharp=30)
    b = sweep(name + "_led", rrect(w, h, r, 2.4, 14), [(.002, .026), (.0145, .026)], [mats[led]], scale=1, sharp=30)
    a.matrix_world = b.matrix_world = M
    # the strip you see only shows up to the eye and in reflections; four plain bar lamps do its lighting, which is far cleaner
    L, fn = LED_LIGHT[led]
    out = [a, b]
    for x, y, ww, hh in ((0, h / 2, w - 2 * r, .0125), (0, -h / 2, w - 2 * r, .0125), (-w / 2, 0, .0125, h - 2 * r), (w / 2, 0, .0125, h - 2 * r)):
        ob = area("bar", M @ Matrix.Translation((x * .996, y * .996, .03)) @ Matrix.Rotation(math.pi, 4, "Y"), ww, hh, L, (.42, .70, 1.0), fn=fn)
        ob.visible_glossy = False
        out.append(ob)
    return out


def area(name, M, w, h, L, color=(1, 1, 1), spread=180, coll=None, cam_vis=False, fn=None, shape="RECTANGLE"):
    """area light with a given radiance, so a bigger box is not a brighter one"""
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape, ld.size, ld.size_y, ld.color = shape, w, h, color
    ld.spread = math.radians(spread)
    ld.energy = L * w * h * math.pi
    ob = link(bpy.data.objects.new(name, ld))
    ob.matrix_world = M
    ob.visible_camera = cam_vis
    if coll:
        ob.light_linking.receiver_collection = coll
    if fn:
        anim(ld, ld.energy, fn)
        HIDDEN.append((ob, lambda f: fn(f) < 2e-3))
    return ob


def aim(pos, target, roll=0.0):
    """matrix whose -Z looks from pos to target"""
    d = (Vector(target) - Vector(pos)).normalized()
    return Matrix.Translation(pos) @ d.to_track_quat("-Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, "Z")


def slat_wall(deg, axis, at, lo, hi, mat, mat_back):
    s = 1 if at > 0 else -1
    pitch, wd, dp = .118, .060, .055
    n = int((hi - lo) / pitch)
    b = .004
    v, f = [], []
    sec = [(-wd / 2, 0), (-wd / 2, dp - b), (-wd / 2 + b, dp), (wd / 2 - b, dp), (wd / 2, dp - b), (wd / 2, 0)]
    M = basis_wall(deg)
    org = Vector((0, 0, 0))
    org[axis] = at
    mid = (lo + hi) / 2
    org[1 - axis] = mid
    for i in range(n):
        x = (i - (n - 1) / 2) * pitch
        k = len(v)
        for z in (.05, CEIL):
            v += [org + M @ Vector((x + px, z, pz)) for px, pz in sec]
        for j in range(5):
            f.append((k + j, k + j + 1, k + j + 7, k + j + 6)[::-1])
    mesh_ob("slats", v, f, [mat], sharp=20)
    hw = (hi - lo) / 2 + .2
    q = [org + M @ Vector(p) for p in ((-hw, 0, -.002), (hw, 0, -.002), (hw, CEIL, -.002), (-hw, CEIL, -.002))]
    mesh_ob("wall", q, [(0, 1, 2, 3)], [mat_back])
    return org, M


SIGNS = None


def build_room():
    global SIGNS
    SIGNS = bpy.data.collections.new("signs")
    bpy.context.scene.collection.children.link(SIGNS)
    floor, slat = m_floor(), m_slat()
    backing = simple("wall_back", (.006, .0075, .010), .6)
    ceil = simple("ceiling", (.006, .007, .009), .7)
    mesh_ob("floor", [(-7.6, -10, 0), (6.2, -10, 0), (6.2, 5.8, 0), (-7.6, 5.8, 0)], [(0, 1, 2, 3)], [floor])
    mesh_ob("ceiling", [(-7.6, -10, CEIL), (-7.6, 5.8, CEIL), (6.2, 5.8, CEIL), (6.2, -10, CEIL)], [(0, 1, 2, 3)], [ceil])
    mats = dict(trim=simple("sign_trim", (.22, .24, .27), .22, 1.0), 
                channel=simple("channel", (.02, .022, .026), .35, .8))
    # each frame of a gate is a little dimmer than the one in front of it; the LIVE gate wakes up while the camera is on its way there
    lamps = {"STORE": track([(0, 1), (36, 1), (62, 0), (225, 0)], 2), "LIVE": track([(0, 0), (62, 0), (104, 1), (225, 1)], 2)}
    for w, fn in lamps.items():
        for i in range(4):
            mats[f"led_{w}_{i}"] = m_emit(f"led_{w}_{i}", LEDC, GATE_L[i], .32, fn, eye=True)
            LED_LIGHT[f"led_{w}_{i}"] = (GATE_L[i] * 1.2, fn)
    span = {"STORE": (-7.4, 6.0), "SETUP": (-7.4, 6.0), "BUILD": (-9.8, 5.6), "LIVE": (-9.8, 5.6)}
    wash = {"STORE": 1.0, "BUILD": 1.0, "SETUP": 1.3, "LIVE": 1.0}
    for word, (deg, axis, at) in WALL.items():
        org, M = slat_wall(deg, axis, at, *span[word], slat, backing)
        cam = camera(HERO[word])
        mid = on_plane(cam, SIGN[word][0], 300, axis, at)
        right = (M @ Vector((1, 0, 0))).normalized()
        cx = (mid - org).dot(right)
        # grazing light: short linear lamps in a floor cove and a ceiling cove, fading away from the sign
        for i in range(-2, 3):
            g = math.exp(-(i / 1.15) ** 2) * wash[word]
            for z, dz, dw, L in ((.02, 1, .20, 9), (.02, 1, .80, 80), (CEIL - .03, -1, .6, 26)):
                p = org + M @ Vector((cx + i * 2.0, z, dw))
                T = aim(p, p + Vector((0, 0, dz)) - (M @ Vector((0, 0, 1))).normalized() * .10)
                ob = area("wash", T, 1.95, .05, L * g, (.25, .52, .88), 150, fn=lambda f, w=word: TR["room"](f) * SHOW[w](f))
                # long side along the wall
                xax = ob.matrix_world.to_3x3() @ Vector((1, 0, 0))
                if abs(xax.dot(right)) < .7:
                    ob.matrix_world = T @ Matrix.Rotation(math.pi / 2, 4, "Z")
                ob.visible_glossy = False
        dim = DIM if word == "LIVE" else (lambda f: 1.0)
        build_sign(word, dict(mats, face=m_acrylic(1.12, dim), halo=m_emit("sign_halo", (.52, .76, 1.0), 15, fn=dim)))
        if word in GATE:
            near, far = GATE[word]
            s = 1 if at > 0 else -1
            for i in range(4):
                t = i / 3
                plane = 2.45 + t * (abs(at) - .10 - 2.45)
                u, hw, top = (near[j] + (far[j] - near[j]) * (t ** .8) for j in range(3))
                a, b, c = on_plane(cam, u - hw, 300, axis, s * plane), on_plane(cam, u + hw, 300, axis, s * plane), on_plane(cam, u, top, axis, s * plane)
                w, h = (b - a).length, c.z - .012
                cc = (a + b) / 2
                cc.z = h / 2 + .012
                hide = (lambda f: f > 72) if word == "STORE" else (lambda f: f < 50)
                for ob in led_loop(f"gate_{word}_{i}", w, h, min(w, h) * .16, mats, Matrix.Translation(cc) @ basis_wall(deg), f"led_{word}_{i}"):
                    HIDDEN.append((ob, hide))
    return mats


# ------------------------------------------------------------------ studio lights that travel with the camera (seen by the phone and icons only)
def on(*keys, s=3):
    return track(keys, s)


def build_rig(coll):
    rig = bpy.data.objects.new("rig", None)
    link(rig)
    W = (.90, .955, 1.0)
    C = (.42, .68, 1.0)

    def strip(name, pos, tgt, w, h, L, fn=None, col=W, spread=180):
        ob = area(name, aim(pos, tgt), w, h, L, col, spread, coll, fn=lambda f: (fn(f) if fn else 1) * SHOW["rig"](f))
        ob.parent = rig
        return ob
    # x right, y away from the camera, z up; origin under the phone
    strip("edge_R", (2.0, 2.5, 1.0), (0, 0, .8), .16, 2.9, 15, on((0, 1), (18, 1), (30, .7), (57, .7), (70, .4), (93, .4), (106, 1), (225, 1)))
    strip("edge_L", (-2.3, 1.6, 1.0), (0, 0, .8), .14, 2.9, 13, on((0, 1), (18, 1), (30, .9), (57, .9), (70, .5), (93, .5), (106, 1), (225, 1)))
    strip("rim_R", (2.7, -.7, 1.1), (0, 0, .8), .07, 2.6, 13)
    strip("rim_L", (-2.7, -.5, 1.1), (0, 0, .8), .07, 2.6, 11)
    strip("top", (0, .5, 3.0), (0, 0, 1.0), 2.6, .22, 11)
    # broad, dim sheet that rolls across the satin back and gives it shape
    strip("sheet", (1.32, -2.75, 1.75), (0, 0, 1.0), .34, 2.1, 4.2, on((0, .0), (20, .0), (32, 1), (57, 1), (68, 0), (225, .0)), (.44, .69, 1.0))
    strip("sheet2", (-2.4, -2.4, 2.2), (0, 0, 1.0), .5, 2.0, 1.6, on((0, .0), (20, .0), (32, 1), (57, 1), (68, .3), (93, .3), (104, .0), (225, .0)), C)
    # the streak down the titanium side: a narrow tube that slides past as the camera drifts
    strip("streak", (1.55, -2.7, 1.1), (0, 0, 1.0), .055, 3.4, 42, on((0, 0), (57, 0), (68, 1), (95, 1), (106, 0), (225, 0)))
    # window-like reflection leaning across the front glass
    ob = area("pane", aim((-2.35, -2.75, 1.5), (0, 0, .85), math.radians(16)), .55, 3.4, 1.0, W, 180, coll, fn=on((0, 1), (18, 1), (30, 0), (100, 0), (112, .8), (128, .8), (138, 0), (225, 0)))
    ob.parent = rig
    strip("fill", (.6, -3.4, 2.6), (0, 0, .8), 1.6, .5, .5, on((0, .5), (57, 1), (93, 1), (106, 1.6), (225, 1.6)), C)
    return rig


# ------------------------------------------------------------------ tunnel
PHOTOS = [("storepublish-office.png", 163.5, 1), ("storepublish-meeting-room.png", 177.5, -1), ("storepublish-workspace.png", 191.5, 1), ("storepublish-lounge.png", 206.5, -1)]
TW, TH = (5.0, 2.75) if LAND else (4.3, 4.3)
TEND = 33.0


def build_tunnel(mats):
    M = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))     # x -> +Y, y -> up, z -> +X (down the tunnel)
    face = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # x -> camera right, z -> towards the camera
    panel = Mat("shell")
    p = panel("NewGeometry").outputs["Position"]
    r = panel.ramp(panel.noise(p, 1.1, 4), .35, .7, .30, .46)
    shell = panel.out(panel("BsdfPrincipled", Base_Color=(.0025, .013, .034), Roughness=r, Specular_IOR_Level=.30, Specular_Tint=(.45, .72, 1.0)))
    o = rrect(TW + .24, TH + .16, .5, 2.4, 26)
    prof = [(0, -.45)]
    x = 1.0
    while x < TEND:
        prof += [(0, x - .012), (-.05, x - .012), (-.05, x + .012), (0, x + .012)]     # shadow gap at every frame
        x += 1.6
    prof += [(0, TEND + .2)]
    sh = sweep("shell", o, prof, [shell], scale=1, sharp=25, flip=True)
    sh.matrix_world = Matrix.Translation(TUNNEL + Vector((0, 0, TH / 2 - .02))) @ M
    mesh_ob("tunnel_floor", [TUNNEL + Vector(q) for q in ((-.45, -3, 0), (TEND + 1, -3, 0), (TEND + 1, 3, 0), (-.45, 3, 0))], [(0, 1, 2, 3)], [m_floor()])
    led = dict(mats, led=m_emit("tunnel_led", LEDC, 4.2, .38, eye=True, low=.12))
    LED_LIGHT["led"] = (5.0, SHOW["tunnel"])
    x = 1.0
    while x < TEND:
        led_loop("ring", TW, TH, .42, led, Matrix.Translation(TUNNEL + Vector((x, 0, TH / 2 + .012))) @ face)
        x += 1.6
    # daylight at the far end
    w = m_emit("daylight", (.93, .96, 1.0), 1.0, fn=track([(0, .55), (195, .7), (212, 2.0), (225, 4.0)], 3))
    end = sweep("end", rrect(TW - .1, TH - .1, .42, 2.4, 20), [(0, 0), (.1, 0)], [w], scale=1, caps=(None, 0))
    end.matrix_world = Matrix.Translation(TUNNEL + Vector((TEND, 0, TH / 2))) @ face
    metal = simple("box_metal", (.05, .055, .062), .30, .9)
    for name, f, side in PHOTOS:
        cam = camera(f)
        d = 3.3 if LAND else 3.05
        im = load_rgb(os.path.join(REPO, "public", name))
        h = 1.17 if LAND else 1.13
        wd = h * im.shape[1] / im.shape[0]
        u, v = (800 - side * 95, 380) if LAND else (360, 470)
        c = cam["pos"] + Vector((d, 0, 0)) + Vector((0, -(u - FW / 2) / cam["fpx"] * d, 0))
        c.z = cam["pos"].z + (FH / 2 - v) / cam["fpx"] * d + (0 if LAND else -cam["shift"] * FW / cam["fpx"] * d * 0)
        c += TUNNEL
        pm = Mat("photo")
        uv = panel_uv = pm("UVMap", {"uv_map": "UVMap"}).outputs[0]
        tex = pm("TexImage", {"image": img(name, untone(im, .90)), "extension": "EXTEND", "interpolation": "Cubic"}, Vector=uv).outputs[0]
        glossy = pm("LightPath").outputs["Is Glossy Ray"]
        ph = pm.out(pm("Emission", Color=tex, Strength=pm.ramp(glossy, 0, 1, 1, .62, False)))
        T = Matrix.Translation(c) @ face
        q = mesh_ob("photo", [(-wd / 2, -h / 2, 0), (wd / 2, -h / 2, 0), (wd / 2, h / 2, 0), (-wd / 2, h / 2, 0)], [(0, 1, 2, 3)], [ph], uvs=[[(0, 0), (1, 0), (1, 1), (0, 1)]])
        q.matrix_world = T
        fr = sweep("photo_frame", rrect(wd + .036, h + .036, .012, 2, 4), [(0, -.09), (0, .010), (.004, .014), (.014, .014), (.018, .010), (.018, -.004)], [metal], scale=1, caps=(0, None))
        fr.matrix_world = T
        for sx in (-1, 1):
            wire = sweep("wire", circle(.004, 10), [(0, 0), (0, TH - (c.z + h / 2))], [metal], scale=1)
            wire.matrix_world = Matrix.Translation(c + Vector((.04, sx * wd * .36, h / 2)))


# ------------------------------------------------------------------ scene and render
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.frame_start, sc.frame_end = 0, FRAMES - 1
    c = sc.cycles
    c.device, c.samples, c.seed, c.use_animated_seed = "CPU", ARGS.samples, 7, True
    c.use_adaptive_sampling, c.adaptive_threshold = ARGS.noise > 0, max(ARGS.noise, 0)
    c.adaptive_min_samples = min(32, ARGS.samples)
    c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
    c.denoising_input_passes, c.denoising_prefilter, c.denoising_quality = "RGB_ALBEDO_NORMAL", "ACCURATE", "HIGH"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 6, 1, 4, 2, 16
    c.sample_clamp_indirect, c.sample_clamp_direct = 6.0, 0
    c.caustics_reflective = c.caustics_refractive = False
    c.blur_glossy = .4
    c.use_light_tree = True
    c.pixel_filter_type, c.filter_width = "BLACKMAN_HARRIS", 1.5
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = RW, RH, 100
    r.use_motion_blur, r.motion_blur_shutter, r.motion_blur_position = not ARGS.no_blur, .22, "CENTER"
    r.use_persistent_data = True
    if ARGS.crop:
        x0, y0, x1, y1 = map(float, ARGS.crop.split(","))
        r.use_border, r.use_crop_to_border = True, False
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    r.use_compositing = r.use_sequencer = False
    if ARGS.threads:
        r.threads_mode, r.threads = "FIXED", ARGS.threads
    r.image_settings.file_format = "OPEN_EXR"
    r.image_settings.color_mode, r.image_settings.color_depth = "RGB", "16"
    w = bpy.data.worlds.new("night")
    sc.world = w
    if w.node_tree is None:
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND") if any(n.type == "BACKGROUND" for n in w.node_tree.nodes) else None
    if bg is None:
        bg = w.node_tree.nodes.new("ShaderNodeBackground")
        o = w.node_tree.nodes.new("ShaderNodeOutputWorld")
        w.node_tree.links.new(bg.outputs[0], o.inputs[0])
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.35, .62, 1.0, 1), .0035
    hero = bpy.data.collections.new("hero")       # what the travelling lights are allowed to touch
    sc.collection.children.link(hero)
    S = dict(sc=sc)
    S["phone"] = build_phone(hero)
    S["icons"] = build_icons(hero)
    mats = build_room()
    S["rig"] = build_rig(hero)
    build_tunnel(mats)
    cd = bpy.data.cameras.new("cam")
    cd.sensor_fit, cd.sensor_width, cd.clip_start, cd.clip_end = "HORIZONTAL", 36, .004, 400
    cd.dof.use_dof = True
    S["cam"] = sc.camera = link(bpy.data.objects.new("cam", cd))
    S["cam"].rotation_mode = S["phone"].rotation_mode = "QUATERNION"
    return S


def pose(ob, f, states, paths):
    """write -0.5 / 0 / +0.5 frame keys so motion blur follows the true curve"""
    ob.animation_data_clear()
    for df, st in states:
        for p, v in zip(paths, st):
            setattr(ob, p, v)
            ob.keyframe_insert(p, frame=f + df)
    act = ob.animation_data.action
    for layer in act.layers:
        for stp in layer.strips:
            for bag in stp.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:
                        k.interpolation = "LINEAR"


def apply(S, f):
    sc = S["sc"]
    sub = (-.5, 0, .5)
    inside = in_tunnel(f)
    off = TUNNEL if inside else Vector()

    def cam_q(x, prev=[None]):
        q = camera(x)["rot"].to_quaternion()
        if prev[0] is not None and q.dot(prev[0]) < 0:
            q.negate()
        prev[0] = q
        return q
    pose(S["cam"], f, [(d, (camera(f + d)["pos"] + off, cam_q(f + d))) for d in sub], ("location", "rotation_quaternion"))
    pose(S["phone"], f, [(d, (phone_matrix(f + d).to_translation(), phone_matrix(f + d).to_quaternion())) for d in sub], ("location", "rotation_quaternion"))
    for i, ob in enumerate(S["icons"]):
        st = {d: icon_state(i, f + d) for d in sub}
        pose(ob, f, [(d, st[d][:3]) for d in sub], ("location", "rotation_quaternion", "scale"))
        ob.color = (1, 1, 1, st[0][3])
    c = camera(f)
    cd = S["cam"].data
    cd.lens, cd.shift_y = c["lens"], c["shift"]
    cd.dof.focus_distance, cd.dof.aperture_fstop = c["focus"], c["stop"]
    S["rig"].matrix_world = Matrix.Rotation(math.radians(TR["az"](f)), 4, "Z")
    for ob, base, fn in LIVE_VALUES:
        if hasattr(ob, "energy"):
            ob.energy = base * fn(f)
        else:
            ob.default_value = base * fn(f)
    for ob, fn in HIDDEN:
        ob.hide_render = bool(fn(f))
    sc.frame_set(f)


def blur(a, sigma):
    """gaussian through the frequency domain, edges held"""
    h, w = a.shape[:2]
    p = min(int(3 * sigma) + 2, h - 1, w - 1)
    b = np.pad(a, ((p, p), (p, p), (0, 0)), "edge")
    fy, fx = np.fft.fftfreq(b.shape[0]), np.fft.rfftfreq(b.shape[1])
    k = np.exp(-2 * (math.pi * sigma) ** 2 * (fy[:, None] ** 2 + fx[None] ** 2))
    out = np.fft.irfft2(np.fft.rfft2(b, axes=(0, 1)) * k[..., None], s=b.shape[:2], axes=(0, 1))
    return out[p:p + h, p:p + w].astype(np.float32)


def grade(hdr, f):
    """lens glow, faint air, tone curve, blue-black shadows, fade to paper white"""
    h, w = hdr.shape[:2]
    x = np.minimum(np.maximum(hdr, 0), 14)
    u = max(w, h) / 1600
    glow = sum(g * blur(x, s * u) for s, g in ((1.6, .030), (6, .022), (20, .014), (62, .009), (170, .006)))
    x = x * .93 + glow * np.array((.88, .97, 1.08), np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    rad = np.hypot((xx - w / 2) / w, (yy - h / 2) / w)
    vig = 1 - .16 * smooth(.25, .75, rad) * (1 - float(smooth(150, 160, f)))
    x = x * vig[..., None]
    y = tone(x)
    lum = y.mean(-1, keepdims=True)
    y = y + np.array((.0006, .0013, .0026), np.float32) * np.clip(1 - lum * 6, 0, 1)
    y = delin(y)
    y = y - .030 * np.sin(np.clip(y, 0, 1) * 2 * math.pi) * (1 - float(smooth(150, 160, f)) * .8)
    a = TR["white"](f)
    if a > 1e-4:
        paper = np.array((245, 245, 247), np.float32) / 255
        r2 = np.hypot((xx - w / 2) / w, (yy - h * .45) / h * .8) / .75
        k = np.clip(a * 2.2 - r2 * 1.2, 0, 1)
        k = np.maximum(k * k * (3 - 2 * k), smooth(.82, 1, a))[..., None]
        y = y * (1 - k) + paper * k
    rng = np.random.default_rng(f)
    y = y * 255 + rng.random(y.shape, np.float32) - .5              # dither: no banding in the dark
    return Image.fromarray(np.clip(np.round(y), 0, 255).astype(np.uint8))


def render(S, f, path):
    sc = S["sc"]
    apply(S, f)
    tmp = os.path.join(tempfile.gettempdir(), f"hero_{os.getpid()}_{f}.exr")
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(tmp)
    im.colorspace_settings.name = "Non-Color"
    px = np.empty(RW * RH * im.channels, np.float32)
    im.pixels.foreach_get(px)
    hdr = px.reshape(RH, RW, im.channels)[::-1, :, :3].copy()
    bpy.data.images.remove(im)
    os.remove(tmp)
    out = grade(hdr, f)
    out.save(path, quality=ARGS.quality, **({"method": 6} if path.endswith("webp") else {}))


def main():
    os.makedirs(ARGS.out, exist_ok=True)
    t0 = time.time()
    S = setup()
    print(f"scene ready in {time.time() - t0:.1f}s", flush=True)
    if ARGS.save_blend:
        apply(S, parse_frames(ARGS.frames)[0])
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(ARGS.save_blend))
    for f in parse_frames(ARGS.frames):
        t = time.time()
        p = os.path.join(ARGS.out, f"{ARGS.prefix}{ARGS.orient}_{f:03d}.{ARGS.ext}")
        render(S, f, p)
        print(f"frame {f:3d}  {time.time() - t:6.1f}s  {p}", flush=True)


if __name__ == "__main__":
    main()
