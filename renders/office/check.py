#!/usr/bin/env python3
"""Tự kiểm: đọc lại đúng các tệp trang sẽ nạp (mesh.bin, scene.json, views.json, hình) rồi
    python check.py mix .24 .43 .72      # chiếu hình lên khối tại góc nằm giữa hai mốc, so với hình Cycles thật -> preview/check-*.webp
    python check.py holes [phần] [tổng] [tệp.npy]  # đo phần khung hình mà không hình nào nhìn thấy
    python check.py fill tệp1.npy tệp2.npy ...     # chọn thêm góc hình bù cho các điểm hở, ghi fill.json
"""
import json, math, os, sys
import numpy as np
import bpy  # noqa: F401  (mathutils đi kèm bpy)
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/out/'


def load(glass=False):
    """glass=False: khối chắn hình; True: riêng các tấm kính"""
    s, b = json.load(open(OUT + 'scene.json')), open(OUT + 'mesh.bin', 'rb').read(); M = []
    for m in s['meshes']:
        v = np.frombuffer(b, '<u2', m['vertices'] * 3, m['position']).reshape(-1, 3) / 65535 * (np.array(m['max']) - m['min']) + m['min']; M.append((v, np.frombuffer(b, '<u2' if m['indexType'] == 'u16' else '<u4', m['triangles'] * 3, m['index']).reshape(-1, 3).astype(int)))
    P, F, n = [], [], 0
    for q in s['nodes']:
        if (q['kind'] == 'glass') != glass or q['kind'].startswith('door'): continue
        v, f = M[q['mesh']]; X = np.array(q['matrix']).reshape(4, 4).T; P.append(v @ X[:3, :3].T + X[:3, 3]); F.append(f + n); n += len(v)
    return BVHTree.FromPolygons(np.concatenate(P).tolist(), np.concatenate(F).tolist(), all_triangles=True)


class View:
    def __init__(s, v): s.v = v; s.eye = np.array(v['eye']); s.VP = np.array(v['proj']).reshape(4, 4).T @ np.array(v['view']).reshape(4, 4).T; s.im = None

    def ndc(s, P): q = np.c_[P, np.ones(len(P))] @ s.VP.T; return q[:, :2] / np.maximum(q[:, 3:], 1e-6), q[:, 3]

    def sample(s, uv):
        if s.im is None:
            from PIL import Image
            s.im = np.asarray(Image.open(OUT + s.v['file']).convert('RGB')).astype(np.float32)
        h, w = s.im.shape[:2]; x, y = np.clip((uv[:, 0] + 1) / 2 * w - .5, 0, w - 1.001), np.clip((1 - uv[:, 1]) / 2 * h - .5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); a, b = (x - i)[:, None], (y - j)[:, None]
        return (s.im[j, i] * (1 - a) + s.im[j, i + 1] * a) * (1 - b) + (s.im[j + 1, i] * (1 - a) + s.im[j + 1, i + 1] * a) * b


def rays(eye, look, fov, w, h):
    eye, f = np.array(eye, float), np.array(look, float) - eye; f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, f); t = math.tan(math.radians(fov) / 2)
    x, y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, (1 - (np.arange(h) + .5) / h * 2) * h / w); d = f + r * (x[..., None] * t) + u * (y[..., None] * t); d = d.reshape(-1, 3); return eye, d / np.linalg.norm(d, axis=1, keepdims=True), r


def hit(T, eye, d):
    e = Vector(eye); P = np.full((len(d), 3), np.nan); N = np.zeros((len(d), 3))
    for i, q in enumerate(d.tolist()):
        a = T.ray_cast(e, q)
        if a[0] is not None: P[i] = a[0]; N[i] = a[1]
    return P, N


