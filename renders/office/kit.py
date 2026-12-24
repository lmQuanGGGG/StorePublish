"""Bộ đồ nghề dựng khối và chất liệu cho scene.py. Mọi thứ tạo bằng code, không tải mô hình hay ảnh chất liệu nào."""
import math, re
import bpy, numpy as np
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

V = lambda *a: np.array(a, float)


def unit(a):
    a = np.asarray(a, float)
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)


# ---------------------------------------------------------------- khối
class Part:
    """gom nhiều khối nhỏ thành một lưới; mỗi đỉnh mang pháp tuyến riêng nên cạnh vát 1 nấc vẫn bắt sáng mềm"""

    def __init__(s):
        s.v, s.n, s.f, s.m, s.mats, s.c = [], [], [], [], [], 0

    def add(s, v, f, mat, n=None, M=None):
        v = np.asarray(v, float)
        if n is None:
            n = np.zeros_like(v)
            for q in f:
                a = np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]]) + (np.cross(v[q[2]] - v[q[0]], v[q[3]] - v[q[0]]) if len(q) > 3 else 0)
                for i in q:
                    n[i] += a
        n = unit(n)
        if M is not None:
            R = np.array(M.to_3x3())
            v = v @ R.T + np.array(M.translation)
            n = unit(n @ np.linalg.inv(R))
            if np.linalg.det(R) < 0:
                f = [q[::-1] for q in f]
        if mat not in s.mats:
            s.mats.append(mat)
        k = s.mats.index(mat)
        s.v.append(v); s.n.append(n)
        s.f += [tuple(int(i) + s.c for i in q) for q in f]
        s.m += [k] * len(f)
        s.c += len(v)
        return s

    def box(s, x0, x1, y0, y1, z0, z1, mat, b=.003, M=None):
        lo, hi = V(min(x0, x1), min(y0, y1), min(z0, z1)), V(max(x0, x1), max(y0, y1), max(z0, z1))
        b = min(b, *((hi - lo) * .45))
        v, n, idx = [], [], {}
        for ax in range(3):
            o = [a for a in range(3) if a != ax]
            for sg in (0, 1):
                for i in (0, 1):
                    for j in (0, 1):
                        p = np.zeros(3); p[ax] = (lo, hi)[sg][ax]
                        for a, t in zip(o, (i, j)):
                            p[a] = hi[a] - b if t else lo[a] + b
                        c = [0, 0, 0]; c[ax] = sg; c[o[0]] = i; c[o[1]] = j
                        idx[ax, tuple(c)] = len(v); v.append(p)
                        q = np.zeros(3); q[ax] = 2 * sg - 1; n.append(q)
        f = []

        def face(ids, ref):
            a = np.cross(v[ids[1]] - v[ids[0]], v[ids[2]] - v[ids[0]])
            f.append(ids if a @ ref > 0 else ids[::-1])
        for ax in range(3):
            o = [a for a in range(3) if a != ax]
            for sg in (0, 1):
                ring = []
                for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    c = [0, 0, 0]; c[ax] = sg; c[o[0]] = i; c[o[1]] = j
                    ring.append(idx[ax, tuple(c)])
                r = np.zeros(3); r[ax] = 2 * sg - 1
                face(ring, r)
        if b > 1e-6:
            for ax in range(3):
                o = [a for a in range(3) if a != ax]
                for i in (0, 1):
                    for j in (0, 1):
                        e = []
                        for t in (0, 1):
                            c = [0, 0, 0]; c[ax] = t; c[o[0]] = i; c[o[1]] = j
                            e.append(tuple(c))
                        r = np.zeros(3); r[o[0]] = 2 * i - 1; r[o[1]] = 2 * j - 1
                        face([idx[o[0], e[0]], idx[o[0], e[1]], idx[o[1], e[1]], idx[o[1], e[0]]], r)
            for c in np.ndindex(2, 2, 2):
                face([idx[0, c], idx[1, c], idx[2, c]], np.array(c) * 2 - 1)
        return s.add(v, f, mat, n, M)

    def loft(s, rings, mat, closed=True, caps=True, n=None, M=None):
        """nối các vòng điểm liên tiếp"""
        R = np.asarray(rings, float); a, k = R.shape[:2]
        f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(a - 1) for j in range(k if closed else k - 1)]
        s.add(R.reshape(-1, 3), f, mat, n, M)
        if caps:
            for r, d in ((R[0], -1), (R[-1], 1)):
                s.add(r, [tuple(range(k))[::d]], mat, None, M)
        return s

    def lathe(s, prof, mat, n=20, at=(0, 0, 0), M=None, split=38):
        """tiện tròn quanh Z; cạnh gãy hơn `split` độ thì tách pháp tuyến"""
        P = np.asarray(prof, float); T = P[1:] - P[:-1]; N = unit(np.stack([T[:, 1], -T[:, 0]], 1))
        an = 2 * math.pi * np.arange(n) / n; cs, sn = np.cos(an), np.sin(an); v, nn, f = [], [], []
        rows = []
        for i in range(len(P)):
            a, b = N[max(i - 1, 0)], N[min(i, len(N) - 1)]
            if a @ b < math.cos(math.radians(split)):
                rows.append((P[i], a)); rows.append((P[i], b))
            else:
                rows.append((P[i], unit(a + b))); rows.append(None)
        ids = []
        for r in rows:
            if r is None:
                ids.append(ids[-1]); continue
            ids.append(len(v) // n)
            for c, q in zip(cs, sn):
                v.append((r[0][0] * c, r[0][0] * q, r[0][1])); nn.append((r[1][0] * c, r[1][0] * q, r[1][1]))
        for i in range(len(P) - 1):
            a, b = ids[2 * i + 1] * n, ids[2 * i + 2] * n
            for j in range(n):
                k = (j + 1) % n
                q = [a + j, a + k, b + k, b + j]
                if P[i][0] < 1e-6: q = [a + j, b + k, b + j]
                elif P[i + 1][0] < 1e-6: q = [a + j, a + k, b + j]
                f.append(tuple(q))
        return s.add(np.array(v) + V(*at), f, mat, np.array(nn), M)

    def cyl(s, p0, p1, r, mat, n=12, b=.002, r1=None):
        p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length; r1 = r if r1 is None else r1
        b = min(b, r * .4, L * .4)
        M = Matrix.Translation(p0) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        return s.lathe([(0, 0), (r - b, 0), (r, b), (r1, L - b), (r1 - b, L), (0, L)], mat, n, M=M)

    def tube(s, pts, r, mat, n=8, caps=True):
        P = np.asarray(pts, float); T = unit(np.gradient(P, axis=0)); u = np.cross(T[0], (0, 0, 1) if abs(T[0][2]) < .9 else (1, 0, 0)); rings, nn = [], []
        rr = np.broadcast_to(r, (len(P),))
        for p, t, q in zip(P, T, rr):
            u = unit(u - t * (u @ t)); w = np.cross(t, u)
            a = [u * math.cos(2 * math.pi * i / n) + w * math.sin(2 * math.pi * i / n) for i in range(n)]
            rings.append([p + q * x for x in a]); nn += a
        return s.loft(rings, mat, True, caps, np.array(nn))

    def bar(s, p0, p1, w, h, mat, b=.002, up=(0, 0, 1)):
        """thanh hộp từ p0 tới p1, rộng w cao h"""
        p0, p1 = V(*p0), V(*p1); d = p1 - p0; L = np.linalg.norm(d); x = d / L; y = unit(np.cross(up, x)); z = np.cross(x, y)
        M = Matrix([[x[i], y[i], z[i], p0[i]] for i in range(3)] + [[0, 0, 0, 1]])
        return s.box(0, L, -w / 2, w / 2, -h / 2, h / 2, mat, b, M)

    def sheet(s, G, mat, M=None):
        G = np.asarray(G, float); a, k = G.shape[:2]
        return s.add(G.reshape(-1, 3), [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(a - 1) for j in range(k - 1)], mat, None, M)

    def cushion(s, c, size, mat, e=.32, puff=.10, n=9, seed=0, M=None, wr=.004):
        """đệm: hộp bo tròn phồng nhẹ, có nếp"""
        rng = np.random.default_rng(seed); ph = rng.uniform(0, 6.28, (5, 3)); fr = rng.uniform(5, 15, (5, 3))
        key, v, f = {}, [], []
        t = np.sin(np.linspace(-1, 1, n) * math.pi / 2) * .5 + np.linspace(-1, 1, n) * .5
        for ax in range(3):
            for sg in (-1, 1):
                g = np.zeros((n, n), int)
                for i in range(n):
                    for j in range(n):
                        p = np.zeros(3); p[ax] = sg; p[(ax + 1) % 3] = t[i]; p[(ax + 2) % 3] = t[j]
                        k = tuple(np.round(p, 5))
                        if k not in key:
                            key[k] = len(v)
                            q = p / (np.sum(np.abs(p) ** (2 / e)) ** (e / 2))
                            v.append(q)
                        g[i, j] = key[k]
                for i in range(n - 1):
                    for j in range(n - 1):
                        q = (g[i, j], g[i + 1, j], g[i + 1, j + 1], g[i, j + 1])
                        f.append(q if sg > 0 else q[::-1])
        v = np.array(v); h = np.array(size, float) / 2
        th = int(np.argmin(h)); o = [a for a in range(3) if a != th]
        v[:, th] *= 1 - puff * 1.6 + puff * 1.6 * (1 - v[:, o[0]] ** 2) * (1 - v[:, o[1]] ** 2) * 1.9
        p = v * h
        p += unit(v) * sum(np.sin(p @ fr[i] + ph[i].sum())[:, None] for i in range(5)) * wr / 2
        return s.add(p + V(*c), f, mat, None, M)

    def solid(s, loops, z0, z1, mat, b=.0, M=None, back=False):
        """đùn một hình phẳng có lỗ (logo, chữ); b: vát mép trước"""
        for k, (p, nr) in enumerate(loops):
            m = len(p); e = np.roll(p, -1, 0) - p; out = unit(np.stack([e[:, 1], -e[:, 0]], 1))
            t = np.sum(unit(e) * unit(np.roll(e, 1, 0)), 1)
            for lvl in ((z0, p, z1 - b, p, 0), (z1 - b, p, z1, p + nr * b, 1)) if b else ((z0, p, z1, p, 0),):
                za, a, zb, c, slope = lvl; v, n, f = [], [], []
                for i in range(m):
                    j = (i + 1) % m
                    na = unit(out[i] + out[i - 1]) if t[i] > .82 else out[i]; nb = unit(out[i] + out[j]) if t[j] > .82 else out[i]
                    q = len(v); v += [(*a[i], za), (*a[j], za), (*c[j], zb), (*c[i], zb)]
                    n += [(*na, slope), (*nb, slope), (*nb, slope), (*na, slope)]; f.append((q, q + 1, q + 2, q + 3))
                s.add(v, f, mat, np.array(n, float), M)
        top = [p + nr * b for p, nr in loops]
        tri = tessellate_polygon([[Vector((*q, 0)) for q in l] for l in top]); al = np.concatenate(top)
        for z, sg in ((z1, 1),) + (((z0, -1),) if back else ()):
            f = []
            for a, c, d in tri:
                w = np.cross(np.append(al[c] - al[a], 0), np.append(al[d] - al[a], 0))[2]
                f.append((a, c, d) if w * sg > 0 else (a, d, c))
            s.add(np.c_[al, np.full(len(al), z)], f, mat, np.tile((0, 0, sg), (len(al), 1)), M)
        return s

    def tris(s):
        return sum(len(q) - 2 for q in s.f)

    def mesh(s, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(np.concatenate(s.v).tolist(), [], s.f)
        for m in s.mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', s.m)
        me.polygons.foreach_set('use_smooth', [True] * len(s.f))
        me.normals_split_custom_set_from_vertices(np.concatenate(s.n).tolist())
        me.update()
        return me


KINDS = ('static', 'glass', 'door-l', 'door-r', 'tv', 'decal')   # decal: nét vẽ dán sát mặt, chỉ có trong hình, không xuất khối


def place(me, M=None, kind='static', name=None):
    if isinstance(me, Part): me = me.mesh(name or 'part')
    o = bpy.data.objects.new(name or me.name, me)
    o['kind'] = kind
    if M is not None: o.matrix_world = M
    bpy.context.scene.collection.objects.link(o)
    return o


def at(x, y, z=0, r=0, s=1.0):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(r), 4, 'Z') @ Matrix.Scale(s, 4)


FACE_S = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))     # hình phẳng XY dựng đứng, mặt quay về -Y
FACE_W = Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))    # mặt quay về -X