def seen(T, v, P, eps=.012):
    """điểm nào của P nằm trong khung và không bị che khi nhìn từ hình v"""
    uv, w = v.ndc(P); ok = (w > .02) & (np.abs(uv) < .999).all(1); e = Vector(v.eye)
    for i in np.nonzero(ok)[0]:
        d = P[i] - v.eye; L = float(np.linalg.norm(d)); a = T.ray_cast(e, Vector(d / L), L - eps - L * .0015)
        if a[0] is not None: ok[i] = False
    return ok, uv


def crosses(G, e, P):
    """đoạn từ e tới từng điểm có xuyên tấm kính nào không"""
    e = Vector(e); r = np.zeros(len(P), bool)
    for i, p in enumerate(P):
        d = Vector(p) - e; L = d.length; r[i] = G.ray_cast(e, d / L, L * .999)[0] is not None
    return r


def mix(ps, w=960, h=600):
    import scene as S
    from PIL import Image
    T, X = load(), load(True); V = [View(v) for v in json.load(open(OUT + 'views.json'))['views'] if v['set'] in ('d', 'fill') and os.path.exists(OUT + v['file'])]; os.makedirs(HERE + '/preview', exist_ok=True)
    for p in ps:
        eye, look = S.pose(p); e, d, _ = rays(eye, look, 76, w, h); P, N = hit(T, e, d); g = ~np.isnan(P[:, 0]); C, W = np.zeros((len(P), 3)), np.zeros(len(P)); near = sorted(V, key=lambda v: np.linalg.norm(v.eye - e) + (v.v['set'] == 'fill') * .5)
        mine = np.zeros(len(P), bool); mine[g] = crosses(X, e, P[g]); clean = np.zeros(len(P), bool)          # clean: đã có hình nhìn thấy mà không phải qua kính thừa
        for k, v in enumerate(near):
            idx = np.nonzero(g & (~clean if k > 2 else True))[0]
            if not len(idx): break
            ok, uv = seen(T, v, P[idx]); idx, uv = idx[ok], uv[ok]; q = 1 / (np.linalg.norm(v.eye - e) + .05) ** 2; edge = np.clip((1 - np.abs(uv).max(1)) * 12, .02, 1); bad = crosses(X, v.eye, P[idx]) & ~mine[idx]; clean[idx] |= ~bad; a = q * edge * np.where(bad, 1e-4, 1); C[idx] += v.sample(uv) * a[:, None]; W[idx] += a
        im = (C / np.maximum(W, 1e-9)[:, None]).reshape(h, w, 3); hole = (W < 1e-9).reshape(h, w); f = '%s/preview/real-%03d.png' % (HERE, round(p * 1000)); print('p %.3f  hở %.2f%%' % (p, hole.mean() * 100), end='')
        im[hole] = (255, 0, 255); L = [im]
        if os.path.exists(f):
            R = np.asarray(Image.open(f).convert('RGB').resize((w, h), 1)).astype(np.float32); D = np.abs(R - im).mean(2); print('  lệch trung bình %.2f/255, trung vị %.2f, quá 24: %.2f%%' % (D[~hole].mean(), np.median(D[~hole]), (D[~hole] > 24).mean() * 100), end=''); L += [R, np.repeat(np.clip(D * 4, 0, 255)[..., None], 3, 2)]
        print(flush=True); Image.fromarray(np.concatenate(L, 1).clip(0, 255).astype(np.uint8)).save('%s/preview/check-%03d.webp' % (HERE, round(p * 1000)), quality=88)


def holes(part=0, of=1, w=192, h=120, n=80, dump=None):
    import scene as S
    T = load(); V = [View(v) for v in json.load(open(OUT + 'views.json'))['views']]; a = b = 0; rows = []
    for i in range(part, n, of):
        p = S.PATH[-1][0] * i / (n - 1); eye, look = S.pose(p); _, _, r = rays(eye, look, 76, 2, 2)
        for fov, W, H in ((76, w, h), (50, round(w * 900 / 1738), w)):
            for s in (0, -.18, .18):
                e, d, _ = rays(np.array(eye) + r * s, np.array(look) + r * s, fov, W, H); P, _ = hit(T, e, d); left = np.nonzero(~np.isnan(P[:, 0]))[0]; b += len(d)
                for v in sorted(V, key=lambda v: np.linalg.norm(v.eye - e)):
                    if not len(left): break
                    ok, _ = seen(T, v, P[left]); left = left[~ok]
                a += len(left); rows.append((p, fov, s, len(left) / len(d))); dump is not None and dump.append(P[left])
    return a, b, rows


def fill(files, goal=.0022, most=14):
    import scene as S
    T = load(); D = [np.load(f, allow_pickle=True).item() for f in files]; total = sum(q['of'] for q in D); H = np.concatenate([q['P'] for q in D]); rng = np.random.default_rng(1); print('điểm hở', len(H), 'trên', total)
    f = HERE + '/fill.json'; got = []; C = []
    for p in np.linspace(0, S.PATH[-1][0], 45):
        eye, look = map(np.array, S.pose(p)); d = look - eye; d /= np.linalg.norm(d); r = np.cross(d, (0, 0, 1)); r /= np.linalg.norm(r)
        for s in (0, -.45, .45):
            for up in (0, -.45, .4):
                for yaw in (0, -35, 35, -70, 70):
                    a = math.radians(yaw); q = d * math.cos(a) + r * math.sin(a); e = eye + r * s + (0, 0, up)
                    for tilt in (0, -.35, .4): C.append(dict(eye=[round(float(x), 3) for x in e], look=[round(float(x), 3) for x in e + q * 3 + (0, 0, tilt * 3)], fov=88))
    def view(c):
        e, _, r = rays(c['eye'], c['look'], c['fov'], 2, 2); g = np.array(c['look']) - e; g /= np.linalg.norm(g); u = np.cross(r, g); R = np.eye(4); R[0, :3], R[1, :3], R[2, :3] = r, u, -g; R[:3, 3] = -R[:3, :3] @ e; t = 1 / math.tan(math.radians(c['fov']) / 2); K = np.zeros((4, 4)); K[0, 0], K[1, 1], K[2, 2], K[2, 3], K[3, 2] = t, t * 1.6, -1, -.04, -1
        return View(dict(eye=c['eye'], view=R.T.ravel().tolist(), proj=K.T.ravel().tolist()))
    while len(H) > goal * total and len(got) < most:
        X = H[rng.choice(len(H), min(360, len(H)), False)]; best = (0, None); o = sorted(((int(((lambda q: (q[1] > .02) & (np.abs(q[0]) < .98).all(1))(view(c).ndc(X))).sum()), i) for i, c in enumerate(C)), reverse=True)
        for m, i in o:                                                 # m là trần số điểm góc này có thể thấy, nên dừng ở đây là đúng
            if m <= best[0]: break
            k = int(seen(T, view(C[i]), X)[0].sum())
            if k > best[0]: best = (k, i)
        if best[0] < 4: break
        ok, _ = seen(T, view(C[best[1]]), H); H = H[~ok]; got.append(C[best[1]]); print(len(got), C[best[1]], 'còn hở %.3f%%' % (100 * len(H) / total), flush=True)
    json.dump(got, open(f, 'w'), indent=1)


if __name__ == '__main__':
    if sys.argv[1] == 'mix': mix([float(x) for x in sys.argv[2:]])
    elif sys.argv[1] == 'fill': fill(sys.argv[2:])
    else:
        D = []; a, b, r = holes(int(sys.argv[2]) if len(sys.argv) > 2 else 0, int(sys.argv[3]) if len(sys.argv) > 3 else 1, dump=D); r.sort(key=lambda q: -q[3]); print('hở %d/%d = %.3f%%' % (a, b, 100 * a / b)); [print('  p %.3f góc %d lệch %+.2f: %.2f%%' % (q[0], q[1], q[2], q[3] * 100)) for q in r[:6]]
        if len(sys.argv) > 4: np.save(sys.argv[4], dict(P=np.concatenate(D), of=b))