# ---------------------------------------------------------------- nét vẽ
def flat(contours, k=1.0, dx=0, dy=0, steps=6):
    """đường cong bậc 3 -> vòng điểm kèm pháp tuyến hướng vào trong"""
    out = []
    for segs in contours:
        p = []
        for a, b, c, d in segs:
            line = abs(np.cross(np.append(b - a, 0), np.append(d - a, 0))[2]) + abs(np.cross(np.append(c - a, 0), np.append(d - a, 0))[2]) < 1e-6
            m = 1 if line else steps
            for i in range(m):
                t = i / m; p.append((1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d)
        p = np.array(p) * k + (dx, dy)
        out.append(p[np.linalg.norm(p - np.roll(p, 1, 0), axis=1) > 1e-7])
    ar = [np.sum(l[:, 0] * np.roll(l[:, 1], -1) - l[:, 1] * np.roll(l[:, 0], -1)) for l in out]
    if ar[int(np.argmax(np.abs(ar)))] < 0: out = [l[::-1] for l in out]
    r = []
    for l in out:
        e1, e0 = unit(np.roll(l, -1, 0) - l), unit(l - np.roll(l, 1, 0))
        n1, n0 = np.stack([-e1[:, 1], e1[:, 0]], 1), np.stack([-e0[:, 1], e0[:, 0]], 1)
        r.append((l, (n0 + n1) / np.maximum(1 + np.sum(n0 * n1, 1, keepdims=True), .4)))
    return r


class Face:
    """chữ thành khối, từ tệp phông"""

    def __init__(s, path):
        from fontTools.ttLib import TTFont
        s.f = TTFont(path); s.gs = s.f.getGlyphSet(); s.cm = s.f.getBestCmap(); s.memo = {}
        s.cap = s.f['OS/2'].sCapHeight or 700

    def glyph(s, ch):
        if ch not in s.memo:
            import pathops
            from fontTools.pens.recordingPen import RecordingPen
            p = pathops.Path(); s.gs[s.cm[ord(ch)]].draw(p.getPen(glyphSet=s.gs)); p.simplify(); rec = RecordingPen(); p.draw(rec)
            cs, cur, segs = [], None, []
            for op, a in rec.value:
                if op == 'qCurveTo' and a[-1] is None:                                  # vòng TrueType chỉ toàn điểm điều khiển (lòng chữ 'g', '0'): không có moveTo, điểm đầu là trung điểm
                    a = [*a[:-1], tuple((np.array(a[0], float) + a[-2]) / 2)]; cur = st = np.array(a[-1], float); segs = []
                a = [np.array(q, float) for q in a]
                if op == 'moveTo': cur = st = a[0]; segs = []
                elif op == 'lineTo': segs.append((cur, cur + (a[0] - cur) / 3, cur + (a[0] - cur) * 2 / 3, a[0])); cur = a[0]
                elif op == 'curveTo': segs.append((cur, *a)); cur = a[2]
                elif op == 'qCurveTo':
                    for i, c in enumerate(a[:-1]):
                        e = a[-1] if i == len(a) - 2 else (c + a[i + 1]) / 2
                        segs.append((cur, cur + (c - cur) * 2 / 3, e + (c - e) * 2 / 3, e)); cur = e
                elif op in ('closePath', 'endPath'):
                    if np.linalg.norm(cur - st) > 1e-6: segs.append((cur, cur + (st - cur) / 3, cur + (st - cur) * 2 / 3, st))
                    if segs: cs.append(segs)
            s.memo[ch] = cs, s.gs[s.cm[ord(ch)]].width
        return s.memo[ch]

    def width(s, t, h, track=0):
        k = h / s.cap
        return sum(s.glyph(c)[1] * k + track * h for c in t) - track * h

    def write(s, part, t, h, mat, z0, z1, M, track=0, x=0, y=0, align='c', b=0, steps=4):
        """h: cao chữ hoa (m); M đưa mặt phẳng chữ vào không gian"""
        k = h / s.cap; pen = x - s.width(t, h, track) * {'l': 0, 'c': .5, 'r': 1}[align]
        for ch in t:
            cs, w = s.glyph(ch)
            # tách từng mảnh rời (dấu chấm, chữ i) để không lẫn với lỗ
            ls = flat(cs, k, pen, y, steps) if cs else []
            if ls:
                area = [np.sum(l[:, 0] * np.roll(l[:, 1], -1) - l[:, 1] * np.roll(l[:, 0], -1)) for l, _ in ls]
                outs = [i for i, a in enumerate(area) if a > 0]
                for i in outs:
                    lo, hi = ls[i][0].min(0), ls[i][0].max(0)
                    part.solid([ls[i]] + [ls[j] for j, a in enumerate(area) if a <= 0 and (ls[j][0][0] > lo).all() and (ls[j][0][0] < hi).all()], z0, z1, mat, b, M)
            pen += w * k + track * h
        return part


# ---------------------------------------------------------------- chất liệu
class Mat:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.o = s.t.nodes.new('ShaderNodeOutputMaterial')
        s.pos = s('TexCoord').outputs['Object']

    def __call__(s, typ, _p=None, **kw):
        n = s.t.nodes.new('ShaderNode' + typ)
        for k, v in (_p or {}).items(): setattr(n, k, v)
        for k, v in kw.items():
            i = n.inputs[int(k[1:])] if re.fullmatch(r'_\d+', k) else n.inputs[k.replace('_', ' ')]
            s.put(i, v)
        return n

    def put(s, i, v):
        if hasattr(v, 'outputs'): v = v.outputs[0]
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        elif hasattr(i.default_value, '__len__') and not hasattr(v, '__len__'): i.default_value = (v,) * 3 + ((1,) if len(i.default_value) == 4 else ())
        elif hasattr(v, '__len__') and len(i.default_value) == 4 and len(v) == 3: i.default_value = (*v, 1)
        else: i.default_value = v

    def math(s, op, a, b=0): return s('Math', dict(operation=op), _0=a, _1=b).outputs[0]
    def scale(s, x, y, z, rot=(0, 0, 0), vec=None): return s('Mapping', Vector=vec or s.pos, Scale=(x, y, z), Rotation=rot).outputs[0]
    def noise(s, sc, vec=None, det=3, rough=.5, dist=0): return s('TexNoise', Vector=vec or s.pos, Scale=sc, Detail=det, Roughness=rough, Distortion=dist).outputs[0]

    def ramp(s, fac, *st):
        n = s('ValToRGB', Fac=fac); e = n.color_ramp.elements
        while len(e) < len(st): e.new(.5)
        for q, (p, c) in zip(e, st): q.position = p; q.color = (*((c,) * 3 if not hasattr(c, '__len__') else c), 1)
        return n.outputs[0]

    def mix(s, f, a, b, mode='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b)
        return n.outputs[2]

    def bump(s, h, st=.3, d=.001, nrm=None):
        kw = dict(Strength=st, Distance=d, Height=h)
        if nrm: kw['Normal'] = nrm
        return s('Bump', **kw).outputs[0]

    def bsdf(s, col, rough=.5, **kw):
        s.put(s.o.inputs[0], s('BsdfPrincipled', Base_Color=col, Roughness=rough, **kw)); return s.m


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def plain(name, col, rough=.5, metal=0, grain=0, scale=300, **kw):
    m = Mat(name); q = dict(kw)
    if grain: q['Normal'] = m.bump(m.noise(scale), grain, .0006)
    return m.bsdf(srgb(col) if isinstance(col, str) else col, rough, Metallic=metal, **q)


def wood(name, ax, dark='#4b3020', mid='#6d4a32', light='#8a6446', rough=.42, board=0):
    """gỗ óc chó: thớ dài theo trục ax, vân núi, tia gỗ mảnh"""
    m = Mat(name); p = m.pos
    if board:                        # ghép tấm: mỗi tấm lệch vân
        o = [a for a in range(3) if a != ax][0]
        sep = m('SeparateXYZ', Vector=p); cell = m.math('FLOOR', m.math('DIVIDE', sep.outputs[o], board)); w = m('TexWhiteNoise', dict(noise_dimensions='1D'), W=cell)
        p = m('VectorMath', dict(operation='ADD'), _0=p, _1=m('VectorMath', dict(operation='SCALE'), _0=w.outputs[1], Scale=7.0).outputs[0]).outputs[0]
    v = m.scale(*[.11 if i == ax else 1 for i in range(3)], vec=p)
    big = m.noise(2.1, v, 2, .45, .5); ring = m('Math', dict(operation='PINGPONG'), _0=m.math('MULTIPLY', big, 11), _1=1.0).outputs[0]
    fine = m.noise(210, m.scale(*[.016 if i == ax else 1 for i in range(3)], vec=p), 4, .65); mid2 = m.noise(34, m.scale(*[.03 if i == ax else 1 for i in range(3)], vec=p), 3, .6)
    c = m.ramp(m.math('ADD', m.math('MULTIPLY', ring, .30), m.math('ADD', m.math('MULTIPLY', big, .40), m.math('MULTIPLY', mid2, .30))), (.25, srgb(dark)), (.50, srgb(mid)), (.74, srgb(light)))
    c = m.mix(.45, c, m.ramp(fine, (.36, .5), (.6, 1.0)), 'MULTIPLY')
    return m.bsdf(c, m('MapRange', Value=fine, _3=rough + .1, _4=rough - .06).outputs[0], Normal=m.bump(fine, .18, .0005))


def tiles(name, w, h, col, grout, gap=.003, rough=.3, var=.10, offs=0, bump=.35, cloud=.18, rot=0):
    """gạch, đá lát, trần: ron lõm, mỗi viên lệch màu nhẹ"""
    m = Mat(name); p = m.scale(1, 1, 1, (0, 0, rot))
    b = m('TexBrick', dict(offset=offs, offset_frequency=2, squash=1.0), Vector=p, Color1=(0, 0, 0), Color2=(1, 1, 1), Mortar=(0, 0, 0), Scale=1.0, Mortar_Size=gap / 2, Mortar_Smooth=.15, Bias=0.0, Brick_Width=w, Row_Height=h)
    c = srgb(col); a = m.mix(b.outputs[0], tuple(x * (1 - var) for x in c), tuple(min(1, x * (1 + var)) for x in c))
    n1, n2 = m.noise(1.7, None, 5, .6, .6), m.noise(38, None, 4, .6)
    a = m.mix(1.0, a, m.ramp(m.math('ADD', m.math('MULTIPLY', n1, .7), m.math('MULTIPLY', n2, .3)), (.3, 1 - cloud), (.7, 1 + cloud * .4)), 'MULTIPLY')
    a = m.mix(b.outputs[1], a, srgb(grout))
    r = m.math('ADD', m('MapRange', Value=n1, _3=rough - .06, _4=rough + .1).outputs[0], m.math('MULTIPLY', b.outputs[1], .4))
    return m.bsdf(a, r, Normal=m.bump(m.math('SUBTRACT', m.math('MULTIPLY', n2, .06), b.outputs[1]), bump, .002))


def fabric(name, col, sc=900, st=.5, var=.16, sheen=.25):
    m = Mat(name)
    wx = m('TexWave', dict(bands_direction='X'), Vector=m.pos, Scale=sc / 6.3, Distortion=1.2, Detail=1).outputs[1]; wz = m('TexWave', dict(bands_direction='DIAGONAL'), Vector=m.scale(-1, 1, 1), Scale=sc / 9, Distortion=1.2, Detail=1).outputs[1]
    h = m.math('MULTIPLY', m.math('ADD', wx, wz), .5); n = m.noise(150, None, 4, .7); c = srgb(col)
    k = m.math('ADD', m.math('MULTIPLY', h, .5), m.math('MULTIPLY', n, .5))
    return m.bsdf(m.ramp(k, (.25, tuple(x * (1 - var * 1.6) for x in c)), (.75, tuple(min(1, x * (1 + var)) for x in c))), .88, Normal=m.bump(k, st, .0012), Sheen_Weight=sheen, Sheen_Roughness=.5)


def plaster(name, col, rough=.75, st=.12, sc=60):
    m = Mat(name); n, l = m.noise(sc, None, 6, .65), m.noise(1.1, None, 3); c = srgb(col)
    return m.bsdf(m.ramp(l, (.3, tuple(x * .965 for x in c)), (.7, c)), rough, Normal=m.bump(n, st, .0015))


def concrete(name, col, joint=0):
    m = Mat(name); a, b = m.noise(2.2, None, 7, .62, .4), m.noise(90, None, 4, .7); c = srgb(col)
    return m.bsdf(m.mix(.35, m.ramp(a, (.28, tuple(x * .72 for x in c)), (.72, tuple(x * 1.08 for x in c))), m.ramp(b, (.35, .6), (.6, 1.0)), 'MULTIPLY'), .82, Normal=m.bump(m.math('ADD', a, m.math('MULTIPLY', b, .5)), .35, .003))


def leaf(name, a, b, rough=.36):
    m = Mat(name); n = m.noise(14, None, 3); r = m('ObjectInfo').outputs['Random']
    c = m.mix(m('MapRange', Value=n, _1=.3, _2=.7).outputs[0], srgb(a), srgb(b))
    c = m.mix(1.0, c, m.ramp(r, (0, .85), (1, 1.12)), 'MULTIPLY')
    p = m('BsdfPrincipled', Base_Color=c, Roughness=rough); t = m('BsdfTranslucent', Color=m.mix(.5, c, srgb('#9ac04a')))
    m.put(m.o.inputs[0], m('MixShader', _0=.22, _1=p, _2=t)); return m.m


def bark(name):
    m = Mat(name); v = m.scale(1, 1, .16); a = m.noise(16, v, 6, .7, 1.6); b = m('TexVoronoi', dict(feature='DISTANCE_TO_EDGE'), Vector=v, Scale=13).outputs[0]
    h = m.math('ADD', a, m.math('MINIMUM', m.math('MULTIPLY', b, 2.5), .5))
    return m.bsdf(m.ramp(h, (.45, srgb('#1d1611')), (1.0, srgb('#6e5a47'))), .9, Normal=m.bump(h, .9, .02))


def glow(name, col, st):
    m = Mat(name); m.put(m.o.inputs[0], m('Emission', Color=col if not isinstance(col, str) else srgb(col), Strength=st)); return m.m


def pane(name, tint=(.96, .98, .97), refl=.55):
    """kính phẳng: nhìn xuyên thẳng, phản chiếu yếu theo góc nhìn; tia bóng đi qua"""
    m = Mat(name); f = m.math('MULTIPLY', m('Fresnel', IOR=1.5).outputs[0], refl); lp = m('LightPath')
    cam = m.math('MULTIPLY', f, m.math('SUBTRACT', 1.0, m.math('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray'])))
    m.put(m.o.inputs[0], m('MixShader', _0=cam, _1=m('BsdfTransparent', Color=tint), _2=m('BsdfGlossy', Color=(1, 1, 1), Roughness=.0))); return m.m
